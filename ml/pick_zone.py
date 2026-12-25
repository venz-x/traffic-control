"""Interactive OpenCV waiting-zone picker saving normalized 4-point polygons."""

from __future__ import annotations

import argparse
from collections.abc import Sequence
from pathlib import Path

import cv2
import numpy as np

from ml.config_loader import load_zones_config, save_zones_config
from ml.constants import DEFAULT_ZONES_CONFIG_PATH, LANES
from ml.detector import normalize_polygon

MAX_WINDOW_WIDTH = 1280
MAX_WINDOW_HEIGHT = 720
REQUIRED_POINTS = 4


def load_first_frame(source: str | Path) -> np.ndarray:
    """Load an image or the first frame of a video file."""
    source_path = Path(source)
    if not source_path.exists():
        raise FileNotFoundError(f"Source file not found: {source_path}")

    frame = cv2.imread(str(source_path))
    if frame is not None:
        return frame

    cap = cv2.VideoCapture(str(source_path))
    try:
        ok, video_frame = cap.read()
    finally:
        cap.release()

    if not ok or video_frame is None:
        raise ValueError(f"Unable to read image or first video frame from {source_path}")
    return video_frame


def _render_picker_frame(
    base_frame: np.ndarray,
    points: Sequence[tuple[int, int]],
    lane: str,
) -> np.ndarray:
    canvas = base_frame.copy()

    for idx, (x, y) in enumerate(points, start=1):
        cv2.circle(canvas, (x, y), 6, (0, 255, 255), -1)
        cv2.putText(
            canvas,
            str(idx),
            (x + 8, y - 8),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.7,
            (0, 255, 255),
            2,
            cv2.LINE_AA,
        )

    if len(points) >= 2:
        pts_array = np.array(points, dtype=np.int32).reshape((-1, 1, 2))
        cv2.polylines(
            canvas,
            [pts_array],
            isClosed=(len(points) == REQUIRED_POINTS),
            color=(0, 255, 0) if len(points) == REQUIRED_POINTS else (0, 200, 255),
            thickness=2,
        )

    status = (
        f"Lane: {lane} | Points: {len(points)}/{REQUIRED_POINTS} | "
        "Click 4 corners clockwise | r: reset | s/Enter: save | q/Esc: quit"
    )
    cv2.putText(
        canvas,
        status,
        (12, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.65,
        (0, 0, 0),
        4,
        cv2.LINE_AA,
    )
    cv2.putText(
        canvas,
        status,
        (12, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.65,
        (255, 255, 255),
        2,
        cv2.LINE_AA,
    )
    return canvas


def pick_zone(
    lane: str,
    source: str | Path,
    zones_path: str | Path = DEFAULT_ZONES_CONFIG_PATH,
) -> list[list[float]] | None:
    """Open an OpenCV window to select 4 clockwise zone corners and save to zones.json."""
    if lane not in LANES:
        raise ValueError(f"Invalid lane {lane!r}; expected one of {LANES}")

    frame = load_first_frame(source)
    height, width = frame.shape[:2]
    points: list[tuple[int, int]] = []
    window_name = f"Pick Waiting Zone - {lane}"

    def _on_mouse(event: int, x: int, y: int, _flags: int, _param: object) -> None:
        if event == cv2.EVENT_LBUTTONDOWN and len(points) < REQUIRED_POINTS:
            points.append((x, y))

    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
    scale = min(1.0, MAX_WINDOW_WIDTH / width, MAX_WINDOW_HEIGHT / height)
    cv2.resizeWindow(
        window_name,
        max(1, int(round(width * scale))),
        max(1, int(round(height * scale))),
    )
    cv2.setMouseCallback(window_name, _on_mouse)

    try:
        while True:
            cv2.imshow(window_name, _render_picker_frame(frame, points, lane))
            key = cv2.waitKey(30) & 0xFF

            if key in (ord("q"), ord("Q"), 27):
                print("Exited without saving.")
                return None

            if key in (ord("r"), ord("R")):
                points.clear()

            if key in (ord("s"), ord("S"), 13, 10):
                if len(points) != REQUIRED_POINTS:
                    print(
                        f"Select exactly {REQUIRED_POINTS} corners before saving "
                        f"(currently {len(points)})."
                    )
                    continue

                normalized = normalize_polygon(points, width, height)
                zones = load_zones_config(zones_path)
                zones[lane] = normalized
                save_zones_config(zones, zones_path)
                print(f"Saved zone for '{lane}' to {zones_path}: {normalized}")
                return normalized
    finally:
        cv2.destroyAllWindows()


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Interactively pick a 4-corner clockwise waiting-zone polygon."
    )
    parser.add_argument("--lane", required=True, choices=LANES, help="Lane to configure")
    parser.add_argument(
        "--source",
        required=True,
        help="Path to an image or video file",
    )
    parser.add_argument(
        "--zones",
        default=str(DEFAULT_ZONES_CONFIG_PATH),
        help="Path to zones.json file",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = _build_arg_parser().parse_args(argv)
    pick_zone(lane=args.lane, source=args.source, zones_path=args.zones)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
