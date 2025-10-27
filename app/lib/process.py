import librosa
import crepe

import numpy as np
from scipy.signal import medfilt
from scipy.interpolate import interp1d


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
