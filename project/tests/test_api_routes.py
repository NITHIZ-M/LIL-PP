"""Tests for FastAPI app wiring, route handlers, schemas, and static/template assets."""

import unittest
from unittest.mock import patch

from pydantic import ValidationError
from starlette.requests import Request

from app.api.routes import page_routes, speech_routes, system_routes, vision_routes
from app.core.settings import APP_DIR, Settings, VisionMode
from app.main import create_app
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


class APIRouteTests(unittest.TestCase):
    def setUp(self) -> None:
        self.system = VisionSystem(
            settings=Settings(debug=False),
            speech=FakeSpeechService(command="activate ocr"),
            gemini=FakeGeminiVisionService(response=[{"label": "Stop sign"}]),
            ocr=FakeOCRService(text="HELLO WORLD"),
            init_camera=False,
        )
        self.app = create_app(settings=Settings(debug=False), vision_system=self.system)

    def test_app_routes_openapi_and_static_files_exist(self) -> None:
        route_paths = {route.path for route in self.app.routes}
        expected_paths = {
            "/",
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

    def test_home_page_renders_template(self) -> None:
        scope = {
            "type": "http",
            "method": "GET",
            "path": "/",
            "headers": [],
            "app": self.app,
        }
        response = run_coro_sync(page_routes.home(Request(scope)))
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Sensory Steps", response.body)
        self.assertIn(b"/static/images/sensory-steps-logo.png", response.body)
        self.assertIn(b"/static/js/vision_ui.js", response.body)
        self.assertIn(b"/static/css/styles.css", response.body)
        self.assertIn(b'id="log-page"', response.body)

    def test_speak_request_rejects_blank_text(self) -> None:
        with self.assertRaises(ValidationError):
            SpeakRequest(text="   ")

    def test_system_routes(self) -> None:
        status_res = run_coro_sync(system_routes.status(self.system))
        self.assertEqual(status_res.status, "success")
        self.assertEqual(status_res.data.current_mode, VisionMode.NAVIGATION)
        self.assertTrue(status_res.data.microphone_available)
        self.assertTrue(status_res.data.ocr_available)

        with patch.object(system_routes, "run_sync", side_effect=immediate_run_sync):
            mode_res = run_coro_sync(
                system_routes.change_mode(
                    ModeChangeRequest(mode=VisionMode.ENVIRONMENT),
                    self.system,
                )
            )
        self.assertEqual(mode_res.mode, VisionMode.ENVIRONMENT)
        self.assertTrue(mode_res.audio)

        shutdown_res = run_coro_sync(system_routes.shutdown(self.system))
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


if __name__ == "__main__":
    unittest.main()
