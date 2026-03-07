import librosa
import crepe

import numpy as np
from scipy.signal import medfilt
from scipy.interpolate import interp1d
import scipy.io.wavfile as wavfile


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


def extract_pitch(path: str):
    audio, sr = librosa.load(path, sr=25000, mono=True)

    time, frequency, confidence, _ = crepe.predict(audio, sr, viterbi=True)

    return time, frequency, confidence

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

        for i, (idx, is_outlier_value) in enumerate(zip(valid_indices, diff_from_median)):
            if is_outlier_value > outlier_threshold:

                start_remove = max(0, idx - 2)
                end_remove = min(len(cleaned_freq), idx + 3)
                cleaned_freq[start_remove:end_remove] = np.nan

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

    valid_mask = ~np.isnan(cleaned_freq)
    if np.sum(valid_mask) > 1:
        valid_times = time[valid_mask]
        valid_freqs = cleaned_freq[valid_mask]

        interpolator = interp1d(valid_times, valid_freqs, kind='linear', bounds_error=False, fill_value=np.nan)

        for i in range(len(cleaned_freq)):
            if np.isnan(cleaned_freq[i]):

                prev_valid = np.where(valid_mask[:i])[0]
                next_valid = np.where(valid_mask[i+1:])[0]

                if len(prev_valid) > 0 and len(next_valid) > 0:
                    prev_idx = prev_valid[-1]
                    next_idx = i + 1 + next_valid[0]

                    gap_duration = time[next_idx] - time[prev_idx]

                    if gap_duration < 0.15:
                        cleaned_freq[i] = interpolator(time[i])

    for i in range(1, len(cleaned_freq) - 1):
        if not np.isnan(cleaned_freq[i]) and not np.isnan(cleaned_freq[i-1]) and not np.isnan(cleaned_freq[i+1]):
            if cleaned_freq[i] > 0 and cleaned_freq[i-1] > 0 and cleaned_freq[i+1] > 0:

                jump_from_prev = abs(12 * np.log2(cleaned_freq[i] / cleaned_freq[i-1]))
                jump_to_next = abs(12 * np.log2(cleaned_freq[i+1] / cleaned_freq[i]))

                if jump_from_prev > 2 and jump_to_next > 2:
                    cleaned_freq[i] = np.nan

    return cleaned_freq


def synthesize_segment_smooth(freqs, times, sample_rate=44100):
    total_duration = times[-1] - times[0]
    num_samples = int(total_duration * sample_rate)

    sample_times = np.linspace(times[0], times[-1], num_samples)

    interpolated_freqs = np.interp(sample_times, times, freqs)

    dt = 1.0 / sample_rate
    phase = np.cumsum(2 * np.pi * interpolated_freqs * dt)
    signal = (
        np.sin(phase) +
        0.4 * np.sin(2 * phase) +
        0.2 * np.sin(3 * phase) +
        0.3 * np.sin(phase / 2)
    )

    signal = np.tanh(signal * 1.2)

    return signal

def apply_smooth_envelope(audio, attack_time=0.05, release_time=0.2, sample_rate=44100):
    envelope = np.ones(len(audio))

    attack_samples = int(attack_time * sample_rate)
    release_samples = int(release_time * sample_rate)

    if attack_samples > 0 and attack_samples < len(audio):
        envelope[:attack_samples] = np.linspace(0, 1, attack_samples)

    if release_samples > 0 and release_samples < len(audio):
        envelope[-release_samples:] = np.linspace(1, 0, release_samples)

    return audio * envelope

def merge_close_segments(segments, times, max_gap=0.1):
    if len(segments) == 0:
        return segments

    merged = []
    current_start, current_end = segments[0]

    for i in range(1, len(segments)):
        next_start, next_end = segments[i]
        gap = times[next_start] - times[current_end - 1]

        if gap < max_gap:
            current_end = next_end
        else:
            merged.append((current_start, current_end))
            current_start, current_end = next_start, next_end

    merged.append((current_start, current_end))

    return merged

def generate_audio(time, frequency, confidence, job_id, DIR):

    output_sr = 44100
    total_duration = time[-1] + 1.0
    output_audio = np.zeros(int(total_duration * output_sr))

    voiced_mask = confidence > 0.4
    voiced_segments = []
    start_idx = None

    for i in range(len(voiced_mask)):
        if voiced_mask[i] and start_idx is None:
            start_idx = i
        elif not voiced_mask[i] and start_idx is not None:
            voiced_segments.append((start_idx, i))
            start_idx = None

    if start_idx is not None:
        voiced_segments.append((start_idx, len(voiced_mask)))

    voiced_segments = merge_close_segments(voiced_segments, time, max_gap=0.1)

    bass_count = 0
    skipped_count = 0

    for seg_start, seg_end in voiced_segments:
        segment_duration = time[seg_end - 1] - time[seg_start]

        if segment_duration < 0.15:
            skipped_count += 1
            continue

        segment_freqs = frequency[seg_start:seg_end]
        segment_times = time[seg_start:seg_end]

        valid_mask = ~np.isnan(segment_freqs)
        segment_freqs = segment_freqs[valid_mask]
        segment_times = segment_times[valid_mask]

        if len(segment_freqs) == 0:
            continue

        shifted_freqs = segment_freqs / 2
        audio_segment = synthesize_segment_smooth(shifted_freqs, segment_times, output_sr)
        bass_count += 1

        audio_segment = apply_smooth_envelope(audio_segment, sample_rate=output_sr)

        note_start = segment_times[0]
        start_sample = int(note_start * output_sr)
        end_sample = start_sample + len(audio_segment)

        if end_sample <= len(output_audio):
            output_audio[start_sample:end_sample] += audio_segment * 0.6

    max_val = np.abs(output_audio).max()
    if max_val > 0:
        output_audio = output_audio / max_val * 0.9

    wavfile.write(f"{DIR}/fluxed-{job_id}.wav", output_sr, (output_audio * 32767).astype(np.int16))
