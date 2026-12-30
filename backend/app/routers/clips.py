"""Admin 4-lane MP4 clip management routes with OpenCV validation and atomic snapshot refresh."""

from __future__ import annotations

import asyncio
import os
import tempfile
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import AsyncGenerator

import cv2
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status

from backend.app.auth import require_admin
from backend.app.config import settings
from backend.app.models import User
from backend.app.schemas import (
    LaneClipsStatusResponse,
    LaneClipStatusSchema,
    LaneLiteral,
)
from ml.constants import LANES

router = APIRouter(prefix="/api/config/clips", tags=["config"])

MAX_CLIP_UPLOAD_BYTES: int = 100 * 1024 * 1024
UPLOAD_CHUNK_SIZE: int = 1024 * 1024
PREVIEW_JPEG_QUALITY: int = 88
HTTP_413_TOO_LARGE: int = status.HTTP_413_CONTENT_TOO_LARGE


def _resolve_media_dirs(request: Request) -> tuple[Path, Path]:
    """Resolve clips and snapshots directories strictly via configured app/settings paths."""
    configured_clips = getattr(request.app.state, "clips_dir", None)
    configured_snapshots = getattr(request.app.state, "snapshots_dir", None)

    clips_dir = (
        Path(configured_clips)
        if configured_clips is not None
        else settings.resolve_repo_path(settings.clips_dir)
    ).resolve()
    snapshots_dir = (
        Path(configured_snapshots)
        if configured_snapshots is not None
        else settings.resolve_repo_path(settings.snapshots_dir)
    ).resolve()
    return clips_dir, snapshots_dir


def _resolve_lane_file(base_dir: Path, lane: str, suffix: str) -> Path:
    """Validate canonical lane allowlist and guarantee target path stays inside base_dir."""
    if lane not in LANES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid lane '{lane}'. Expected one of: {', '.join(LANES)}",
        )
    target = (base_dir / f"{lane}{suffix}").resolve()
    if target.parent != base_dir:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid lane media path",
        )
    return target


def _safe_unlink(path: Path | None) -> None:
    if path is None:
        return
    try:
        path.unlink(missing_ok=True)
    except OSError:
        pass


@asynccontextmanager
async def _optional_cycle_lock(request: Request) -> AsyncGenerator[None, None]:
    lock = getattr(request.app.state, "cycle_lock", None)
    if lock is not None:
        async with lock:
            yield
    else:
        yield


def _build_clips_status(
    clips_dir: Path,
    snapshots_dir: Path,
    *,
    updated_lane: LaneLiteral | None = None,
) -> LaneClipsStatusResponse:
    statuses: dict[LaneLiteral, LaneClipStatusSchema] = {}
    for lane in LANES:
        clip_path = _resolve_lane_file(clips_dir, lane, ".mp4")
        snap_path = _resolve_lane_file(snapshots_dir, lane, ".jpg")

        present = clip_path.is_file()
        size_bytes = 0
        updated_at: datetime | None = None
        if present:
            stat = clip_path.stat()
            size_bytes = int(stat.st_size)
            updated_at = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc)

        statuses[lane] = LaneClipStatusSchema(  # type: ignore[index]
            lane=lane,  # type: ignore[arg-type]
            present=present,
            filename=f"{lane}.mp4",
            size_bytes=size_bytes,
            updated_at=updated_at,
            snapshot_present=snap_path.is_file(),
        )

    return LaneClipsStatusResponse(clips=statuses, updated_lane=updated_lane)


def _validate_and_extract_preview(
    temp_clip_path: Path,
    snapshots_dir: Path,
    lane: str,
) -> Path:
    """Decode at least 1 valid frame via OpenCV and write an atomic-ready temp JPEG preview."""
    cap = cv2.VideoCapture(str(temp_clip_path))
    try:
        if not cap.isOpened():
            raise ValueError(
                "Uploaded file could not be opened as a readable MP4 video."
            )
        ok, frame = cap.read()
    finally:
        cap.release()

    if not ok or frame is None or getattr(frame, "size", 0) == 0:
        raise ValueError(
            "Uploaded MP4 video does not contain a readable video frame."
        )

    snapshots_dir.mkdir(parents=True, exist_ok=True)
    fd, tmp_snap_str = tempfile.mkstemp(
        dir=str(snapshots_dir),
        prefix=f".{lane}_snap_",
        suffix=".jpg",
    )
    os.close(fd)
    tmp_snap_path = Path(tmp_snap_str)

    try:
        encoded = cv2.imwrite(
            str(tmp_snap_path),
            frame,
            [int(cv2.IMWRITE_JPEG_QUALITY), PREVIEW_JPEG_QUALITY],
        )
        if not encoded or not tmp_snap_path.is_file() or tmp_snap_path.stat().st_size == 0:
            raise RuntimeError("Failed to encode JPEG preview snapshot from video.")
    except Exception:
        _safe_unlink(tmp_snap_path)
        raise

    return tmp_snap_path


@router.get("", response_model=LaneClipsStatusResponse)
async def list_lane_clips(request: Request) -> LaneClipsStatusResponse:
    """Return status for all 4 canonical approach lane video clips."""
    clips_dir, snapshots_dir = _resolve_media_dirs(request)
    return _build_clips_status(clips_dir, snapshots_dir)


@router.post("/{lane}", response_model=LaneClipsStatusResponse)
async def upload_lane_clip(
    lane: LaneLiteral,
    request: Request,
    file: UploadFile = File(...),
    _admin: User = Depends(require_admin),
) -> LaneClipsStatusResponse:
    """Validate, atomically replace a lane MP4 clip, and refresh its preview JPEG snapshot."""
    clips_dir, snapshots_dir = _resolve_media_dirs(request)
    target_clip_path = _resolve_lane_file(clips_dir, lane, ".mp4")
    target_snap_path = _resolve_lane_file(snapshots_dir, lane, ".jpg")

    filename = (file.filename or "").strip()
    if not filename or Path(filename).suffix.lower() != ".mp4":
        await file.close()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .mp4 video clips are supported.",
        )

    clips_dir.mkdir(parents=True, exist_ok=True)
    snapshots_dir.mkdir(parents=True, exist_ok=True)

    tmp_clip_path: Path | None = None
    tmp_snap_path: Path | None = None

    try:
        fd, tmp_clip_str = tempfile.mkstemp(
            dir=str(clips_dir),
            prefix=f".{lane}_upload_",
            suffix=".mp4",
        )
        tmp_clip_path = Path(tmp_clip_str)

        total_bytes = 0
        with os.fdopen(fd, "wb") as out_fh:
            while True:
                chunk = await file.read(UPLOAD_CHUNK_SIZE)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > MAX_CLIP_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=HTTP_413_TOO_LARGE,
                        detail="Clip file exceeds the 100 MB upload limit.",
                    )
                out_fh.write(chunk)

        if total_bytes == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded clip file is empty.",
            )

        try:
            tmp_snap_path = await asyncio.to_thread(
                _validate_and_extract_preview,
                tmp_clip_path,
                snapshots_dir,
                lane,
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc

        async with _optional_cycle_lock(request):
            os.replace(tmp_clip_path, target_clip_path)
            tmp_clip_path = None
            os.replace(tmp_snap_path, target_snap_path)
            tmp_snap_path = None

        return _build_clips_status(
            clips_dir,
            snapshots_dir,
            updated_lane=lane,
        )
    finally:
        await file.close()
        _safe_unlink(tmp_clip_path)
        _safe_unlink(tmp_snap_path)


@router.delete("/{lane}", response_model=LaneClipsStatusResponse)
async def delete_lane_clip(
    lane: LaneLiteral,
    request: Request,
    _admin: User = Depends(require_admin),
) -> LaneClipsStatusResponse:
    """Remove a single lane's MP4 clip and stale JPEG snapshot."""
    clips_dir, snapshots_dir = _resolve_media_dirs(request)
    target_clip_path = _resolve_lane_file(clips_dir, lane, ".mp4")
    target_snap_path = _resolve_lane_file(snapshots_dir, lane, ".jpg")

    async with _optional_cycle_lock(request):
        _safe_unlink(target_clip_path)
        _safe_unlink(target_snap_path)

    return _build_clips_status(clips_dir, snapshots_dir, updated_lane=lane)


@router.delete("", response_model=LaneClipsStatusResponse)
async def clear_all_lane_clips(
    request: Request,
    _admin: User = Depends(require_admin),
) -> LaneClipsStatusResponse:
    """Remove all 4 canonical lane MP4 clips and stale JPEG snapshots, preserving volume markers."""
    clips_dir, snapshots_dir = _resolve_media_dirs(request)

    async with _optional_cycle_lock(request):
        for lane in LANES:
            _safe_unlink(_resolve_lane_file(clips_dir, lane, ".mp4"))
            _safe_unlink(_resolve_lane_file(snapshots_dir, lane, ".jpg"))

    return _build_clips_status(clips_dir, snapshots_dir)
