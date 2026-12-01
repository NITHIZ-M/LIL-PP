"""Schemas for vision and OCR processing endpoints."""

from typing import Any

from pydantic import BaseModel, Field

from app.core.constants import MAX_BASE64_CHARS
from app.core.settings import VisionMode


class ImageProcessRequest(BaseModel):
    """Payload for processing a captured camera frame."""

    image: str = Field(
        ...,
        min_length=1,
        max_length=MAX_BASE64_CHARS,
        description="Base64-encoded image or data URL.",
    )
    mode: VisionMode = Field(default=VisionMode.NAVIGATION, description="Vision analysis mode.")


class OCRProcessRequest(BaseModel):
    """Payload for extracting text from a captured camera frame."""

    image: str = Field(
        ...,
        min_length=1,
        max_length=MAX_BASE64_CHARS,
        description="Base64-encoded image or data URL.",
    )


class VisionProcessResponse(BaseModel):
    """Unified response returned by image and OCR processing endpoints."""

    status: str
    result: str | None = None
    text: str | None = None
    audio: str | None = None
    detections: list[dict[str, Any]] | None = None
    error: str | None = None
