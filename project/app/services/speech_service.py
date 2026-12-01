"""Speech recognition and text-to-speech service."""

import base64
from io import BytesIO

from gtts import gTTS
import speech_recognition as sr

from app.core.logging import get_logger

logger = get_logger(__name__)


class SpeechService:
    """Handles microphone voice commands and text-to-speech synthesis."""

    def __init__(self) -> None:
        self.recognizer: sr.Recognizer | None = None
        self.microphone: sr.Microphone | None = None
        self.microphone_available = False
        self.setup_speech_recognition()

    def setup_speech_recognition(self) -> None:
        """Initialize the microphone and ambient noise calibration."""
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
        if not self.microphone_available or self.recognizer is None or self.microphone is None:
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
