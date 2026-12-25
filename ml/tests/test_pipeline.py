"""Unit and end-to-end CPU smoke tests for video sampling and ml.pipeline."""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import pytest

from ml.config_loader import load_timing_config, load_zones_config
from ml.constants import LANES, VEHICLE_LABELS
from ml.detector import DEFAULT_WEIGHTS_PATH, VehicleDetector, _write_snapshot
from ml.pipeline import TrafficPipeline, resolve_lane_sources
from ml.tests.test_timing import _assert_valid_contract


def _create_synthetic_mp4(
    path: Path,
    num_frames: int,
    fps: float = 10.0,
    width: int = 320,
    height: int = 240,
) -> Path:
    """Write a tiny synthetic MP4 clip using OpenCV mp4v codec inside tmp_path."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(path), fourcc, fps, (width, height))
    assert writer.isOpened(), f"Could not open VideoWriter for {path}"
    try:
        for idx in range(num_frames):
            frame = np.full((height, width, 3), fill_value=(idx * 7) % 256, dtype=np.uint8)
            cv2.putText(
                frame,
                f"F{idx}",
                (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX,
                1.0,
                (255, 255, 255),
                2,
            )
            writer.write(frame)
    finally:
        writer.release()
    return path


class _StubFrameDetector(VehicleDetector):
    """VehicleDetector subclass bypassing YOLO init for deterministic window tests."""

    def __init__(self, frame_responses: Sequence[dict[str, Any]]) -> None:
        self.responses = list(frame_responses)
        self.calls: list[dict[str, Any]] = []
        self._sample_idx = 0

    def count_frame(
        self,
        frame: np.ndarray,
        normalized_polygon: Sequence[Sequence[float]],
        conf: float | None = None,
        annotate: bool = False,
        save_path: str | Path | None = None,
    ) -> dict[str, Any]:
        self.calls.append(
            {
                "annotate": annotate,
                "save_path": str(save_path) if save_path is not None else None,
                "mean_pixel": float(frame.mean()),
            }
        )
        if save_path is not None:
            _write_snapshot(save_path, frame)
            return {
                "vehicle_counts": {label: 0 for label in VEHICLE_LABELS},
                "avg_confidence": 0.0,
                "total_vehicles": 0,
                "annotated_frame": frame,
            }

        resp = self.responses[min(self._sample_idx, len(self.responses) - 1)]
        self._sample_idx += 1
        counts = {label: int(resp.get(label, 0)) for label in VEHICLE_LABELS}
        return {
            "vehicle_counts": counts,
            "avg_confidence": float(resp.get("avg_confidence", 0.0)),
            "total_vehicles": sum(counts.values()),
            "annotated_frame": None,
        }


class _StubLaneWindowDetector:
    """Duck-typed detector stub for deterministic 4-lane pipeline tests."""

    def __init__(self, per_lane: dict[str, dict[str, Any] | Exception]) -> None:
        self.per_lane = per_lane
        self.seen_lanes: list[str] = []

    def count_video_window(
        self,
        source_path: str | Path,
        normalized_polygon: Sequence[Sequence[float]],
        sample_fps: float = 2.0,
        window_seconds: float = 5.0,
        conf: float | None = None,
        save_path: str | Path | None = None,
    ) -> dict[str, Any]:
        lane = Path(source_path).stem
        self.seen_lanes.append(lane)
        outcome = self.per_lane[lane]
        if isinstance(outcome, Exception):
            raise outcome
        return outcome


def test_resolve_lane_sources_defaults_and_overrides(tmp_path: Path) -> None:
    custom_west = tmp_path / "custom_west.mp4"
    sources = resolve_lane_sources(tmp_path / "clips", {"west": custom_west})
    assert sources == {
        "north": tmp_path / "clips" / "north.mp4",
        "south": tmp_path / "clips" / "south.mp4",
        "east": tmp_path / "clips" / "east.mp4",
        "west": custom_west,
    }

    with pytest.raises(ValueError, match="Unknown lanes"):
        resolve_lane_sources(tmp_path, {"northwest": custom_west})


def test_count_video_window_stride_averaging_and_snapshot(tmp_path: Path) -> None:
    clip = _create_synthetic_mp4(tmp_path / "north.mp4", num_frames=30, fps=10.0)
    zones = load_zones_config()
    snapshot_path = tmp_path / "snapshots" / "north.jpg"

    # At 10 FPS, sample_fps=2.0 -> stride=5; window_seconds=3.0 -> 30 frames -> 6 samples
    stub = _StubFrameDetector(
        [
            {"car": 2, "motorcycle": 1, "avg_confidence": 0.80},
            {"car": 4, "motorcycle": 1, "avg_confidence": 0.90},
            {"car": 6, "motorcycle": 4, "avg_confidence": 0.70},  # highest total=10
            {"car": 0, "motorcycle": 0, "avg_confidence": 0.0},   # zero detections ignored in avg conf
            {"car": 4, "motorcycle": 0, "avg_confidence": 0.80},
            {"car": 2, "motorcycle": 0, "avg_confidence": 0.80},
        ]
    )

    result = stub.count_video_window(
        source_path=clip,
        normalized_polygon=zones["north"],
        sample_fps=2.0,
        window_seconds=3.0,
        save_path=snapshot_path,
    )

    assert result["frames_sampled"] == 6
    # cars: (2+4+6+0+4+2)/6 = 3.0 -> 3; motorcycles: (1+1+4+0+0+0)/6 = 1.0 -> 1
    assert result["vehicle_counts"] == {
        "bicycle": 0,
        "car": 3,
        "motorcycle": 1,
        "bus": 0,
        "truck": 0,
    }
    assert result["total_vehicles"] == 4
    # avg_confidence across 5 frames with detections: (0.8+0.9+0.7+0.8+0.8)/5 = 0.80
    assert result["avg_confidence"] == 0.8
    assert result["snapshot_path"] == str(snapshot_path)
    assert snapshot_path.is_file()

    # 6 non-annotated sampling calls + 1 final annotated snapshot call
    assert len(stub.calls) == 7
    assert all(call["annotate"] is False and call["save_path"] is None for call in stub.calls[:6])
    assert stub.calls[-1]["annotate"] is True
    assert stub.calls[-1]["save_path"] == str(snapshot_path)
    # Winning frame was sample index 2 (highest total_vehicles=10)
    assert stub.calls[-1]["mean_pixel"] == pytest.approx(stub.calls[2]["mean_pixel"], abs=1e-6)


def test_count_video_window_shorter_than_window(tmp_path: Path) -> None:
    # Only 8 frames at 10 FPS (0.8s) with 5s window -> stride=5 samples frames 0 and 5
    clip = _create_synthetic_mp4(tmp_path / "short.mp4", num_frames=8, fps=10.0)
    zones = load_zones_config()
    stub = _StubFrameDetector([{"car": 0, "avg_confidence": 0.0}])
    snapshot_path = tmp_path / "short.jpg"

    result = stub.count_video_window(
        source_path=clip,
        normalized_polygon=zones["north"],
        sample_fps=2.0,
        window_seconds=5.0,
        save_path=snapshot_path,
    )

    assert result["frames_sampled"] == 2
    assert result["total_vehicles"] == 0
    assert result["avg_confidence"] == 0.0
    assert snapshot_path.is_file()
    # When all frames have 0 vehicles, snapshot uses the last sampled frame (sample idx 1)
    assert stub.calls[-1]["mean_pixel"] == pytest.approx(stub.calls[1]["mean_pixel"], abs=1e-6)


def test_count_video_window_errors_and_validation(tmp_path: Path) -> None:
    zones = load_zones_config()
    stub = _StubFrameDetector([{"car": 1, "avg_confidence": 0.8}])

    with pytest.raises(ValueError, match="sample_fps"):
        stub.count_video_window(tmp_path / "a.mp4", zones["north"], sample_fps=0)

    with pytest.raises(ValueError, match="window_seconds"):
        stub.count_video_window(tmp_path / "a.mp4", zones["north"], window_seconds=-1)

    with pytest.raises(FileNotFoundError):
        stub.count_video_window(tmp_path / "missing.mp4", zones["north"])

    # Directory path (exists, but not a file) should raise FileNotFoundError
    with pytest.raises(FileNotFoundError):
        stub.count_video_window(tmp_path, zones["north"])

    corrupt = tmp_path / "corrupt.mp4"
    corrupt.write_bytes(b"not a real mp4 file")
    with pytest.raises(RuntimeError):
        stub.count_video_window(corrupt, zones["north"])


def test_pipeline_run_cycle_all_lanes_ok(tmp_path: Path) -> None:
    timing_config = load_timing_config()
    stub = _StubLaneWindowDetector(
        {
            "north": {
                "vehicle_counts": {"bicycle": 0, "car": 18, "motorcycle": 10, "bus": 4, "truck": 0},
                "avg_confidence": 0.84,
                "total_vehicles": 32,
                "frames_sampled": 10,
                "snapshot_path": str(tmp_path / "north.jpg"),
            },
            "south": {
                "vehicle_counts": {"bicycle": 0, "car": 10, "motorcycle": 6, "bus": 1, "truck": 1},
                "avg_confidence": 0.78,
                "total_vehicles": 18,
                "frames_sampled": 10,
                "snapshot_path": str(tmp_path / "south.jpg"),
            },
            "east": {
                "vehicle_counts": {"bicycle": 0, "car": 24, "motorcycle": 12, "bus": 2, "truck": 2},
                "avg_confidence": 0.82,
                "total_vehicles": 40,
                "frames_sampled": 10,
                "snapshot_path": str(tmp_path / "east.jpg"),
            },
            "west": {
                "vehicle_counts": {"bicycle": 0, "car": 4, "motorcycle": 4, "bus": 0, "truck": 0},
                "avg_confidence": 0.80,
                "total_vehicles": 8,
                "frames_sampled": 10,
                "snapshot_path": str(tmp_path / "west.jpg"),
            },
        }
    )

    pipeline = TrafficPipeline(detector=stub, clips_dir=tmp_path, snapshots_dir=tmp_path)
    payload = pipeline.run_cycle(cycle_id="2026-12-25T10:00:00Z")

    _assert_valid_contract(payload, timing_config)
    assert payload["priority_order"] == ["east", "north", "south", "west"]
    assert payload["lanes"]["east"]["green_s"] == 115
    assert payload["lanes"]["north"]["green_s"] == 93
    assert payload["lanes"]["south"]["green_s"] == 52
    assert payload["lanes"]["west"]["green_s"] == 16
    assert payload["data_quality"]["avg_detection_confidence"] == 0.81
    assert payload["data_quality"]["camera_status"] == {lane: "ok" for lane in LANES}
    assert payload["data_quality"]["fallback_mode"] is False


def test_pipeline_single_lane_failure_resilience(tmp_path: Path) -> None:
    timing_config = load_timing_config()
    stub = _StubLaneWindowDetector(
        {
            "north": {
                "vehicle_counts": {"bicycle": 0, "car": 20, "motorcycle": 0, "bus": 0, "truck": 0},
                "avg_confidence": 0.85,
                "total_vehicles": 20,
                "frames_sampled": 5,
                "snapshot_path": None,
            },
            "south": {
                "vehicle_counts": {"bicycle": 0, "car": 10, "motorcycle": 0, "bus": 0, "truck": 0},
                "avg_confidence": 0.75,
                "total_vehicles": 10,
                "frames_sampled": 5,
                "snapshot_path": None,
            },
            "east": {
                "vehicle_counts": {"bicycle": 0, "car": 5, "motorcycle": 0, "bus": 0, "truck": 0},
                "avg_confidence": 0.80,
                "total_vehicles": 5,
                "frames_sampled": 5,
                "snapshot_path": None,
            },
            "west": RuntimeError("Corrupt stream on west approach"),
        }
    )

    pipeline = TrafficPipeline(detector=stub, clips_dir=tmp_path, snapshots_dir=tmp_path)
    payload = pipeline.run_cycle()

    _assert_valid_contract(payload, timing_config)
    assert payload["data_quality"]["camera_status"] == {
        "north": "ok",
        "south": "ok",
        "east": "ok",
        "west": "error",
    }
    assert payload["data_quality"]["fallback_mode"] is True
    assert payload["data_quality"]["avg_detection_confidence"] == 0.8
    assert payload["lanes"]["west"]["vehicle_counts"] == {label: 0 for label in VEHICLE_LABELS}
    assert all(payload["lanes"][lane]["green_s"] == 69 for lane in LANES)


def test_pipeline_all_lanes_missing_and_invalid_sampling_args(tmp_path: Path) -> None:
    timing_config = load_timing_config()
    stub = _StubFrameDetector([])
    pipeline = TrafficPipeline(
        detector=stub,
        clips_dir=tmp_path / "empty_clips",
        snapshots_dir=tmp_path / "snapshots",
    )

    # Invalid sampling args must raise ValueError (not be swallowed as camera errors)
    with pytest.raises(ValueError, match="sample_fps"):
        pipeline.run_cycle(sample_fps=0)
    with pytest.raises(ValueError, match="window_seconds"):
        pipeline.run_cycle(window_seconds=-2)

    payload = pipeline.run_cycle()
    _assert_valid_contract(payload, timing_config)
    assert payload["data_quality"]["camera_status"] == {lane: "error" for lane in LANES}
    assert payload["data_quality"]["fallback_mode"] is True
    assert payload["data_quality"]["avg_detection_confidence"] == 0.0
    assert all(payload["lanes"][lane]["green_s"] == 69 for lane in LANES)


def test_pipeline_end_to_end_cpu_smoke(tmp_path: Path) -> None:
    timing_config = load_timing_config()
    clips_dir = tmp_path / "clips"
    snapshots_dir = tmp_path / "snapshots"
    for lane in LANES:
        _create_synthetic_mp4(clips_dir / f"{lane}.mp4", num_frames=6, fps=10.0)

    snapshots_before = sorted(Path("ml/snapshots").iterdir())
    detector = VehicleDetector(weights_path=DEFAULT_WEIGHTS_PATH, conf=0.35)
    pipeline = TrafficPipeline(
        detector=detector,
        clips_dir=clips_dir,
        snapshots_dir=snapshots_dir,
        sample_fps=2.0,
        window_seconds=1.0,
    )

    payload = pipeline.run_cycle()
    _assert_valid_contract(payload, timing_config)
    assert payload["data_quality"]["camera_status"] == {lane: "ok" for lane in LANES}
    assert payload["data_quality"]["fallback_mode"] is False

    for lane in LANES:
        snap = snapshots_dir / f"{lane}.jpg"
        assert snap.is_file()
        img = cv2.imread(str(snap))
        assert img is not None
        assert img.shape == (240, 320, 3)

    assert sorted(Path("ml/snapshots").iterdir()) == snapshots_before
