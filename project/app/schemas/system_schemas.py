"""Schemas for system status, mode control, and shutdown endpoints."""

from pydantic import BaseModel

from app.core.settings import VisionMode


class ModeChangeRequest(BaseModel):
    """Payload for switching the active vision assistance mode."""

    mode: VisionMode


class ModeChangeResponse(BaseModel):
    """Response confirming the active mode."""

    status: str
    mode: VisionMode
    audio: str | None = None


class SystemStatusData(BaseModel):
    """Runtime health and capability flags for the vision system."""

    running: bool
    current_mode: VisionMode
    camera_available: bool
    microphone_available: bool
    gemini_available: bool
    ocr_available: bool


class StatusResponse(BaseModel):
    """Wrapper response for `/api/status`."""

    status: str
    data: SystemStatusData


class ShutdownResponse(BaseModel):
    """Response returned when shutting down hardware resources."""

    status: str
