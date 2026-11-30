# Hirely Integration — Tasks (completed)

## Phase 1: Audit ✅
- Read all frontend source files
- Read backend pipeline requirements document
- Identified: frontend is static HTML/Vite, agent.html is placeholder, backend does not exist
- Found: @google/genai in frontend package.json (removed), AI Studio .env.example with GEMINI_API_KEY (replaced)

## Phase 2: Restructure ✅
- Moved all frontend files to `frontend/` subfolder
- Created `backend/` directory
- Created `scripts/` directory
- Created root `.gitignore` covering .env, node_modules, dist, frontend/config.js

## Phase 3: Env files ✅
- `backend/.env.example` — full spec with key format comments
- `backend/.env` — local dev with DATA_MODE=memory, all keys empty
- `frontend/.env.example` — VITE_* public vars only
- `frontend/.env` — local dev values

## Phase 4: Backend ✅
- `src/config.ts` — Zod validation, startup guards (DATA_MODE=memory in production refused)
- `src/app.ts` — createApp factory, middleware, body size limit, logging
- `src/server.ts` — entry point
- `src/repositories/types.ts` — interfaces
- `src/repositories/memory.ts` — seeded with 10 sample jobs, sortJobsForArea
- `src/repositories/supabase.ts` — Supabase implementation
- `src/routes/health.ts`, profiles.ts, jobs.ts, applications.ts, extract.ts
- `src/services/llm.ts` — Gemini with AbortController timeout
- `src/middleware/cors.ts`, errors.ts, rateLimit.ts
- `supabase/schema.sql`, seed.sql
- `scripts/check-env.ts` — key format validation, live Supabase/Gemini checks

## Phase 5: Frontend API client ✅
- `frontend/src/api.js` — SAMPLE_JOBS, getDeviceId (d_+22 chars), NetworkError, ApiError
- Timeouts: 4500ms extract, 6000ms default
- Offline fallback, 409 as success, background retry queue
- LLM_MIN_CONFIDENCE = 0.7

## Phase 6: Voice agent ✅
- `frontend/agent.html` — full UI replacing placeholder
- `frontend/src/agent/agent.js` — DOM orchestrator
- `frontend/src/agent/stateMachine.js` — pure state machine
- `frontend/src/agent/recognition.js` — SpeechRecognition wrapper
- `frontend/src/agent/synthesis.js` — speechSynthesis wrapper
- `frontend/src/agent/intents.js` — yes/no/next/stop in te/hi/en
- `frontend/src/agent/extract.js` — job/years/area extraction with Telugu/Hindi digits
- `frontend/src/agent/sampleJobs.js` — 10 sample jobs
- `frontend/src/i18n/te.json`, hi.json, en.json — all strings with _meta.reviewNeeded

## Phase 7: Root scripts ✅
- `package.json` — dev, build, test, check:env, e2e, check:secrets (uses concurrently)
- `scripts/e2e.mjs` — 9 e2e tests, all passing
- `scripts/check-secrets.mjs` — scans for sb_secret_, AIza, service_role JWTs

## Phase 8: Tests ✅
- Backend: 47 Vitest + Supertest tests — all passing
- TypeScript typecheck — 0 errors

## Verification results
- Backend tests: 47/47 PASS (run with `node node_modules/vitest/vitest.mjs run`)
- E2E tests: 9/9 PASS (run with `node scripts/e2e.mjs` from monorepo root)
- check-secrets: PASS (no secrets in frontend/src)
- check-env (DATA_MODE=memory): all PASS
- TypeScript: 0 errors

## What was not verified (requires manual testing)
- Frontend build (`npm run build`) — requires npm install in frontend/ first
- Real microphone on Chrome for Android
- Telugu/Hindi speech recognition quality
- Telugu voice synthesis fallback
- Backend e2e from browser (CORS in real browser DevTools)
- Supabase integration (requires real credentials)
- Gemini integration (requires real API key)
