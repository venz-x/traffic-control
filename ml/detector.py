"""YOLO vehicle detector with normalized waiting-zone polygon filtering."""

from __future__ import annotations

import argparse
import json
import math
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from ultralytics import YOLO

from ml.config_loader import load_zones_config
from ml.constants import (
    COCO_ID_TO_LABEL,
    COCO_VEHICLE_IDS,
    DEFAULT_ZONES_CONFIG_PATH,
    LANES,
    VEHICLE_LABELS,
)

DEFAULT_WEIGHTS_PATH = "ml/weights/yolo26n.pt"
DEFAULT_CONFIDENCE = 0.35
DEFAULT_FALLBACK_VIDEO_FPS = 30.0


def validate_sampling_params(sample_fps: float, window_seconds: float) -> tuple[float, float]:
    """Validate positive finite video sampling parameters."""
    for name, value in (("sample_fps", sample_fps), ("window_seconds", window_seconds)):
        if (
            not isinstance(value, (int, float))
            or isinstance(value, bool)
            or not math.isfinite(value)
            or value <= 0
        ):
            raise ValueError(f"{name} must be a positive finite number, got {value!r}")
    return float(sample_fps), float(window_seconds)


def _write_snapshot(save_path: str | Path, annotated_frame: np.ndarray) -> Path:
    output_path = Path(save_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if not cv2.imwrite(str(output_path), annotated_frame):
        raise OSError(f"Failed to write annotated snapshot to {output_path}")
    return output_path


def _validate_dimensions(width: int, height: int) -> None:
    if width <= 0 or height <= 0:
        raise ValueError(f"Frame dimensions must be positive, got ({width}, {height})")


def scale_polygon(
    normalized_points: Sequence[Sequence[float]],
    width: int,
    height: int,
) -> np.ndarray:
    """Scale normalized [0.0-1.0] polygon coordinates to np.int32 pixel coordinates."""
    _validate_dimensions(width, height)
    if len(normalized_points) < 3:
        raise ValueError("Polygon must contain at least 3 points")

    scaled = [
        [int(round(float(x) * width)), int(round(float(y) * height))]
        for x, y in normalized_points
    ]
    return np.array(scaled, dtype=np.int32)


def normalize_polygon(
    pixel_points: Sequence[Sequence[float]],
    width: int,
    height: int,
) -> list[list[float]]:
    """Normalize pixel polygon coordinates into clamped [0.0-1.0] floats."""
    _validate_dimensions(width, height)
    if len(pixel_points) < 3:
        raise ValueError("Polygon must contain at least 3 points")

    normalized: list[list[float]] = []
    for x, y in pixel_points:
        nx = round(max(0.0, min(1.0, float(x) / width)), 4)
        ny = round(max(0.0, min(1.0, float(y) / height)), 4)
        normalized.append([nx, ny])
    return normalized


def filter_detections_in_zone(
    detections: Sequence[Mapping[str, Any]],
    polygon: np.ndarray,
) -> dict[str, Any]:
    """Filter vehicle detections whose bounding-box bottom-center lies inside polygon."""
    polygon_pts = np.asarray(polygon, dtype=np.int32)
    if polygon_pts.ndim != 2 or polygon_pts.shape[0] < 3 or polygon_pts.shape[1] != 2:
        raise ValueError("polygon must have shape (N, 2) with N >= 3")

    vehicle_counts: dict[str, int] = {label: 0 for label in VEHICLE_LABELS}
    in_zone_detections: list[dict[str, Any]] = []
    out_of_zone_detections: list[dict[str, Any]] = []
    in_zone_confidences: list[float] = []

    for det in detections:
        class_id = int(det["class_id"])
        label = COCO_ID_TO_LABEL.get(class_id)
        if label is None:
            continue

        x1, y1, x2, y2 = (float(v) for v in det["bbox"])
        conf = float(det["conf"])
        bottom_center = ((x1 + x2) / 2.0, y2)
        in_zone = cv2.pointPolygonTest(polygon_pts, bottom_center, False) >= 0

        enriched = {
            "class_id": class_id,
            "label": label,
            "conf": conf,
            "bbox": (x1, y1, x2, y2),
            "bottom_center": bottom_center,
            "in_zone": in_zone,
        }

        if in_zone:
            vehicle_counts[label] += 1
            in_zone_confidences.append(conf)
            in_zone_detections.append(enriched)
        else:
            out_of_zone_detections.append(enriched)

    avg_confidence = (
        round(sum(in_zone_confidences) / len(in_zone_confidences), 2)
        if in_zone_confidences
        else 0.0
    )

    return {
        "vehicle_counts": vehicle_counts,
        "avg_confidence": avg_confidence,
        "total_vehicles": sum(vehicle_counts.values()),
        "in_zone_detections": in_zone_detections,
        "out_of_zone_detections": out_of_zone_detections,
    }


def draw_annotations(
    frame: np.ndarray,
    polygon: np.ndarray,
    in_zone_detections: Sequence[Mapping[str, Any]],
    out_of_zone_detections: Sequence[Mapping[str, Any]],
) -> np.ndarray:
    """Render waiting-zone polygon and in-zone vs out-of-zone detections on a copy."""
    annotated = frame.copy()
    polygon_pts = np.asarray(polygon, dtype=np.int32).reshape((-1, 1, 2))
    cv2.polylines(annotated, [polygon_pts], isClosed=True, color=(0, 255, 255), thickness=2)

    for det in out_of_zone_detections:
        x1, y1, x2, y2 = (int(round(v)) for v in det["bbox"])
        bc_x, bc_y = (int(round(v)) for v in det["bottom_center"])
        color = (160, 160, 160)
        cv2.rectangle(annotated, (x1, y1), (x2, y2), color, 1)
        cv2.circle(annotated, (bc_x, bc_y), 4, color, -1)
        caption = f"{det['label']} {det['conf']:.2f} (out)"
        cv2.putText(
            annotated,
            caption,
            (x1, max(16, y1 - 6)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.45,
            color,
            1,
            cv2.LINE_AA,
        )

    for det in in_zone_detections:
        x1, y1, x2, y2 = (int(round(v)) for v in det["bbox"])
        bc_x, bc_y = (int(round(v)) for v in det["bottom_center"])
        color = (0, 220, 0)
        cv2.rectangle(annotated, (x1, y1), (x2, y2), color, 2)
        cv2.circle(annotated, (bc_x, bc_y), 5, (0, 0, 255), -1)
        caption = f"{det['label']} {det['conf']:.2f}"
        cv2.putText(
            annotated,
            caption,
            (x1, max(16, y1 - 6)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            color,
            2,
            cv2.LINE_AA,
        )

    summary = f"In-zone vehicles: {len(in_zone_detections)}"
    cv2.putText(
        annotated,
        summary,
        (12, 28),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.75,
        (0, 255, 255),
        2,
        cv2.LINE_AA,
    )
    return annotated


class VehicleDetector:
    """Pretrained Ultralytics YOLO detector loaded once at initialization."""

    def __init__(
        self,
        weights_path: str | Path = DEFAULT_WEIGHTS_PATH,
        conf: float = DEFAULT_CONFIDENCE,
    ) -> None:
        if not (0.0 < conf <= 1.0):
            raise ValueError(f"Confidence threshold must be in (0.0, 1.0], got {conf}")
        self.weights_path = Path(weights_path)
        self.conf = float(conf)
        self.model = YOLO(str(self.weights_path))

    def count_frame(
        self,
        frame: np.ndarray,
        normalized_polygon: Sequence[Sequence[float]],
        conf: float | None = None,
        annotate: bool = False,
        save_path: str | Path | None = None,
    ) -> dict[str, Any]:
        """Run vehicle detection on a single BGR frame and count vehicles inside polygon."""
        if not isinstance(frame, np.ndarray) or frame.size == 0 or frame.ndim < 2:
            raise ValueError("frame must be a non-empty numpy image array")

        effective_conf = self.conf if conf is None else float(conf)
        if not (0.0 < effective_conf <= 1.0):
            raise ValueError(
                f"Confidence threshold must be in (0.0, 1.0], got {effective_conf}"
            )

        height, width = frame.shape[:2]
        polygon = scale_polygon(normalized_polygon, width, height)

        results = self.model.predict(
            source=frame,
            conf=effective_conf,
            classes=list(COCO_VEHICLE_IDS),
            verbose=False,
        )

        raw_detections: list[dict[str, Any]] = []
        if results and results[0].boxes is not None and len(results[0].boxes) > 0:
            boxes = results[0].boxes
            xyxy_list = boxes.xyxy.cpu().tolist()
            cls_list = boxes.cls.cpu().tolist()
            conf_list = boxes.conf.cpu().tolist()
            for bbox, cls_id, score in zip(xyxy_list, cls_list, conf_list):
                raw_detections.append(
                    {
                        "class_id": int(cls_id),
                        "conf": float(score),
                        "bbox": tuple(float(v) for v in bbox),
                    }
                )

        filtered = filter_detections_in_zone(raw_detections, polygon)

        annotated_frame: np.ndarray | None = None
        if annotate or save_path is not None:
            annotated_frame = draw_annotations(
                frame=frame,
                polygon=polygon,
                in_zone_detections=filtered["in_zone_detections"],
                out_of_zone_detections=filtered["out_of_zone_detections"],
            )
            if save_path is not None:
                _write_snapshot(save_path, annotated_frame)

        return {
            "vehicle_counts": filtered["vehicle_counts"],
            "avg_confidence": filtered["avg_confidence"],
            "total_vehicles": filtered["total_vehicles"],
            "annotated_frame": annotated_frame,
        }

    def count_video_window(
        self,
        source_path: str | Path,
        normalized_polygon: Sequence[Sequence[float]],
        sample_fps: float = 2.0,
        window_seconds: float = 5.0,
        conf: float | None = None,
        save_path: str | Path | None = None,
    ) -> dict[str, Any]:
        """Sample a video over a time window, average per-class counts, and save 1 snapshot."""
        validated_fps, validated_window = validate_sampling_params(
            sample_fps, window_seconds
        )
        if conf is not None and not (0.0 < float(conf) <= 1.0):
            raise ValueError(f"Confidence threshold must be in (0.0, 1.0], got {conf}")

        path = Path(source_path)
        if not path.is_file():
            raise FileNotFoundError(f"Video source not found or is not a file: {path}")

        count_sums: dict[str, int] = {label: 0 for label in VEHICLE_LABELS}
        frame_confidences: list[float] = []
        frames_sampled = 0
        best_frame: np.ndarray | None = None
        best_total = -1

        cap: cv2.VideoCapture | None = None
        try:
            cap = cv2.VideoCapture(str(path))
            if not cap.isOpened():
                raise RuntimeError(f"Failed to open video source: {path}")

            native_fps = cap.get(cv2.CAP_PROP_FPS)
            if not math.isfinite(native_fps) or native_fps <= 0:
                native_fps = DEFAULT_FALLBACK_VIDEO_FPS

            stride = max(1, int(round(native_fps / validated_fps)))
            window_frames = max(1, int(round(native_fps * validated_window)))

            frame_idx = 0
            while frame_idx < window_frames:
                if not cap.grab():
                    break

                if frame_idx % stride == 0:
                    ok, frame = cap.retrieve()
                    if not ok or frame is None:
                        break

                    result = self.count_frame(
                        frame=frame,
                        normalized_polygon=normalized_polygon,
                        conf=conf,
                        annotate=False,
                        save_path=None,
                    )
                    frames_sampled += 1

                    for label in VEHICLE_LABELS:
                        count_sums[label] += int(result["vehicle_counts"][label])

                    total = int(result["total_vehicles"])
                    if total > 0:
                        frame_confidences.append(float(result["avg_confidence"]))

                    if best_total <= 0 and total == 0:
                        best_frame = frame.copy()
                        best_total = 0
                    elif total > best_total:
                        best_frame = frame.copy()
                        best_total = total

                frame_idx += 1
        except cv2.error as exc:
            raise RuntimeError(
                f"OpenCV error reading video source {path}: {exc}"
            ) from exc
        finally:
            if cap is not None:
                cap.release()

        if frames_sampled == 0 or best_frame is None:
            raise RuntimeError(f"Video source yielded zero readable frames: {path}")

        snapshot_str: str | None = None
        if save_path is not None:
            self.count_frame(
                frame=best_frame,
                normalized_polygon=normalized_polygon,
                conf=conf,
                annotate=True,
                save_path=save_path,
            )
            snapshot_str = str(save_path)

        averaged_counts = {
            label: int(round(count_sums[label] / frames_sampled))
            for label in VEHICLE_LABELS
        }
        avg_confidence = (
            round(sum(frame_confidences) / len(frame_confidences), 2)
            if frame_confidences
            else 0.0
        )

        return {
            "vehicle_counts": averaged_counts,
            "avg_confidence": avg_confidence,
            "total_vehicles": sum(averaged_counts.values()),
            "frames_sampled": frames_sampled,
            "snapshot_path": snapshot_str,
        }


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Run single-frame YOLO vehicle detection within a lane waiting zone."
    )
    parser.add_argument("--source", required=True, help="Path to input image file")
    parser.add_argument("--lane", required=True, choices=LANES, help="Lane name")
    parser.add_argument("--save", default=None, help="Optional annotated JPEG output path")
    parser.add_argument(
        "--weights",
        default=DEFAULT_WEIGHTS_PATH,
        help="Path to YOLO weights file",
    )
    parser.add_argument(
        "--zones",
        default=str(DEFAULT_ZONES_CONFIG_PATH),
        help="Path to zones.json file",
    )
    parser.add_argument(
        "--conf",
        type=float,
        default=DEFAULT_CONFIDENCE,
        help="Detection confidence threshold",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = _build_arg_parser().parse_args(argv)
    frame = cv2.imread(args.source)
    if frame is None:
        raise FileNotFoundError(f"Could not read image from {args.source}")

    zones = load_zones_config(args.zones)
    detector = VehicleDetector(weights_path=args.weights, conf=args.conf)
    result = detector.count_frame(
        frame=frame,
        normalized_polygon=zones[args.lane],
        annotate=args.save is not None,
        save_path=args.save,
    )

    output = {
        "lane": args.lane,
        "vehicle_counts": result["vehicle_counts"],
        "avg_confidence": result["avg_confidence"],
        "total_vehicles": result["total_vehicles"],
    }
    if args.save is not None:
        output["saved_snapshot"] = args.save
    print(json.dumps(output, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
