# PitchFlux

Hum or sing a melody and get back a bass line. Record straight from the browser or drop in an audio file, and PitchFlux tracks the pitch and resynthesizes it as a bass sound.

## What it does

- Records audio in the browser, or accepts drag and drop uploads (wav, mp3, webm, ogg, m4a, flac)
- Tracks pitch with CREPE and cleans up the noisy bits (bad frames, octave jumps, short gaps)
- Detects the key and can snap your melody to it
- Detects BPM and can snap timing to the beat grid
- Four synth voices to choose from: classic 808, sine sub, acid, and pluck
- Octave shift, attack/release shaping, and an optional harmony layer a fifth above
- Drums mode too, beatbox a rhythm and it comes back as kick/snare/hihat
- Shows a pitch contour so you can see what got detected vs what got cleaned up
- Keeps your last few results in local storage so you can reload them without reprocessing

## Stack

Frontend is React, TypeScript, and Vite, styled with Tailwind. Backend is FastAPI with a Redis + RQ worker doing the actual audio processing (CREPE, librosa, numpy). Packaging is uv on the backend, pnpm on the frontend, with everything orchestrated through Docker Compose.

## Running it locally

You'll need Docker and Node with pnpm.

Clone the repo, then add a `.env` file in the root:

```env
DEBUG=true
VITE_API_BASE=http://127.0.0.1:5001
FRONTEND_ORIGINS=http://localhost:5173
SECRET_KEY=some-random-string-for-dev
MAX_CONTENT_LENGTH=26214400
```

Start the backend:

```bash
docker compose up --build
```

That brings up redis, the api (port 5001), and the worker that actually processes jobs.

Then the frontend:

```bash
cd web
pnpm install
pnpm dev
```

It'll be at localhost:5173 and talks to the backend on 5001.

## Using it

Record or upload something, pick your synth settings (voice, octave, envelope, any of the snap/harmony toggles), and hit flux. Once it's done you can look at the waveform and pitch contour, download the result, or just change the settings and hit re-flux to try again without uploading again.
