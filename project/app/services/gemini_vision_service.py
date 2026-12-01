"""Google Gemini multimodal vision analysis service."""

import json
import re
from typing import Any

import cv2
import google.generativeai as genai
import numpy as np

from app.core.logging import get_logger
from app.core.settings import Settings, VisionMode, get_settings

logger = get_logger(__name__)

_MODE_PROMPTS: dict[VisionMode, str] = {
    VisionMode.ROAD_SIGN: (
        "You are a road sign detection system for visually impaired users. "
        "Analyze this image and identify all road signs. "
        "Return ONLY a JSON array of objects with double-quoted keys: "
        '[{"label": "sign type", "meaning": "what it means", "position": "left/center/right"}].'
    ),
    VisionMode.OBJECT: (
        "You are an object identification system for visually impaired users. "
        "Analyze this image and identify all important objects. "
        "Return ONLY a JSON array of objects with double-quoted keys: "
        '[{"label": "object type", "description": "brief description", '
        '"position": "position", "distance": "distance estimate"}].'
    ),
    VisionMode.ENVIRONMENT: (
        "You are an environment description system for visually impaired users. "
        "Analyze this image and provide a concise description of the scene. "
        "Return ONLY a plain text description in a single paragraph."
    ),
}


def strip_markdown_fences(text: str) -> str:
    """Remove surrounding markdown code fences from an LLM response."""
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


class GeminiVisionService:
    """Client wrapper around Google Gemini for scene, object, and road-sign analysis."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.api_key = self.settings.gemini_api_key
        self.model: Any = None
        self.available = False
        self.setup()

    def setup(self) -> None:
        """Configure the Gemini client if an API key is provided."""
        if not self.api_key:
            logger.warning("Gemini API key not configured; AI vision modes disabled.")
            self.available = False
            return

        try:
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel(self.settings.gemini_model)
            self.available = True
        except Exception as exc:
            logger.error("Failed to configure Gemini client: %s", exc)
            self.model = None
            self.available = False

    def analyze_image(
        self,
        image_frame: np.ndarray,
        mode: VisionMode | str,
    ) -> list[dict[str, Any]] | str | None:
        """Analyze an OpenCV BGR frame using Gemini for the requested mode."""
        if not self.available or self.model is None:
            return None

        resolved_mode = mode if isinstance(mode, VisionMode) else VisionMode(mode)
        prompt = _MODE_PROMPTS.get(resolved_mode)
        if not prompt:
            return None

        try:
            success, buffer = cv2.imencode(".jpg", image_frame)
            if not success:
                return None

            response = self.model.generate_content([
                {"mime_type": "image/jpeg", "data": buffer.tobytes()},
                {"text": prompt},
            ])
            raw_text = (response.text or "").strip()

            if resolved_mode == VisionMode.ENVIRONMENT:
                return raw_text

            cleaned = strip_markdown_fences(raw_text)
            try:
                parsed = json.loads(cleaned)
                return parsed if isinstance(parsed, list) else []
            except json.JSONDecodeError:
                logger.warning("Gemini returned non-JSON payload for %s mode.", resolved_mode.value)
                return []
        except Exception as exc:
            logger.error("Gemini API error: %s", exc)
            return None
