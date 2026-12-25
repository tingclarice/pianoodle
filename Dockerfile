# Python 3.10 on Linux lets basic-pitch use lightweight tflite-runtime (~2 MB)
# instead of full TensorFlow (~500 MB+), so it fits in Render's free 512 MB tier.
FROM python:3.10-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir \
        "fastapi>=0.115.0" \
        "uvicorn[standard]>=0.30.0" \
        "python-multipart>=0.0.9" \
        "numpy>=1.24.0,<2.0.0" \
        "setuptools<81" \
        "basic-pitch==0.4.0"

COPY backend/ backend/

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
