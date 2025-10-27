import librosa
import crepe


def extract_pitch(path: str):
    audio, sr = librosa.load(path, sr=25000, mono=True)

    time, frequency, confidence, _ = crepe.predict(audio, sr, viterbi=True)

    return time, frequency, confidence
