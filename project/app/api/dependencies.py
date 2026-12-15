"""FastAPI dependency helpers and bounded worker-thread execution."""

from collections.abc import Callable
import threading
from typing import ParamSpec, TypeVar

from fastapi import Request

from app.core.security import ConcurrencyGuard
from app.core.settings import get_settings
from app.services.vision_system import VisionSystem

P = ParamSpec("P")
T = TypeVar("T")

_guard: ConcurrencyGuard | None = None
_state_lock = threading.Lock()


def configure_concurrency_guard(
    max_concurrent: int,
    acquire_timeout: float = 2.0,
    task_timeout: float = 25.0,
) -> ConcurrencyGuard:
    """Initialize or replace the shared concurrency guard."""
    global _guard
    with _state_lock:
        _guard = ConcurrencyGuard(
            max_concurrent=max_concurrent,
            acquire_timeout=acquire_timeout,
            task_timeout=task_timeout,
        )
        return _guard


def _get_guard() -> ConcurrencyGuard:
    global _guard
    if _guard is None:
        with _state_lock:
            if _guard is None:
                settings = get_settings()
                _guard = ConcurrencyGuard(
                    max_concurrent=settings.max_concurrent_tasks,
                    acquire_timeout=settings.queue_acquire_timeout_seconds,
                    task_timeout=settings.task_timeout_seconds,
                )
    return _guard


def get_vision_system(request: Request) -> VisionSystem:
    """Retrieve or lazily initialize the application-scoped `VisionSystem`."""
    system = getattr(request.app.state, "vision_system", None)
    if system is None:
        with _state_lock:
            system = getattr(request.app.state, "vision_system", None)
            if system is None:
                settings = getattr(request.app.state, "settings", None) or get_settings()
                system = VisionSystem(settings=settings)
                request.app.state.vision_system = system
    return system


async def run_sync(func: Callable[P, T], *args: P.args, **kwargs: P.kwargs) -> T:
    """Execute a blocking call on a worker thread within concurrency and timeout bounds."""
    return await _get_guard().run(func, *args, **kwargs)
