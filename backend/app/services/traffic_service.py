"""Orchestration service connecting DB models, ML pipeline, and file-backed configs."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.config import settings
from backend.app.models import CycleLog, JunctionConfig, OverrideLog, User
from backend.app.seed import DEFAULT_JUNCTION_ID
from ml.config_loader import (
    load_timing_config,
    load_zones_config,
    save_zones_config,
    validate_timing_config,
    validate_zones_config,
)
from ml.constants import LANES
from ml.pipeline import TrafficPipeline


async def get_junction_config(
    db: AsyncSession,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> JunctionConfig | None:
    return await db.scalar(
        select(JunctionConfig).where(JunctionConfig.junction_id == junction_id)
    )


async def resolve_effective_configs(
    db: AsyncSession,
    junction_id: str = DEFAULT_JUNCTION_ID,
    timing_config_path: Path | None = None,
    zones_config_path: Path | None = None,
) -> tuple[dict[str, Any], dict[str, list[list[float]]]]:
    """Load timing & zones configs from DB, falling back cleanly to JSON files."""
    cfg = await get_junction_config(db, junction_id=junction_id)
    if cfg is not None:
        return (
            validate_timing_config(cfg.timing_config_json),
            validate_zones_config(cfg.zones_json),
        )

    timing_path = (
        timing_config_path
        if timing_config_path is not None
        else settings.resolve_repo_path(settings.timing_config_path)
    )
    zones_path = (
        zones_config_path
        if zones_config_path is not None
        else settings.resolve_repo_path(settings.zones_config_path)
    )
    return load_timing_config(timing_path), load_zones_config(zones_path)


async def run_and_persist_cycle(
    db: AsyncSession,
    detector: Any,
    cycle_lock: asyncio.Lock,
    *,
    clips_dir: Path,
    snapshots_dir: Path,
    timing_config_path: Path | None = None,
    zones_config_path: Path | None = None,
    junction_id: str = DEFAULT_JUNCTION_ID,
    sample_fps: float = 2.0,
    window_seconds: float = 5.0,
) -> dict[str, Any]:
    """Run 4-lane ML pipeline off the event loop under an async lock and persist CycleLog."""
    timing_cfg, zones_cfg = await resolve_effective_configs(
        db,
        junction_id=junction_id,
        timing_config_path=timing_config_path,
        zones_config_path=zones_config_path,
    )

    pipeline = TrafficPipeline(
        detector=detector,
        timing_config=timing_cfg,
        zones_config=zones_cfg,
        clips_dir=clips_dir,
        snapshots_dir=snapshots_dir,
        sample_fps=sample_fps,
        window_seconds=window_seconds,
        junction_id=junction_id,
    )

    async with cycle_lock:
        payload = await asyncio.to_thread(pipeline.run_cycle)

    cycle_log = CycleLog(
        junction_id=payload["junction_id"],
        cycle_id=payload["cycle_id"],
        cycle_seconds=int(payload["cycle_seconds"]),
        payload_json=payload,
        fallback_mode=bool(payload["data_quality"]["fallback_mode"]),
    )
    db.add(cycle_log)
    await db.commit()
    return payload


async def get_latest_cycle(
    db: AsyncSession,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> CycleLog | None:
    return await db.scalar(
        select(CycleLog)
        .where(CycleLog.junction_id == junction_id)
        .order_by(desc(CycleLog.created_at), desc(CycleLog.id))
        .limit(1)
    )


async def get_cycle_history(
    db: AsyncSession,
    limit: int = 20,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> list[CycleLog]:
    result = await db.scalars(
        select(CycleLog)
        .where(CycleLog.junction_id == junction_id)
        .order_by(desc(CycleLog.created_at), desc(CycleLog.id))
        .limit(limit)
    )
    return list(result.all())


async def get_active_override(
    db: AsyncSession,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> OverrideLog | None:
    return await db.scalar(
        select(OverrideLog)
        .options(selectinload(OverrideLog.user))
        .where(
            OverrideLog.junction_id == junction_id,
            OverrideLog.active.is_(True),
        )
        .order_by(desc(OverrideLog.started_at), desc(OverrideLog.id))
        .limit(1)
    )


async def get_override_history(
    db: AsyncSession,
    limit: int = 20,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> list[OverrideLog]:
    result = await db.scalars(
        select(OverrideLog)
        .options(selectinload(OverrideLog.user))
        .where(OverrideLog.junction_id == junction_id)
        .order_by(desc(OverrideLog.started_at), desc(OverrideLog.id))
        .limit(limit)
    )
    return list(result.all())


async def activate_override(
    db: AsyncSession,
    user: User,
    lane: str,
    reason: str,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> OverrideLog:
    """Atomically close any prior active override for junction_id and activate a new one."""
    now = datetime.now(timezone.utc)
    existing_active = list(
        (
            await db.scalars(
                select(OverrideLog).where(
                    OverrideLog.junction_id == junction_id,
                    OverrideLog.active.is_(True),
                )
            )
        ).all()
    )
    for prior in existing_active:
        prior.active = False
        prior.ended_at = now

    new_override = OverrideLog(
        junction_id=junction_id,
        user_id=user.id,
        lane=lane,
        reason=reason,
        active=True,
        started_at=now,
        ended_at=None,
    )
    db.add(new_override)
    await db.commit()

    refreshed = await db.scalar(
        select(OverrideLog)
        .options(selectinload(OverrideLog.user))
        .where(OverrideLog.id == new_override.id)
    )
    assert refreshed is not None
    return refreshed


async def clear_active_override(
    db: AsyncSession,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> OverrideLog | None:
    """Close active override(s) for junction_id and return the latest cleared row."""
    now = datetime.now(timezone.utc)
    active_rows = list(
        (
            await db.scalars(
                select(OverrideLog)
                .options(selectinload(OverrideLog.user))
                .where(
                    OverrideLog.junction_id == junction_id,
                    OverrideLog.active.is_(True),
                )
                .order_by(desc(OverrideLog.started_at), desc(OverrideLog.id))
            )
        ).all()
    )
    if not active_rows:
        return None

    for row in active_rows:
        row.active = False
        row.ended_at = now

    await db.commit()
    return active_rows[0]


async def update_lane_zone(
    db: AsyncSession,
    lane: str,
    points: list[list[float]],
    *,
    zones_config_path: Path,
    timing_config_path: Path | None = None,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> JunctionConfig:
    """Validate and update a single lane waiting-zone polygon in DB and zones.json."""
    if lane not in LANES:
        raise ValueError(f"Invalid lane {lane!r}")

    cfg = await get_junction_config(db, junction_id=junction_id)
    if cfg is None:
        timing_cfg, zones_cfg = await resolve_effective_configs(
            db,
            junction_id=junction_id,
            timing_config_path=timing_config_path,
            zones_config_path=zones_config_path,
        )
        updated_zones = dict(zones_cfg)
        updated_zones[lane] = points
        validated_zones = validate_zones_config(updated_zones)
        cfg = JunctionConfig(
            junction_id=junction_id,
            zones_json=validated_zones,
            timing_config_json=timing_cfg,
        )
        db.add(cfg)
    else:
        updated_zones = dict(cfg.zones_json)
        updated_zones[lane] = points
        validated_zones = validate_zones_config(updated_zones)
        cfg.zones_json = validated_zones
        cfg.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(cfg)
    save_zones_config(validated_zones, zones_config_path)
    return cfg


async def update_timing_config(
    db: AsyncSession,
    timing_config: dict[str, Any],
    *,
    zones_config_path: Path | None = None,
    junction_id: str = DEFAULT_JUNCTION_ID,
) -> JunctionConfig:
    """Validate and persist updated timing configuration into PostgreSQL."""
    validated_timing = validate_timing_config(timing_config)
    clearance_total = len(LANES) * (
        validated_timing["yellow_s"] + validated_timing["all_red_s"]
    )
    green_pool = validated_timing["cycle_seconds"] - clearance_total
    min_required = len(LANES) * validated_timing["min_green_s"]
    max_allowed = len(LANES) * validated_timing["max_green_s"]
    if not (min_required <= green_pool <= max_allowed):
        raise ValueError(
            f"Impossible timing bounds: green_pool={green_pool} must lie within "
            f"[{min_required}, {max_allowed}]"
        )

    cfg = await get_junction_config(db, junction_id=junction_id)
    if cfg is None:
        zones_path = (
            zones_config_path
            if zones_config_path is not None
            else settings.resolve_repo_path(settings.zones_config_path)
        )
        cfg = JunctionConfig(
            junction_id=junction_id,
            zones_json=load_zones_config(zones_path),
            timing_config_json=validated_timing,
        )
        db.add(cfg)
    else:
        cfg.timing_config_json = validated_timing
        cfg.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(cfg)
    return cfg
