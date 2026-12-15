"""Security headers, request validation, rate limiting, and concurrency protection."""

import asyncio
from collections import OrderedDict, deque
from collections.abc import Callable
import ipaddress
import threading
import time
from typing import ParamSpec, TypeVar

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.constants import MAX_REQUEST_BYTES

P = ParamSpec("P")
T = TypeVar("T")

_CSP_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self'; "
    "img-src 'self' data: blob:; "
    "media-src 'self' data: blob:; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "object-src 'none'"
)

_HEAVY_API_PATHS = frozenset({
    "/api/process_image",
    "/api/process_ocr",
    "/api/speak",
    "/api/listen",
})

_JSON_REQUIRED_PATHS = frozenset({
    "/api/process_image",
    "/api/process_ocr",
    "/api/change_mode",
    "/api/speak",
})


def extract_client_ip(request: Request, trust_proxy: bool = False) -> str:
    """Safely extract the client IP address for rate limiting."""
    if trust_proxy:
        forwarded_for = request.headers.get("x-forwarded-for", "")
        if forwarded_for:
            candidate = forwarded_for.split(",")[0].strip()
            try:
                return str(ipaddress.ip_address(candidate))
            except ValueError:
                pass
    return request.client.host if request.client else "unknown"


class SlidingWindowRateLimiter:
    """Thread-safe, bounded-memory per-client sliding-window rate limiter."""

    def __init__(
        self,
        max_requests: int = 90,
        window_seconds: int = 60,
        max_clients: int = 5000,
    ) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_clients = max(100, max_clients)
        self._buckets: OrderedDict[str, deque[float]] = OrderedDict()
        self._lock = threading.Lock()

    def allow(self, client_key: str, now: float | None = None) -> tuple[bool, int, int]:
        """Return `(allowed, remaining, retry_after_seconds)` for `client_key`."""
        current = now if now is not None else time.monotonic()
        cutoff = current - self.window_seconds

        with self._lock:
            bucket = self._buckets.get(client_key)
            if bucket is None:
                while len(self._buckets) >= self.max_clients:
                    self._buckets.popitem(last=False)
                bucket = deque()
                self._buckets[client_key] = bucket
            else:
                self._buckets.move_to_end(client_key)

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                retry_after = max(1, int(self.window_seconds - (current - bucket[0])) + 1)
                return False, 0, retry_after

            bucket.append(current)
            remaining = max(0, self.max_requests - len(bucket))
            return True, remaining, 0


class ConcurrencyGuard:
    """Bounds simultaneous blocking worker tasks with queue and execution timeouts."""

    def __init__(
        self,
        max_concurrent: int = 4,
        acquire_timeout: float = 2.0,
        task_timeout: float = 25.0,
    ) -> None:
        self.max_concurrent = max(1, max_concurrent)
        self.acquire_timeout = max(0.1, acquire_timeout)
        self.task_timeout = max(1.0, task_timeout)
        self._semaphore = asyncio.Semaphore(self.max_concurrent)

    @property
    def semaphore(self) -> asyncio.Semaphore:
        return self._semaphore

    async def run(self, func: Callable[P, T], *args: P.args, **kwargs: P.kwargs) -> T:
        """Acquire a concurrency slot and run `func` in a worker thread with timeouts."""
        try:
            await asyncio.wait_for(self._semaphore.acquire(), timeout=self.acquire_timeout)
        except asyncio.TimeoutError as exc:
            raise HTTPException(
                status_code=503,
                detail="Server is busy handling other requests. Please retry shortly.",
            ) from exc

        try:
            return await asyncio.wait_for(
                asyncio.to_thread(func, *args, **kwargs),
                timeout=self.task_timeout,
            )
        except asyncio.TimeoutError as exc:
            raise HTTPException(
                status_code=504,
                detail="Processing timed out. Please try again with a smaller input.",
            ) from exc
        finally:
            self._semaphore.release()


class SecurityAndRateLimitMiddleware(BaseHTTPMiddleware):
    """Validates request size/type, enforces usage limits, and sets security headers."""

    def __init__(
        self,
        app,
        rate_limiter: SlidingWindowRateLimiter,
        heavy_limiter: SlidingWindowRateLimiter | None = None,
        daily_limiter: SlidingWindowRateLimiter | None = None,
        trust_proxy: bool = False,
        max_request_bytes: int = MAX_REQUEST_BYTES,
    ) -> None:
        super().__init__(app)
        self.rate_limiter = rate_limiter
        self.heavy_limiter = heavy_limiter
        self.daily_limiter = daily_limiter
        self.trust_proxy = trust_proxy
        self.max_request_bytes = max_request_bytes

    def _error_response(
        self,
        status_code: int,
        message: str,
        headers: dict[str, str] | None = None,
    ) -> JSONResponse:
        response = JSONResponse(
            status_code=status_code,
            content={"status": "error", "error": message},
            headers=headers or {},
        )
        return response

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        rate_headers: dict[str, str] = {}

        if path.startswith("/api/"):
            # 1. Request body size check via Content-Length
            content_length = request.headers.get("content-length")
            if content_length is not None:
                try:
                    if int(content_length) > self.max_request_bytes:
                        return self._error_response(413, "Request payload is too large.")
                except ValueError:
                    return self._error_response(400, "Invalid Content-Length header.")

            # 2. Content-Type enforcement for JSON POST endpoints
            if request.method == "POST" and path in _JSON_REQUIRED_PATHS:
                content_type = request.headers.get("content-type", "").lower()
                if "application/json" not in content_type:
                    return self._error_response(
                        415,
                        "Unsupported Media Type. Expected application/json.",
                    )

            # 3. Rate limiting & usage quotas (no login required)
            client_ip = extract_client_ip(request, trust_proxy=self.trust_proxy)
            allowed, remaining, retry_after = self.rate_limiter.allow(client_ip)
            rate_headers["X-RateLimit-Limit"] = str(self.rate_limiter.max_requests)
            rate_headers["X-RateLimit-Remaining"] = str(remaining)

            if not allowed:
                rate_headers["Retry-After"] = str(retry_after)
                return self._error_response(
                    429,
                    "Too many requests. Please slow down.",
                    headers=rate_headers,
                )

            if path in _HEAVY_API_PATHS:
                if self.heavy_limiter is not None:
                    h_ok, h_rem, h_retry = self.heavy_limiter.allow(client_ip)
                    rate_headers["X-RateLimit-Limit"] = str(self.heavy_limiter.max_requests)
                    rate_headers["X-RateLimit-Remaining"] = str(h_rem)
                    if not h_ok:
                        rate_headers["Retry-After"] = str(h_retry)
                        return self._error_response(
                            429,
                            "Rate limit reached for analysis/speech requests. Please wait a moment.",
                            headers=rate_headers,
                        )

                if self.daily_limiter is not None:
                    d_ok, _, d_retry = self.daily_limiter.allow(client_ip)
                    if not d_ok:
                        return self._error_response(
                            429,
                            "Daily anonymous usage limit reached. Please try again later.",
                            headers={"Retry-After": str(d_retry)},
                        )

        response = await call_next(request)

        # Security headers on all responses
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(self), microphone=(self)"
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
        response.headers["Cross-Origin-Resource-Policy"] = "same-origin"
        response.headers["Content-Security-Policy"] = _CSP_POLICY

        proto = request.headers.get("x-forwarded-proto", request.url.scheme)
        if proto == "https":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        if path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
            for key, value in rate_headers.items():
                response.headers.setdefault(key, value)

        return response
