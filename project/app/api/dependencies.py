"""FastAPI dependency helpers and bounded worker-thread execution."""

import asyncio
from collections.abc import Callable
from typing import ParamSpec, TypeVar

from fastapi import Request

from app.core.security import ConcurrencyGuard
from app.core.settings import get_settings
from app.services.vision_system import VisionSystem

P = ParamSpec("P")
T = TypeVar("T")

_guard: ConcurrencyGuard | None = None


def configure_concurrency_guard(max_concurrent: int) -> ConcurrencyGuard:
    """Initialize or replace the shared concurrency guard."""
    global _guard
    _guard = ConcurrencyGuard(max_concurrent)
    return _guard


def _get_guard() -> ConcurrencyGuard:
    global _guard
    if _guard is None:
        _guard = ConcurrencyGuard(get_settings().max_concurrent_tasks)
    return _guard


def get_vision_system(request: Request) -> VisionSystem:
    """Retrieve the application-scoped `VisionSystem` instance from app state."""
    return request.app.state.vision_system


async def run_sync(func: Callable[P, T], *args: P.args, **kwargs: P.kwargs) -> T:
    """Execute a blocking call on a worker thread within the concurrency limit."""
    async with _get_guard().semaphore:
        return await asyncio.to_thread(func, *args, **kwargs)
