"""FastAPI application factory, middleware, and lifespan management."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.dependencies import configure_concurrency_guard
from app.api.routes import api_router, web_router
from app.core.logging import get_logger, setup_logging
from app.core.security import SecurityAndRateLimitMiddleware, SlidingWindowRateLimiter
from app.core.settings import APP_DIR, Settings, get_settings
from app.services.vision_system import VisionSystem

logger = get_logger(__name__)


def create_app(
    settings: Settings | None = None,
    vision_system: VisionSystem | None = None,
) -> FastAPI:
    """Build and configure the FastAPI application instance."""
    resolved_settings = settings or get_settings()
    setup_logging(resolved_settings.debug)
    configure_concurrency_guard(resolved_settings.max_concurrent_tasks)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        system = vision_system or VisionSystem(settings=resolved_settings)
        application.state.vision_system = system
        try:
            yield
        finally:
            system.shutdown()

    application = FastAPI(
        title=resolved_settings.app_name,
        debug=resolved_settings.debug,
        lifespan=lifespan,
    )

    allow_credentials = resolved_settings.cors_origins != ["*"]
    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.cors_origins,
        allow_credentials=allow_credentials,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    rate_limiter = SlidingWindowRateLimiter(
        max_requests=resolved_settings.rate_limit_requests,
        window_seconds=resolved_settings.rate_limit_window_seconds,
    )
    application.add_middleware(SecurityAndRateLimitMiddleware, rate_limiter=rate_limiter)

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content={"status": "error", "error": "An unexpected internal error occurred."},
        )

    application.mount(
        "/static",
        StaticFiles(directory=str(APP_DIR / "static")),
        name="static",
    )

    application.include_router(web_router)
    application.include_router(api_router)
    return application


app = create_app()
