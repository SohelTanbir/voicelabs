# VoiceLabs

A local, fully offline Text-to-Speech web app supporting **English** and **বাংলা (Bangla)**. No cloud APIs, no paid services — runs entirely on your own computer.

Built with **Next.js 16**, powered by **Piper TTS** (C++ engine via Node.js subprocess).

---

## Features

- Type English, বাংলা, or mixed text — language auto-detected per segment
- Speed control (0.5x – 2.0x)
- In-browser audio playback
- Download generated speech as `.wav`
- 100% offline after first setup

---

## Requirements

| Tool | Version |
|---|---|
| Node.js | 18 or newer |
| npm | 8 or newer |
| OS | Windows 10/11 (x64), macOS, or Linux |

> **Windows users:** PowerShell is required for the setup script. It comes pre-installed on Windows 10/11.

---

## Quick Start

### Step 1 — Clone the repo

```bash
git clone https://github.com/SohelTanbir/voicelabs.git
cd voicelabs
```

### Step 2 — Run setup (one-time, ~150MB download)

```bash
npm run setup
```

This automatically:
- Downloads the **Piper TTS binary** for your OS (Windows `.exe` + DLLs, or macOS/Linux binary)
- Downloads the **English voice** model (`en_US-lessac-medium`, ~63 MB)
- Downloads the **Bangla voice** model (`bn_BD-multi-medium` or fallback `bn_BD-multi-low`, ~60 MB)
- Installs frontend dependencies

### Step 3 — Start the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## How to Use

1. **Type your text** in the input box — English, বাংলা, or a mix of both
2. **Adjust speed** using the slider (default 1.0x)
3. Click **Generate Speech**
4. **Listen** to the audio player that appears
5. Click **Download WAV** to save the audio file

**Mixed text example:**
```
Hello, আমার নাম Sohel। How are you?
```
→ English segments read with English voice, Bangla segments with Bangla voice.

---

## Windows Setup Notes

Setup runs `engine/download.ps1` via PowerShell automatically.

If you see a **PowerShell execution policy error**, run manually:

```powershell
powershell -ExecutionPolicy Bypass -File engine\download.ps1
cd frontend
npm install
```

---

## Project Structure

```
voicelabs/
├── frontend/                  Next.js 16 app
│   └── src/
│       ├── app/
│       │   ├── page.tsx       Main UI
│       │   ├── api/tts/
│       │   │   └── route.ts   TTS API route (Node.js)
│       │   └── globals.css
│       └── components/
│           ├── TextInput.tsx
│           ├── SpeedSlider.tsx
│           └── AudioPlayer.tsx
├── engine/
│   ├── piper.exe / piper      Piper binary (downloaded, not committed)
│   ├── *.dll                  Windows DLLs (downloaded, not committed)
│   ├── espeak-ng-data/        Phoneme data (downloaded, not committed)
│   ├── models/                Voice models (downloaded, not committed)
│   ├── download.ps1           Windows setup script
│   └── download.sh            macOS/Linux setup script
├── setup.js                   Cross-platform setup entry point
├── package.json               Root scripts
└── README.md
```

---

## How It Works

```
Browser → POST /api/tts {text, speed}
         ↓
Next.js API Route (Node.js)
  1. Split text by Unicode script range
     - Bangla (U+0980–U+09FF) → Bangla segment
     - Everything else → English segment
  2. Spawn Piper process per segment
     - text via stdin → raw PCM via stdout
  3. Concatenate PCM buffers → wrap WAV header
         ↓
Browser receives audio/wav → plays + download
```

No external services. No internet required after setup.

---

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `Piper binary not found` | Setup not run | `npm run setup` |
| `Model not found` | Models not downloaded | `npm run setup` |
| PowerShell execution policy blocked | Windows security policy | See Windows notes above |
| Port 3000 in use | Another app on 3000 | App auto-moves to 3001, 3002, etc. |
| Bangla sounds robotic | `multi-low` model used | Normal — `medium` unavailable |

---

## Available npm Scripts

| Command | Description |
|---|---|
| `npm run setup` | Download Piper + models, install deps (run once) |
| `npm run dev` | Start development server at localhost:3000 |

---

## Tech Stack

- **Frontend:** Next.js 16, React 19, Tailwind CSS v4
- **TTS Engine:** [Piper](https://github.com/rhasspy/piper) (C++, offline neural TTS)
- **Voice Models:** [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) on HuggingFace
- **Language Detection:** Unicode script range (no ML needed)
