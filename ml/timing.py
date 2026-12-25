"""Pure-Python PCU calculation and deterministic 4-way signal cycle allocator."""

from __future__ import annotations

import math
from collections.abc import Mapping, Sequence
from datetime import datetime, timezone
from typing import Any

from ml.config_loader import load_timing_config, validate_timing_config
from ml.constants import LANES, VALID_CAMERA_STATUSES, VEHICLE_LABELS


def _validate_non_negative_number(value: Any, name: str) -> int | float:
    if (
        not isinstance(value, (int, float))
        or isinstance(value, bool)
        or not math.isfinite(value)
    ):
        raise ValueError(f"{name} must be a finite number")
    if value < 0:
        raise ValueError(f"{name} cannot be negative")
    return value


def _normalize_vehicle_counts(
    vehicle_counts: Mapping[str, int | float],
) -> dict[str, int | float]:
    if not isinstance(vehicle_counts, Mapping):
        raise ValueError("vehicle_counts must be a mapping")

    unknown = [key for key in vehicle_counts if key not in VEHICLE_LABELS]
    if unknown:
        raise ValueError(f"Unknown vehicle labels: {', '.join(map(str, unknown))}")

    normalized: dict[str, int | float] = {}
    for label in VEHICLE_LABELS:
        raw_count = vehicle_counts.get(label, 0)
        normalized[label] = _validate_non_negative_number(
            raw_count, f"vehicle_counts[{label!r}]"
        )
    return normalized


def _normalize_lane_counts(
    lane_counts: Mapping[str, Mapping[str, int | float]],
) -> dict[str, dict[str, int | float]]:
    if not isinstance(lane_counts, Mapping):
        raise ValueError("lane_counts must be a mapping")

    missing = [lane for lane in LANES if lane not in lane_counts]
    if missing:
        raise ValueError(f"lane_counts missing lanes: {', '.join(missing)}")

    unknown = [lane for lane in lane_counts if lane not in LANES]
    if unknown:
        raise ValueError(f"Unknown lanes in lane_counts: {', '.join(map(str, unknown))}")

    return {lane: _normalize_vehicle_counts(lane_counts[lane]) for lane in LANES}


def _normalize_camera_status(
    camera_status: Mapping[str, str] | None,
) -> dict[str, str]:
    if camera_status is None:
        return {lane: "ok" for lane in LANES}

    if not isinstance(camera_status, Mapping):
        raise ValueError("camera_status must be a mapping")

    unknown = [lane for lane in camera_status if lane not in LANES]
    if unknown:
        raise ValueError(
            f"Unknown lanes in camera_status: {', '.join(map(str, unknown))}"
        )

    normalized: dict[str, str] = {}
    for lane in LANES:
        status = camera_status.get(lane, "ok")
        if status not in VALID_CAMERA_STATUSES:
            raise ValueError(
                f"Invalid camera_status[{lane!r}]={status!r}; "
                f"expected one of {sorted(VALID_CAMERA_STATUSES)}"
            )
        normalized[lane] = status
    return normalized


def _split_equally(green_pool: int, ordered_lanes: Sequence[str]) -> dict[str, int]:
    base, remainder = divmod(green_pool, len(ordered_lanes))
    return {
        lane: base + (1 if idx < remainder else 0)
        for idx, lane in enumerate(ordered_lanes)
    }


def _reconcile_rounding(
    raw_unlocked: Mapping[str, float],
    locked: Mapping[str, int],
    green_pool: int,
    priority_order: Sequence[str],
    min_green_s: int,
    max_green_s: int,
) -> dict[str, int]:
    greens: dict[str, int] = dict(locked)
    for lane, value in raw_unlocked.items():
        greens[lane] = int(round(value))

    remainder = green_pool - sum(greens.values())
    if remainder == 0:
        return greens

    unlocked_candidates = [lane for lane in priority_order if lane not in locked]
    candidates = unlocked_candidates if unlocked_candidates else list(priority_order)

    while remainder != 0:
        step = 1 if remainder > 0 else -1
        progressed = False
        for lane in candidates:
            if remainder == 0:
                break
            proposed = greens[lane] + step
            if min_green_s <= proposed <= max_green_s:
                greens[lane] = proposed
                remainder -= step
                progressed = True
        if not progressed:
            if candidates is unlocked_candidates:
                candidates = list(priority_order)
                continue
            raise RuntimeError("Unable to reconcile rounding remainder within bounds")

    return greens


def _allocate_proportional_greens(
    pcu_scores: Mapping[str, float],
    green_pool: int,
    min_green_s: int,
    max_green_s: int,
    priority_order: Sequence[str],
) -> tuple[dict[str, int], dict[str, str | None]]:
    unlocked: list[str] = list(LANES)
    locked: dict[str, int] = {}
    clamped: dict[str, str | None] = {lane: None for lane in LANES}
    remaining_green = float(green_pool)
    raw_unlocked: dict[str, float] = {}

    while unlocked:
        unlocked_pcu = sum(pcu_scores[lane] for lane in unlocked)
        if unlocked_pcu == 0:
            equal_share = remaining_green / len(unlocked)
            raw_unlocked = {lane: equal_share for lane in unlocked}
            break

        raw_unlocked = {
            lane: remaining_green * (pcu_scores[lane] / unlocked_pcu)
            for lane in unlocked
        }
        below = [lane for lane in unlocked if raw_unlocked[lane] < min_green_s]
        above = [lane for lane in unlocked if raw_unlocked[lane] > max_green_s]

        if not below and not above:
            break

        if below and above:
            total_excess = sum(raw_unlocked[lane] - max_green_s for lane in above)
            total_deficit = sum(min_green_s - raw_unlocked[lane] for lane in below)
            lock_above = total_excess >= total_deficit
        else:
            lock_above = bool(above)

        if lock_above:
            for lane in above:
                locked[lane] = max_green_s
                clamped[lane] = "max"
                remaining_green -= max_green_s
            unlocked = [lane for lane in unlocked if lane not in locked]
        else:
            for lane in below:
                locked[lane] = min_green_s
                clamped[lane] = "min"
                remaining_green -= min_green_s
            unlocked = [lane for lane in unlocked if lane not in locked]

    if not unlocked:
        raw_unlocked = {}

    greens = _reconcile_rounding(
        raw_unlocked=raw_unlocked,
        locked=locked,
        green_pool=green_pool,
        priority_order=priority_order,
        min_green_s=min_green_s,
        max_green_s=max_green_s,
    )
    return greens, clamped


def calculate_pcu(
    vehicle_counts: Mapping[str, int | float],
    pcu_weights: Mapping[str, float],
) -> float:
    """Calculate Passenger Car Unit (PCU) score rounded to 2 decimal places."""
    normalized_counts = _normalize_vehicle_counts(vehicle_counts)
    if not isinstance(pcu_weights, Mapping):
        raise ValueError("pcu_weights must be a mapping")

    total = 0.0
    for label in VEHICLE_LABELS:
        if label not in pcu_weights:
            raise ValueError(f"pcu_weights missing vehicle label: {label!r}")
        weight = _validate_non_negative_number(
            pcu_weights[label], f"pcu_weights[{label!r}]"
        )
        total += normalized_counts[label] * weight

    return round(total, 2)


def allocate_cycle(
    lane_counts: Mapping[str, Mapping[str, int | float]],
    config: Mapping[str, Any] | None = None,
    camera_status: Mapping[str, str] | None = None,
    avg_detection_confidence: float | None = None,
    junction_id: str = "JUNC-01",
    cycle_id: str | None = None,
) -> dict[str, Any]:
    """Allocate green timings across 4 lanes and return the Section 6 contract."""
    resolved_config = (
        load_timing_config() if config is None else validate_timing_config(config)
    )
    normalized_counts = _normalize_lane_counts(lane_counts)
    normalized_camera_status = _normalize_camera_status(camera_status)

    if avg_detection_confidence is not None:
        conf = _validate_non_negative_number(
            avg_detection_confidence, "avg_detection_confidence"
        )
        if conf > 1.0:
            raise ValueError("avg_detection_confidence must be within [0.0, 1.0]")
        resolved_confidence: float | None = round(float(conf), 2)
    else:
        resolved_confidence = None

    cycle_seconds: int = resolved_config["cycle_seconds"]
    yellow_s: int = resolved_config["yellow_s"]
    all_red_s: int = resolved_config["all_red_s"]
    min_green_s: int = resolved_config["min_green_s"]
    max_green_s: int = resolved_config["max_green_s"]
    pcu_weights: dict[str, float] = resolved_config["pcu_weights"]

    clearance_per_lane = yellow_s + all_red_s
    clearance_total = len(LANES) * clearance_per_lane
    green_pool = cycle_seconds - clearance_total

    if not (len(LANES) * min_green_s <= green_pool <= len(LANES) * max_green_s):
        raise ValueError(
            f"Impossible timing bounds: green_pool={green_pool} must lie within "
            f"[{len(LANES) * min_green_s}, {len(LANES) * max_green_s}]"
        )

    pcu_scores = {
        lane: calculate_pcu(normalized_counts[lane], pcu_weights) for lane in LANES
    }
    priority_order = sorted(
        LANES, key=lambda lane: (-pcu_scores[lane], LANES.index(lane))
    )

    fallback_mode = any(
        status == "error" for status in normalized_camera_status.values()
    )
    total_pcu = sum(pcu_scores.values())

    if fallback_mode or total_pcu == 0:
        greens = _split_equally(green_pool, priority_order)
        clamped: dict[str, str | None] = {lane: None for lane in LANES}
    else:
        greens, clamped = _allocate_proportional_greens(
            pcu_scores=pcu_scores,
            green_pool=green_pool,
            min_green_s=min_green_s,
            max_green_s=max_green_s,
            priority_order=priority_order,
        )

    resolved_cycle_id = (
        cycle_id
        if cycle_id is not None
        else datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    )

    lanes_payload = {
        lane: {
            "vehicle_counts": normalized_counts[lane],
            "pcu_score": pcu_scores[lane],
            "green_s": greens[lane],
            "phase_total_s": greens[lane] + clearance_per_lane,
            "clamped": clamped[lane],
        }
        for lane in LANES
    }

    return {
        "junction_id": junction_id,
        "cycle_id": resolved_cycle_id,
        "cycle_seconds": cycle_seconds,
        "yellow_s": yellow_s,
        "all_red_s": all_red_s,
        "priority_order": priority_order,
        "lanes": lanes_payload,
        "data_quality": {
            "avg_detection_confidence": resolved_confidence,
            "camera_status": normalized_camera_status,
            "fallback_mode": fallback_mode,
        },
    }
