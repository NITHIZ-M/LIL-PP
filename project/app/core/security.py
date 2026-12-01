"""Security headers, rate limiting, and concurrency load-shedding utilities."""

import asyncio
from collections import defaultdict, deque
import time

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

_CSP_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self'; "
    "img-src 'self' data: blob:; "
    "media-src 'self' data: blob:; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'"
)


class SlidingWindowRateLimiter:
    """In-memory per-client sliding-window rate limiter for API endpoints."""

    def __init__(self, max_requests: int = 90, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, client_key: str, now: float | None = None) -> tuple[bool, int]:
        """Return `(allowed, retry_after_seconds)` for `client_key`."""
        current = now if now is not None else time.monotonic()
        cutoff = current - self.window_seconds
        bucket = self._buckets[client_key]

        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

        if len(bucket) >= self.max_requests:
            retry_after = max(1, int(self.window_seconds - (current - bucket[0])) + 1)
            return False, retry_after

        bucket.append(current)
        return True, 0


class ConcurrencyGuard:
    """Bounds simultaneous blocking worker tasks to protect CPU and memory."""

    def __init__(self, max_concurrent: int = 4) -> None:
        self._semaphore = asyncio.Semaphore(max(1, max_concurrent))

    @property
    def semaphore(self) -> asyncio.Semaphore:
        return self._semaphore


class SecurityAndRateLimitMiddleware(BaseHTTPMiddleware):
    """Attaches security headers and enforces API rate limiting."""

    def __init__(self, app, rate_limiter: SlidingWindowRateLimiter) -> None:
        super().__init__(app)
        self.rate_limiter = rate_limiter

    async def dispatch(self, request: Request, call_next):
        if request.url.path.startswith("/api/"):
            client_ip = request.client.host if request.client else "unknown"
            allowed, retry_after = self.rate_limiter.allow(client_ip)
            if not allowed:
                return JSONResponse(
                    status_code=429,
                    content={"status": "error", "error": "Too many requests. Please slow down."},
                    headers={"Retry-After": str(retry_after)},
                )

        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(self), microphone=(self)"
        response.headers["Content-Security-Policy"] = _CSP_POLICY
        return response
