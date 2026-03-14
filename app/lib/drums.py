"""Beatbox-to-drums: detect vocal percussion onsets, classify each hit, and
re-synthesize it as a kick / snare / hi-hat."""

import numpy as np
import librosa
import scipy.io.wavfile as wavfile

from lib.process import detect_bpm, quantize_timing


OUT_SR = 44100


# ── Onset detection & hit classification ──────────────────────────────

def detect_onsets(audio, sr):
    """Return onset times (seconds) of percussive events."""
    onset_frames = librosa.onset.onset_detect(
        y=audio, sr=sr, backtrack=True, units='frames'
    )
    return librosa.frames_to_time(onset_frames, sr=sr)


def classify_hit(segment, sr):
    """Classify a single hit as 'kick', 'snare', or 'hat' from its timbre.

    Beatbox cues: kick = low boom, snare = mid noisy burst, hat = bright 'tss'.
    """
    if len(segment) < 64:
        return 'hat'

    centroid = float(np.mean(librosa.feature.spectral_centroid(y=segment, sr=sr)))
    zcr = float(np.mean(librosa.feature.zero_crossing_rate(segment)))

    if centroid < 1400:
        return 'kick'
    if centroid > 4200 or zcr > 0.18:
        return 'hat'
    return 'snare'


# ── Drum voices (synthesized, no samples needed) ──────────────────────

def synth_kick(sr=OUT_SR, dur=0.42):
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    pitch = 120.0 * np.exp(-t * 32) + 45.0          # fast downward sweep
    phase = 2 * np.pi * np.cumsum(pitch) / sr
    body = np.sin(phase) * np.exp(-t * 7)
    click = np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 130) * 0.3
    return np.tanh((body + click) * 1.6).astype(np.float32)


def synth_snare(sr=OUT_SR, dur=0.26):
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    noise = np.random.uniform(-1, 1, len(t)) * np.exp(-t * 24)
    tone = (np.sin(2 * np.pi * 180 * t) + np.sin(2 * np.pi * 330 * t))
    tone *= np.exp(-t * 19) * 0.5
    return np.tanh((noise * 0.8 + tone) * 1.2).astype(np.float32)


def synth_hat(sr=OUT_SR, dur=0.09):
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    noise = np.random.uniform(-1, 1, len(t)) * np.exp(-t * 90)
    hp = np.diff(noise, prepend=0.0)                # crude high-pass
    return (hp * 0.7).astype(np.float32)


VOICE_BUILDERS = {
    'kick':  synth_kick,
    'snare': synth_snare,
    'hat':   synth_hat,
}


# ── Main drum generation ──────────────────────────────────────────────

def generate_drums(audio, sr, job_id, DIR, params=None):
    """Detect beatbox onsets and render a drum track. Returns (bpm, hit_map)."""
    if params is None:
        params = {}

    onset_times = detect_onsets(audio, sr)
    if len(onset_times) == 0:
        # nothing detected — write a short silent file so the job still completes
        wavfile.write(f"{DIR}/fluxed-{job_id}.wav", OUT_SR,
                      np.zeros(OUT_SR, dtype=np.int16))
        return None, []

    try:
        bpm = detect_bpm(audio, sr)
    except Exception:
        bpm = None

    # optionally snap hits to a beat grid for a tighter feel
    if params.get('quantize_bpm') and bpm:
        onset_times = quantize_timing(np.asarray(onset_times, dtype=float), bpm)

    voices = {name: build() for name, build in VOICE_BUILDERS.items()}
    longest = max(len(v) for v in voices.values())

    total_samples = int(onset_times[-1] * OUT_SR) + longest + OUT_SR
    buf = np.zeros(total_samples, dtype=np.float32)

    hit_map = []
    for i, ot in enumerate(onset_times):
        s = int(ot * sr)
        e = int((onset_times[i + 1] if i + 1 < len(onset_times) else ot + 0.2) * sr)
        label = classify_hit(audio[s:e], sr)
        voice = voices[label]

        start = int(ot * OUT_SR)
        end = min(start + len(voice), len(buf))
        buf[start:end] += voice[:end - start]
        hit_map.append({'time': round(float(ot), 3), 'type': label})

    peak = np.abs(buf).max()
    if peak > 0:
        buf = buf / peak * 0.9

    wavfile.write(f"{DIR}/fluxed-{job_id}.wav", OUT_SR,
                  (buf * 32767).astype(np.int16))

    return bpm, hit_map
