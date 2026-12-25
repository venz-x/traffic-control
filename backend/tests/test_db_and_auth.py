"""Tests for backend settings, async PostgreSQL ORM models, Argon2/JWT auth, and seeding."""

from __future__ import annotations

import json
import uuid
from collections.abc import AsyncGenerator
from datetime import timedelta
from pathlib import Path

import pytest
import pytest_asyncio
from fastapi import HTTPException
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.pool import NullPool

from backend.app.auth import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from backend.app.config import REPO_ROOT, Settings, settings
from backend.app.database import SessionLocal, engine as app_engine
from backend.app.models import CycleLog, JunctionConfig, OverrideLog, User
from backend.app.seed import DEFAULT_DEMO_USERS, DEFAULT_JUNCTION_ID, seed_defaults
from ml.config_loader import load_timing_config, load_zones_config


@pytest_asyncio.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide an isolated async session wrapped in a rolled-back transaction."""
    test_engine = create_async_engine(settings.database_url, poolclass=NullPool)
    async with test_engine.connect() as conn:
        trans = await conn.begin()
        session = AsyncSession(bind=conn, expire_on_commit=False)
        try:
            yield session
        finally:
            await session.close()
            await trans.rollback()
    await test_engine.dispose()


def test_settings_and_database_url_encoding() -> None:
    assert settings.database_name
    assert settings.secret_key
    assert settings.database_url.startswith("postgresql+psycopg://")

    custom = Settings(
        database_hostname="db.local",
        database_port=5432,
        database_username="user@name",
        database_password="p@ss:w/rd#1%?",
        database_name="traffic_control",
        secret_key="test-secret",
    )
    url = custom.database_url
    assert "user%40name" in url
    assert "p%40ss%3Aw%2Frd%231%25%3F" in url
    assert url.endswith("@db.local:5432/traffic_control")
    assert custom.resolve_repo_path("ml/config/zones.json") == (
        REPO_ROOT / "ml/config/zones.json"
    )


@pytest.mark.asyncio
async def test_async_db_connectivity() -> None:
    try:
        async with SessionLocal() as session:
            result = await session.execute(text("SELECT 1"))
            assert result.scalar_one() == 1
    finally:
        await app_engine.dispose()


@pytest.mark.asyncio
async def test_orm_round_trip_all_models_with_sample_cycle(
    db_session: AsyncSession,
) -> None:
    suffix = uuid.uuid4().hex[:8]
    sample_cycle_path = Path(REPO_ROOT / "backend" / "sample_cycle.json")
    sample_payload = json.loads(sample_cycle_path.read_text(encoding="utf-8"))
    timing_cfg = load_timing_config(
        settings.resolve_repo_path(settings.timing_config_path)
    )
    zones_cfg = load_zones_config(
        settings.resolve_repo_path(settings.zones_config_path)
    )

    user = User(
        username=f"test_officer_{suffix}",
        password_hash=hash_password("secret-pass"),
        role="officer",
    )
    db_session.add(user)
    await db_session.flush()

    junction_id = f"JUNC-T-{suffix}"
    junction_cfg = JunctionConfig(
        junction_id=junction_id,
        zones_json=zones_cfg,
        timing_config_json=timing_cfg,
    )
    cycle_log = CycleLog(
        junction_id=sample_payload["junction_id"],
        cycle_id=sample_payload["cycle_id"],
        cycle_seconds=sample_payload["cycle_seconds"],
        payload_json=sample_payload,
        fallback_mode=sample_payload["data_quality"]["fallback_mode"],
    )
    override_log = OverrideLog(
        junction_id=junction_id,
        user_id=user.id,
        lane="north",
        reason="Emergency ambulance corridor",
        active=True,
    )
    db_session.add_all([junction_cfg, cycle_log, override_log])
    await db_session.flush()

    fetched_user = await db_session.get(User, user.id)
    assert fetched_user is not None
    assert fetched_user.username == f"test_officer_{suffix}"
    assert fetched_user.created_at.tzinfo is not None

    fetched_cfg = await db_session.get(JunctionConfig, junction_cfg.id)
    assert fetched_cfg is not None
    assert fetched_cfg.zones_json == zones_cfg
    assert fetched_cfg.timing_config_json == timing_cfg
    assert fetched_cfg.updated_at.tzinfo is not None

    fetched_cycle = await db_session.get(CycleLog, cycle_log.id)
    assert fetched_cycle is not None
    assert fetched_cycle.payload_json == sample_payload
    assert fetched_cycle.cycle_seconds == 300
    assert fetched_cycle.fallback_mode is False
    assert fetched_cycle.created_at.tzinfo is not None

    fetched_override = await db_session.get(OverrideLog, override_log.id)
    assert fetched_override is not None
    assert fetched_override.user_id == user.id
    assert fetched_override.lane == "north"
    assert fetched_override.active is True
    assert fetched_override.ended_at is None
    assert fetched_override.started_at.tzinfo is not None


def test_argon2_password_hashing_and_verification() -> None:
    hashed_1 = hash_password("StrongPass!2026")
    hashed_2 = hash_password("StrongPass!2026")

    assert hashed_1.startswith("$argon2")
    assert hashed_1 != hashed_2
    assert verify_password("StrongPass!2026", hashed_1) is True
    assert verify_password("WrongPass!2026", hashed_1) is False


def test_jwt_create_decode_expired_and_tampered() -> None:
    token = create_access_token(subject="officer", role="officer")
    decoded = decode_access_token(token)
    assert decoded["sub"] == "officer"
    assert decoded["role"] == "officer"
    assert "exp" in decoded
    assert "iat" in decoded

    expired_token = create_access_token(
        subject="officer",
        role="officer",
        expires_delta=timedelta(seconds=-5),
    )
    with pytest.raises(HTTPException) as expired_exc:
        decode_access_token(expired_token)
    assert expired_exc.value.status_code == 401

    parts = token.split(".")
    tampered_sig = ("a" if parts[2][0] != "a" else "b") + parts[2][1:]
    tampered_token = f"{parts[0]}.{parts[1]}.{tampered_sig}"
    with pytest.raises(HTTPException) as tampered_exc:
        decode_access_token(tampered_token)
    assert tampered_exc.value.status_code == 401


@pytest.mark.asyncio
async def test_seed_idempotency() -> None:
    test_engine = create_async_engine(settings.database_url, poolclass=NullPool)
    try:
        async with AsyncSession(bind=test_engine, expire_on_commit=False) as session:
            await seed_defaults(session)
            users_count_1 = await session.scalar(select(func.count(User.id)))
            configs_count_1 = await session.scalar(
                select(func.count(JunctionConfig.id))
            )

            second_run = await seed_defaults(session)
            users_count_2 = await session.scalar(select(func.count(User.id)))
            configs_count_2 = await session.scalar(
                select(func.count(JunctionConfig.id))
            )

            assert second_run == {"junction_configs_created": 0, "users_created": 0}
            assert users_count_2 == users_count_1
            assert configs_count_2 == configs_count_1

            junc = await session.scalar(
                select(JunctionConfig).where(
                    JunctionConfig.junction_id == DEFAULT_JUNCTION_ID
                )
            )
            assert junc is not None
            assert junc.timing_config_json == load_timing_config(
                settings.resolve_repo_path(settings.timing_config_path)
            )
            assert junc.zones_json == load_zones_config(
                settings.resolve_repo_path(settings.zones_config_path)
            )

            for username, plain_password, role in DEFAULT_DEMO_USERS:
                user = await session.scalar(
                    select(User).where(User.username == username)
                )
                assert user is not None
                assert user.role == role
                assert verify_password(plain_password, user.password_hash) is True
    finally:
        await test_engine.dispose()
