"""Integration tests for FastAPI REST endpoints, RBAC, snapshots, and WebSockets."""

from __future__ import annotations

import asyncio
import copy
import json
from collections.abc import Generator, Sequence
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from backend.app.config import settings
from backend.app.main import create_app
from backend.app.models import CycleLog, JunctionConfig, OverrideLog
from backend.app.seed import DEFAULT_JUNCTION_ID
from ml.config_loader import load_timing_config, load_zones_config
from ml.constants import LANES


class _StubApiDetector:
    """Fast deterministic stub detector reproducing Section 6 counts and writing tiny JPEGs."""

    _LANE_COUNTS: dict[str, dict[str, int]] = {
        "north": {"bicycle": 0, "car": 18, "motorcycle": 10, "bus": 4, "truck": 0},
        "south": {"bicycle": 0, "car": 10, "motorcycle": 6, "bus": 1, "truck": 1},
        "east": {"bicycle": 0, "car": 24, "motorcycle": 12, "bus": 2, "truck": 2},
        "west": {"bicycle": 0, "car": 4, "motorcycle": 4, "bus": 0, "truck": 0},
    }
    _LANE_CONFS: dict[str, float] = {
        "north": 0.84,
        "south": 0.78,
        "east": 0.82,
        "west": 0.80,
    }

    def count_video_window(
        self,
        source_path: str | Path,
        normalized_polygon: Sequence[Sequence[float]],
        sample_fps: float = 2.0,
        window_seconds: float = 5.0,
        conf: float | None = None,
        save_path: str | Path | None = None,
    ) -> dict[str, Any]:
        lane = Path(source_path).stem
        counts = dict(self._LANE_COUNTS[lane])
        if save_path is not None:
            out = Path(save_path)
            out.parent.mkdir(parents=True, exist_ok=True)
            img = np.zeros((120, 160, 3), dtype=np.uint8)
            assert cv2.imwrite(str(out), img)
        return {
            "vehicle_counts": counts,
            "avg_confidence": self._LANE_CONFS[lane],
            "total_vehicles": sum(counts.values()),
            "frames_sampled": 5,
            "snapshot_path": str(save_path) if save_path is not None else None,
        }


def _login_headers(client: TestClient, username: str, password: str) -> dict[str, str]:
    resp = client.post(
        "/api/auth/login",
        data={"username": username, "password": password},
    )
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def api_client(tmp_path: Path) -> Generator[tuple[TestClient, Path], None, None]:
    """Provide an isolated TestClient backed by NullPool and tmp_path file outputs."""
    test_engine = create_async_engine(settings.database_url, poolclass=NullPool)
    test_session_factory = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )

    async def _capture_baseline() -> dict[str, Any]:
        async with test_session_factory() as db:
            max_cycle_id = (await db.scalar(select(func.max(CycleLog.id)))) or 0
            max_override_id = (await db.scalar(select(func.max(OverrideLog.id)))) or 0
            cfg = await db.scalar(
                select(JunctionConfig).where(
                    JunctionConfig.junction_id == DEFAULT_JUNCTION_ID
                )
            )
            return {
                "max_cycle_id": max_cycle_id,
                "max_override_id": max_override_id,
                "zones_json": copy.deepcopy(cfg.zones_json) if cfg else None,
                "timing_config_json": (
                    copy.deepcopy(cfg.timing_config_json) if cfg else None
                ),
            }

    async def _restore_baseline(baseline: dict[str, Any]) -> None:
        async with test_session_factory() as db:
            await db.execute(
                delete(CycleLog).where(CycleLog.id > baseline["max_cycle_id"])
            )
            await db.execute(
                delete(OverrideLog).where(OverrideLog.id > baseline["max_override_id"])
            )
            cfg = await db.scalar(
                select(JunctionConfig).where(
                    JunctionConfig.junction_id == DEFAULT_JUNCTION_ID
                )
            )
            if cfg is not None and baseline["zones_json"] is not None:
                cfg.zones_json = baseline["zones_json"]
                cfg.timing_config_json = baseline["timing_config_json"]
            await db.commit()
        await test_engine.dispose()

    baseline = asyncio.run(_capture_baseline())
    zones_tmp_path = tmp_path / "zones.json"
    zones_tmp_path.write_text(
        json.dumps(load_zones_config(), indent=4),
        encoding="utf-8",
    )

    application = create_app(
        detector_override=_StubApiDetector(),
        load_detector_on_startup=False,
        session_factory=test_session_factory,
        clips_dir=tmp_path / "clips",
        snapshots_dir=tmp_path / "snapshots",
        timing_config_path=settings.resolve_repo_path(settings.timing_config_path),
        zones_config_path=zones_tmp_path,
        seed_on_startup=True,
    )

    try:
        with TestClient(application) as client:
            yield client, tmp_path
    finally:
        asyncio.run(_restore_baseline(baseline))


def test_health_endpoint(api_client: tuple[TestClient, Path]) -> None:
    client, _ = api_client
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {
        "status": "ok",
        "database": "ok",
        "detector_loaded": True,
    }


def test_auth_login_and_me(api_client: tuple[TestClient, Path]) -> None:
    client, _ = api_client

    bad = client.post(
        "/api/auth/login",
        data={"username": "admin", "password": "wrong-password"},
    )
    assert bad.status_code == 401

    for username, password, expected_role in (
        ("admin", "admin123", "admin"),
        ("officer", "officer123", "officer"),
    ):
        resp = client.post(
            "/api/auth/login",
            data={"username": username, "password": password},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["token_type"] == "bearer"
        assert body["access_token"]
        assert body["user"]["username"] == username
        assert body["user"]["role"] == expected_role

        me = client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {body['access_token']}"},
        )
        assert me.status_code == 200
        assert me.json()["username"] == username
        assert me.json()["role"] == expected_role


def test_auth_and_role_enforcement(api_client: tuple[TestClient, Path]) -> None:
    client, _ = api_client
    sample_zone = {"points": [[0.2, 0.3], [0.8, 0.3], [0.9, 0.9], [0.1, 0.9]]}
    sample_timing = load_timing_config()

    # Unauthenticated -> 401
    assert client.get("/api/auth/me").status_code == 401
    assert client.post("/api/cycle/run").status_code == 401
    assert (
        client.post(
            "/api/override",
            json={"lane": "north", "reason": "VIP convoy"},
        ).status_code
        == 401
    )
    assert client.delete("/api/override").status_code == 401
    assert client.put("/api/zones/north", json=sample_zone).status_code == 401
    assert client.put("/api/config/timing", json=sample_timing).status_code == 401

    # Officer calling admin-only config routes -> 403
    officer_headers = _login_headers(client, "officer", "officer123")
    assert (
        client.put(
            "/api/zones/north",
            json=sample_zone,
            headers=officer_headers,
        ).status_code
        == 403
    )
    assert (
        client.put(
            "/api/config/timing",
            json=sample_timing,
            headers=officer_headers,
        ).status_code
        == 403
    )


def test_cycle_run_latest_and_history(api_client: tuple[TestClient, Path]) -> None:
    client, _ = api_client
    officer_headers = _login_headers(client, "officer", "officer123")

    run_resp = client.post("/api/cycle/run", headers=officer_headers)
    assert run_resp.status_code == 200
    payload = run_resp.json()

    assert set(payload.keys()) == {
        "junction_id",
        "cycle_id",
        "cycle_seconds",
        "yellow_s",
        "all_red_s",
        "priority_order",
        "lanes",
        "data_quality",
    }
    assert payload["priority_order"] == ["east", "north", "south", "west"]
    assert payload["lanes"]["east"]["green_s"] == 115
    assert payload["lanes"]["north"]["green_s"] == 93
    assert payload["lanes"]["south"]["green_s"] == 52
    assert payload["lanes"]["west"]["green_s"] == 16
    assert (
        sum(payload["lanes"][lane]["phase_total_s"] for lane in LANES)
        == payload["cycle_seconds"]
    )
    assert payload["data_quality"]["avg_detection_confidence"] == 0.81
    assert payload["data_quality"]["fallback_mode"] is False

    latest = client.get("/api/cycle/latest")
    assert latest.status_code == 200
    assert latest.json()["cycle"] == payload

    history = client.get("/api/cycle/history?limit=5")
    assert history.status_code == 200
    items = history.json()
    assert len(items) >= 1
    assert items[0]["cycle_id"] == payload["cycle_id"]
    assert items[0]["payload"] == payload


def test_snapshots_endpoint(api_client: tuple[TestClient, Path]) -> None:
    client, tmp_path = api_client

    # Missing snapshot -> 404
    missing = client.get("/api/snapshots/north")
    assert missing.status_code == 404

    # Invalid lane -> 422
    invalid = client.get("/api/snapshots/diagonal")
    assert invalid.status_code == 422

    # Generate snapshots via cycle run
    officer_headers = _login_headers(client, "officer", "officer123")
    assert client.post("/api/cycle/run", headers=officer_headers).status_code == 200

    snap_resp = client.get("/api/snapshots/north")
    assert snap_resp.status_code == 200
    assert snap_resp.headers["content-type"] == "image/jpeg"
    assert snap_resp.headers["cache-control"] == "no-store"
    assert len(snap_resp.content) > 0
    assert (tmp_path / "snapshots" / "north.jpg").is_file()


def test_override_lifecycle_and_audit_log(api_client: tuple[TestClient, Path]) -> None:
    client, _ = api_client
    officer_headers = _login_headers(client, "officer", "officer123")

    # Activate first override on north
    ov1 = client.post(
        "/api/override",
        json={"lane": "north", "reason": "Ambulance corridor"},
        headers=officer_headers,
    )
    assert ov1.status_code == 201
    ov1_data = ov1.json()
    assert ov1_data["lane"] == "north"
    assert ov1_data["active"] is True
    assert ov1_data["ended_at"] is None
    assert ov1_data["username"] == "officer"

    active = client.get("/api/override")
    assert active.status_code == 200
    assert active.json()["id"] == ov1_data["id"]

    # Activate second override on east -> auto-closes north
    ov2 = client.post(
        "/api/override",
        json={"lane": "east", "reason": "Fire truck clearance"},
        headers=officer_headers,
    )
    assert ov2.status_code == 201
    ov2_data = ov2.json()
    assert ov2_data["lane"] == "east"
    assert ov2_data["active"] is True

    active_after = client.get("/api/override").json()
    assert active_after["id"] == ov2_data["id"]

    # Verify latest cycle endpoint reflects active override
    latest = client.get("/api/cycle/latest").json()
    assert latest["active_override"]["id"] == ov2_data["id"]

    # Clear active override
    cleared = client.delete("/api/override", headers=officer_headers)
    assert cleared.status_code == 200
    assert cleared.json()["cleared"] is True
    assert cleared.json()["override"]["active"] is False
    assert cleared.json()["override"]["ended_at"] is not None
    assert client.get("/api/override").json() is None

    # Check audit log shows both overrides closed with ended_at
    history = client.get("/api/override/history?limit=10").json()
    by_id = {item["id"]: item for item in history}
    assert by_id[ov1_data["id"]]["active"] is False
    assert by_id[ov1_data["id"]]["ended_at"] is not None
    assert by_id[ov2_data["id"]]["active"] is False
    assert by_id[ov2_data["id"]]["ended_at"] is not None


def test_config_and_zone_endpoints(api_client: tuple[TestClient, Path]) -> None:
    client, tmp_path = api_client
    admin_headers = _login_headers(client, "admin", "admin123")

    cfg_resp = client.get("/api/config")
    assert cfg_resp.status_code == 200
    assert cfg_resp.json()["junction_id"] == DEFAULT_JUNCTION_ID

    # Valid zone update writes DB and tmp_path/zones.json (not real ml/config/zones.json)
    new_north_zone = [[0.15, 0.25], [0.85, 0.25], [0.95, 0.9], [0.05, 0.9]]
    zone_resp = client.put(
        "/api/zones/north",
        json={"points": new_north_zone},
        headers=admin_headers,
    )
    assert zone_resp.status_code == 200
    assert zone_resp.json()["zones_json"]["north"] == new_north_zone

    synced_file = json.loads((tmp_path / "zones.json").read_text(encoding="utf-8"))
    assert synced_file["north"] == new_north_zone

    # Out-of-range polygon -> 422
    bad_zone = client.put(
        "/api/zones/north",
        json={"points": [[1.5, 0.2], [0.8, 0.2], [0.9, 0.9]]},
        headers=admin_headers,
    )
    assert bad_zone.status_code == 422

    # Valid timing update
    new_timing = copy.deepcopy(load_timing_config())
    new_timing["cycle_seconds"] = 240
    timing_resp = client.put(
        "/api/config/timing",
        json=new_timing,
        headers=admin_headers,
    )
    assert timing_resp.status_code == 200
    assert timing_resp.json()["timing_config_json"]["cycle_seconds"] == 240

    # Impossible timing bounds (4 * 15 = 60 > G_total = 60 - 24 = 36) -> 422
    impossible_timing = copy.deepcopy(new_timing)
    impossible_timing["cycle_seconds"] = 60
    bad_timing = client.put(
        "/api/config/timing",
        json=impossible_timing,
        headers=admin_headers,
    )
    assert bad_timing.status_code == 422


def test_websocket_initial_state_and_live_broadcasts(
    api_client: tuple[TestClient, Path],
) -> None:
    client, _ = api_client
    officer_headers = _login_headers(client, "officer", "officer123")

    with client.websocket_connect("/ws/cycles") as ws:
        initial = ws.receive_json()
        assert initial["type"] == "initial_state"
        assert set(initial["data"].keys()) == {"cycle", "active_override", "config"}
        assert initial["data"]["config"]["junction_id"] == DEFAULT_JUNCTION_ID

        ov_resp = client.post(
            "/api/override",
            json={"lane": "south", "reason": "Live WS test"},
            headers=officer_headers,
        )
        assert ov_resp.status_code == 201
        ov_event = ws.receive_json()
        assert ov_event["type"] == "override_updated"
        assert ov_event["data"]["lane"] == "south"
        assert ov_event["data"]["active"] is True

        cycle_resp = client.post("/api/cycle/run", headers=officer_headers)
        assert cycle_resp.status_code == 200
        cycle_event = ws.receive_json()
        assert cycle_event["type"] == "cycle_updated"
        assert cycle_event["data"]["cycle_id"] == cycle_resp.json()["cycle_id"]
        assert cycle_event["data"]["lanes"]["east"]["green_s"] == 115
