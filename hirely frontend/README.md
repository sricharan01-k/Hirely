# Hirely

A voice-first job-application assistant for blue-collar workers in India. Workers speak in Telugu, Hindi, or English; Hirely builds a profile, reads matching jobs aloud, and submits applications when the worker says "yes". No forms, no typing, no English required.

## Folder layout

```
hirely/                    ← monorepo root (this folder)
  frontend/                ← Vite + plain HTML/CSS/JS static site
    src/
      agent/               ← voice agent modules (stateMachine, intents, extract, …)
      i18n/                ← te.json, hi.json, en.json
      api.js               ← single API client module (all fetch calls here)
    index.html             ← landing page
    agent.html             ← voice agent page
    styles.css, main.js, matrix.js, intro.js, intro.css
    .env.example           ← public env vars template
    .env                   ← your local values (git-ignored)
  backend/                 ← Node.js + TypeScript + Express API
    src/
      routes/              ← health, profiles, jobs, applications, extract
      repositories/        ← memory.ts (dev) and supabase.ts (prod)
      services/llm.ts      ← Gemini integration
      middleware/          ← cors, errors, rateLimit
      config.ts            ← Zod-validated env
    supabase/
      schema.sql           ← run once in Supabase SQL editor
      seed.sql             ← run once to insert 10 sample jobs
    scripts/check-env.ts   ← npm run check:env
    .env.example           ← server env vars template
    .env                   ← your local values (git-ignored)
  scripts/
    e2e.mjs                ← end-to-end API test (Node fetch, no deps)
    check-secrets.mjs      ← scans frontend source/build for secrets
  package.json             ← root scripts (dev, test, e2e, check:secrets, …)
  README.md                ← this file
  .gitignore
```

## Setup

### Prerequisites
- Node.js ≥ 22
- A Supabase project (optional for local dev — memory mode works without it)
- A Google AI Studio API key (optional — `/profile/extract` returns 502 without it)

### 1. Install dependencies

```bash
cd frontend && npm install
cd ../backend && npm install
cd ..
```

### 2. Copy env files and fill in your keys

```bash
cp frontend/.env.example frontend/.env
cp backend/.env.example backend/.env
```

Edit `backend/.env`:
- Leave `DATA_MODE=memory` for local development (no Supabase needed).
- To use Supabase: set `DATA_MODE=supabase`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`.
- To use Gemini: set `GEMINI_API_KEY` and confirm `GEMINI_MODEL` is current.

Edit `frontend/.env`:
- `VITE_API_BASE_URL` — leave as `http://localhost:8787/api` for local dev.

### 3. Run the Supabase schema and seed (if using DATA_MODE=supabase)

In your Supabase project → SQL editor, run:
1. `backend/supabase/schema.sql`
2. `backend/supabase/seed.sql`

### 4. Validate your environment

```bash
npm run check:env
```

This prints PASS / WARN / FAIL for each variable and verifies the Supabase connection (if configured) and Gemini model (if configured).

### 5. Start both servers

```bash
npm run dev
```

Frontend runs at **http://localhost:5173** and the backend at **http://localhost:8787**.

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Where to get it | Starts with |
|---|---|---|---|
| `PORT` | No (default 8787) | — | — |
| `NODE_ENV` | No (default development) | — | — |
| `ALLOWED_ORIGIN` | Yes | Your frontend URL(s), comma-separated | `http://` or `https://` |
| `RATE_LIMIT_PER_MIN` | No (default 60) | — | — |
| `EXTRACT_RATE_LIMIT_PER_MIN` | No (default 20) | — | — |
| `TRUST_PROXY` | No (default 0) | Set to 1 behind Render/Vercel/Nginx | `0` or `1` |
| `DATA_MODE` | No (default memory) | — | `memory` or `supabase` |
| `SUPABASE_URL` | Yes (supabase mode) | Supabase → Project Settings → API | `https://` |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (supabase mode) | Supabase → Project Settings → API → service_role | `sb_secret_` or `eyJ` (service_role JWT) |
| `GEMINI_API_KEY` | No | Google AI Studio → Get API key | `AIza` |
| `GEMINI_MODEL` | No (default gemini-2.0-flash-lite) | Google's current model list | — |
| `LLM_TIMEOUT_MS` | No (default 4000) | — | — |

> **Never** use the Supabase `anon` key or `sb_publishable_` key as the `SUPABASE_SERVICE_ROLE_KEY`. Those keys cannot bypass Row Level Security and inserts will silently fail.

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Backend API base URL. `http://localhost:8787/api` locally. |
| `VITE_DEFAULT_LANGUAGE` | No (default `te`) | Default language: `te`, `hi`, or `en`. |
| `VITE_DEMO_MODE_DEFAULT` | No (default `false`) | Start in demo mode by default. |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts backend (port 8787) and frontend (port 5173) together |
| `npm run dev:backend` | Starts the backend only |
| `npm run dev:frontend` | Starts the frontend only |
| `npm run build` | Builds the frontend to `frontend/dist/` |
| `npm test` | Runs all backend and frontend unit tests |
| `npm run check:env` | Validates backend env variables and live connections |
| `npm run e2e` | End-to-end API test (backend must be running) |
| `npm run check:secrets` | Scans frontend source and build output for secrets |

## Demo mode

The voice agent includes a scripted demo mode that runs the full conversation flow without a microphone and without calling the backend. Enable it with the Demo mode toggle on the agent page, or set `VITE_DEMO_MODE_DEFAULT=true`.

## i18n note

Telugu and Hindi strings are AI-drafted and have not been reviewed by a native speaker. Each i18n file contains `"_meta": { "reviewNeeded": true }`. Native-speaker review is recommended before production use.

## Manual tests (require a real device)

The following cannot be verified programmatically and require a manual test on Chrome for Android (and Chrome desktop):

1. **Microphone permission** — tap the mic button, grant permission, speak a job category.
2. **Telugu speech recognition** — speak "Security guard" in Telugu; check it maps to `security`.
3. **Hindi speech recognition** — speak "Driver" in Hindi; check it maps to `driver`.
4. **Telugu voice synthesis** — verify the agent speaks the lines in Telugu (not just showing text).
5. **No Telugu voice fallback** — on a device without a Telugu TTS voice, verify the text shows prominently and a Hindi voice is tried.
6. **8-second silence** — stay silent for 8 s; verify the agent asks once more gently.
7. **Noisy environment** — speak unclearly twice; verify the tap-button fallback appears.
8. **Demo mode** — verify the scripted conversation completes end-to-end with no mic and no network.
9. **Offline mode** — stop the backend, verify the demo still completes using sample jobs.
10. **360px mobile width** — verify no layout overflow on a narrow Android screen.

## Deploy notes

**Frontend:**
- Set `VITE_API_BASE_URL` to your deployed backend URL (e.g. `https://hirely-api.onrender.com/api`).
- The microphone only works over **HTTPS**.
- Build with `npm run build` from the frontend folder; deploy the `dist/` output.

**Backend:**
- Set `ALLOWED_ORIGIN` to your deployed frontend URL (e.g. `https://hirely.vercel.app`).
- Set `TRUST_PROXY=1` if running behind one reverse proxy (Render, Vercel, Nginx).
- Set `DATA_MODE=supabase` and fill in the Supabase keys.
- Run `schema.sql` and `seed.sql` once in the Supabase SQL editor.
- Build with `npm run build`; start with `npm start` (runs `node dist/server.js`).
- The process must stay running (not serverless) — use Render Web Service, Railway, or similar.

## API contract summary

Base: `http://localhost:8787/api`  
Envelope: `{ "ok": true, "data": … }` / `{ "ok": false, "error": { "code", "message" } }`

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/profile/extract` | LLM field extraction (optional Gemini) |
| POST | `/profiles` | Create worker profile |
| GET | `/jobs/match` | Match jobs by category and area |
| POST | `/applications` | Apply to a job |
| GET | `/applications` | List this device's applications |
| DELETE | `/profiles/:id` | Delete profile and applications |
