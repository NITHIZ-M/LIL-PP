"""System status, mode switching, and shutdown API routes."""

from fastapi import APIRouter, Depends

from app.api.dependencies import get_vision_system, run_sync
from app.schemas.system_schemas import (
    ModeChangeRequest,
    ModeChangeResponse,
    ShutdownResponse,
    StatusResponse,
    SystemStatusData,
)
from app.services.vision_system import VisionSystem

router = APIRouter()


@router.get("/status", response_model=StatusResponse)
async def status(
    vision_system: VisionSystem = Depends(get_vision_system),
) -> StatusResponse:
    """Return runtime status and capability availability."""
    return StatusResponse(
        status="success",
        data=SystemStatusData(**vision_system.get_status()),
    )


@router.post("/change_mode", response_model=ModeChangeResponse)
async def change_mode(
    payload: ModeChangeRequest,
    vision_system: VisionSystem = Depends(get_vision_system),
) -> ModeChangeResponse:
    """Switch the active vision assistance mode."""
    mode = vision_system.set_mode(payload.mode)
    spoken = f"{mode.value.replace('_', ' ')} mode activated"
    audio = await run_sync(vision_system.speech.text_to_speech, spoken)
    return ModeChangeResponse(status="success", mode=mode, audio=audio)


@router.post("/shutdown", response_model=ShutdownResponse)
async def shutdown(
    vision_system: VisionSystem = Depends(get_vision_system),
) -> ShutdownResponse:
    """Release hardware resources held by the vision system."""
    vision_system.shutdown()
    return ShutdownResponse(status="success")
