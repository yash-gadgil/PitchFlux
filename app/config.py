
import os


class Config:
    
    SECRET_KEY = os.getenv('SECRET_KEY')
    MAX_CONTENT_LENGTH = int(os.getenv('MAX_CONTENT_LENGTH', 25 * 1024 * 1024))  # 25mb
    
    FRONTEND_ORIGINS = os.getenv('FRONTEND_ORIGINS', 'http://localhost:5173')
    
    REDIS_HOST = os.getenv('REDIS_HOST', 'redis')
    REDIS_PORT = int(os.getenv('REDIS_PORT', 6379))
    REDIS_URL = os.getenv('REDIS_URL', f'redis://{REDIS_HOST}:{REDIS_PORT}/0')
    
    UPLOAD_DIR = os.getenv('UPLOAD_DIR', '/tmp/pitchflux_uploads')
    
    RATELIMIT_STORAGE_URL = os.getenv('RATELIMIT_STORAGE_URL', REDIS_URL)
    RATELIMIT_DEFAULT = os.getenv('RATELIMIT_DEFAULT', '200 per day, 50 per hour')
    RATELIMIT_UPLOAD = os.getenv('RATELIMIT_UPLOAD', '10 per minute')
    
    ALLOWED_EXTENSIONS = {'wav', 'mp3', 'webm', 'ogg', 'm4a', 'flac'}
    
    RQ_QUEUE_NAME = os.getenv('RQ_QUEUE_NAME', 'audio')

    DEBUG = os.getenv('DEBUG', 'false').lower() in ('true', '1', 'yes')
    
    def __init__(self) -> None:
        if not self.DEBUG and not self.SECRET_KEY:
            raise ValueError("SECRET_KEY must be set in production")
        
        if not self.DEBUG and self.FRONTEND_ORIGINS == 'http://localhost:5173':
            raise ValueError("FRONTEND_ORIGINS must be set in production")
        
        os.makedirs(self.UPLOAD_DIR, exist_ok=True)

