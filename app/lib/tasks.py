import os
import librosa
from lib.process import (
    extract_pitch,
    remove_aggressive_spikes,
    detect_key,
    quantize_to_scale,
    detect_bpm,
    generate_audio,
    save_pitch_data,
)
from lib.drums import generate_drums
from rq import get_current_job
from config import Config

UPLOAD_DIR = Config.UPLOAD_DIR


def process_audio_job(input_path: str, params: dict | None = None):
    if params is None:
        params = {}

    job = get_current_job()
    assert job is not None, "audio processing must be executed inside an RQ worker"

    track_type = params.get('track_type', 'bass')

    if track_type == 'drums':
        return _process_drums(job, input_path, params)
    return _process_bass(job, input_path, params)


# ── Bass / melody (pitch → synth) ─────────────────────────────────────

def _process_bass(job, input_path, params):
    # ── Step 1: Extract pitch ──
    job.meta['status'] = 'processing'
    job.meta['step'] = 'extracting'
    job.save_meta()

    times, frequency, confidence, audio, sr = extract_pitch(
        input_path, quality=params.get('quality', 'fast')
    )

    # ── Step 2: Clean signal ──
    job.meta['step'] = 'cleaning'
    job.save_meta()

    cleaned = remove_aggressive_spikes(times, frequency, confidence)

    # ── Step 3: Analyse (key + BPM) ──
    job.meta['step'] = 'analyzing'
    job.save_meta()

    root, scale_name, detected_key = detect_key(cleaned, confidence)
    detected_bpm = detect_bpm(audio, sr)

    if params.get('quantize_key'):
        cleaned = quantize_to_scale(cleaned, root, scale_name)

    params['detected_bpm'] = detected_bpm

    # ── Step 4: Synthesise ──
    job.meta['step'] = 'synthesizing'
    job.save_meta()

    generate_audio(times, cleaned, confidence, job.id, UPLOAD_DIR, params)

    pitch_path = save_pitch_data(
        times, frequency, cleaned, confidence,
        detected_key, detected_bpm, job.id, UPLOAD_DIR,
    )

    out_path = os.path.join(UPLOAD_DIR, f"fluxed-{job.id}.wav")

    job.meta['step'] = 'done'
    job.meta['status'] = 'done'
    job.meta['result_path'] = out_path
    job.meta['pitch_data_path'] = pitch_path
    job.meta['detected_key'] = detected_key
    job.meta['detected_bpm'] = round(detected_bpm, 1) if detected_bpm else None
    job.save_meta()

    return True


# ── Drums (beatbox → drum hits) ───────────────────────────────────────

def _process_drums(job, input_path, params):
    job.meta['status'] = 'processing'
    job.meta['step'] = 'extracting'
    job.save_meta()

    audio, sr = librosa.load(input_path, sr=22050, mono=True)

    job.meta['step'] = 'analyzing'
    job.save_meta()

    job.meta['step'] = 'synthesizing'
    job.save_meta()

    detected_bpm, _hit_map = generate_drums(audio, sr, job.id, UPLOAD_DIR, params)

    out_path = os.path.join(UPLOAD_DIR, f"fluxed-{job.id}.wav")

    job.meta['step'] = 'done'
    job.meta['status'] = 'done'
    job.meta['result_path'] = out_path
    job.meta['detected_key'] = None
    job.meta['detected_bpm'] = round(detected_bpm, 1) if detected_bpm else None
    job.save_meta()

    return True
