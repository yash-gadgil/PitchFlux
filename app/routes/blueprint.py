from flask import Blueprint, request, jsonify, send_file
import uuid
import os
from werkzeug.utils import secure_filename
from rq import Queue
from rq.job import Job
from lib.redis_conn import redis_conn
from lib.tasks import process_audio_job
from lib.rate_limiter import limiter
from config import Config

q = Queue(Config.RQ_QUEUE_NAME, connection=redis_conn)
bp = Blueprint("api", __name__)

UPLOAD_DIR = Config.UPLOAD_DIR
ALLOWED_EXTENSIONS = Config.ALLOWED_EXTENSIONS

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@bp.get("/health")
@limiter.exempt
def health_check():
    try:
        redis_conn.ping()
        return jsonify({
            "status": "healthy",
            "redis": "connected",
            "upload_dir": UPLOAD_DIR
        }), 200
    except Exception as e:
        return jsonify({
            "status": "unhealthy",
            "error": str(e)
        }), 503


@bp.post("/upload-audio")
@limiter.limit(Config.RATELIMIT_UPLOAD)
def analyze_audio():
    f = request.files.get("file")
    if not f:
        return jsonify({"error": "no file"}), 400
    
    if not f.filename or not allowed_file(f.filename):
        return jsonify({
            "error": f"Invalid file type. Allowed types: {', '.join(ALLOWED_EXTENSIONS)}"
        }), 400
    
    job_id = uuid.uuid4().hex
    
    filename = secure_filename(f.filename or f"upload-{job_id}.webm")
    input_path = os.path.join(UPLOAD_DIR, f"{job_id}_input_{filename}")

    f.save(input_path)
    job = q.enqueue(process_audio_job, args=(input_path,), meta={"input_path": input_path})

    return jsonify({"job_id": job.id}), 202


@bp.get("/jobs/<job_id>")
@limiter.exempt
def job_status(job_id):
    try:
        job = Job.fetch(job_id, connection=redis_conn)
    except Exception:
        return jsonify({"error": "Job not found"}), 404

    status = job.get_status()
    if status == 'queued':
        api_status = 'pending'
    elif status == 'started':
        api_status = 'processing'
    elif status == 'finished':
        api_status = job.meta.get('status', 'done')
    elif status == 'failed':
        api_status = 'error'
    else:
        api_status = status

    return jsonify({"status": api_status})


@bp.get("/jobs/<job_id>/result")
@limiter.exempt
def job_result(job_id):
    try:
        job = Job.fetch(job_id, connection=redis_conn)
    except Exception:
        return jsonify({"error": "Job not found"}), 404

    if job.get_status() != 'finished' and job.meta.get('status') != 'done':
        return jsonify({"error": "Job not complete"}), 404

    result_path = job.meta.get('result_path')
    if not result_path or not os.path.exists(result_path):
        return jsonify({"error": "Result not available"}), 404

    return send_file(result_path, mimetype='audio/wav', as_attachment=False, download_name=f'processed_{job_id}.wav')
