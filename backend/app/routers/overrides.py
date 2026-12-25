"""Manual police green-hold override routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.auth import get_current_user
from backend.app.database import get_db
from backend.app.models import User
from backend.app.schemas import (
    OverrideClearResponse,
    OverrideCreateRequest,
    OverrideResponse,
)
from backend.app.seed import DEFAULT_JUNCTION_ID
from backend.app.services.traffic_service import (
    activate_override,
    clear_active_override,
    get_active_override,
    get_override_history,
)

router = APIRouter(prefix="/api/override", tags=["overrides"])


@router.get("", response_model=OverrideResponse | None)
async def read_active_override(
    db: AsyncSession = Depends(get_db),
) -> OverrideResponse | None:
    """Return the currently active manual override, or null."""
    active = await get_active_override(db, junction_id=DEFAULT_JUNCTION_ID)
    return OverrideResponse.from_orm_model(active) if active is not None else None


@router.get("/history", response_model=list[OverrideResponse])
async def read_override_history(
    limit: int = Query(default=20, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
) -> list[OverrideResponse]:
    """Return recent manual override audit logs ordered newest-first."""
    rows = await get_override_history(db, limit=limit, junction_id=DEFAULT_JUNCTION_ID)
    return [OverrideResponse.from_orm_model(row) for row in rows]


@router.post("", response_model=OverrideResponse, status_code=status.HTTP_201_CREATED)
async def create_override(
    body: OverrideCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> OverrideResponse:
    """Activate a manual green hold for a lane (closing any prior active override)."""
    created = await activate_override(
        db=db,
        user=current_user,
        lane=body.lane,
        reason=body.reason,
        junction_id=body.junction_id,
    )
    response = OverrideResponse.from_orm_model(created)
    await request.app.state.ws_manager.broadcast_json(
        "override_updated",
        response.model_dump(),
    )
    return response


@router.delete("", response_model=OverrideClearResponse)
async def delete_active_override(
    request: Request,
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> OverrideClearResponse:
    """Release the currently active manual override and record ended_at."""
    cleared = await clear_active_override(db=db, junction_id=DEFAULT_JUNCTION_ID)
    if cleared is None:
        return OverrideClearResponse(cleared=False, override=None)

    response = OverrideResponse.from_orm_model(cleared)
    await request.app.state.ws_manager.broadcast_json("override_updated", None)
    return OverrideClearResponse(cleared=True, override=response)
