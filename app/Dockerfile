FROM python:3.11-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

RUN apt-get update && apt-get install -y ffmpeg libsndfile1 build-essential && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pyproject.toml .
RUN uv sync

COPY . .

ENV PATH="/app/.venv/bin:$PATH"
ENV UPLOAD_DIR=/data/uploads
RUN mkdir -p $UPLOAD_DIR && chmod 755 $UPLOAD_DIR

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "5000", "--workers", "4"]
