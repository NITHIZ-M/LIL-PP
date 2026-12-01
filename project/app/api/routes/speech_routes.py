"""Voice command and text-to-speech API routes."""

from fastapi import APIRouter, Depends

from app.api.dependencies import get_vision_system, run_sync
from app.schemas.speech_schemas import ListenResponse, SpeakRequest, SpeakResponse
from app.services.vision_system import VisionSystem

router = APIRouter()


@router.post("/listen", response_model=ListenResponse)
async def listen(
    vision_system: VisionSystem = Depends(get_vision_system),
) -> ListenResponse:
    """Listen via server microphone for a voice command and apply mode updates."""
    command = await run_sync(vision_system.speech.listen_for_command)
    processed = vision_system.process_command(command)
    audio = None
    if processed:
        spoken = f"{vision_system.current_mode.value.replace('_', ' ')} mode activated"
        audio = await run_sync(vision_system.speech.text_to_speech, spoken)

    return ListenResponse(
        status="success",
        command=command,
        processed=processed,
        mode=vision_system.current_mode if processed else None,
        audio=audio,
    )


@router.post("/speak", response_model=SpeakResponse)
async def speak(
    payload: SpeakRequest,
    vision_system: VisionSystem = Depends(get_vision_system),
) -> SpeakResponse:
    """Synthesize speech audio for user-provided text."""
    audio = await run_sync(vision_system.speech.text_to_speech, payload.text)
    if audio is None:
        return SpeakResponse(status="error", error="Unable to generate speech audio.")
    return SpeakResponse(status="success", audio=audio)
