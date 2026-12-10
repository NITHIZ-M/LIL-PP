<div align="center">

<img src="website/public/images/sensory-steps-logo.png" alt="Sensory Steps Logo" width="170" />

# Sensory Steps

**Sight, translated into quiet steps.**

*An open assistive vision-to-voice ecosystem for the visually impaired — uniting a real-time FastAPI multimodal guidance engine (`project/`) with an interactive 3D wearable hardware showcase (`website/`).*

<p>
  <a href="project/"><img src="https://img.shields.io/badge/Engine-FastAPI%20%C2%B7%20Gemini%20%C2%B7%20OpenCV-0866FF?style=flat-square" alt="Engine" /></a>
  <a href="website/"><img src="https://img.shields.io/badge/Showcase-React%20%C2%B7%20Three.js%20%C2%B7%20Vite-10B981?style=flat-square" alt="Showcase" /></a>
  <img src="https://img.shields.io/badge/Hardware_BOM-%E2%82%B98%2C500-7C3AED?style=flat-square" alt="Hardware BOM" />
  <img src="https://img.shields.io/badge/Patent-202541114795%20A-F59E0B?style=flat-square" alt="Patent" />
</p>

[Philosophy](#the-meaning) · [How It Works](#how-it-works) · [Quick Start](#quick-start) · [Repo Map](#repository-map)

</div>

---

## The Meaning

> *Most technology competes for attention. Assistive technology should quietly return autonomy.*

**Sensory Steps** turns visual complexity—obstacles, printed words, street signs, and unfamiliar rooms—into calm, brief spoken cues. Built to stay **lightweight, privacy-first, and radically affordable** (₹8,500 prototype BOM vs. ₹3.5L+ commercial wearables), it bridges edge hardware design with real-time AI perception.

---

## How It Works

```mermaid
flowchart LR
    A["📷 Eye / Webcam Frame"] --> B{"🧭 Mode Router"}
    B -->|"Navigation"| C["OpenCV Obstacle & Distance"]
    B -->|"Object · Scene · Sign"| D["Gemini Multimodal Vision"]
    B -->|"OCR"| E["Tesseract Text Extraction"]
    C & D & E --> F["🔊 Concise Spoken Feedback"]
    G["🎙️ Voice / TTP223 Tap"] -.->|"Switch Mode"| B
```

| Workspace | What It Is | Core Stack | Local Access |
| :--- | :--- | :--- | :--- |
| **[`project/`](project/)** | Live camera, voice, OCR & AI scene-guidance web app | FastAPI, OpenCV, Tesseract, Gemini, gTTS | `http://127.0.0.1:8000` |
| **[`website/`](website/)** | Interactive 3D exploded smart-glasses & research portal | React 19, TypeScript, Three.js, Tailwind v4 | `http://localhost:5173` |

---

## Quick Start

First, clone the repository:

```bash
git clone https://github.com/NITHIZ-M/LIL-PP.git
cd LIL-PP
```

<details open>
<summary><strong>👁️ 1. Assistive Vision App (<code>project/</code>) — Setup, Access & Controls</strong></summary>

### Setup

1. Move into the app directory and create a Python virtual environment:
   ```powershell
   cd project
   python -m venv venv
   venv\Scripts\python.exe -m pip install -r requirements.txt
   ```
   *(On macOS/Linux, use `python3 -m venv venv` and `venv/bin/python`.)*

2. Configure environment variables:
   ```powershell
   copy .env.example .env
   ```
   Set `GEMINI_API_KEY` in `.env` for multimodal AI modes (`object`, `environment`, `road_sign`), and optionally `TESSERACT_CMD` if [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki) is not on your `PATH`.

### Run & Access

```powershell
# Option A: Direct Python entrypoint
venv\Scripts\python.exe run.py

# Option B: Windows one-click launcher
.\start.bat
```

- **Web Interface:** `http://127.0.0.1:8000`
- **Interactive API Docs (Swagger):** `http://127.0.0.1:8000/docs`

### How to Work With It (Modes & API)

Switch modes directly from the UI, via voice commands, or through REST endpoints:

| Mode | Voice Keyword | What It Does | Engine |
| :--- | :--- | :--- | :--- |
| `navigation` | `"navigation"` | Detects obstacles & relative distance/zones | OpenCV |
| `object` | `"object"` | Identifies foreground objects | Gemini Vision |
| `environment` | `"environment"` | Summarizes surrounding scene context | Gemini Vision |
| `road_sign` | `"sign"` | Reads and explains street/safety signs | Gemini Vision |
| `ocr` | `"ocr"` | Extracts and reads printed text aloud | Tesseract OCR |

- **Key Endpoints:** `GET /api/status` · `POST /api/change_mode` · `POST /api/process_image` · `POST /api/process_ocr` · `POST /api/listen` · `POST /api/speak` · `POST /api/shutdown`

### Run Tests

```powershell
venv\Scripts\python.exe -m unittest discover -s tests -v
```

</details>

<details>
<summary><strong>🕶️ 2. Interactive 3D Showcase (<code>website/</code>) — Setup, Access & Scripts</strong></summary>

### Setup & Run

```powershell
cd website
npm install
npm run dev
```

- **Local Showcase URL:** `http://localhost:5173`

### What You Can Explore

- **Scroll-Driven 3D Smart Glasses:** Inspect the 8 internal hardware subsystems (`Raspberry Pi Zero 2 W`, `NoIR/OV2640 Camera`, `CSI Ribbon`, `TTP223 Touch & Mic`, `Li-Po + TP4056`, `Internal Brow Loom`, `Audio Earbuds`, `PLA Frame`) in exploded view.
- **System Deep-Dive:** Interactive ₹8,500 BOM comparison, latency stage breakdown, readiness scorecards, and research paper modal.
- **Theme Switcher:** Cycle seamlessly between `System`, `Light`, and `Dark` themes.

### Other Useful Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the built production site locally |
| `npm run lint` | Run `oxlint` checks |
| `npm run generate:model` | Regenerate `public/models/sensory-steps-glasses.glb` |

</details>

---

## Repository Map

<details>
<summary><strong>Expand folder structure</strong></summary>

```text
LIL-PP/
├── project/                  # FastAPI assistive vision, OCR & speech app
│   ├── app/
│   │   ├── api/routes/       # Page, system, vision, and speech endpoints
│   │   ├── core/             # Settings (.env), constants, logging, security
│   │   ├── schemas/          # Pydantic request/response contracts
│   │   ├── services/         # VisionSystem, ObstacleDetector, Gemini, OCR, Speech
│   │   ├── static/           # CSS & live webcam/audio client JS
│   │   └── templates/        # Web UI (index.html)
│   ├── tests/                # API & vision service unit tests
│   ├── run.py                # Uvicorn launcher
│   └── start.bat             # Windows quick launcher
├── website/                  # Interactive 3D hardware & research showcase
│   ├── public/models/        # Generated 3D glasses GLB asset
│   ├── scripts/              # Procedural GLB generator script
│   └── src/                  # React + Three.js components & research data
└── README.md                 # You are here
```

</details>

---

<div align="center">

**Sensory Steps** · *Dept. of AI & Data Science, Sri Sairam Engineering College, Chennai*  
Anirudh R K · Dakshini K · Dhivya S · Nithish M  
<sub>1st Prize — 24h Hackathon (Innovators Day 2025), SMVEC Puducherry · Indian Patent App. No. <code>202541114795 A</code></sub>

</div>
