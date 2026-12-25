"""Idempotent database seeder for default junction config and demo accounts."""

from __future__ import annotations

import asyncio
import json

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.auth import hash_password
from backend.app.config import settings
from backend.app.database import SessionLocal, engine
from backend.app.models import JunctionConfig, User
from ml.config_loader import load_timing_config, load_zones_config

DEFAULT_JUNCTION_ID = "JUNC-01"
DEFAULT_DEMO_USERS: tuple[tuple[str, str, str], ...] = (
    ("admin", "admin123", "admin"),
    ("officer", "officer123", "officer"),
)


async def seed_defaults(db: AsyncSession) -> dict[str, int]:
    """Idempotently seed JUNC-01 configuration and local demo users."""
    timing_config = load_timing_config(
        settings.resolve_repo_path(settings.timing_config_path)
    )
    zones_config = load_zones_config(
        settings.resolve_repo_path(settings.zones_config_path)
    )

    junction_configs_created = 0
    existing_cfg = await db.scalar(
        select(JunctionConfig).where(JunctionConfig.junction_id == DEFAULT_JUNCTION_ID)
    )
    if existing_cfg is None:
        db.add(
            JunctionConfig(
                junction_id=DEFAULT_JUNCTION_ID,
                zones_json=zones_config,
                timing_config_json=timing_config,
            )
        )
        junction_configs_created += 1

    users_created = 0
    for username, plain_password, role in DEFAULT_DEMO_USERS:
        existing_user = await db.scalar(select(User).where(User.username == username))
        if existing_user is None:
            db.add(
                User(
                    username=username,
                    password_hash=hash_password(plain_password),
                    role=role,
                )
            )
            users_created += 1

    await db.commit()
    return {
        "junction_configs_created": junction_configs_created,
        "users_created": users_created,
    }


async def _run_cli() -> dict[str, int]:
    try:
        async with SessionLocal() as session:
            return await seed_defaults(session)
    finally:
        await engine.dispose()


def main() -> int:
    summary = asyncio.run(_run_cli())
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
