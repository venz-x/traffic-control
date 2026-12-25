"""Health, signal cycle execution/history, lane snapshots, and WebSocket routes."""

from __future__ import annotations

from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.auth import get_current_user
from backend.app.database import get_db
from backend.app.models import User
from backend.app.schemas import (
    CycleDecisionPayload,
    CycleHistoryItem,
    CycleLatestResponse,
    HealthResponse,
    JunctionConfigResponse,
    LaneLiteral,
    OverrideResponse,
)
from backend.app.seed import DEFAULT_JUNCTION_ID
from backend.app.services.traffic_service import (
    get_active_override,
    get_cycle_history,
    get_junction_config,
    get_latest_cycle,
    run_and_persist_cycle,
)

router = APIRouter(tags=["cycles"])


@router.get("/api/health", response_model=HealthResponse)
async def health_check(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> HealthResponse:
    """Verify PostgreSQL connectivity and YOLO detector startup readiness."""
    db_ok = True
    try:
        await db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    detector_loaded = getattr(request.app.state, "detector", None) is not None
    overall_status = "ok" if (db_ok and detector_loaded) else "degraded"
    return HealthResponse(
        status=overall_status,
        database="ok" if db_ok else "error",
        detector_loaded=detector_loaded,
    )


@router.post("/api/cycle/run", response_model=CycleDecisionPayload)
async def run_cycle_endpoint(
    request: Request,
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CycleDecisionPayload:
    """Run the 4-lane ML pipeline, persist CycleLog, broadcast via WS, and return Section 6 JSON."""
    detector = getattr(request.app.state, "detector", None)
    if detector is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Vehicle detector is not loaded",
        )

    payload = await run_and_persist_cycle(
        db=db,
        detector=detector,
        cycle_lock=request.app.state.cycle_lock,
        clips_dir=Path(request.app.state.clips_dir),
        snapshots_dir=Path(request.app.state.snapshots_dir),
        timing_config_path=Path(request.app.state.timing_config_path),
        zones_config_path=Path(request.app.state.zones_config_path),
        junction_id=DEFAULT_JUNCTION_ID,
    )
    validated = CycleDecisionPayload.model_validate(payload)
    await request.app.state.ws_manager.broadcast_json(
        "cycle_updated",
        validated.model_dump(),
    )
    return validated


@router.get("/api/cycle/latest", response_model=CycleLatestResponse)
async def latest_cycle(
    db: AsyncSession = Depends(get_db),
) -> CycleLatestResponse:
    """Return latest CycleLog payload along with any currently active manual override."""
    latest = await get_latest_cycle(db, junction_id=DEFAULT_JUNCTION_ID)
    active_override = await get_active_override(db, junction_id=DEFAULT_JUNCTION_ID)
    return CycleLatestResponse(
        cycle=(
            CycleDecisionPayload.model_validate(latest.payload_json)
            if latest is not None
            else None
        ),
        active_override=(
            OverrideResponse.from_orm_model(active_override)
            if active_override is not None
            else None
        ),
    )


@router.get("/api/cycle/history", response_model=list[CycleHistoryItem])
async def cycle_history(
    limit: int = Query(default=20, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
) -> list[CycleHistoryItem]:
    """Return recent cycle logs ordered newest-first."""
    rows = await get_cycle_history(db, limit=limit, junction_id=DEFAULT_JUNCTION_ID)
    return [CycleHistoryItem.from_orm_model(row) for row in rows]


@router.get("/api/snapshots/{lane}")
async def get_lane_snapshot(
    lane: LaneLiteral,
    request: Request,
) -> FileResponse:
    """Serve the latest annotated JPEG snapshot for a canonical lane."""
    snapshots_dir = Path(request.app.state.snapshots_dir).resolve()
    snapshot_path = (snapshots_dir / f"{lane}.jpg").resolve()

    if snapshot_path.parent != snapshots_dir:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid snapshot path",
        )
    if not snapshot_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Snapshot for lane '{lane}' not yet generated",
        )

    return FileResponse(
        path=snapshot_path,
        media_type="image/jpeg",
        headers={"Cache-Control": "no-store"},
    )


@router.websocket("/ws/cycles")
async def cycles_websocket(websocket: WebSocket) -> None:
    """Push initial state on connect (via short-lived DB session) and stream live updates."""
    ws_manager = websocket.app.state.ws_manager
    await ws_manager.connect(websocket)

    try:
        async with websocket.app.state.session_factory() as db:
            latest = await get_latest_cycle(db, junction_id=DEFAULT_JUNCTION_ID)
            active_override = await get_active_override(
                db, junction_id=DEFAULT_JUNCTION_ID
            )
            junction_cfg = await get_junction_config(
                db, junction_id=DEFAULT_JUNCTION_ID
            )

        initial_state = {
            "cycle": (
                CycleDecisionPayload.model_validate(latest.payload_json).model_dump()
                if latest is not None
                else None
            ),
            "active_override": (
                OverrideResponse.from_orm_model(active_override).model_dump()
                if active_override is not None
                else None
            ),
            "config": (
                JunctionConfigResponse.from_orm_model(junction_cfg).model_dump()
                if junction_cfg is not None
                else None
            ),
        }
        await ws_manager.send_event(websocket, "initial_state", initial_state)

        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        ws_manager.disconnect(websocket)
