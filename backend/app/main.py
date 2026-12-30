"""FastAPI application factory, lifespan ML loader, CORS, and router wiring."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.config import settings
from backend.app.database import SessionLocal, engine, get_db
from backend.app.routers import auth, clips, cycles, overrides, zones
from backend.app.seed import seed_defaults
from backend.app.ws import ConnectionManager
from ml.detector import VehicleDetector

LOCAL_DEV_ORIGINS: list[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


def create_app(
    *,
    detector_override: Any | None = None,
    load_detector_on_startup: bool = True,
    session_factory: async_sessionmaker[AsyncSession] | None = None,
    clips_dir: str | Path | None = None,
    snapshots_dir: str | Path | None = None,
    timing_config_path: str | Path | None = None,
    zones_config_path: str | Path | None = None,
    seed_on_startup: bool = True,
) -> FastAPI:
    """Build and configure the FastAPI application with injectable runtime paths/deps."""
    effective_session_factory = (
        session_factory if session_factory is not None else SessionLocal
    )
    dispose_default_engine = session_factory is None

    resolved_clips_dir = (
        Path(clips_dir)
        if clips_dir is not None
        else settings.resolve_repo_path(settings.clips_dir)
    )
    resolved_snapshots_dir = (
        Path(snapshots_dir)
        if snapshots_dir is not None
        else settings.resolve_repo_path(settings.snapshots_dir)
    )
    resolved_timing_path = (
        Path(timing_config_path)
        if timing_config_path is not None
        else settings.resolve_repo_path(settings.timing_config_path)
    )
    resolved_zones_path = (
        Path(zones_config_path)
        if zones_config_path is not None
        else settings.resolve_repo_path(settings.zones_config_path)
    )

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncGenerator[None, None]:
        application.state.ws_manager = ConnectionManager()
        application.state.cycle_lock = asyncio.Lock()
        application.state.session_factory = effective_session_factory
        application.state.clips_dir = resolved_clips_dir
        application.state.snapshots_dir = resolved_snapshots_dir
        application.state.timing_config_path = resolved_timing_path
        application.state.zones_config_path = resolved_zones_path

        if seed_on_startup:
            async with effective_session_factory() as db:
                await seed_defaults(db)

        if detector_override is not None:
            application.state.detector = detector_override
        elif load_detector_on_startup:
            weights_path = settings.resolve_repo_path(settings.yolo_weights_path)
            application.state.detector = VehicleDetector(weights_path=weights_path)
        else:
            application.state.detector = None

        try:
            yield
        finally:
            if dispose_default_engine:
                await engine.dispose()

    application = FastAPI(
        title="4-Way Smart Traffic Control System API",
        version="1.0.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=LOCAL_DEV_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    if session_factory is not None:
        async def _override_get_db() -> AsyncGenerator[AsyncSession, None]:
            async with effective_session_factory() as session:
                yield session

        application.dependency_overrides[get_db] = _override_get_db

    application.include_router(auth.router)
    application.include_router(clips.router)
    application.include_router(cycles.router)
    application.include_router(overrides.router)
    application.include_router(zones.router)
    return application


app = create_app()
