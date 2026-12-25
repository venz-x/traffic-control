"""4-lane traffic detection + signal timing pipeline emitting the Section 6 contract."""

from __future__ import annotations

import argparse
import json
import logging
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

from ml.config_loader import (
    load_timing_config,
    load_zones_config,
    validate_timing_config,
    validate_zones_config,
)
from ml.constants import (
    DEFAULT_TIMING_CONFIG_PATH,
    DEFAULT_ZONES_CONFIG_PATH,
    LANES,
    VEHICLE_LABELS,
)
from ml.detector import (
    DEFAULT_WEIGHTS_PATH,
    VehicleDetector,
    validate_sampling_params,
)
from ml.timing import allocate_cycle

logger = logging.getLogger(__name__)

DEFAULT_CLIPS_DIR = Path("ml/clips")
DEFAULT_SNAPSHOTS_DIR = Path("ml/snapshots")
DEFAULT_SAMPLE_FPS = 2.0
DEFAULT_WINDOW_SECONDS = 5.0
DEFAULT_JUNCTION_ID = "JUNC-01"


def resolve_lane_sources(
    clips_dir: str | Path,
    lane_sources: Mapping[str, str | Path] | None = None,
) -> dict[str, Path]:
    """Map each canonical lane to its override path or <clips_dir>/<lane>.mp4."""
    if lane_sources is not None:
        if not isinstance(lane_sources, Mapping):
            raise ValueError("lane_sources must be a mapping")
        unknown = [lane for lane in lane_sources if lane not in LANES]
        if unknown:
            raise ValueError(
                f"Unknown lanes in lane_sources: {', '.join(map(str, unknown))}"
            )

    base_dir = Path(clips_dir)
    return {
        lane: (
            Path(lane_sources[lane])
            if lane_sources is not None and lane in lane_sources
            else base_dir / f"{lane}.mp4"
        )
        for lane in LANES
    }


class TrafficPipeline:
    """Stateless 4-lane runner injecting a preloaded VehicleDetector."""

    def __init__(
        self,
        detector: Any,
        timing_config: Mapping[str, Any] | None = None,
        zones_config: Mapping[str, Any] | None = None,
        clips_dir: str | Path = DEFAULT_CLIPS_DIR,
        snapshots_dir: str | Path = DEFAULT_SNAPSHOTS_DIR,
        sample_fps: float = DEFAULT_SAMPLE_FPS,
        window_seconds: float = DEFAULT_WINDOW_SECONDS,
        junction_id: str = DEFAULT_JUNCTION_ID,
    ) -> None:
        validate_sampling_params(sample_fps, window_seconds)
        self.detector = detector
        self.timing_config = (
            validate_timing_config(timing_config) if timing_config is not None else None
        )
        self.zones_config = (
            validate_zones_config(zones_config) if zones_config is not None else None
        )
        self.clips_dir = Path(clips_dir)
        self.snapshots_dir = Path(snapshots_dir)
        self.sample_fps = float(sample_fps)
        self.window_seconds = float(window_seconds)
        self.junction_id = junction_id

    def run_cycle(
        self,
        lane_sources: Mapping[str, str | Path] | None = None,
        timing_config: Mapping[str, Any] | None = None,
        zones_config: Mapping[str, Any] | None = None,
        clips_dir: str | Path | None = None,
        snapshots_dir: str | Path | None = None,
        sample_fps: float | None = None,
        window_seconds: float | None = None,
        junction_id: str | None = None,
        cycle_id: str | None = None,
    ) -> dict[str, Any]:
        """Process all 4 approach clips, save snapshots, and allocate signal timings."""
        effective_fps, effective_window = validate_sampling_params(
            self.sample_fps if sample_fps is None else sample_fps,
            self.window_seconds if window_seconds is None else window_seconds,
        )

        if timing_config is not None:
            resolved_timing = validate_timing_config(timing_config)
        elif self.timing_config is not None:
            resolved_timing = self.timing_config
        else:
            resolved_timing = load_timing_config()

        if zones_config is not None:
            resolved_zones = validate_zones_config(zones_config)
        elif self.zones_config is not None:
            resolved_zones = self.zones_config
        else:
            resolved_zones = load_zones_config()

        effective_clips_dir = self.clips_dir if clips_dir is None else Path(clips_dir)
        effective_snapshots_dir = (
            self.snapshots_dir if snapshots_dir is None else Path(snapshots_dir)
        )
        effective_junction_id = (
            self.junction_id if junction_id is None else junction_id
        )

        sources = resolve_lane_sources(effective_clips_dir, lane_sources)

        lane_counts: dict[str, dict[str, int]] = {}
        camera_status: dict[str, str] = {}
        ok_confidences: list[float] = []

        for lane in LANES:
            snapshot_path = effective_snapshots_dir / f"{lane}.jpg"
            try:
                lane_result = self.detector.count_video_window(
                    source_path=sources[lane],
                    normalized_polygon=resolved_zones[lane],
                    sample_fps=effective_fps,
                    window_seconds=effective_window,
                    save_path=snapshot_path,
                )
            except (FileNotFoundError, RuntimeError, OSError) as exc:
                logger.warning(
                    "Lane %r source %s unreadable; falling back (%s)",
                    lane,
                    sources[lane],
                    exc,
                )
                camera_status[lane] = "error"
                lane_counts[lane] = {label: 0 for label in VEHICLE_LABELS}
                continue

            camera_status[lane] = "ok"
            lane_counts[lane] = {
                label: int(lane_result["vehicle_counts"][label])
                for label in VEHICLE_LABELS
            }
            lane_conf = float(lane_result["avg_confidence"])
            if lane_conf > 0.0:
                ok_confidences.append(lane_conf)

        avg_detection_confidence = (
            round(sum(ok_confidences) / len(ok_confidences), 2)
            if ok_confidences
            else 0.0
        )

        return allocate_cycle(
            lane_counts=lane_counts,
            config=resolved_timing,
            camera_status=camera_status,
            avg_detection_confidence=avg_detection_confidence,
            junction_id=effective_junction_id,
            cycle_id=cycle_id,
        )


def run_cycle(
    detector: Any,
    *,
    lane_sources: Mapping[str, str | Path] | None = None,
    timing_config: Mapping[str, Any] | None = None,
    zones_config: Mapping[str, Any] | None = None,
    clips_dir: str | Path = DEFAULT_CLIPS_DIR,
    snapshots_dir: str | Path = DEFAULT_SNAPSHOTS_DIR,
    sample_fps: float = DEFAULT_SAMPLE_FPS,
    window_seconds: float = DEFAULT_WINDOW_SECONDS,
    junction_id: str = DEFAULT_JUNCTION_ID,
    cycle_id: str | None = None,
) -> dict[str, Any]:
    """Convenience function executing one 4-lane TrafficPipeline cycle."""
    pipeline = TrafficPipeline(
        detector=detector,
        timing_config=timing_config,
        zones_config=zones_config,
        clips_dir=clips_dir,
        snapshots_dir=snapshots_dir,
        sample_fps=sample_fps,
        window_seconds=window_seconds,
        junction_id=junction_id,
    )
    return pipeline.run_cycle(lane_sources=lane_sources, cycle_id=cycle_id)


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Run a 4-lane smart traffic detection & signal timing cycle."
    )
    parser.add_argument(
        "--clips-dir",
        default=str(DEFAULT_CLIPS_DIR),
        help="Directory containing north.mp4, south.mp4, east.mp4, west.mp4",
    )
    parser.add_argument(
        "--snapshots-dir",
        default=str(DEFAULT_SNAPSHOTS_DIR),
        help="Directory to write annotated <lane>.jpg snapshots",
    )
    parser.add_argument(
        "--weights",
        default=DEFAULT_WEIGHTS_PATH,
        help="Path to YOLO weights file",
    )
    parser.add_argument(
        "--timing-config",
        default=str(DEFAULT_TIMING_CONFIG_PATH),
        help="Path to timing_config.json",
    )
    parser.add_argument(
        "--zones-config",
        default=str(DEFAULT_ZONES_CONFIG_PATH),
        help="Path to zones.json",
    )
    parser.add_argument(
        "--sample-fps",
        type=float,
        default=DEFAULT_SAMPLE_FPS,
        help="Video sampling rate in frames per second",
    )
    parser.add_argument(
        "--window-seconds",
        type=float,
        default=DEFAULT_WINDOW_SECONDS,
        help="Duration of video window to sample in seconds",
    )
    parser.add_argument(
        "--junction-id",
        default=DEFAULT_JUNCTION_ID,
        help="Junction identifier for the output payload",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = _build_arg_parser().parse_args(argv)
    timing_config = load_timing_config(args.timing_config)
    zones_config = load_zones_config(args.zones_config)
    detector = VehicleDetector(weights_path=args.weights)

    payload = run_cycle(
        detector=detector,
        timing_config=timing_config,
        zones_config=zones_config,
        clips_dir=args.clips_dir,
        snapshots_dir=args.snapshots_dir,
        sample_fps=args.sample_fps,
        window_seconds=args.window_seconds,
        junction_id=args.junction_id,
    )
    print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
