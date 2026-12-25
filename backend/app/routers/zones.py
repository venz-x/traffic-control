"""Junction configuration and lane waiting-zone update routes."""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.auth import require_admin
from backend.app.database import get_db
from backend.app.models import User
from backend.app.schemas import (
    JunctionConfigResponse,
    LaneLiteral,
    TimingConfigUpdateRequest,
    ZoneUpdateRequest,
)
from backend.app.seed import DEFAULT_JUNCTION_ID
from backend.app.services.traffic_service import (
    get_junction_config,
    update_lane_zone,
    update_timing_config,
)

router = APIRouter(tags=["config"])


@router.get("/api/config", response_model=JunctionConfigResponse)
async def read_junction_config(
    db: AsyncSession = Depends(get_db),
) -> JunctionConfigResponse:
    """Return the active junction's waiting zones and timing parameters."""
    cfg = await get_junction_config(db, junction_id=DEFAULT_JUNCTION_ID)
    if cfg is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Junction configuration '{DEFAULT_JUNCTION_ID}' not found",
        )
    return JunctionConfigResponse.from_orm_model(cfg)


@router.put("/api/zones/{lane}", response_model=JunctionConfigResponse)
async def put_lane_zone(
    lane: LaneLiteral,
    body: ZoneUpdateRequest,
    request: Request,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> JunctionConfigResponse:
    """Validate and update a lane waiting-zone polygon in PostgreSQL and zones.json."""
    updated = await update_lane_zone(
        db=db,
        lane=lane,
        points=body.points,
        zones_config_path=Path(request.app.state.zones_config_path),
        timing_config_path=Path(request.app.state.timing_config_path),
        junction_id=DEFAULT_JUNCTION_ID,
    )
    response = JunctionConfigResponse.from_orm_model(updated)
    await request.app.state.ws_manager.broadcast_json(
        "config_updated",
        response.model_dump(),
    )
    return response


@router.put("/api/config/timing", response_model=JunctionConfigResponse)
async def put_timing_config(
    body: TimingConfigUpdateRequest,
    request: Request,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> JunctionConfigResponse:
    """Validate and update junction timing parameters in PostgreSQL."""
    updated = await update_timing_config(
        db=db,
        timing_config=body.model_dump(),
        zones_config_path=Path(request.app.state.zones_config_path),
        junction_id=DEFAULT_JUNCTION_ID,
    )
    response = JunctionConfigResponse.from_orm_model(updated)
    await request.app.state.ws_manager.broadcast_json(
        "config_updated",
        response.model_dump(),
    )
    return response
