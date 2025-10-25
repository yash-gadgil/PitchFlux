from flask import Blueprint, jsonify
from lib.redis_conn import redis_conn
from lib.rate_limiter import limiter
from config import Config

bp = Blueprint("api", __name__)

UPLOAD_DIR = Config.UPLOAD_DIR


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
