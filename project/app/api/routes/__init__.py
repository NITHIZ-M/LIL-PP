"""Route aggregation for web pages and JSON API endpoints."""

from fastapi import APIRouter

from app.api.routes.page_routes import router as page_router
from app.api.routes.speech_routes import router as speech_router
from app.api.routes.system_routes import router as system_router
from app.api.routes.vision_routes import router as vision_router

api_router = APIRouter(prefix="/api")
api_router.include_router(system_router, tags=["system"])
api_router.include_router(vision_router, tags=["vision"])
api_router.include_router(speech_router, tags=["speech"])

web_router = page_router

__all__ = ["api_router", "web_router"]
