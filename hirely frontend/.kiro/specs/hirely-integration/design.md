# Hirely Integration — Design

## Architecture

```
frontend/ (Vite + static HTML/CSS/JS)
  ↕ CORS-restricted HTTP (port 5173 → 8787)
backend/ (Node.js 22 + TypeScript + Express)
  ↕ Supabase Postgres (or in-memory for dev)
  ↕ Google Gemini (optional, /profile/extract only)
```

## Key decisions

### Frontend tooling
The frontend is **plain static HTML/CSS/JS with Vite as the build tool only**. There are no React components in the runtime JS. The agent page (`agent.html`) loads ES modules via `<script type="module">`. Vite injects `import.meta.env.VITE_*` at build time. No bundler is added for the agent page — it uses native browser ES module loading.

### No secrets in the frontend
The frontend reads only `VITE_*` environment variables (public, non-secret). All Gemini and Supabase calls go exclusively through the backend. `@google/genai` has been removed from `frontend/package.json`.

### Backend factory pattern
`src/app.ts` exports `createApp(repos)` which accepts injected repository implementations. `src/server.ts` wires the concrete repos (memory or Supabase) and calls `createApp`. Tests use `createApp(createMemoryRepos())` with no network calls.

### Two repository implementations
Both `memory.ts` and `supabase.ts` implement the same `Repos` interface. All routes depend only on the interface. `DATA_MODE=memory` is refused in production (`NODE_ENV=production`).

### Offline-first API client
`frontend/src/api.js` falls back to `SAMPLE_JOBS` (the same 10 jobs as the backend seed) on any network error, 5xx, 429, or timeout. The voice agent never blocks on API availability.

### Voice agent state machine
Pure JS module with no DOM access — testable in Node. States: IDLE → GREETING → ASK_WORK → CONFIRM_WORK → ASK_YEARS → CONFIRM_YEARS → ASK_AREA → CONFIRM_AREA → PROFILE_REVIEW → JOB_OFFER → APPLIED → ENDED. The state machine emits signals (`save_profile`, `apply_job`) that the UI layer handles.

### Understanding pipeline
1. Rule-based extraction first (keyword maps, number words, fuzzy Levenshtein area match).
2. If confidence < 0.7 and API is reachable, call POST /profile/extract.
3. If still unclear, re-ask. Never guess.

## Port assignments
- Frontend dev server: **5173** (Vite)
- Backend API: **8787** (Express)

## CORS policy
Backend allows origins `http://localhost:5173` and `http://127.0.0.1:5173`. Methods: GET, POST, DELETE, OPTIONS. Headers: Content-Type, x-device-id.
