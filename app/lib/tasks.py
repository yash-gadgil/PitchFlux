import os
from lib.process import extract_pitch, remove_aggressive_spikes, generate_audio
from rq import get_current_job
from config import Config

UPLOAD_DIR = Config.UPLOAD_DIR

def process_audio_job(input_path: str):
    job = get_current_job()
    assert job is not None, "audio processing must be executed inside an RQ worker"

    job.meta['status'] = 'processing'
    job.save_meta()

    times, frequency, confidence = extract_pitch(input_path)
    cleaned = remove_aggressive_spikes(times, frequency, confidence)

    generate_audio(times, cleaned, confidence, job.id, UPLOAD_DIR)

    out_path = os.path.join(UPLOAD_DIR, f"fluxed-{job.id}.wav")

    job.meta['status'] = 'done'
    job.meta['result_path'] = out_path
    job.save_meta()
    return True