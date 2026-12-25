"""Shared JSON config loader and validators for ml/."""

from __future__ import annotations

import json
import math
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from ml.constants import (
    DEFAULT_TIMING_CONFIG_PATH,
    DEFAULT_ZONES_CONFIG_PATH,
    LANES,
    VEHICLE_LABELS,
)

_REQUIRED_TIMING_KEYS: tuple[str, ...] = (
    "pcu_weights",
    "cycle_seconds",
    "yellow_s",
    "all_red_s",
    "min_green_s",
    "max_green_s",
)


def _is_finite_number(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def _is_strict_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _load_json_dict(path: Path | str) -> dict[str, Any]:
    config_path = Path(path)
    with config_path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    if not isinstance(data, dict):
        raise ValueError(f"Expected JSON object in {config_path}, got {type(data).__name__}")
    return data


def validate_timing_config(config: Mapping[str, Any]) -> dict[str, Any]:
    """Validate and normalize a timing configuration dictionary."""
    if not isinstance(config, Mapping):
        raise ValueError("Timing config must be a mapping")

    missing = [key for key in _REQUIRED_TIMING_KEYS if key not in config]
    if missing:
        raise ValueError(f"Timing config missing required keys: {', '.join(missing)}")

    raw_weights = config["pcu_weights"]
    if not isinstance(raw_weights, Mapping):
        raise ValueError("pcu_weights must be a mapping")

    pcu_weights: dict[str, float] = {}
    for label in VEHICLE_LABELS:
        if label not in raw_weights:
            raise ValueError(f"pcu_weights missing vehicle label: {label!r}")
        weight = raw_weights[label]
        if not _is_finite_number(weight) or weight < 0:
            raise ValueError(f"pcu_weights[{label!r}] must be a non-negative number")
        pcu_weights[label] = float(weight)

    int_fields: dict[str, int] = {}
    for field in ("cycle_seconds", "yellow_s", "all_red_s", "min_green_s", "max_green_s"):
        value = config[field]
        if not _is_strict_int(value):
            raise ValueError(f"{field} must be an integer")
        if field == "cycle_seconds":
            if value <= 0:
                raise ValueError("cycle_seconds must be positive")
        elif value < 0:
            raise ValueError(f"{field} cannot be negative")
        int_fields[field] = value

    if int_fields["min_green_s"] > int_fields["max_green_s"]:
        raise ValueError("min_green_s cannot exceed max_green_s")

    return {
        "pcu_weights": pcu_weights,
        **int_fields,
    }


def load_timing_config(path: Path | str | None = None) -> dict[str, Any]:
    """Load and validate timing_config.json."""
    target = DEFAULT_TIMING_CONFIG_PATH if path is None else Path(path)
    return validate_timing_config(_load_json_dict(target))


def validate_zones_config(zones: Mapping[str, Any]) -> dict[str, list[list[float]]]:
    """Validate and normalize normalized waiting-zone polygons per lane."""
    if not isinstance(zones, Mapping):
        raise ValueError("Zones config must be a mapping")

    missing = [lane for lane in LANES if lane not in zones]
    if missing:
        raise ValueError(f"Zones config missing lanes: {', '.join(missing)}")

    normalized: dict[str, list[list[float]]] = {}
    for lane in LANES:
        polygon = zones[lane]
        if not isinstance(polygon, list) or len(polygon) < 3:
            raise ValueError(f"Zone for lane {lane!r} must have at least 3 points")

        points: list[list[float]] = []
        for idx, point in enumerate(polygon):
            if (
                not isinstance(point, (list, tuple))
                or len(point) != 2
                or not _is_finite_number(point[0])
                or not _is_finite_number(point[1])
            ):
                raise ValueError(
                    f"Zone point {idx} for lane {lane!r} must be a [x, y] pair of numbers"
                )
            x, y = float(point[0]), float(point[1])
            if not (0.0 <= x <= 1.0 and 0.0 <= y <= 1.0):
                raise ValueError(
                    f"Zone point {idx} for lane {lane!r} must be normalized within [0.0, 1.0]"
                )
            points.append([x, y])
        normalized[lane] = points

    return normalized


def load_zones_config(path: Path | str | None = None) -> dict[str, list[list[float]]]:
    """Load and validate zones.json."""
    target = DEFAULT_ZONES_CONFIG_PATH if path is None else Path(path)
    return validate_zones_config(_load_json_dict(target))


def save_zones_config(
    zones: Mapping[str, Any],
    path: Path | str | None = None,
) -> dict[str, list[list[float]]]:
    """Validate and write normalized waiting-zone polygons to zones.json."""
    validated = validate_zones_config(zones)
    target = DEFAULT_ZONES_CONFIG_PATH if path is None else Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("w", encoding="utf-8") as fh:
        json.dump(validated, fh, indent=4)
        fh.write("\n")
    return validated
