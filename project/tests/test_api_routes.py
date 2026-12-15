"""Tests for FastAPI app wiring, security guards, route handlers, and Vercel entrypoint."""

import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.requests import Request

from app.api.dependencies import get_vision_system
from app.api.routes import page_routes, speech_routes, system_routes, vision_routes
from app.core.security import (
    SecurityAndRateLimitMiddleware,
    SlidingWindowRateLimiter,
    extract_client_ip,
)
from app.core.settings import APP_DIR, BASE_DIR, Settings, VisionMode
from app.main import app as default_app, create_app
from app.schemas.speech_schemas import SpeakRequest
from app.schemas.system_schemas import ModeChangeRequest
from app.schemas.vision_schemas import ImageProcessRequest, OCRProcessRequest
from app.services.vision_system import VisionSystem
from tests.test_vision_services import (
    FakeGeminiVisionService,
    FakeOCRService,
    FakeSpeechService,
    make_test_image_data_url,
)


def run_coro_sync(coro):
    """Drive an in-memory coroutine without creating OS socket pairs."""
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        return stop.value


async def immediate_run_sync(func, *args, **kwargs):
    return func(*args, **kwargs)


def make_request(
    path: str = "/",
    method: str = "GET",
    headers: list[tuple[bytes, bytes]] | None = None,
    app=None,
    scheme: str = "http",
) -> Request:
    scope = {
        "type": "http",
        "method": method,
        "scheme": scheme,
        "path": path,
        "headers": headers or [],
        "client": ("127.0.0.1", 12345),
        "app": app,
    }
    return Request(scope)


class APIRouteTests(unittest.TestCase):
    def setUp(self) -> None:
        self.system = VisionSystem(
            settings=Settings(debug=False),
            speech=FakeSpeechService(command="activate ocr"),
            gemini=FakeGeminiVisionService(response=[{"label": "Stop sign"}]),
            ocr=FakeOCRService(text="HELLO WORLD"),
            init_camera=False,
        )
        self.app = create_app(
            settings=Settings(debug=False, expose_api_docs=True),
            vision_system=self.system,
        )

    def test_vercel_config_and_routes_exist(self) -> None:
        self.assertEqual(default_app.title, "Sensory Steps")
        vercel_cfg = json.loads((BASE_DIR / "vercel.json").read_text(encoding="utf-8"))
        self.assertNotIn("rewrites", vercel_cfg)
        self.assertIn("app/main.py", vercel_cfg.get("functions", {}))

        route_paths = {route.path for route in self.app.routes}
        expected_paths = {
            "/",
            "/api/health",
            "/api/status",
            "/api/change_mode",
            "/api/shutdown",
            "/api/process_image",
            "/api/process_ocr",
            "/api/listen",
            "/api/speak",
        }
        self.assertTrue(expected_paths.issubset(route_paths))

        schema = self.app.openapi()
        self.assertEqual(schema["info"]["title"], "Sensory Steps")

        self.assertTrue((APP_DIR / "static" / "css" / "styles.css").is_file())
        self.assertTrue((APP_DIR / "static" / "js" / "vision_ui.js").is_file())
        self.assertTrue((APP_DIR / "static" / "images" / "sensory-steps-logo.png").is_file())
        self.assertTrue((APP_DIR / "static" / "images" / "favicon.png").is_file())

    def test_production_hides_docs_and_lazy_initializes_vision_system(self) -> None:
        prod_app = create_app(settings=Settings(debug=False, expose_api_docs=False, is_vercel=True))
        self.assertIsNone(prod_app.docs_url)
        self.assertIsNone(prod_app.openapi_url)

        req = make_request(path="/api/status", app=prod_app)
        resolved = get_vision_system(req)
        self.assertIsInstance(resolved, VisionSystem)
        self.assertFalse(resolved.camera_available)
        self.assertFalse(resolved.speech.microphone_available)

    def test_home_page_renders_template(self) -> None:
        response = run_coro_sync(page_routes.home(make_request(path="/", app=self.app)))
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Sensory Steps", response.body)
        self.assertIn(b"/static/images/sensory-steps-logo.png", response.body)
        self.assertIn(b"/static/js/vision_ui.js", response.body)
        self.assertIn(b'id="log-page"', response.body)

    def test_speak_request_rejects_blank_text(self) -> None:
        with self.assertRaises(ValidationError):
            SpeakRequest(text="   ")

    def test_system_routes_and_shutdown_protection(self) -> None:
        health_res = run_coro_sync(system_routes.health())
        self.assertEqual(health_res, {"status": "ok"})

        status_res = run_coro_sync(system_routes.status(self.system))
        self.assertEqual(status_res.status, "success")
        self.assertEqual(status_res.data.current_mode, VisionMode.NAVIGATION)

        with patch.object(system_routes, "run_sync", side_effect=immediate_run_sync):
            mode_res = run_coro_sync(
                system_routes.change_mode(
                    ModeChangeRequest(mode=VisionMode.ENVIRONMENT),
                    self.system,
                )
            )
        self.assertEqual(mode_res.mode, VisionMode.ENVIRONMENT)
        self.assertTrue(mode_res.audio)

        # Remote shutdown disabled by default (403)
        with self.assertRaises(HTTPException) as ctx:
            run_coro_sync(
                system_routes.shutdown(
                    make_request(path="/api/shutdown", method="POST", app=self.app),
                    self.system,
                )
            )
        self.assertEqual(ctx.exception.status_code, 403)
        self.assertTrue(self.system.running)

        # Explicitly enabled remote shutdown succeeds
        admin_app = create_app(
            settings=Settings(debug=False, allow_remote_shutdown=True),
            vision_system=self.system,
        )
        shutdown_res = run_coro_sync(
            system_routes.shutdown(
                make_request(path="/api/shutdown", method="POST", app=admin_app),
                self.system,
            )
        )
        self.assertEqual(shutdown_res.status, "success")
        self.assertFalse(self.system.running)

    def test_vision_routes(self) -> None:
        img = make_test_image_data_url(with_rectangle=True)
        with patch.object(vision_routes, "run_sync", side_effect=immediate_run_sync):
            img_res = run_coro_sync(
                vision_routes.process_image(
                    ImageProcessRequest(image=img, mode=VisionMode.ROAD_SIGN),
                    self.system,
                )
            )
            ocr_res = run_coro_sync(
                vision_routes.process_ocr(
                    OCRProcessRequest(image=img),
                    self.system,
                )
            )

        self.assertEqual(img_res.result, "Stop sign")
        self.assertEqual(img_res.detections, [{"label": "Stop sign"}])
        self.assertEqual(ocr_res.result, "HELLO WORLD")
        self.assertEqual(ocr_res.text, "HELLO WORLD")

    def test_speech_routes(self) -> None:
        with patch.object(speech_routes, "run_sync", side_effect=immediate_run_sync):
            listen_res = run_coro_sync(speech_routes.listen(self.system))
            speak_res = run_coro_sync(
                speech_routes.speak(SpeakRequest(text="Hello"), self.system)
            )

        self.assertTrue(listen_res.processed)
        self.assertEqual(listen_res.mode, VisionMode.OCR)
        self.assertEqual(speak_res.status, "success")
        self.assertTrue(speak_res.audio)

    def test_security_middleware_and_client_ip_extraction(self) -> None:
        proxy_req = make_request(
            path="/api/status",
            headers=[(b"x-forwarded-for", b"203.0.113.10, 10.0.0.1")],
        )
        self.assertEqual(extract_client_ip(proxy_req, trust_proxy=True), "203.0.113.10")
        self.assertEqual(extract_client_ip(proxy_req, trust_proxy=False), "127.0.0.1")

        middleware = SecurityAndRateLimitMiddleware(
            app=self.app,
            rate_limiter=SlidingWindowRateLimiter(max_requests=5, window_seconds=60),
            heavy_limiter=SlidingWindowRateLimiter(max_requests=1, window_seconds=60),
            max_request_bytes=1024,
        )

        async def ok_next(_req):
            return JSONResponse({"status": "ok"})

        # Oversized Content-Length -> 413
        big_req = make_request(
            path="/api/process_image",
            method="POST",
            headers=[(b"content-length", b"2048"), (b"content-type", b"application/json")],
        )
        big_res = run_coro_sync(middleware.dispatch(big_req, ok_next))
        self.assertEqual(big_res.status_code, 413)

        # Missing JSON Content-Type -> 415
        bad_ct_req = make_request(
            path="/api/process_image",
            method="POST",
            headers=[(b"content-type", b"text/plain")],
        )
        bad_ct_res = run_coro_sync(middleware.dispatch(bad_ct_req, ok_next))
        self.assertEqual(bad_ct_res.status_code, 415)

        # Heavy limiter allows 1 then returns 429 + security headers
        valid_req = make_request(
            path="/api/process_image",
            method="POST",
            headers=[(b"content-type", b"application/json"), (b"x-forwarded-proto", b"https")],
        )
        first = run_coro_sync(middleware.dispatch(valid_req, ok_next))
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.headers.get("X-Frame-Options"), "DENY")
        self.assertEqual(first.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertIn("Content-Security-Policy", first.headers)
        self.assertIn("Strict-Transport-Security", first.headers)
        self.assertEqual(first.headers.get("Cache-Control"), "no-store")

        second = run_coro_sync(middleware.dispatch(valid_req, ok_next))
        self.assertEqual(second.status_code, 429)
        self.assertIn("Retry-After", second.headers)
        self.assertEqual(json.loads(second.body)["status"], "error")


if __name__ == "__main__":
    unittest.main()
