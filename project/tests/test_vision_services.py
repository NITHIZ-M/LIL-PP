"""Unit tests for core settings, security primitives, and vision services."""

import base64
from concurrent.futures import ThreadPoolExecutor
import unittest

import cv2
import numpy as np

from app.core.constants import MAX_IMAGE_BYTES
from app.core.security import SlidingWindowRateLimiter
from app.core.settings import Settings, VisionMode
from app.services.gemini_vision_service import strip_markdown_fences
from app.services.obstacle_detector import ObstacleDetector
from app.services.speech_service import SpeechService
from app.services.vision_system import VisionSystem


class FakeSpeechService:
    def __init__(self, command: str | None = None) -> None:
        self.microphone_available = True
        self._command = command

    def listen_for_command(self) -> str | None:
        return self._command

    def text_to_speech(self, text: str) -> str | None:
        return base64.b64encode(text.encode("utf-8")).decode("utf-8")


class FakeGeminiVisionService:
    def __init__(self, available: bool = True, response=None) -> None:
        self.available = available
        self._response = response

    def analyze_image(self, image_frame, mode):
        return self._response


class FakeOCRService:
    def __init__(self, available: bool = True, text: str = "STOP") -> None:
        self.available = available
        self._text = text

    def extract_text(self, frame) -> str:
        return self._text


def make_test_image_data_url(with_rectangle: bool = False) -> str:
    frame = np.zeros((240, 320, 3), dtype=np.uint8)
    if with_rectangle:
        cv2.rectangle(frame, (110, 60), (210, 180), (255, 255, 255), -1)
    ok, buffer = cv2.imencode(".jpg", frame)
    assert ok
    encoded = base64.b64encode(buffer.tobytes()).decode("utf-8")
    return f"data:image/jpeg;base64,{encoded}"


class VisionServiceTests(unittest.TestCase):
    def test_strip_markdown_fences(self) -> None:
        raw = '```json\n[{"label": "Stop"}]\n```'
        self.assertEqual(strip_markdown_fences(raw), '[{"label": "Stop"}]')

    def test_obstacle_detector_clear_and_detected(self) -> None:
        detector = ObstacleDetector()
        blank = np.zeros((240, 320, 3), dtype=np.uint8)
        self.assertEqual(detector.summarize(blank), "Path is clear.")

        with_box = np.zeros((240, 320, 3), dtype=np.uint8)
        cv2.rectangle(with_box, (120, 60), (200, 180), (255, 255, 255), -1)
        summary = detector.summarize(with_box)
        self.assertIn("Object detected center", summary)

    def test_decode_base64_image_with_and_without_prefix(self) -> None:
        data_url = make_test_image_data_url()
        raw_b64 = data_url.split(",", 1)[1]

        frame_from_url = VisionSystem.decode_base64_image(data_url)
        frame_from_raw = VisionSystem.decode_base64_image(raw_b64)
        self.assertEqual(frame_from_url.shape, (240, 320, 3))
        self.assertEqual(frame_from_raw.shape, (240, 320, 3))

    def test_decode_rejects_disallowed_data_url_and_oversized_image(self) -> None:
        with self.assertRaises(ValueError):
            VisionSystem.decode_base64_image("data:text/html;base64,PHNjcmlwdD4=")

        oversized = base64.b64encode(b"0" * (MAX_IMAGE_BYTES + 1)).decode("ascii")
        with self.assertRaises(ValueError):
            VisionSystem.decode_base64_image(oversized)

    def test_process_command_updates_mode(self) -> None:
        system = VisionSystem(
            settings=Settings(),
            speech=FakeSpeechService(),
            gemini=FakeGeminiVisionService(),
            ocr=FakeOCRService(),
            init_camera=False,
        )
        self.assertTrue(system.process_command("switch to road sign mode"))
        self.assertEqual(system.current_mode, VisionMode.ROAD_SIGN)
        self.assertFalse(system.process_command("unknown phrase"))

    def test_process_image_modes(self) -> None:
        system = VisionSystem(
            settings=Settings(),
            speech=FakeSpeechService(),
            gemini=FakeGeminiVisionService(response=[{"label": "Chair"}]),
            ocr=FakeOCRService(text="EXIT"),
            init_camera=False,
        )
        img = make_test_image_data_url(with_rectangle=True)

        nav_res = system.process_image(img, VisionMode.NAVIGATION)
        self.assertEqual(nav_res["status"], "success")
        self.assertIn("Object detected", nav_res["result"])
        self.assertTrue(nav_res["detections"])
        self.assertEqual(len(nav_res["detections"][0]["bbox"]), 4)

        obj_res = system.process_image(img, VisionMode.OBJECT)
        self.assertEqual(obj_res["result"], "Chair")
        self.assertEqual(obj_res["detections"], [{"label": "Chair"}])

        ocr_res = system.process_image(img, VisionMode.OCR)
        self.assertEqual(ocr_res["result"], "EXIT")
        self.assertEqual(ocr_res["text"], "EXIT")

    def test_rate_limiter_enforces_window_and_client_cap(self) -> None:
        limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=10, max_clients=100)
        self.assertEqual(limiter.allow("127.0.0.1", now=1.0), (True, 1, 0))
        self.assertEqual(limiter.allow("127.0.0.1", now=2.0), (True, 0, 0))
        allowed, remaining, retry_after = limiter.allow("127.0.0.1", now=3.0)
        self.assertFalse(allowed)
        self.assertEqual(remaining, 0)
        self.assertGreaterEqual(retry_after, 1)
        self.assertEqual(limiter.allow("127.0.0.1", now=12.0), (True, 1, 0))

    def test_concurrent_vision_system_thread_safety(self) -> None:
        system = VisionSystem(
            settings=Settings(),
            speech=FakeSpeechService(),
            gemini=FakeGeminiVisionService(response=[{"label": "Door"}]),
            ocr=FakeOCRService(text="OPEN"),
            init_camera=False,
        )
        img = make_test_image_data_url(with_rectangle=True)
        modes = [VisionMode.NAVIGATION, VisionMode.OBJECT, VisionMode.OCR]

        def worker(idx: int) -> str:
            mode = modes[idx % len(modes)]
            system.set_mode(mode)
            _ = system.get_status()
            res = system.process_image(img, mode)
            return res["status"]

        with ThreadPoolExecutor(max_workers=6) as pool:
            results = list(pool.map(worker, range(18)))

        self.assertTrue(all(status == "success" for status in results))

    def test_speech_service_without_microphone_still_initializes(self) -> None:
        svc = SpeechService(enable_microphone=False)
        self.assertFalse(svc.microphone_available)
        self.assertIsNone(svc.listen_for_command())
        self.assertIsNone(svc.text_to_speech("   "))


if __name__ == "__main__":
    unittest.main()
