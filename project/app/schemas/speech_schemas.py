"""Schemas for speech recognition and text-to-speech endpoints."""

from pydantic import BaseModel, Field, field_validator

from app.core.constants import MAX_SPEAK_TEXT_LENGTH
from app.core.settings import VisionMode


class SpeakRequest(BaseModel):
    """Payload for converting text to spoken audio."""

    text: str = Field(
        ...,
        min_length=1,
        max_length=MAX_SPEAK_TEXT_LENGTH,
        description="Text to synthesize as speech.",
    )

    @field_validator("text")
    @classmethod
    def validate_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Text must not be blank.")
        return cleaned


class SpeakResponse(BaseModel):
    """Response containing base64-encoded MP3 audio."""

    status: str
    audio: str | None = None
    error: str | None = None


class ListenResponse(BaseModel):
    """Response from listening for a voice command."""

    status: str
    command: str | None = None
    processed: bool = False
    mode: VisionMode | None = None
    audio: str | None = None
