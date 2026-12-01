"""OpenCV-based obstacle detection and spatial zone estimation."""

from typing import TypedDict

import cv2
import numpy as np

from app.core.constants import (
    FOCAL_LENGTH,
    MIN_OBSTACLE_AREA,
    REFERENCE_OBJECT_WIDTH_CM,
    ZONES,
)


class ObstacleDetection(TypedDict):
    """Structured obstacle detection output."""

    type: str
    distance: float
    zone: str
    bbox: tuple[int, int, int, int]


class ObstacleDetector:
    """Detects foreground obstacles from edge contours and estimates distance and zone."""

    def __init__(
        self,
        focal_length: int = FOCAL_LENGTH,
        reference_width_cm: int = REFERENCE_OBJECT_WIDTH_CM,
        min_area: int = MIN_OBSTACLE_AREA,
    ) -> None:
        self.focal_length = focal_length
        self.reference_width_cm = reference_width_cm
        self.min_area = min_area

    @staticmethod
    def resolve_zone(norm_x: float) -> str:
        """Map a normalized horizontal coordinate [0, 1] to a human-readable zone."""
        for zone_name, (start, end) in ZONES.items():
            if start <= norm_x < end:
                return zone_name.replace("_", " ")
        return "far right" if norm_x >= 1.0 else "center"

    def detect(self, frame: np.ndarray) -> list[ObstacleDetection]:
        """Detect obstacles in a BGR frame and estimate their distance and zone."""
        if frame is None or frame.size == 0:
            return []

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        edges = cv2.Canny(blurred, 50, 150)
        contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        frame_width = frame.shape[1]
        obstacles: list[ObstacleDetection] = []

        for contour in contours:
            if cv2.contourArea(contour) < self.min_area:
                continue

            x, y, w, h = cv2.boundingRect(contour)
            if w <= 0 or frame_width <= 0:
                continue

            distance = (self.focal_length * self.reference_width_cm) / w
            norm_x = (x + w / 2) / frame_width

            obstacles.append(
                {
                    "type": "Object",
                    "distance": distance,
                    "zone": self.resolve_zone(norm_x),
                    "bbox": (x, y, w, h),
                }
            )

        return obstacles

    def summarize(self, frame: np.ndarray) -> str:
        """Return a spoken-friendly summary of the closest obstacle."""
        obstacles = self.detect(frame)
        if not obstacles:
            return "Path is clear."

        closest = min(obstacles, key=lambda item: item["distance"])
        return (
            f"{closest['type']} detected {closest['zone']}, "
            f"{int(closest['distance'])} cm away."
        )
