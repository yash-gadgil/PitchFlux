import json
import re
import uuid
import os
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from rq import Queue
from rq.job import Job
from lib.redis_conn import redis_conn
from lib.tasks import process_audio_job
from lib.rate_limiter import limiter
from config import Config

q = Queue(Config.RQ_QUEUE_NAME, connection=redis_conn)
router = APIRouter()

UPLOAD_DIR = Config.UPLOAD_DIR
ALLOWED_EXTENSIONS = Config.ALLOWED_EXTENSIONS


def _safe_filename(filename: str) -> str:
    filename = os.path.basename(filename)
    filename = re.sub(r'[^a-zA-Z0-9._-]', '_', filename)
    return filename or 'upload'


def allowed_file(filename: str) -> bool:
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


# ── Health ────────────────────────────────────────────────────────────

@router.get("/health")
def health_check():
    try:
        redis_conn.ping()
        return {"status": "healthy", "redis": "connected", "upload_dir": UPLOAD_DIR}
    except Exception as e:
        return JSONResponse({"status": "unhealthy", "error": str(e)}, status_code=503)


# ── Upload ────────────────────────────────────────────────────────────

@router.post("/upload-audio", status_code=202)
@limiter.limit(Config.RATELIMIT_UPLOAD)
async def analyze_audio(
    request: Request,
    file: UploadFile = File(...),
    synth_mode: str = Form("classic_808"),
    track_type: str = Form("bass"),
    quality: str = Form("fast"),
    octave_shift: int = Form(1),
    attack_ms: int = Form(50),
    release_ms: int = Form(200),
    quantize_key: str = Form("false"),
    quantize_bpm: str = Form("false"),
    harmony: str = Form("false"),
):
    if not file.filename or not allowed_file(file.filename):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_EXTENSIONS)}",
        )

    params = {
        'synth_mode':   synth_mode,
        'track_type':   track_type,
        'quality':      quality,
        'octave_shift': octave_shift,
        'attack_ms':    attack_ms,
        'release_ms':   release_ms,
        'quantize_key': quantize_key == 'true',
        'quantize_bpm': quantize_bpm == 'true',
        'harmony':      harmony == 'true',
    }

    job_id = uuid.uuid4().hex
    filename = _safe_filename(file.filename)
    input_path = os.path.join(UPLOAD_DIR, f"{job_id}_input_{filename}")

    contents = await file.read()
    with open(input_path, 'wb') as f:
        f.write(contents)

    job = q.enqueue(
        process_audio_job,
        args=(input_path, params),
        meta={"input_path": input_path},
    )

    return {"job_id": job.id}


# ── Job status ────────────────────────────────────────────────────────

@router.get("/jobs/{job_id}")
def job_status(job_id: str):
    try:
        job = Job.fetch(job_id, connection=redis_conn)
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

    rq_status = job.get_status()
    if rq_status == 'queued':
        api_status = 'pending'
    elif rq_status == 'started':
        api_status = 'processing'
    elif rq_status == 'finished':
        api_status = job.meta.get('status', 'done')
    elif rq_status == 'failed':
        api_status = 'error'
    else:
        api_status = rq_status

    return {
        "status":       api_status,
        "step":         job.meta.get('step'),
        "detected_key": job.meta.get('detected_key'),
        "detected_bpm": job.meta.get('detected_bpm'),
    }


# ── Job result (audio file) ──────────────────────────────────────────

@router.get("/jobs/{job_id}/result")
def job_result(job_id: str):
    try:
        job = Job.fetch(job_id, connection=redis_conn)
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

    if job.get_status() != 'finished' and job.meta.get('status') != 'done':
        raise HTTPException(status_code=404, detail="Job not complete")

    result_path = job.meta.get('result_path')
    if not result_path or not os.path.exists(result_path):
        raise HTTPException(status_code=404, detail="Result not available")

    return FileResponse(
        result_path,
        media_type='audio/wav',
        headers={"Content-Disposition": f'inline; filename="processed_{job_id}.wav"'},
    )


# ── Pitch contour data (JSON) ────────────────────────────────────────

@router.get("/jobs/{job_id}/pitch-data")
def pitch_data(job_id: str):
    try:
        job = Job.fetch(job_id, connection=redis_conn)
    except Exception:
        raise HTTPException(status_code=404, detail="Job not found")

    pitch_path = job.meta.get('pitch_data_path')
    if not pitch_path or not os.path.exists(pitch_path):
        raise HTTPException(status_code=404, detail="Pitch data not available")

    with open(pitch_path) as f:
        data = json.load(f)

    return data
