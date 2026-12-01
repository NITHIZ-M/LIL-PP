"""Vision and OCR image processing API routes."""

from fastapi import APIRouter, Depends

from app.api.dependencies import get_vision_system, run_sync
from app.core.settings import VisionMode
from app.schemas.vision_schemas import (
    ImageProcessRequest,
    OCRProcessRequest,
    VisionProcessResponse,
)
from app.services.vision_system import VisionSystem

router = APIRouter()


@router.post("/process_image", response_model=VisionProcessResponse)
async def process_image(
    payload: ImageProcessRequest,
    vision_system: VisionSystem = Depends(get_vision_system),
) -> VisionProcessResponse:
    """Analyze a base64 camera frame under the selected vision mode."""
    result = await run_sync(vision_system.process_image, payload.image, payload.mode)
    return VisionProcessResponse(**result)


@router.post("/process_ocr", response_model=VisionProcessResponse)
async def process_ocr(
    payload: OCRProcessRequest,
    vision_system: VisionSystem = Depends(get_vision_system),
) -> VisionProcessResponse:
    """Extract readable text from a base64 camera frame using OCR."""
    result = await run_sync(vision_system.process_image, payload.image, VisionMode.OCR)
    return VisionProcessResponse(**result)
