import json
import librosa
import crepe
import numpy as np
from scipy.signal import medfilt
from scipy.interpolate import interp1d
import scipy.io.wavfile as wavfile


# ── Music Theory ──────────────────────────────────────────────────────

NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

SCALE_TEMPLATES = {
    'major':            [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1],
    'minor':            [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0],
    'pentatonic_minor': [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0],
    'blues':            [1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0],
}


def freq_to_midi(freq):
    with np.errstate(divide='ignore', invalid='ignore'):
        return 69.0 + 12.0 * np.log2(np.where(freq > 0, freq, np.nan) / 440.0)


def midi_to_freq(midi):
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def detect_key(frequencies, confidence, conf_threshold=0.5):
    """Detect the most likely musical key from pitch data."""
    valid = (~np.isnan(frequencies)) & (frequencies > 0) & (confidence > conf_threshold)
    if np.sum(valid) < 5:
        return 0, 'minor', 'C minor'

    midi = freq_to_midi(frequencies[valid])
    pitch_classes = np.round(midi).astype(int) % 12

    histogram = np.zeros(12)
    for pc in pitch_classes:
        histogram[pc] += 1
    total = histogram.sum()
    if total > 0:
        histogram /= total

    best_corr, best_root, best_scale = -2, 0, 'minor'

    for scale_name, template in SCALE_TEMPLATES.items():
        tpl = np.array(template, dtype=float)
        for root in range(12):
            rotated = np.roll(tpl, root)
            corr = np.corrcoef(histogram, rotated)[0, 1]
            if not np.isnan(corr) and corr > best_corr:
                best_corr = corr
                best_root = root
                best_scale = scale_name

    key_name = f"{NOTE_NAMES[best_root]} {best_scale.replace('_', ' ')}"
    return best_root, best_scale, key_name


def quantize_to_scale(frequencies, root, scale_name):
    """Snap each frequency to the nearest semitone in the given scale."""
    quantized = frequencies.copy()
    template = np.array(SCALE_TEMPLATES[scale_name])
    allowed_pcs = set(((np.where(template > 0)[0]) + root) % 12)

    for i in range(len(quantized)):
        if np.isnan(quantized[i]) or quantized[i] <= 0:
            continue

        midi = freq_to_midi(quantized[i])
        rounded = round(float(midi))
        pc = int(rounded) % 12

        if pc not in allowed_pcs:
            best_dist = 99
            best_midi = rounded
            for apc in allowed_pcs:
                dist_up = (apc - pc) % 12
                dist_down = (pc - apc) % 12
                d = min(dist_up, dist_down)
                if d < best_dist:
                    best_dist = d
                    best_midi = rounded + (dist_up if dist_up <= dist_down else -dist_down)
            rounded = best_midi

        quantized[i] = midi_to_freq(rounded)

    return quantized


# ── BPM Detection ─────────────────────────────────────────────────────

def detect_bpm(audio, sr):
    """Detect tempo using librosa onset envelope."""
    onset_env = librosa.onset.onset_strength(y=audio, sr=sr)
    tempo = librosa.feature.tempo(onset_envelope=onset_env, sr=sr)
    return float(tempo[0])


def quantize_timing(segment_times, bpm, subdivision=4):
    """Snap times to the nearest beat-grid subdivision (default 16th notes)."""
    grid = 60.0 / bpm / subdivision
    quantized = np.round(segment_times / grid) * grid
    # ensure monotonically increasing
    for i in range(1, len(quantized)):
        if quantized[i] <= quantized[i - 1]:
            quantized[i] = quantized[i - 1] + grid * 0.25
    return quantized


# ── Pitch Extraction & Cleaning ──────────────────────────────────────

# Quality presets trade speed against pitch-tracking accuracy.
# 'tiny' is ~10x faster than 'full' and plenty accurate for clean humming.
CREPE_CAPACITY = {
    'fast':     'tiny',
    'balanced': 'small',
    'accurate': 'full',
}


def extract_pitch(path: str, quality: str = 'fast'):
    # CREPE resamples to 16 kHz internally, so load there directly.
    audio, sr = librosa.load(path, sr=16000, mono=True)
    capacity = CREPE_CAPACITY.get(quality, 'tiny')
    # larger step + no viterbi in fast mode = far fewer frames to compute
    step_size = 20 if quality == 'fast' else 10
    time, frequency, confidence, _ = crepe.predict(
        audio, sr,
        model_capacity=capacity,
        viterbi=(quality != 'fast'),
        step_size=step_size,
        verbose=0,
    )
    return time, frequency, confidence, audio, sr


def remove_aggressive_spikes(time, frequency, confidence, conf_threshold=0.6, window_size=11):
    cleaned_freq = frequency.copy()

    low_conf_mask = confidence < conf_threshold
    cleaned_freq[low_conf_mask] = np.nan

    valid_mask = ~np.isnan(cleaned_freq)

    if np.sum(valid_mask) > window_size:
        valid_indices = np.where(valid_mask)[0]
        valid_freqs = cleaned_freq[valid_indices]

        log_freqs = 12 * np.log2(valid_freqs / 440.0)
        filtered_log = medfilt(log_freqs, kernel_size=window_size)
        diff_from_median = np.abs(log_freqs - filtered_log)
        outlier_threshold = 1.0

        for i, (idx, dev) in enumerate(zip(valid_indices, diff_from_median)):
            if dev > outlier_threshold:
                start_remove = max(0, idx - 2)
                end_remove = min(len(cleaned_freq), idx + 3)
                cleaned_freq[start_remove:end_remove] = np.nan

    # remove short segments
    segments = []
    start_idx = None
    for i in range(len(cleaned_freq)):
        if not np.isnan(cleaned_freq[i]) and start_idx is None:
            start_idx = i
        elif (np.isnan(cleaned_freq[i]) or i == len(cleaned_freq) - 1) and start_idx is not None:
            end_idx = i if np.isnan(cleaned_freq[i]) else i + 1
            segments.append((start_idx, end_idx))
            start_idx = None

    for start, end in segments:
        if end - start < 5:
            cleaned_freq[start:end] = np.nan

    # interpolate small gaps
    valid_mask = ~np.isnan(cleaned_freq)
    if np.sum(valid_mask) > 1:
        valid_times = time[valid_mask]
        valid_freqs = cleaned_freq[valid_mask]
        interpolator = interp1d(valid_times, valid_freqs, kind='linear', bounds_error=False, fill_value=np.nan)

        for i in range(len(cleaned_freq)):
            if np.isnan(cleaned_freq[i]):
                prev_valid = np.where(valid_mask[:i])[0]
                next_valid = np.where(valid_mask[i + 1:])[0]
                if len(prev_valid) > 0 and len(next_valid) > 0:
                    prev_idx = prev_valid[-1]
                    next_idx = i + 1 + next_valid[0]
                    if time[next_idx] - time[prev_idx] < 0.15:
                        cleaned_freq[i] = interpolator(time[i])

    # octave-jump correction
    for i in range(1, len(cleaned_freq) - 1):
        a, b, c = cleaned_freq[i - 1], cleaned_freq[i], cleaned_freq[i + 1]
        if not np.isnan(b) and not np.isnan(a) and not np.isnan(c):
            if a > 0 and b > 0 and c > 0:
                j1 = abs(12 * np.log2(b / a))
                j2 = abs(12 * np.log2(c / b))
                if j1 > 2 and j2 > 2:
                    cleaned_freq[i] = np.nan

    return cleaned_freq


# ── Synthesis Engines ─────────────────────────────────────────────────

def _phase_from_freqs(freqs, times, sample_rate):
    """Shared helper: interpolate frequencies and build a phase accumulator."""
    total_dur = times[-1] - times[0]
    n = max(int(total_dur * sample_rate), 1)
    sample_t = np.linspace(times[0], times[-1], n)
    interp_f = np.interp(sample_t, times, freqs)
    dt = 1.0 / sample_rate
    phase = np.cumsum(2 * np.pi * interp_f * dt)
    return sample_t, phase, n


def synth_classic_808(phase, sample_times, harmonic_blend=1.0, **_):
    signal = (
        np.sin(phase)
        + (0.4 * harmonic_blend) * np.sin(2 * phase)
        + (0.2 * harmonic_blend) * np.sin(3 * phase)
        + (0.3 * harmonic_blend) * np.sin(phase / 2)
    )
    return np.tanh(signal * 1.2)


def synth_sine_sub(phase, sample_times=None, **_):
    return np.sin(phase) + 0.05 * np.sin(2 * phase)


def synth_acid(phase, sample_times, **_):
    sawtooth = 2.0 * (phase / (2 * np.pi) % 1.0) - 1.0
    dur = max(sample_times[-1] - sample_times[0], 0.001)
    t_n = (sample_times - sample_times[0]) / dur
    brightness = np.exp(-3 * t_n) * 0.7 + 0.3
    signal = sawtooth * brightness + np.sin(phase) * (1 - brightness)
    signal += 0.3 * np.sin(2 * phase) * np.exp(-5 * t_n)
    return np.tanh(signal * 1.5)


def synth_pluck(phase, sample_times, **_):
    dur = max(sample_times[-1] - sample_times[0], 0.001)
    t_n = (sample_times - sample_times[0]) / dur
    return (
        np.sin(phase) * np.exp(-2 * t_n)
        + 0.5 * np.sin(2 * phase) * np.exp(-4 * t_n)
        + 0.3 * np.sin(3 * phase) * np.exp(-6 * t_n)
        + 0.15 * np.sin(4 * phase) * np.exp(-8 * t_n)
    )


SYNTH_MODES = {
    'classic_808': synth_classic_808,
    'sine_sub':    synth_sine_sub,
    'acid':        synth_acid,
    'pluck':       synth_pluck,
}


def synthesize_segment(freqs, times, sample_rate=44100, mode='classic_808', harmonic_blend=1.0):
    """Synthesize a single voiced segment with the chosen engine."""
    if len(freqs) < 2 or (times[-1] - times[0]) <= 0:
        return np.array([])
    sample_t, phase, n = _phase_from_freqs(freqs, times, sample_rate)
    engine = SYNTH_MODES.get(mode, synth_classic_808)
    return engine(phase, sample_t, harmonic_blend=harmonic_blend)


def apply_smooth_envelope(audio, attack_time=0.05, release_time=0.2, sample_rate=44100):
    envelope = np.ones(len(audio))
    att = int(attack_time * sample_rate)
    rel = int(release_time * sample_rate)
    if 0 < att < len(audio):
        envelope[:att] = np.linspace(0, 1, att)
    if 0 < rel < len(audio):
        envelope[-rel:] = np.linspace(1, 0, rel)
    return audio * envelope


def merge_close_segments(segments, times, max_gap=0.1):
    if not segments:
        return segments
    merged = []
    cs, ce = segments[0]
    for ns, ne in segments[1:]:
        if times[ns] - times[ce - 1] < max_gap:
            ce = ne
        else:
            merged.append((cs, ce))
            cs, ce = ns, ne
    merged.append((cs, ce))
    return merged


# ── Main Audio Generation ─────────────────────────────────────────────

def generate_audio(time, frequency, confidence, job_id, DIR, params=None):
    if params is None:
        params = {}

    mode          = params.get('synth_mode', 'classic_808')
    octave_shift  = int(params.get('octave_shift', 1))
    attack_ms     = int(params.get('attack_ms', 50))
    release_ms    = int(params.get('release_ms', 200))
    harmony       = params.get('harmony', False)
    do_bpm_quant  = params.get('quantize_bpm', False)
    detected_bpm  = params.get('detected_bpm')
    harmonic_blend = float(params.get('harmonic_blend', 1.0))

    output_sr    = 44100
    attack_t     = attack_ms / 1000.0
    release_t    = release_ms / 1000.0
    shift_factor = 2 ** octave_shift          # 2, 4, or 8

    total_duration = time[-1] + 1.0
    output_audio = np.zeros(int(total_duration * output_sr))

    # voiced segments
    voiced_mask = confidence > 0.4
    segs, si = [], None
    for i in range(len(voiced_mask)):
        if voiced_mask[i] and si is None:
            si = i
        elif not voiced_mask[i] and si is not None:
            segs.append((si, i)); si = None
    if si is not None:
        segs.append((si, len(voiced_mask)))

    segs = merge_close_segments(segs, time, max_gap=0.1)

    for seg_s, seg_e in segs:
        if time[seg_e - 1] - time[seg_s] < 0.15:
            continue

        seg_f = frequency[seg_s:seg_e]
        seg_t = time[seg_s:seg_e]
        vm = ~np.isnan(seg_f)
        seg_f, seg_t = seg_f[vm], seg_t[vm]
        if len(seg_f) < 2:
            continue

        # BPM quantization
        if do_bpm_quant and detected_bpm:
            seg_t = quantize_timing(seg_t, detected_bpm)

        shifted = seg_f / shift_factor

        # main voice
        audio_seg = synthesize_segment(shifted, seg_t, output_sr, mode=mode, harmonic_blend=harmonic_blend)
        if len(audio_seg) == 0:
            continue
        audio_seg = apply_smooth_envelope(audio_seg, attack_t, release_t, output_sr)

        # optional harmony (perfect fifth above)
        if harmony:
            harm_f = shifted * (2 ** (7.0 / 12.0))
            harm_a = synthesize_segment(harm_f, seg_t, output_sr, mode=mode, harmonic_blend=harmonic_blend)
            if len(harm_a) == len(audio_seg):
                harm_a = apply_smooth_envelope(harm_a, attack_t, release_t, output_sr)
                audio_seg = audio_seg * 0.7 + harm_a * 0.3

        start_sample = int(seg_t[0] * output_sr)
        end_sample = start_sample + len(audio_seg)
        if end_sample <= len(output_audio):
            output_audio[start_sample:end_sample] += audio_seg * 0.6

    mx = np.abs(output_audio).max()
    if mx > 0:
        output_audio = output_audio / mx * 0.9

    wavfile.write(f"{DIR}/fluxed-{job_id}.wav", output_sr,
                  (output_audio * 32767).astype(np.int16))


# ── Pitch-Data Serialisation (for frontend visualisation) ─────────────

def save_pitch_data(time, raw_freq, cleaned_freq, confidence,
                    detected_key, detected_bpm, job_id, DIR):
    max_pts = 800
    n = len(time)
    idx = np.linspace(0, n - 1, min(n, max_pts), dtype=int) if n > max_pts else np.arange(n)

    def _list(arr):
        return [None if (np.isnan(v) if not isinstance(v, (type(None),)) else True)
                else round(float(v), 2) for v in arr[idx]]

    data = {
        'time':              [round(float(v), 4) for v in time[idx]],
        'raw_frequency':     _list(raw_freq),
        'cleaned_frequency': _list(cleaned_freq),
        'confidence':        [round(float(v), 3) for v in confidence[idx]],
        'detected_key':      detected_key,
        'detected_bpm':      round(detected_bpm, 1) if detected_bpm else None,
    }

    path = f"{DIR}/pitch-{job_id}.json"
    with open(path, 'w') as f:
        json.dump(data, f)
    return path
