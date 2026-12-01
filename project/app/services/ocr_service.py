"""Tesseract OCR service for extracting text from camera frames."""

import os
from pathlib import Path
import shutil

import cv2
import numpy as np
import pytesseract

from app.core.logging import get_logger
from app.core.settings import Settings, get_settings

logger = get_logger(__name__)

_COMMON_TESSERACT_PATHS = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
)


class OCRService:
    """Wrapper around `pytesseract` with binary discovery and availability status."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.tesseract_cmd: str | None = self._resolve_tesseract_cmd()
        self.available = self.tesseract_cmd is not None

        if self.tesseract_cmd:
            pytesseract.pytesseract.tesseract_cmd = self.tesseract_cmd
        else:
            logger.warning("Tesseract binary not found; OCR mode requires Tesseract OCR installed.")

    def _resolve_tesseract_cmd(self) -> str | None:
        configured = self.settings.tesseract_cmd
        if configured and Path(configured).is_file():
            return configured

        on_path = shutil.which("tesseract")
        if on_path:
            return on_path

        for candidate in _COMMON_TESSERACT_PATHS:
            if os.path.isfile(candidate):
                return candidate

        return None

    def extract_text(self, frame: np.ndarray) -> str:
        """Extract visible text from a BGR image frame."""
        if not self.available:
            raise RuntimeError(
                "Tesseract OCR is not installed or not configured via TESSERACT_CMD."
            )

        img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        text = pytesseract.image_to_string(img_rgb).strip()
        return text or "No text detected."
