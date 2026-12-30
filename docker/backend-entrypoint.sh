#!/usr/bin/env bash
set -euo pipefail
shopt -s nullglob

ZONES_PATH="${ZONES_CONFIG_PATH:-/data/ml/zones.json}"
CLIPS_PATH="${CLIPS_DIR:-/data/ml/clips}"
SNAP_DIR="${SNAPSHOTS_DIR:-/data/ml/snapshots}"
WEIGHTS_PATH="${YOLO_WEIGHTS_PATH:-/data/weights/yolo26n.pt}"
YOLO_CFG_DIR="${YOLO_CONFIG_DIR:-/data/weights/ultralytics}"

mkdir -p \
  "$(dirname "$ZONES_PATH")" \
  "$CLIPS_PATH" \
  "$SNAP_DIR" \
  "$(dirname "$WEIGHTS_PATH")" \
  "$YOLO_CFG_DIR"

# Seed default waiting-zone polygons into the persistent volume on first boot only
if [ ! -f "$ZONES_PATH" ] && [ -f /app/ml/config/zones.json ]; then
  echo "[entrypoint] Seeding default zones.json -> $ZONES_PATH"
  cp /app/ml/config/zones.json "$ZONES_PATH"
fi

# Seed bundled lane clips into the persistent volume on first volume initialization only.
# Deliberately cleared clips must never resurrect on subsequent container restarts.
if [ ! -f "$CLIPS_PATH/.initialized" ]; then
  if [ -d /app/ml/clips ]; then
    for clip in /app/ml/clips/*.mp4; do
      [ -e "$clip" ] || continue
      target="$CLIPS_PATH/$(basename "$clip")"
      if [ ! -e "$target" ]; then
        echo "[entrypoint] Seeding initial lane clip -> $target"
        cp "$clip" "$target"
      fi
    done
  fi
  touch "$CLIPS_PATH/.initialized"
fi

# Seed bundled initial snapshots on first volume initialization only without overwriting existing files
if [ ! -f "$SNAP_DIR/.initialized" ]; then
  if [ -d /app/ml/snapshots ]; then
    for img in /app/ml/snapshots/*.jpg; do
      [ -e "$img" ] || continue
      target="$SNAP_DIR/$(basename "$img")"
      if [ ! -e "$target" ]; then
        cp "$img" "$target"
      fi
    done
  fi
  touch "$SNAP_DIR/.initialized"
fi

# Seed bundled YOLO weights into the persistent volume if present in the image and missing in volume
if [ ! -f "$WEIGHTS_PATH" ] && [ -f /app/ml/weights/yolo26n.pt ]; then
  echo "[entrypoint] Seeding bundled YOLO weights -> $WEIGHTS_PATH"
  cp /app/ml/weights/yolo26n.pt "$WEIGHTS_PATH"
fi

echo "[entrypoint] Applying Alembic database migrations..."
alembic -c /app/backend/alembic.ini upgrade head

echo "[entrypoint] Running idempotent default seeder..."
python -m backend.app.seed

echo "[entrypoint] Starting GreenWave AI backend on 0.0.0.0:8000..."
exec uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
