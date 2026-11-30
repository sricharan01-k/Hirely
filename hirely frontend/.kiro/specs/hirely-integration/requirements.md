# Hirely Integration — Acceptance Criteria

## Two-project monorepo

- AC-01 `frontend/` has its own `package.json`, `node_modules`, `.env.example`, and `.env`.
- AC-02 `backend/` has its own `package.json`, `node_modules`, `.env.example`, and `.env`.
- AC-03 Both `.env` files are git-ignored. Both `.env.example` files are committed.
- AC-04 Root `package.json` has `dev`, `build`, `test`, `check:env`, `e2e`, `check:secrets` scripts.

## Security

- AC-05 `npm run check:secrets` exits 0 — no secret keys in `frontend/src/` or `frontend/dist/`.
- AC-06 Frontend source has no `@google/genai` imports. Backend handles all Gemini calls.
- AC-07 Frontend source has no Supabase imports. Backend handles all database calls.
- AC-08 `SUPABASE_SERVICE_ROLE_KEY` appears only in `backend/.env` and backend source files.

## Backend

- AC-09 `cd backend && DATA_MODE=memory NODE_ENV=development npm run dev` starts the server on port 8787.
- AC-10 `GET /api/health` returns `{ "ok": true, "data": { "status": "up" } }`.
- AC-11 Full flow works in memory mode: POST /profiles → GET /jobs/match → POST /applications → GET /applications.
- AC-12 Duplicate application returns 409 ALREADY_APPLIED.
- AC-13 DELETE with wrong device_id returns 404. DELETE with correct device_id returns 200 `{ deleted: true }`.
- AC-14 POST /profile/extract with no GEMINI_API_KEY returns 502 LLM_FAILED.
- AC-15 Backend TypeScript type check (`npm run typecheck`) exits 0.
- AC-16 All backend Vitest tests pass (47 tests).

## E2E

- AC-17 `npm run e2e` from monorepo root exits 0 with 9/9 PASS.

## Frontend

- AC-18 Frontend dev server starts on port 5173.
- AC-19 `index.html` loads — intro video, matrix background, and all sections visible.
- AC-20 `agent.html` loads — voice agent UI with language selector, mic button, demo mode toggle.
- AC-21 Demo mode runs the full conversation flow without mic or backend.
- AC-22 When backend is stopped, demo mode still completes using sample jobs.
- AC-23 CORS: frontend on localhost:5173 and 127.0.0.1:5173 can call backend without CORS errors.

## Docs

- AC-24 Root README describes folder layout, setup, all env variables, scripts, and deploy notes.
- AC-25 i18n files contain `_meta.reviewNeeded: true` and cover all agent states.
