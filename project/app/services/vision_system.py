"""Vision Assistance System orchestration facade."""

import base64
import threading
from typing import Any

import cv2
import numpy as np

from app.core.constants import (
    ALLOWED_DATA_URL_PREFIXES,
    MAX_IMAGE_BYTES,
    MAX_IMAGE_DIMENSION,
)
from app.core.logging import get_logger
from app.core.settings import Settings, VisionMode, get_settings
from app.services.gemini_vision_service import GeminiVisionService
from app.services.obstacle_detector import ObstacleDetector
from app.services.ocr_service import OCRService
from app.services.speech_service import SpeechService

logger = get_logger(__name__)

_COMMAND_MODE_KEYWORDS: tuple[tuple[str, VisionMode], ...] = (
    ("navigation", VisionMode.NAVIGATION),
    ("object", VisionMode.OBJECT),
    ("environment", VisionMode.ENVIRONMENT),
    ("sign", VisionMode.ROAD_SIGN),
    ("ocr", VisionMode.OCR),
)


class VisionSystem:
    """Thread-safe coordinator for camera state, vision analyzers, OCR, and speech feedback."""

    def __init__(
        self,
        settings: Settings | None = None,
        speech: SpeechService | None = None,
        gemini: GeminiVisionService | None = None,
        ocr: OCRService | None = None,
        obstacle_detector: ObstacleDetector | None = None,
        init_camera: bool | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self._lock = threading.RLock()
        self.running = True
        self.current_mode = VisionMode.NAVIGATION
        self.detailed_feedback = True

        enable_mic = not self.settings.is_vercel
        should_init_camera = (not self.settings.is_vercel) if init_camera is None else init_camera

        self.speech = speech or SpeechService(enable_microphone=enable_mic)
        self.gemini = gemini or GeminiVisionService(self.settings)
        self.ocr = ocr or OCRService(self.settings)
        self.obstacle_detector = obstacle_detector or ObstacleDetector()

        self.cap: cv2.VideoCapture | None = None
        self.camera_available = False
        if should_init_camera:
            self.setup_camera()

    def setup_camera(self, max_indices: int = 3) -> None:
        """Probe available OpenCV video capture devices."""
        with self._lock:
            self.cap = None
            self.camera_available = False

            for index in range(max_indices):
                cap = cv2.VideoCapture(index)
                if cap.isOpened():
                    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
                    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
                    self.cap = cap
                    self.camera_available = True
                    logger.info("Initialized OpenCV camera at index %d.", index)
                    return
                cap.release()

            logger.info("No local OpenCV camera detected; client webcam capture remains available.")

    @staticmethod
    def decode_base64_image(image_data: str) -> np.ndarray:
        """Decode and validate a data URL or raw base64 string into an OpenCV BGR frame."""
        if not image_data or not isinstance(image_data, str):
            raise ValueError("Image payload is empty.")

        trimmed = image_data.strip()
        if trimmed.lower().startswith("data:"):
            lowered = trimmed.lower()
            if not any(lowered.startswith(prefix) for prefix in ALLOWED_DATA_URL_PREFIXES):
                raise ValueError("Unsupported image data URL format.")
            encoded = trimmed.split(",", 1)[1]
        else:
            encoded = trimmed

        image_bytes = base64.b64decode(encoded.strip(), validate=True)
        if not image_bytes:
            raise ValueError("Image payload is empty.")
        if len(image_bytes) > MAX_IMAGE_BYTES:
            raise ValueError("Image exceeds the 5 MB size limit.")

        nparr = np.frombuffer(image_bytes, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if frame is None:
            raise ValueError("Unable to decode image bytes.")

        height, width = frame.shape[:2]
        if height > MAX_IMAGE_DIMENSION or width > MAX_IMAGE_DIMENSION:
            raise ValueError(f"Image dimensions exceed {MAX_IMAGE_DIMENSION}px limit.")
        return frame

    def _analyze_navigation(self, frame: np.ndarray) -> tuple[str, list[dict[str, Any]]]:
        obstacles = self.obstacle_detector.detect(frame)
        if not obstacles:
            return "Path is clear.", []

        closest = min(obstacles, key=lambda item: item["distance"])
        summary = (
            f"{closest['type']} detected {closest['zone']}, "
            f"{int(closest['distance'])} cm away."
        )
        detections = [
            {
                "label": item["type"],
                "zone": item["zone"],
                "distance_cm": int(item["distance"]),
                "bbox": list(item["bbox"]),
            }
            for item in obstacles
        ]
        return summary, detections

    def _analyze_with_gemini(
        self,
        frame: np.ndarray,
        mode: VisionMode,
    ) -> tuple[str, list[dict[str, Any]] | None]:
        if not self.gemini.available:
            return "AI features unavailable.", None

        data = self.gemini.analyze_image(frame, mode)
        if data is None:
            return "AI analysis failed.", None

        if isinstance(data, list):
            items = [item for item in data if isinstance(item, dict)]
            labels = [str(item.get("label", "")).strip() for item in items]
            labels = [label for label in labels if label]
            summary = ". ".join(labels) if labels else f"No {mode.value} detected."
            return summary, items

        return str(data), None

    def _analyze_frame(
        self,
        frame: np.ndarray,
        mode: VisionMode,
    ) -> tuple[str, list[dict[str, Any]] | None]:
        if mode == VisionMode.NAVIGATION:
            return self._analyze_navigation(frame)
        if mode in {VisionMode.OBJECT, VisionMode.ENVIRONMENT, VisionMode.ROAD_SIGN}:
            return self._analyze_with_gemini(frame, mode)
        if mode == VisionMode.OCR:
            return self.ocr.extract_text(frame), None
        raise ValueError(f"Unsupported mode: {mode}")

    def process_image(self, image_data: str, mode: VisionMode | str) -> dict[str, Any]:
        """Decode `image_data`, analyze it for `mode`, and return result + TTS audio."""
        try:
            resolved_mode = mode if isinstance(mode, VisionMode) else VisionMode(mode)
            frame = self.decode_base64_image(image_data)
            result, detections = self._analyze_frame(frame, resolved_mode)
            audio = self.speech.text_to_speech(result)
            return {
                "status": "success",
                "result": result,
                "text": result,
                "audio": audio,
                "detections": detections,
            }
        except Exception as exc:
            logger.error("Image processing failed (%s): %s", mode, exc)
            return {"status": "error", "error": str(exc)}

    def detect_obstacles(self, frame: np.ndarray) -> list[dict[str, Any]]:
        """Delegate obstacle detection to `ObstacleDetector`."""
        return self.obstacle_detector.detect(frame)

    def process_command(self, command: str | None) -> bool:
        """Update `current_mode` if `command` matches a known mode keyword."""
        if not command:
            return False

        normalized = command.lower()
        for keyword, target_mode in _COMMAND_MODE_KEYWORDS:
            if keyword in normalized:
                with self._lock:
                    self.current_mode = target_mode
                return True

        return False

    def set_mode(self, mode: VisionMode | str) -> VisionMode:
        """Validate and activate a new operating mode."""
        resolved = mode if isinstance(mode, VisionMode) else VisionMode(mode)
        with self._lock:
            self.current_mode = resolved
        return resolved

    def get_status(self) -> dict[str, Any]:
        """Return a thread-safe snapshot of runtime status and service availability."""
        with self._lock:
            return {
                "running": self.running,
                "current_mode": self.current_mode,
                "camera_available": self.camera_available,
                "microphone_available": self.speech.microphone_available,
                "gemini_available": self.gemini.available,
                "ocr_available": self.ocr.available,
            }

    def shutdown(self) -> None:
        """Release camera and mark the system as stopped."""
        with self._lock:
            self.running = False
            if self.cap is not None:
                self.cap.release()
                self.cap = None
            self.camera_available = False
