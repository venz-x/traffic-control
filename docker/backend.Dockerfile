FROM python:3.12-slim

ARG TARGETARCH

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Minimal OS runtime libraries required by OpenCV and video decoding
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /app/requirements.txt

# Install CPU-only PyTorch before requirements.txt:
# - amd64 pulls from PyTorch's CPU wheel index to avoid multi-GB CUDA dependencies
# - arm64 (e.g. Apple Silicon) uses standard PyPI wheels (CPU-only on Linux aarch64)
RUN ARCH="${TARGETARCH:-$(dpkg --print-architecture)}" \
    && if [ "$ARCH" = "amd64" ]; then \
         pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch torchvision; \
       else \
         pip install --no-cache-dir torch torchvision; \
       fi \
    && pip install --no-cache-dir -r /app/requirements.txt

COPY backend /app/backend
COPY ml /app/ml
COPY docker/backend-entrypoint.sh /usr/local/bin/backend-entrypoint.sh

RUN sed -i 's/\r$//' /usr/local/bin/backend-entrypoint.sh \
    && chmod +x /usr/local/bin/backend-entrypoint.sh

EXPOSE 8000

ENTRYPOINT ["/usr/local/bin/backend-entrypoint.sh"]
