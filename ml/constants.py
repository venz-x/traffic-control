"""Single source of truth for canonical lane names, COCO classes, and default paths."""

from __future__ import annotations

from pathlib import Path

LANES: tuple[str, ...] = ("north", "south", "east", "west")

COCO_ID_TO_LABEL: dict[int, str] = {
    1: "bicycle",
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck",
}

COCO_VEHICLE_IDS: tuple[int, ...] = tuple(COCO_ID_TO_LABEL.keys())
VEHICLE_LABELS: tuple[str, ...] = tuple(COCO_ID_TO_LABEL.values())

VALID_CAMERA_STATUSES: frozenset[str] = frozenset({"ok", "error"})

DEFAULT_TIMING_CONFIG_PATH: Path = (
    Path(__file__).resolve().parent / "config" / "timing_config.json"
)
DEFAULT_ZONES_CONFIG_PATH: Path = (
    Path(__file__).resolve().parent / "config" / "zones.json"
)
