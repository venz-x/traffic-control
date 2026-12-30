"""Shared Pydantic v2 request/response schemas reusing ml/ constants and validators."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, get_args

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from backend.app.models import CycleLog, JunctionConfig, OverrideLog
from backend.app.seed import DEFAULT_JUNCTION_ID
from ml.config_loader import validate_timing_config, validate_zones_config
from ml.constants import LANES, VEHICLE_LABELS

LaneLiteral = Literal["north", "south", "east", "west"]
RoleLiteral = Literal["officer", "admin"]
CameraStatusLiteral = Literal["ok", "error"]
ClampLiteral = Literal["min", "max"]

assert get_args(LaneLiteral) == LANES, "LaneLiteral must match ml.constants.LANES"


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: RoleLiteral
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    database: Literal["ok", "error"]
    detector_loaded: bool


class VehicleCountsSchema(BaseModel):
    bicycle: int
    car: int
    motorcycle: int
    bus: int
    truck: int

    @model_validator(mode="after")
    def _check_canonical_labels(self) -> VehicleCountsSchema:
        assert tuple(type(self).model_fields.keys()) == VEHICLE_LABELS
        return self


class LaneDecisionSchema(BaseModel):
    vehicle_counts: VehicleCountsSchema
    pcu_score: float
    green_s: int
    phase_total_s: int
    clamped: ClampLiteral | None = None


class CameraStatusSchema(BaseModel):
    north: CameraStatusLiteral
    south: CameraStatusLiteral
    east: CameraStatusLiteral
    west: CameraStatusLiteral


class DataQualitySchema(BaseModel):
    avg_detection_confidence: float | None = None
    camera_status: CameraStatusSchema
    fallback_mode: bool


class CycleDecisionPayload(BaseModel):
    """Exact Section 6 JSON decision contract."""

    junction_id: str
    cycle_id: str
    cycle_seconds: int
    yellow_s: int
    all_red_s: int
    priority_order: list[LaneLiteral]
    lanes: dict[LaneLiteral, LaneDecisionSchema]
    data_quality: DataQualitySchema


class OverrideCreateRequest(BaseModel):
    lane: LaneLiteral
    reason: str = Field(..., min_length=1, max_length=500)
    junction_id: str = DEFAULT_JUNCTION_ID

    @field_validator("reason")
    @classmethod
    def _strip_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("reason must not be blank")
        return cleaned


class OverrideResponse(BaseModel):
    id: int
    junction_id: str
    user_id: int
    username: str | None = None
    lane: LaneLiteral
    reason: str
    active: bool
    started_at: datetime
    ended_at: datetime | None = None

    @classmethod
    def from_orm_model(cls, override: OverrideLog) -> OverrideResponse:
        username = override.user.username if override.user is not None else None
        return cls(
            id=override.id,
            junction_id=override.junction_id,
            user_id=override.user_id,
            username=username,
            lane=override.lane,  # type: ignore[arg-type]
            reason=override.reason,
            active=override.active,
            started_at=override.started_at,
            ended_at=override.ended_at,
        )


class OverrideClearResponse(BaseModel):
    cleared: bool
    override: OverrideResponse | None = None


class CycleLatestResponse(BaseModel):
    cycle: CycleDecisionPayload | None = None
    active_override: OverrideResponse | None = None


class CycleHistoryItem(BaseModel):
    id: int
    junction_id: str
    cycle_id: str
    cycle_seconds: int
    fallback_mode: bool
    created_at: datetime
    payload: CycleDecisionPayload

    @classmethod
    def from_orm_model(cls, cycle: CycleLog) -> CycleHistoryItem:
        return cls(
            id=cycle.id,
            junction_id=cycle.junction_id,
            cycle_id=cycle.cycle_id,
            cycle_seconds=cycle.cycle_seconds,
            fallback_mode=cycle.fallback_mode,
            created_at=cycle.created_at,
            payload=CycleDecisionPayload.model_validate(cycle.payload_json),
        )


class ZoneUpdateRequest(BaseModel):
    points: list[list[float]]

    @field_validator("points")
    @classmethod
    def _validate_polygon(cls, value: list[list[float]]) -> list[list[float]]:
        validated = validate_zones_config({lane: value for lane in LANES})
        return validated[LANES[0]]


class TimingConfigUpdateRequest(BaseModel):
    pcu_weights: dict[str, float]
    cycle_seconds: int
    yellow_s: int
    all_red_s: int
    min_green_s: int
    max_green_s: int

    @model_validator(mode="after")
    def _validate_timing_and_bounds(self) -> TimingConfigUpdateRequest:
        normalized = validate_timing_config(self.model_dump())
        clearance_total = len(LANES) * (
            normalized["yellow_s"] + normalized["all_red_s"]
        )
        green_pool = normalized["cycle_seconds"] - clearance_total
        min_required = len(LANES) * normalized["min_green_s"]
        max_allowed = len(LANES) * normalized["max_green_s"]
        if not (min_required <= green_pool <= max_allowed):
            raise ValueError(
                f"Impossible timing bounds: green_pool={green_pool} must lie within "
                f"[{min_required}, {max_allowed}]"
            )
        self.pcu_weights = normalized["pcu_weights"]
        return self


class JunctionConfigResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    junction_id: str
    zones_json: dict[str, list[list[float]]]
    timing_config_json: dict[str, Any]
    updated_at: datetime

    @classmethod
    def from_orm_model(cls, config: JunctionConfig) -> JunctionConfigResponse:
        return cls.model_validate(config)


class LaneClipStatusSchema(BaseModel):
    lane: LaneLiteral
    present: bool
    filename: str
    size_bytes: int
    updated_at: datetime | None = None
    snapshot_present: bool


class LaneClipsStatusResponse(BaseModel):
    clips: dict[LaneLiteral, LaneClipStatusSchema]
    updated_lane: LaneLiteral | None = None
