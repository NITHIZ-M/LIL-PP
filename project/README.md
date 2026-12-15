# Sensory Steps

FastAPI web application providing real-time camera, voice, OCR, and AI scene-analysis assistance for visually impaired users—hardened for public hosting without login and ready for Vercel deployment.

## Architecture

```text
project/
├── api/
│   └── index.py                      # Vercel Serverless ASGI entrypoint
├── app/
│   ├── api/
│   │   ├── dependencies.py           # Lazy app-state provider & bounded concurrency runner
│   │   └── routes/
│   │       ├── page_routes.py        # GET / (renders web UI)
│   │       ├── speech_routes.py      # POST /api/listen, /api/speak
│   │       ├── system_routes.py      # GET /api/health, /api/status, POST /api/change_mode, /api/shutdown
│   │       └── vision_routes.py      # POST /api/process_image, /api/process_ocr
│   ├── core/
│   │   ├── constants.py              # Camera geometry, zone bounds, payload & image limits
│   │   ├── logging.py                # Console logging setup
│   │   ├── security.py               # Security headers, request guards, rate limiters & concurrency guard
│   │   └── settings.py               # Typed Settings (.env / Vercel loader) & VisionMode enum
│   ├── schemas/
│   │   ├── speech_schemas.py         # Speech command & TTS request/response models
│   │   ├── system_schemas.py         # Status, mode switch, and shutdown schemas
│   │   └── vision_schemas.py         # Image & OCR processing schemas
│   ├── services/
│   │   ├── gemini_vision_service.py  # Google Gemini multimodal scene/object/sign analyzer
│   │   ├── obstacle_detector.py      # OpenCV edge/contour obstacle & distance detector
│   │   ├── ocr_service.py            # Tesseract OCR text extractor
│   │   ├── speech_service.py         # Microphone SpeechRecognition + gTTS synthesis
│   │   └── vision_system.py          # Thread-safe VisionSystem orchestrator
│   ├── static/
│   │   ├── css/styles.css            # Light, Dark & High-Contrast responsive styles
│   │   ├── images/                   # Sensory Steps logo & favicon
│   │   └── js/vision_ui.js           # Webcam, Upload, Demo scenes, Voice/TTS, Activity Log UI
│   ├── templates/
│   │   └── index.html                # Main web interface & Activity Log view
│   └── main.py                       # FastAPI app factory, security middleware & lifespan hooks
├── tests/
│   ├── test_api_routes.py            # Route, security, validation & Vercel entrypoint tests
│   └── test_vision_services.py       # Unit tests for detector, decoder, rate limiter & thread safety
├── .env.example                      # Environment variable template
├── .vercelignore                     # Excludes local venv, tests, and .env from Vercel builds
├── requirements.txt                  # Cross-platform dependencies (Vercel & local)
├── run.py                            # Local Uvicorn launcher
├── start.bat                         # Windows launcher
└── vercel.json                       # Vercel routing & serverless timeout config
```

## Security & Limits (No Login Required)

- **Request Validation:** Enforces `8 MiB` raw body limit (`413`), `5 MiB` / `4096px` decoded image limits, allowed image data URL MIME prefixes, `application/json` content-type enforcement (`415`), and `1000`-char non-blank speech text.
- **Usage & Rate Limits:** Sliding-window per-IP rate limiting (`90 req/min` on `/api/*`, `25 req/min` and `500 req/day` on heavy AI/OCR/TTS routes, returning `429` with `Retry-After`).
- **Thread & Load Protection:** Thread-safe `RLock` around shared `VisionSystem` state, bounded `ConcurrencyGuard` (`4` concurrent worker tasks with `2s` queue timeout → `503` and `25s` execution timeout → `504`), and `ALLOW_REMOTE_SHUTDOWN=false` by default (`403`).
- **Security Headers:** Sets `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Cache-Control: no-store` on `/api/*`, and `Strict-Transport-Security` over HTTPS.

## Local Setup & Running

1. Create/activate the virtual environment and install dependencies:
   ```powershell
   python -m venv venv
   venv\Scripts\python.exe -m pip install -r requirements-local.txt
   ```
   *(For serverless/Vercel deployments without a server microphone, [requirements.txt](requirements.txt) is used automatically.)*
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
3. Start locally:
   ```powershell
   venv\Scripts\python.exe run.py
   ```
   Open `http://127.0.0.1:8000` in your browser.

## Deploying to Vercel

1. Push the repository (or deploy directly with Vercel CLI: `vercel --prod`).
2. In Vercel Project Settings → **Environment Variables**, add `GEMINI_API_KEY` (and optional rate/concurrency overrides from `.env.example`).
3. Vercel detects [vercel.json](vercel.json) and [api/index.py](api/index.py) automatically (`VERCEL=1` disables local camera/microphone probing for fast serverless cold starts, while browser webcam, image upload, quick demos, Gemini Vision, and TTS work directly).

## Testing

```powershell
venv\Scripts\python.exe -m unittest discover -s tests -v
```
