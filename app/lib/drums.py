"""Beatbox-to-drums: detect vocal percussion onsets and classify each hit."""

import numpy as np
import librosa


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
