"""Isolated integration tests for Admin 4-Lane Clip Manager REST endpoints."""

from __future__ import annotations

import asyncio
from collections.abc import Generator
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from backend.app.config import REPO_ROOT, settings
from backend.app.main import create_app
from backend.app.routers import clips as clips_router
from ml.constants import LANES


def _create_sample_mp4(path: Path, *, bgr_color: tuple[int, int, int] = (40, 180, 90)) -> bytes:
    """Generate a tiny valid MP4 video file using OpenCV mp4v codec and return its bytes."""
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(path), fourcc, 10.0, (160, 120))
    assert writer.isOpened(), "OpenCV VideoWriter failed to initialize mp4v encoder"
    try:
        frame = np.full((120, 160, 3), bgr_color, dtype=np.uint8)
        for _ in range(5):
            writer.write(frame)
    finally:
        writer.release()

    data = path.read_bytes()
    assert len(data) > 0
    return data


def _login_headers(client: TestClient, username: str, password: str) -> dict[str, str]:
    resp = client.post(
        "/api/auth/login",
        data={"username": username, "password": password},
    )
    assert resp.status_code == 200, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


@pytest.fixture
def clips_client(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> Generator[tuple[TestClient, Path, Path, Path], None, None]:
    """Provide an isolated TestClient with CLIPS_DIR and SNAPSHOTS_DIR monkeypatched into tmp_path."""
    clips_dir = tmp_path / "clips"
    snapshots_dir = tmp_path / "snapshots"
    source_dir = tmp_path / "fixtures"
    clips_dir.mkdir(parents=True, exist_ok=True)
    snapshots_dir.mkdir(parents=True, exist_ok=True)
    source_dir.mkdir(parents=True, exist_ok=True)

    # Hard containment guarantee: never touch real repository ml/clips or ml/snapshots
    assert clips_dir.resolve() != (REPO_ROOT / "ml" / "clips").resolve()
    assert snapshots_dir.resolve() != (REPO_ROOT / "ml" / "snapshots").resolve()

    monkeypatch.setattr(settings, "clips_dir", str(clips_dir))
    monkeypatch.setattr(settings, "snapshots_dir", str(snapshots_dir))

    test_engine = create_async_engine(settings.database_url, poolclass=NullPool)
    test_session_factory = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )

    application = create_app(
        detector_override=None,
        load_detector_on_startup=False,
        session_factory=test_session_factory,
        seed_on_startup=True,
    )

    try:
        with TestClient(application) as client:
            assert Path(application.state.clips_dir).resolve() == clips_dir.resolve()
            assert Path(application.state.snapshots_dir).resolve() == snapshots_dir.resolve()
            yield client, clips_dir, snapshots_dir, source_dir
    finally:
        asyncio.run(test_engine.dispose())


def test_list_lane_clips_returns_all_canonical_lanes(
    clips_client: tuple[TestClient, Path, Path, Path],
) -> None:
    client, clips_dir, snapshots_dir, _ = clips_client

    empty_resp = client.get("/api/config/clips")
    assert empty_resp.status_code == 200
    body = empty_resp.json()
    assert set(body["clips"].keys()) == set(LANES)
    assert body["updated_lane"] is None
    for lane in LANES:
        entry = body["clips"][lane]
        assert entry["lane"] == lane
        assert entry["present"] is False
        assert entry["filename"] == f"{lane}.mp4"
        assert entry["size_bytes"] == 0
        assert entry["updated_at"] is None
        assert entry["snapshot_present"] is False

    # Populate one clip and verify accurate size/presence metadata
    north_bytes = _create_sample_mp4(clips_dir / "north.mp4")
    (snapshots_dir / "north.jpg").write_bytes(b"fake-jpg-placeholder")

    populated_resp = client.get("/api/config/clips")
    assert populated_resp.status_code == 200
    north_entry = populated_resp.json()["clips"]["north"]
    assert north_entry["present"] is True
    assert north_entry["size_bytes"] == len(north_bytes)
    assert north_entry["updated_at"] is not None
    assert north_entry["snapshot_present"] is True
    assert populated_resp.json()["clips"]["south"]["present"] is False


def test_admin_upload_valid_mp4_writes_clip_and_extracts_snapshot(
    clips_client: tuple[TestClient, Path, Path, Path],
) -> None:
    client, clips_dir, snapshots_dir, source_dir = clips_client
    admin_headers = _login_headers(client, "admin", "admin123")
    sample_mp4 = _create_sample_mp4(source_dir / "sample_north.mp4")

    resp = client.post(
        "/api/config/clips/north",
        headers=admin_headers,
        files={"file": ("camera_north.MP4", sample_mp4, "video/mp4")},
    )
    assert resp.status_code == 200, resp.text
    payload = resp.json()
    assert payload["updated_lane"] == "north"
    assert payload["clips"]["north"]["present"] is True
    assert payload["clips"]["north"]["filename"] == "north.mp4"
    assert payload["clips"]["north"]["size_bytes"] == len(sample_mp4)
    assert payload["clips"]["north"]["snapshot_present"] is True

    clip_path = clips_dir / "north.mp4"
    snap_path = snapshots_dir / "north.jpg"
    assert clip_path.is_file()
    assert clip_path.read_bytes() == sample_mp4
    assert snap_path.is_file()

    decoded = cv2.imread(str(snap_path))
    assert decoded is not None
    assert decoded.shape[:2] == (120, 160)

    # Snapshot route immediately serves the newly extracted JPEG
    snap_resp = client.get("/api/snapshots/north")
    assert snap_resp.status_code == 200
    assert snap_resp.headers["content-type"] == "image/jpeg"
    assert len(snap_resp.content) > 0


def test_upload_corrupt_mp4_returns_400_and_preserves_existing_valid_clip(
    clips_client: tuple[TestClient, Path, Path, Path],
) -> None:
    client, clips_dir, snapshots_dir, source_dir = clips_client
    admin_headers = _login_headers(client, "admin", "admin123")
    valid_mp4 = _create_sample_mp4(source_dir / "valid_north.mp4")

    first = client.post(
        "/api/config/clips/north",
        headers=admin_headers,
        files={"file": ("north.mp4", valid_mp4, "video/mp4")},
    )
    assert first.status_code == 200
    original_snap_bytes = (snapshots_dir / "north.jpg").read_bytes()

    corrupt = client.post(
        "/api/config/clips/north",
        headers=admin_headers,
        files={"file": ("corrupt.mp4", b"not-a-real-mp4-stream-0123456789", "video/mp4")},
    )
    assert corrupt.status_code == 400
    assert "readable" in corrupt.json()["detail"].lower()

    # Existing valid clip and snapshot remain untouched, with zero leftover temp files
    assert (clips_dir / "north.mp4").read_bytes() == valid_mp4
    assert (snapshots_dir / "north.jpg").read_bytes() == original_snap_bytes
    assert [p.name for p in clips_dir.iterdir()] == ["north.mp4"]
    assert [p.name for p in snapshots_dir.iterdir()] == ["north.jpg"]


def test_upload_non_mp4_extension_and_invalid_lane_rejected(
    clips_client: tuple[TestClient, Path, Path, Path],
) -> None:
    client, _, _, source_dir = clips_client
    admin_headers = _login_headers(client, "admin", "admin123")
    sample_mp4 = _create_sample_mp4(source_dir / "sample.mp4")

    bad_ext = client.post(
        "/api/config/clips/north",
        headers=admin_headers,
        files={"file": ("clip.avi", sample_mp4, "video/x-msvideo")},
    )
    assert bad_ext.status_code == 400
    assert ".mp4" in bad_ext.json()["detail"].lower()

    bad_lane_upload = client.post(
        "/api/config/clips/diagonal",
        headers=admin_headers,
        files={"file": ("diagonal.mp4", sample_mp4, "video/mp4")},
    )
    assert bad_lane_upload.status_code in (400, 422)

    bad_lane_delete = client.delete(
        "/api/config/clips/diagonal",
        headers=admin_headers,
    )
    assert bad_lane_delete.status_code in (400, 422)


def test_clip_mutations_enforce_admin_role_security(
    clips_client: tuple[TestClient, Path, Path, Path],
) -> None:
    client, _, _, source_dir = clips_client
    sample_mp4 = _create_sample_mp4(source_dir / "auth_check.mp4")

    # Unauthenticated -> 401
    assert (
        client.post(
            "/api/config/clips/north",
            files={"file": ("north.mp4", sample_mp4, "video/mp4")},
        ).status_code
        == 401
    )
    assert client.delete("/api/config/clips/north").status_code == 401
    assert client.delete("/api/config/clips").status_code == 401

    # Officer -> 403
    officer_headers = _login_headers(client, "officer", "officer123")
    assert (
        client.post(
            "/api/config/clips/north",
            headers=officer_headers,
            files={"file": ("north.mp4", sample_mp4, "video/mp4")},
        ).status_code
        == 403
    )
    assert (
        client.delete("/api/config/clips/north", headers=officer_headers).status_code
        == 403
    )
    assert (
        client.delete("/api/config/clips", headers=officer_headers).status_code == 403
    )


def test_delete_single_lane_clip_and_clear_all_preserve_sentinel(
    clips_client: tuple[TestClient, Path, Path, Path],
) -> None:
    client, clips_dir, snapshots_dir, source_dir = clips_client
    admin_headers = _login_headers(client, "admin", "admin123")
    sentinel = clips_dir / ".initialized"
    sentinel.write_text("", encoding="utf-8")

    sample_mp4 = _create_sample_mp4(source_dir / "lane_seed.mp4")
    for lane in LANES:
        up = client.post(
            f"/api/config/clips/{lane}",
            headers=admin_headers,
            files={"file": (f"{lane}.mp4", sample_mp4, "video/mp4")},
        )
        assert up.status_code == 200

    # Single lane delete removes north.mp4 and north.jpg without affecting other lanes
    del_north = client.delete("/api/config/clips/north", headers=admin_headers)
    assert del_north.status_code == 200
    body_after_north = del_north.json()
    assert body_after_north["updated_lane"] == "north"
    assert body_after_north["clips"]["north"]["present"] is False
    assert body_after_north["clips"]["north"]["snapshot_present"] is False
    assert not (clips_dir / "north.mp4").exists()
    assert not (snapshots_dir / "north.jpg").exists()
    for other_lane in ("south", "east", "west"):
        assert body_after_north["clips"][other_lane]["present"] is True
        assert (clips_dir / f"{other_lane}.mp4").is_file()
        assert (snapshots_dir / f"{other_lane}.jpg").is_file()

    # Clear all removes all 4 lane clips & snapshots while preserving .initialized
    clear_all = client.delete("/api/config/clips", headers=admin_headers)
    assert clear_all.status_code == 200
    cleared_body = clear_all.json()
    assert cleared_body["updated_lane"] is None
    for lane in LANES:
        assert cleared_body["clips"][lane]["present"] is False
        assert cleared_body["clips"][lane]["snapshot_present"] is False
        assert not (clips_dir / f"{lane}.mp4").exists()
        assert not (snapshots_dir / f"{lane}.jpg").exists()
    assert sentinel.is_file()


def test_upload_exceeding_size_cap_returns_413_and_cleans_up_temp_file(
    clips_client: tuple[TestClient, Path, Path, Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, clips_dir, _, _ = clips_client
    admin_headers = _login_headers(client, "admin", "admin123")
    monkeypatch.setattr(clips_router, "MAX_CLIP_UPLOAD_BYTES", 512)

    resp = client.post(
        "/api/config/clips/east",
        headers=admin_headers,
        files={"file": ("huge.mp4", b"x" * 1024, "video/mp4")},
    )
    assert resp.status_code == 413
    assert list(clips_dir.iterdir()) == []
