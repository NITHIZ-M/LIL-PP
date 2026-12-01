# Sensory Steps

FastAPI web application providing real-time camera, voice, OCR, and AI scene-analysis assistance for visually impaired users.

## Architecture

```text
project/
├── app/
│   ├── api/
│   │   ├── dependencies.py           # App-state dependency providers & worker-thread helper
│   │   └── routes/
│   │       ├── page_routes.py        # GET / (HTML UI)
│   │       ├── speech_routes.py      # POST /api/listen, /api/speak
│   │       ├── system_routes.py      # GET /api/status, POST /api/change_mode, /api/shutdown
│   │       └── vision_routes.py      # POST /api/process_image, /api/process_ocr
│   ├── core/
│   │   ├── constants.py              # Camera geometry, zone bounds, and object widths
│   │   ├── logging.py                # Console logging setup
│   │   └── settings.py               # Typed Settings (.env loader) & VisionMode enum
│   ├── schemas/
│   │   ├── speech_schemas.py         # Speech command & TTS request/response models
│   │   ├── system_schemas.py         # Status, mode switch, and shutdown schemas
│   │   └── vision_schemas.py         # Image & OCR processing schemas
│   ├── services/
│   │   ├── gemini_vision_service.py  # Google Gemini multimodal scene/object/sign analyzer
│   │   ├── obstacle_detector.py      # OpenCV edge/contour obstacle & distance detector
│   │   ├── ocr_service.py            # Tesseract OCR text extractor
│   │   ├── speech_service.py         # Microphone SpeechRecognition + gTTS synthesis
│   │   └── vision_system.py          # Facade coordinating modes, services, and camera state
│   ├── static/
│   │   ├── css/styles.css            # Theme variables & responsive layout styles
│   │   └── js/vision_ui.js           # Webcam capture, mode switching, audio playback, polling
│   ├── templates/
│   │   └── index.html                # Main web interface
│   └── main.py                       # FastAPI app factory & lifespan hooks
├── tests/
│   ├── test_api_routes.py            # Route, OpenAPI, validation, and handler tests
│   └── test_vision_services.py       # Unit tests for detectors, decoding, and VisionSystem
├── .env.example                      # Environment variable template
├── requirements.txt                  # Pinned Python dependencies
├── run.py                            # Uvicorn entrypoint
└── start.bat                         # Windows launcher
```

## Setup

1. Create/activate the virtual environment and install dependencies:
   ```powershell
   python -m venv venv
   venv\Scripts\python.exe -m pip install -r requirements.txt
   ```
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (and `TESSERACT_CMD` if Tesseract is not on `PATH`).
3. Optional for OCR mode: install [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki).

## Running

```powershell
venv\Scripts\python.exe run.py
```
Or launch via `start.bat`, then open `http://127.0.0.1:8000` in a browser.

## Testing

```powershell
venv\Scripts\python.exe -m unittest discover -s tests -v
```
