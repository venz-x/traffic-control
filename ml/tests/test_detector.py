"""Unit and CPU smoke tests for ml.detector and ml/config/zones.json."""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from ml.config_loader import load_zones_config
from ml.constants import LANES, VEHICLE_LABELS
from ml.detector import (
    DEFAULT_WEIGHTS_PATH,
    VehicleDetector,
    filter_detections_in_zone,
    normalize_polygon,
    scale_polygon,
)


def test_default_zones_json_loads_and_validates() -> None:
    zones = load_zones_config()
    assert tuple(zones.keys()) == LANES
    for lane in LANES:
        polygon = zones[lane]
        assert len(polygon) == 4
        for x, y in polygon:
            assert 0.0 <= x <= 1.0
            assert 0.0 <= y <= 1.0


def test_scale_and_normalize_polygon_round_trip() -> None:
    width, height = 1000, 500
    normalized = [
        [0.25, 0.35],
        [0.75, 0.35],
        [0.9, 0.95],
        [0.1, 0.95],
    ]

    scaled = scale_polygon(normalized, width, height)
    assert isinstance(scaled, np.ndarray)
    assert scaled.dtype == np.int32
    assert scaled.shape == (4, 2)
    assert scaled.tolist() == [
        [250, 175],
        [750, 175],
        [900, 475],
        [100, 475],
    ]

    round_tripped = normalize_polygon(scaled.tolist(), width, height)
    assert len(round_tripped) == len(normalized)
    for actual_pt, expected_pt in zip(round_tripped, normalized, strict=True):
        assert actual_pt == pytest.approx(expected_pt, abs=1e-4)


def test_filter_detections_in_zone_bottom_center_and_class_filtering() -> None:
    # Rectangular waiting zone: x in [100, 300], y in [100, 300]
    polygon = np.array(
        [[100, 100], [300, 100], [300, 300], [100, 300]],
        dtype=np.int32,
    )

    detections = [
        # Car whose bottom-center (200, 250) is inside polygon -> COUNTED
        {"class_id": 2, "conf": 0.90, "bbox": (150, 180, 250, 250)},
        # Truck overlapping polygon, but bottom-center (200, 320) is OUTSIDE -> IGNORED
        {"class_id": 7, "conf": 0.70, "bbox": (150, 220, 250, 320)},
        # Person (COCO class 0, non-vehicle) inside polygon -> IGNORED
        {"class_id": 0, "conf": 0.95, "bbox": (180, 150, 220, 240)},
        # Motorcycle whose bottom-center (300, 200) is on polygon edge -> COUNTED
        {"class_id": 3, "conf": 0.80, "bbox": (270, 150, 330, 200)},
    ]

    result = filter_detections_in_zone(detections, polygon)
    assert result["vehicle_counts"] == {
        "bicycle": 0,
        "car": 1,
        "motorcycle": 1,
        "bus": 0,
        "truck": 0,
    }
    assert result["total_vehicles"] == 2
    assert result["avg_confidence"] == 0.85
    assert len(result["in_zone_detections"]) == 2
    assert len(result["out_of_zone_detections"]) == 1
    assert result["out_of_zone_detections"][0]["label"] == "truck"


def test_filter_detections_in_zone_empty() -> None:
    polygon = np.array(
        [[100, 100], [300, 100], [300, 300], [100, 300]],
        dtype=np.int32,
    )
    result = filter_detections_in_zone([], polygon)
    assert result["vehicle_counts"] == {label: 0 for label in VEHICLE_LABELS}
    assert result["total_vehicles"] == 0
    assert result["avg_confidence"] == 0.0


def test_vehicle_detector_cpu_smoke_and_snapshot_write(tmp_path: Path) -> None:
    zones = load_zones_config()
    detector = VehicleDetector(weights_path=DEFAULT_WEIGHTS_PATH, conf=0.35)

    frame = np.zeros((480, 640, 3), dtype=np.uint8)
    snapshot_path = tmp_path / "north.jpg"
    snapshots_before = sorted(Path("ml/snapshots").iterdir())

    result = detector.count_frame(
        frame=frame,
        normalized_polygon=zones["north"],
        save_path=snapshot_path,
    )

    assert set(result.keys()) == {
        "vehicle_counts",
        "avg_confidence",
        "total_vehicles",
        "annotated_frame",
    }
    assert tuple(result["vehicle_counts"].keys()) == VEHICLE_LABELS
    assert isinstance(result["avg_confidence"], float)
    assert isinstance(result["total_vehicles"], int)
    assert isinstance(result["annotated_frame"], np.ndarray)
    assert result["annotated_frame"].shape == frame.shape

    assert snapshot_path.exists()
    written_img = cv2.imread(str(snapshot_path))
    assert written_img is not None
    assert written_img.shape == frame.shape

    assert sorted(Path("ml/snapshots").iterdir()) == snapshots_before
