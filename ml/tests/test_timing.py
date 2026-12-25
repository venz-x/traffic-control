"""Unit tests for ml.constants, ml.config_loader, and ml.timing."""

from __future__ import annotations

import copy
from typing import Any

import pytest

from ml.config_loader import load_timing_config
from ml.constants import (
    COCO_ID_TO_LABEL,
    COCO_VEHICLE_IDS,
    LANES,
    VEHICLE_LABELS,
)
from ml.timing import allocate_cycle, calculate_pcu


def _make_counts(
    *,
    bicycle: int = 0,
    car: int = 0,
    motorcycle: int = 0,
    bus: int = 0,
    truck: int = 0,
) -> dict[str, int]:
    return {
        "bicycle": bicycle,
        "car": car,
        "motorcycle": motorcycle,
        "bus": bus,
        "truck": truck,
    }


def _assert_valid_contract(result: dict[str, Any], config: dict[str, Any]) -> None:
    """Assert Section 6 contract schema and strict timing invariants."""
    assert set(result.keys()) == {
        "junction_id",
        "cycle_id",
        "cycle_seconds",
        "yellow_s",
        "all_red_s",
        "priority_order",
        "lanes",
        "data_quality",
    }
    assert result["cycle_seconds"] == config["cycle_seconds"]
    assert result["yellow_s"] == config["yellow_s"]
    assert result["all_red_s"] == config["all_red_s"]
    assert set(result["priority_order"]) == set(LANES)
    assert len(result["priority_order"]) == len(LANES)
    assert tuple(result["lanes"].keys()) == LANES

    clearance_per_lane = config["yellow_s"] + config["all_red_s"]
    for lane in LANES:
        lane_data = result["lanes"][lane]
        assert set(lane_data.keys()) == {
            "vehicle_counts",
            "pcu_score",
            "green_s",
            "phase_total_s",
            "clamped",
        }
        assert tuple(lane_data["vehicle_counts"].keys()) == VEHICLE_LABELS
        assert isinstance(lane_data["green_s"], int)
        assert config["min_green_s"] <= lane_data["green_s"] <= config["max_green_s"]
        assert lane_data["phase_total_s"] == lane_data["green_s"] + clearance_per_lane
        assert lane_data["clamped"] in (None, "min", "max")

    assert (
        sum(result["lanes"][lane]["phase_total_s"] for lane in LANES)
        == result["cycle_seconds"]
    )

    data_quality = result["data_quality"]
    assert set(data_quality.keys()) == {
        "avg_detection_confidence",
        "camera_status",
        "fallback_mode",
    }
    assert tuple(data_quality["camera_status"].keys()) == LANES
    assert isinstance(data_quality["fallback_mode"], bool)


def test_constants_single_source_of_truth() -> None:
    assert LANES == ("north", "south", "east", "west")
    assert COCO_VEHICLE_IDS == (1, 2, 3, 5, 7)
    assert VEHICLE_LABELS == ("bicycle", "car", "motorcycle", "bus", "truck")
    assert COCO_ID_TO_LABEL == {
        1: "bicycle",
        2: "car",
        3: "motorcycle",
        5: "bus",
        7: "truck",
    }


def test_config_loader_reads_default_timing_config() -> None:
    config = load_timing_config()
    assert config == {
        "pcu_weights": {
            "bicycle": 0.2,
            "motorcycle": 0.5,
            "car": 1.0,
            "bus": 3.0,
            "truck": 3.5,
        },
        "cycle_seconds": 300,
        "yellow_s": 4,
        "all_red_s": 2,
        "min_green_s": 15,
        "max_green_s": 120,
    }


def test_spec_section_6_worked_example() -> None:
    config = load_timing_config()
    lane_counts = {
        "north": _make_counts(car=18, motorcycle=10, bus=4),
        "south": _make_counts(car=10, motorcycle=6, bus=1, truck=1),
        "east": _make_counts(car=24, motorcycle=12, bus=2, truck=2),
        "west": _make_counts(car=4, motorcycle=4),
    }

    result = allocate_cycle(
        lane_counts,
        avg_detection_confidence=0.81,
        junction_id="JUNC-01",
        cycle_id="2026-12-25T10:00:00Z",
    )
    _assert_valid_contract(result, config)

    assert result["priority_order"] == ["east", "north", "south", "west"]
    assert result["lanes"]["east"]["pcu_score"] == 43.0
    assert result["lanes"]["east"]["green_s"] == 115
    assert result["lanes"]["east"]["phase_total_s"] == 121
    assert result["lanes"]["north"]["pcu_score"] == 35.0
    assert result["lanes"]["north"]["green_s"] == 93
    assert result["lanes"]["north"]["phase_total_s"] == 99
    assert result["lanes"]["south"]["pcu_score"] == 19.5
    assert result["lanes"]["south"]["green_s"] == 52
    assert result["lanes"]["south"]["phase_total_s"] == 58
    assert result["lanes"]["west"]["pcu_score"] == 6.0
    assert result["lanes"]["west"]["green_s"] == 16
    assert result["lanes"]["west"]["phase_total_s"] == 22
    assert all(result["lanes"][lane]["clamped"] is None for lane in LANES)
    assert result["data_quality"]["avg_detection_confidence"] == 0.81
    assert result["data_quality"]["fallback_mode"] is False


def test_balanced_equal_loads() -> None:
    config = load_timing_config()
    lane_counts = {lane: _make_counts(car=10, motorcycle=4) for lane in LANES}

    result = allocate_cycle(lane_counts)
    _assert_valid_contract(result, config)

    assert result["priority_order"] == ["north", "south", "east", "west"]
    for lane in LANES:
        assert result["lanes"][lane]["pcu_score"] == 12.0
        assert result["lanes"][lane]["green_s"] == 69
        assert result["lanes"][lane]["phase_total_s"] == 75
        assert result["lanes"][lane]["clamped"] is None
    assert result["data_quality"]["fallback_mode"] is False


def test_empty_lane_hits_min_green() -> None:
    config = load_timing_config()
    lane_counts = {
        "north": _make_counts(car=20),
        "south": _make_counts(car=20),
        "east": _make_counts(car=20),
        "west": _make_counts(),
    }

    result = allocate_cycle(lane_counts)
    _assert_valid_contract(result, config)

    assert result["lanes"]["west"]["pcu_score"] == 0.0
    assert result["lanes"]["west"]["green_s"] == 15
    assert result["lanes"]["west"]["clamped"] == "min"
    for lane in ("north", "south", "east"):
        assert result["lanes"][lane]["green_s"] == 87
        assert result["lanes"][lane]["clamped"] is None


def test_extreme_single_lane_gridlock_hits_max_green() -> None:
    config = load_timing_config()
    lane_counts = {
        "north": _make_counts(car=80, bus=10, truck=10),
        "south": _make_counts(car=15),
        "east": _make_counts(car=15),
        "west": _make_counts(car=15),
    }

    result = allocate_cycle(lane_counts)
    _assert_valid_contract(result, config)

    assert result["lanes"]["north"]["green_s"] == 120
    assert result["lanes"]["north"]["clamped"] == "max"
    for lane in ("south", "east", "west"):
        assert result["lanes"][lane]["green_s"] == 52
        assert result["lanes"][lane]["clamped"] is None


def test_single_active_lane_with_three_empty_lanes() -> None:
    config = load_timing_config()
    lane_counts = {
        "north": _make_counts(car=100),
        "south": _make_counts(),
        "east": _make_counts(),
        "west": _make_counts(),
    }

    result = allocate_cycle(lane_counts)
    _assert_valid_contract(result, config)

    assert result["lanes"]["north"]["green_s"] == 120
    assert result["lanes"]["north"]["clamped"] == "max"
    for lane in ("south", "east", "west"):
        assert result["lanes"][lane]["green_s"] == 52
        assert result["lanes"][lane]["clamped"] is None


def test_simultaneous_min_and_max_clamps() -> None:
    config = load_timing_config()
    # North heavily gridlocked (> max), West empty (< min), South/East moderate
    lane_counts = {
        "north": _make_counts(car=100),
        "south": _make_counts(car=10),
        "east": _make_counts(car=10),
        "west": _make_counts(),
    }

    result = allocate_cycle(lane_counts)
    _assert_valid_contract(result, config)

    assert result["lanes"]["north"]["green_s"] == 120
    assert result["lanes"]["north"]["clamped"] == "max"
    assert result["lanes"]["west"]["green_s"] == 15
    assert result["lanes"]["west"]["clamped"] == "min"
    # Remaining 141 s split between south and east -> 71 s (south priority) and 70 s
    assert result["lanes"]["south"]["green_s"] == 71
    assert result["lanes"]["east"]["green_s"] == 70
    assert result["lanes"]["south"]["clamped"] is None
    assert result["lanes"]["east"]["clamped"] is None


def test_simultaneous_clamp_avoids_false_min_lock_under_extreme_dominance() -> None:
    config = load_timing_config()
    # Initially South (50) and East (50) dip below 15 s only because North (1000) is uncapped.
    # Dominant-side locking caps North first, freeing green so only West clamps at min.
    lane_counts = {
        "north": _make_counts(car=1000),
        "south": _make_counts(car=50),
        "east": _make_counts(car=50),
        "west": _make_counts(car=10),
    }

    result = allocate_cycle(lane_counts)
    _assert_valid_contract(result, config)

    assert result["lanes"]["north"]["green_s"] == 120
    assert result["lanes"]["north"]["clamped"] == "max"
    assert result["lanes"]["west"]["green_s"] == 15
    assert result["lanes"]["west"]["clamped"] == "min"
    assert result["lanes"]["south"]["clamped"] is None
    assert result["lanes"]["east"]["clamped"] is None
    assert result["lanes"]["south"]["green_s"] + result["lanes"]["east"]["green_s"] == 141


def test_all_zero_vehicle_counts_equal_split() -> None:
    config = load_timing_config()
    lane_counts = {lane: _make_counts() for lane in LANES}

    result = allocate_cycle(lane_counts)
    _assert_valid_contract(result, config)

    for lane in LANES:
        assert result["lanes"][lane]["pcu_score"] == 0.0
        assert result["lanes"][lane]["green_s"] == 69
        assert result["lanes"][lane]["phase_total_s"] == 75
        assert result["lanes"][lane]["clamped"] is None
    assert result["priority_order"] == ["north", "south", "east", "west"]
    assert result["data_quality"]["fallback_mode"] is False


@pytest.mark.parametrize(
    "camera_status",
    [
        {"north": "ok", "south": "ok", "east": "ok", "west": "error"},
        {"west": "error"},
    ],
)
def test_camera_failure_triggers_fallback_mode(camera_status: dict[str, str]) -> None:
    config = load_timing_config()
    lane_counts = {
        "north": _make_counts(car=50),
        "south": _make_counts(car=5),
        "east": _make_counts(car=20),
        "west": _make_counts(),
    }

    result = allocate_cycle(lane_counts, camera_status=camera_status)
    _assert_valid_contract(result, config)

    assert result["data_quality"]["fallback_mode"] is True
    assert result["data_quality"]["camera_status"] == {
        "north": "ok",
        "south": "ok",
        "east": "ok",
        "west": "error",
    }
    for lane in LANES:
        assert result["lanes"][lane]["green_s"] == 69
        assert result["lanes"][lane]["phase_total_s"] == 75
        assert result["lanes"][lane]["clamped"] is None


@pytest.mark.parametrize("cycle_seconds", [180, 120, 179])
def test_alternate_cycle_lengths(cycle_seconds: int) -> None:
    config = copy.deepcopy(load_timing_config())
    config["cycle_seconds"] = cycle_seconds

    lane_counts = {
        "north": _make_counts(car=18, motorcycle=10, bus=4),
        "south": _make_counts(car=10, motorcycle=6, bus=1, truck=1),
        "east": _make_counts(car=24, motorcycle=12, bus=2, truck=2),
        "west": _make_counts(car=4, motorcycle=4),
    }

    result = allocate_cycle(lane_counts, config=config)
    _assert_valid_contract(result, config)


def test_invalid_configs_and_inputs_raise_value_error() -> None:
    base_config = load_timing_config()
    counts = {lane: _make_counts(car=5) for lane in LANES}

    # G_total too small for 4 * min_green_s (36 < 60)
    too_short = copy.deepcopy(base_config)
    too_short["cycle_seconds"] = 60
    with pytest.raises(ValueError, match="Impossible timing bounds"):
        allocate_cycle(counts, config=too_short)

    # G_total too large for 4 * max_green_s (576 > 480)
    too_long = copy.deepcopy(base_config)
    too_long["cycle_seconds"] = 600
    with pytest.raises(ValueError, match="Impossible timing bounds"):
        allocate_cycle(counts, config=too_long)

    # min_green_s > max_green_s
    inverted_bounds = copy.deepcopy(base_config)
    inverted_bounds["min_green_s"] = 130
    with pytest.raises(ValueError, match="min_green_s cannot exceed max_green_s"):
        allocate_cycle(counts, config=inverted_bounds)

    # Negative vehicle count
    with pytest.raises(ValueError, match="cannot be negative"):
        calculate_pcu({"car": -1}, base_config["pcu_weights"])

    # Invalid camera status
    with pytest.raises(ValueError, match="Invalid camera_status"):
        allocate_cycle(counts, camera_status={"north": "offline"})


def test_priority_tie_breaking_order() -> None:
    config = load_timing_config()
    # south and west tied at 20.0; north and east tied at 10.0
    lane_counts = {
        "north": _make_counts(car=10),
        "south": _make_counts(car=20),
        "east": _make_counts(car=10),
        "west": _make_counts(car=20),
    }

    result = allocate_cycle(lane_counts)
    _assert_valid_contract(result, config)

    assert result["priority_order"] == ["south", "west", "north", "east"]
    assert result["lanes"]["south"]["green_s"] == 92
    assert result["lanes"]["west"]["green_s"] == 92
    assert result["lanes"]["north"]["green_s"] == 46
    assert result["lanes"]["east"]["green_s"] == 46
