FROM python:3.11-slim

RUN apt-get update && apt-get install -y ffmpeg libsndfile1 build-essential

WORKDIR /app
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY . /app
ENV UPLOAD_DIR=/data/uploads
RUN mkdir -p $UPLOAD_DIR && chmod 755 $UPLOAD_DIR
CMD ["sh", "-c", "mkdir -p \"$UPLOAD_DIR\" && chmod 755 \"$UPLOAD_DIR\" && exec uvicorn app:app --host 0.0.0.0 --port 5000 --workers 4"]