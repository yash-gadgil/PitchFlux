from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from lib.rate_limiter import limiter
from routes.blueprint import router
from config import Config

config = Config()
origins = [o.strip() for o in config.FRONTEND_ORIGINS.split(',') if o.strip()]

app = FastAPI()

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_headers=["Content-Type", "Authorization", "X-Requested-With"],
    allow_methods=["GET", "POST", "OPTIONS"],
)

app.include_router(router)
