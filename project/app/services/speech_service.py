"""Speech recognition and text-to-speech service."""

import base64
from io import BytesIO
from typing import Any

from gtts import gTTS

from app.core.logging import get_logger

try:
    import speech_recognition as sr
except ImportError:  # Optional on serverless environments without microphone support
    sr = None

logger = get_logger(__name__)


class SpeechService:
    """Handles microphone voice commands and text-to-speech synthesis."""

    def __init__(self, enable_microphone: bool = True) -> None:
        self.recognizer: Any = None
        self.microphone: Any = None
        self.microphone_available = False
        if enable_microphone and sr is not None:
            self.setup_speech_recognition()

    def setup_speech_recognition(self) -> None:
        """Initialize the microphone and ambient noise calibration."""
        if sr is None:
            self.microphone_available = False
            return

        try:
            self.recognizer = sr.Recognizer()
            self.microphone = sr.Microphone()
            with self.microphone as source:
                self.recognizer.adjust_for_ambient_noise(source, duration=1)
            self.microphone_available = True
        except Exception as exc:
            logger.warning("Microphone unavailable for speech recognition: %s", exc)
            self.microphone = None
            self.microphone_available = False

    def listen_for_command(self, timeout: int = 5, phrase_time_limit: int = 5) -> str | None:
        """Listen for a spoken command and return it in lowercase, or `None`."""
        if (
            sr is None
            or not self.microphone_available
            or self.recognizer is None
            or self.microphone is None
        ):
            return None

        try:
            with self.microphone as source:
                audio = self.recognizer.listen(
                    source,
                    timeout=timeout,
                    phrase_time_limit=phrase_time_limit,
                )
            return self.recognizer.recognize_google(audio).lower()
        except (sr.WaitTimeoutError, sr.UnknownValueError):
            return None
        except Exception as exc:
            logger.error("Speech recognition failed: %s", exc)
            return None

    def text_to_speech(self, text: str) -> str | None:
        """Convert `text` into a base64-encoded MP3 audio string."""
        cleaned = (text or "").strip()
        if not cleaned:
            return None

        try:
            tts = gTTS(text=cleaned, lang="en", slow=False)
            audio_buffer = BytesIO()
            tts.write_to_fp(audio_buffer)
            audio_buffer.seek(0)
            return base64.b64encode(audio_buffer.read()).decode("utf-8")
        except Exception as exc:
            logger.error("Text-to-speech synthesis failed: %s", exc)
            return None
