# Hirely Backend API — Requirements

## Summary

Hirely is a voice-first job-application assistant for blue-collar workers in India. Workers speak in Telugu, Hindi, or English; the frontend handles speech-to-text and sends plain text to this backend. The backend stores worker profiles, matches them to relevant jobs, records applications, and optionally calls Google Gemini to extract structured fields from short spoken utterances. The backend is a standalone Node.js/Express REST API with no frontend, no auth layer, and no audio handling. It must implement the API contract below exactly — paths, field names, status codes, error codes, and response envelopes are all fixed.

**Assumptions (noted for design review)**

1. The frontend generates a stable anonymous `device_id` per device; the backend treats it as an opaque identifier and trusts it at face value. No server-side session or token is issued.
2. A single profile per request is created; there is no "update profile" endpoint. If a worker re-runs the flow, a new profile row is inserted.
3. "Profile not found OR device mismatch → 404" on DELETE intentionally obscures which condition failed, to prevent device-ID enumeration.
4. The `area` validation list (8 canonical areas) applies only to `POST /api/profiles`. The `GET /api/jobs/match` query parameter accepts any string and silently ignores unknown values during the sort step, still returning results for the category.
5. `POST /api/applications` only checks the `x-device-id` header when the header is actually present; absence of the header is not an error on that endpoint.
6. The memory repository is authoritative for development and testing; Supabase is the production data store. Both must expose identical interfaces and identical observable behaviour.
7. The LLM integration is entirely optional. Every endpoint other than `POST /api/profile/extract` must work without `GEMINI_API_KEY`. That endpoint returns `502 LLM_FAILED` when the key is absent or the call fails.
8. `DATA_MODE=memory` with `NODE_ENV=production` is an application-level startup failure (not just a warning).

---

## Functional Requirements

### FR-1 Project Bootstrap
- FR-1.1 The workspace root is the backend project. No sub-folder is created.
- FR-1.2 The project uses Node.js ≥22, TypeScript (strict mode), ESM modules, and `tsx` for the dev server.
- FR-1.3 All dependency versions are pinned exactly in `package.json`.
- FR-1.4 `.env.example` is committed with exactly the variables listed in the specification and no real values.
- FR-1.5 `.gitignore` includes `.env` (and common build artefacts). No secret ever appears in any committed file, test, README, or log output.

### FR-2 Environment Configuration
- FR-2.1 All environment variables are validated with Zod at process startup.
- FR-2.2 On validation failure the process exits immediately with a message that lists the failing variable **names** only (never values).
- FR-2.3 `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are required when `DATA_MODE=supabase`; they are ignored when `DATA_MODE=memory`.
- FR-2.4 `GEMINI_API_KEY` and `GEMINI_MODEL` are optional in all modes.
- FR-2.5 `DATA_MODE=memory` causes a startup failure when `NODE_ENV=production`.
- FR-2.6 `ALLOWED_ORIGIN` accepts a comma-separated list of browser origins.
- FR-2.7 `TRUST_PROXY` is parsed as a number and passed to `app.set("trust proxy", ...)`.

### FR-3 Database Schema and Seed
- FR-3.1 `supabase/schema.sql` defines the exact schema given: tables `jobs`, `profiles`, `applications`; enums `job_category`, `app_status`, `lang_code`; indexes and RLS policies as specified.
- FR-3.2 `supabase/seed.sql` inserts exactly the 10 sample jobs using `ON CONFLICT … DO NOTHING` so it is idempotent.

### FR-4 Repository Layer
- FR-4.1 Three repository interfaces are defined in `src/repositories/types.ts`: `JobsRepo`, `ProfilesRepo`, `ApplicationsRepo`.
- FR-4.2 A Supabase implementation (`src/repositories/supabase.ts`) implements all three interfaces using `@supabase/supabase-js` with `persistSession: false` and `autoRefreshToken: false`. The client is created once.
- FR-4.3 A memory implementation (`src/repositories/memory.ts`) implements all three interfaces and is seeded with the same 10 sample jobs at initialisation.
- FR-4.4 All routes and services depend only on the interfaces, not on a concrete implementation.
- FR-4.5 Job matching fetches at most 200 active jobs of the requested category, then sorts in application code: exact area match first (case-insensitive), then `salary_monthly` descending, then `id` ascending for stable ordering. The `limit` is applied after sorting.
- FR-4.6 Duplicate application attempts (same `profile_id` + `job_id`) map to `409 ALREADY_APPLIED` in both implementations. The Supabase implementation detects Postgres error code `23505`; the memory implementation enforces the same constraint explicitly.

### FR-5 HTTP Server and Middleware
- FR-5.1 `src/app.ts` exports a `createApp(deps)` factory that accepts injected repositories and returns an Express application. `src/server.ts` calls it and starts listening.
- FR-5.2 `helmet` is applied. `x-powered-by` is disabled via `app.disable("x-powered-by")`.
- FR-5.3 CORS allows only origins listed in `ALLOWED_ORIGIN`; methods `GET, POST, DELETE, OPTIONS`; allowed request headers `Content-Type` and `x-device-id`. Requests with no `Origin` header (curl, health checks) are permitted.
- FR-5.4 Body size is capped at 10 KB. Bodies exceeding the limit or containing malformed JSON return `400 VALIDATION_ERROR`.
- FR-5.5 A per-IP rate limit of `RATE_LIMIT_PER_MIN` applies to all `/api` routes. The `429` response uses the standard error envelope `{ "ok": false, "error": { "code": "RATE_LIMITED", "message": "..." } }`.
- FR-5.6 `POST /api/profile/extract` has an additional rate limit of `EXTRACT_RATE_LIMIT_PER_MIN` keyed by device ID + IP.
- FR-5.7 All unknown routes under any path return `404 NOT_FOUND` using the standard JSON error envelope.
- FR-5.8 A central error handler translates `AppError` instances and unhandled errors to the standard error envelope. Stack traces and input values are never included in responses.

### FR-6 Logging
- FR-6.1 One JSON-line log entry per request: `time`, `requestId`, `method`, path **without** query string, `status`, `duration`.
- FR-6.2 The following named events are logged (names only, no IDs, no transcripts): `profile_created`, `profile_deleted`, `application_sent`, `extract_ok`, `extract_null`, `extract_failed`.
- FR-6.3 `x-device-id` values, query string values, request bodies, and transcripts are never logged.

### FR-7 API Endpoints

#### FR-7.1 `GET /api/health`
Returns `200 { "ok": true, "data": { "status": "up" } }`.

#### FR-7.2 `POST /api/profile/extract`
- Accepts `{ "language": "te"|"hi"|"en", "step": "work"|"years"|"area"|"yesno", "transcript": string }`.
- `transcript` is trimmed and control characters stripped before use; must be 1–300 characters after cleaning.
- Calls the LLM service with temperature 0 and a hard timeout of `LLM_TIMEOUT_MS`.
- Returns `200 { "ok": true, "data": { "value": <extracted>, "confidence": 0–1 } }`.
- When the LLM cannot determine a value, returns `value: null, confidence: 0` (still `200`).
- Returns `400 VALIDATION_ERROR` for invalid input; `502 LLM_FAILED` when the LLM call fails, times out, or `GEMINI_API_KEY` is absent.
- Step-to-value mappings: `work` → job category enum value; `years` → integer 0–60; `area` → canonical area name string; `yesno` → `"yes"|"no"|"next"|"stop"`.

#### FR-7.3 `POST /api/profiles`
- Accepts `{ "device_id", "language", "job_category", "years", "area", "expected_salary?" }`.
- `area` must match one of the 8 canonical areas (case-insensitive); stored in canonical form.
- `expected_salary` is optional; when present must be an integer 1–1,000,000.
- Returns `201` with `{ "id", "device_id", "job_category", "years", "area" }` (no `language`, no `expected_salary`, no `created_at` in response).
- Returns `400 VALIDATION_ERROR` for invalid input.

#### FR-7.4 `GET /api/jobs/match`
- Query parameters: `category` (required), `area` (optional), `limit` (default 3, min 1, max 10).
- Applies job-matching sort as defined in FR-4.5.
- Unknown `area` values are accepted without error; they simply produce no exact-match results at the top.
- Returns `200` with an array of job objects: `{ "id", "title", "category", "area", "salary_monthly", "employer", "is_sample" }`.

#### FR-7.5 `POST /api/applications`
- Accepts `{ "profile_id": uuid, "job_id": uuid }`.
- Verifies that `profile_id` references an existing profile and `job_id` references an active job. Either missing → `404 NOT_FOUND`.
- If `x-device-id` header is present, it must equal the profile's `device_id`; mismatch → `404 NOT_FOUND`.
- Duplicate `(profile_id, job_id)` → `409 ALREADY_APPLIED`.
- Returns `201 { "ok": true, "data": { "id", "status": "sent" } }`.

#### FR-7.6 `GET /api/applications`
- `device_id` sourced from `x-device-id` header (priority) or `device_id` query parameter. Neither present → `400 VALIDATION_ERROR`.
- Returns `200` with an array: `{ "id", "status", "created_at", "job": { "title", "area", "salary_monthly" } }`.
- Never returns `device_id`, profile fields, or any other fields.

#### FR-7.7 `DELETE /api/profiles/:id`
- Requires `x-device-id` header; missing header → `400 VALIDATION_ERROR`.
- Profile not found **or** `device_id` mismatch → `404 NOT_FOUND` (intentional, see assumption 3).
- Returns `200 { "ok": true, "data": { "deleted": true } }`.

### FR-8 Validation Rules
- `device_id`: matches `^[A-Za-z0-9_-]{16,64}$`.
- UUID path parameters: validated with `z.string().uuid()`.
- `years`: integer, 0–60 inclusive.
- `expected_salary`: integer, 1–1,000,000 (`MAX_SALARY` constant).
- `area` on `POST /api/profiles`: must match one of the 8 canonical areas.
- Unknown extra body fields are stripped (not rejected).
- Malformed JSON or body exceeding 10 KB → `400 VALIDATION_ERROR`.

### FR-9 LLM Service
- Implemented in `src/services/llm.ts`.
- Server starts and all non-extract endpoints work without `GEMINI_API_KEY`.
- Uses `@google/genai` SDK. If the SDK cannot be used, falls back to plain `fetch` against the Gemini REST API.
- System prompt used verbatim: `"You extract one field from a short spoken answer in Telugu, Hindi, English or a mix. Return only JSON {\"value\": ..., \"confidence\": 0-1}. If unsure, return {\"value\": null, \"confidence\": 0}. Do not guess."`
- User content sent as JSON object `{ language, step, allowed_values, transcript }`. Transcript treated as data only.
- Temperature: 0. Thinking/reasoning budget: minimum supported value. Output tokens: small cap sufficient for the JSON response.
- Hard timeout enforced via `AbortSignal` or `Promise.race` as supported by the SDK.
- LLM response validated with Zod per step. Invalid model output (wrong shape, out-of-range value) → `value: null, confidence: 0` (not an error).
- `GEMINI_API_KEY` absent → immediate `502 LLM_FAILED` without any network call.
- Nothing beyond the structured prompt fields is sent to the LLM (no device ID, no profile data).

### FR-10 `check:env` Script
- `scripts/check-env.ts`: validates env vars; when `DATA_MODE=supabase`, reads active jobs and reports PASS if ≥10 rows; when `GEMINI_API_KEY` is set, makes one minimal LLM call and reports PASS or FAIL.
- Prints PASS/FAIL per check; never prints secret values; exits non-zero on any required failure.

### FR-11 Project Files
- `supabase/schema.sql`, `supabase/seed.sql` — exact content as specified.
- `.env.example` — exact content as specified.
- `.gitignore` — includes `.env`, build artefacts, `node_modules`.
- `requests.http` — one sample call per endpoint, including a Telugu transcript example.
- `README.md` — setup (install, copy `.env.example`, run SQL in Supabase editor, `check:env`, dev), scripts table, deploy notes.
- `INTEGRATION.md` — base URL, `x-device-id` usage, device ID generation, retry semantics for `409`/`502`, confidence threshold guidance, offline fallback notes, CORS notes, `DATA_MODE=memory` usage, `fetch` examples.
- `.kiro/specs/hirely-backend/requirements.md`, `design.md`, `tasks.md`.
- `.kiro/steering/product.md`, `tech.md`, `structure.md`.

### FR-12 Test Suite
- Vitest + Supertest, using memory repository and mocked LLM.
- Coverage:
  - Every endpoint: success path, `400`, `404`, `409` where applicable.
  - Exact response envelopes and status codes (`200` vs `201` as specified).
  - Job match ordering and limit behaviour verified.
  - Duplicate application → `409 ALREADY_APPLIED`.
  - DELETE with wrong `device_id` → `404`.
  - Rate limit → `429 RATE_LIMITED` envelope.
  - Body >10 KB → `400 VALIDATION_ERROR`.
  - Malformed JSON → `400 VALIDATION_ERROR`.
  - CORS preflight allows `x-device-id` from an allowed origin; rejects disallowed origins.
  - Extract: valid result; model returns invalid shape → `value: null, confidence: 0`; timeout → `502`; transcript >300 chars → `400`; prompt-injection transcript does not alter response shape.
  - Telugu text round-trips without garbling.

---

## Non-Functional Requirements

- **NFR-1 Performance** The server must handle the declared rate limits (up to 60 req/min per IP) without degradation. LLM calls are bounded by `LLM_TIMEOUT_MS` (default 4 s).
- **NFR-2 Privacy** No audio, transcript, raw device ID fragment, query string value, or request body content is written to any log or persisted beyond the minimum required fields.
- **NFR-3 Security** Secrets are never embedded in source code, tests, documentation, or log output. `helmet` and CORS policies are applied. Rate limiting is enforced at the application layer.
- **NFR-4 Portability** `DATA_MODE=memory` allows the full API flow to run without any external service. Used for development and all automated tests.
- **NFR-5 Correctness** `npm run typecheck`, `npm run lint`, and `npm test` all pass on a clean checkout with `DATA_MODE=memory`.
- **NFR-6 Internationalisation** Telugu (and Hindi) Unicode text is stored and returned without corruption. All string handling uses UTF-8 throughout.
- **NFR-7 Deployability** The build produces a plain Node.js server (`npm run build` + `npm start`) suitable for a long-running process host such as Render. No serverless wrapper is required or included.

---

## Acceptance Criteria

1. **AC-01** `npm install && npm run typecheck` exits 0 on a clean checkout.
2. **AC-02** `npm run lint` exits 0 with no errors or warnings.
3. **AC-03** `npm test` exits 0 and all test assertions pass with `DATA_MODE=memory`.
4. **AC-04** `npm run build` produces a runnable `dist/server.js` without TypeScript errors.
5. **AC-05** Starting the server with `DATA_MODE=memory NODE_ENV=development` and no Supabase or Gemini credentials succeeds; `GET /api/health` returns `200 { "ok": true, "data": { "status": "up" } }`.
6. **AC-06** The full worker flow executes without error in memory mode: `POST /api/profiles` → `GET /api/jobs/match` → `POST /api/applications` → `GET /api/applications`.
7. **AC-07** A second `POST /api/applications` with the same `profile_id` + `job_id` returns `409` with body `{ "ok": false, "error": { "code": "ALREADY_APPLIED", "message": "..." } }`.
8. **AC-08** `DELETE /api/profiles/:id` with the correct `x-device-id` returns `200 { "ok": true, "data": { "deleted": true } }`.
9. **AC-09** `DELETE /api/profiles/:id` with a wrong `x-device-id` returns `404 NOT_FOUND`. Missing `x-device-id` header returns `400 VALIDATION_ERROR`.
10. **AC-10** `POST /api/profile/extract` with no `GEMINI_API_KEY` set returns `502 { "ok": false, "error": { "code": "LLM_FAILED", "message": "..." } }`.
11. **AC-11** `POST /api/profile/extract` with a transcript exceeding 300 characters returns `400 VALIDATION_ERROR`.
12. **AC-12** A request to any unknown route returns `404 { "ok": false, "error": { "code": "NOT_FOUND", ... } }` as JSON.
13. **AC-13** A request body exceeding 10 KB returns `400 VALIDATION_ERROR`.
14. **AC-14** A malformed JSON body returns `400 VALIDATION_ERROR`.
15. **AC-15** Exceeding the rate limit returns `429 { "ok": false, "error": { "code": "RATE_LIMITED", "message": "..." } }`.
16. **AC-16** `GET /api/jobs/match?category=security&area=Gachibowli&limit=3` returns the Gachibowli security job first (exact area match), followed by the Madhapur security job, with no more than 3 results.
17. **AC-17** `GET /api/applications` returns only the fields `{ id, status, created_at, job: { title, area, salary_monthly } }` — no `device_id`, no profile fields.
18. **AC-18** A Telugu string in `POST /api/profile/extract` body is transmitted to the LLM service and returned in `GET /api/jobs/match` or profile responses without any character corruption.
19. **AC-19** Starting the server with `DATA_MODE=memory NODE_ENV=production` fails with a clear error message and a non-zero exit code.
20. **AC-20** Starting the server with `DATA_MODE=supabase` and `SUPABASE_SERVICE_ROLE_KEY` empty fails with a clear error listing the missing variable name.
21. **AC-21** No secret value (key, URL containing a key, device ID) appears in any committed file or in any log line produced by the application.
22. **AC-22** `GET /api/jobs/match` with `limit=10` returns at most 10 results; with `limit=0` or `limit=11` returns `400 VALIDATION_ERROR`.
23. **AC-23** `POST /api/profiles` with an `area` value not in the 8 canonical areas returns `400 VALIDATION_ERROR`.
24. **AC-24** `POST /api/profiles` with `area` in incorrect case (e.g. `"gachibowli"`) succeeds and stores/returns `"Gachibowli"`.
25. **AC-25** CORS preflight from an allowed origin with `Access-Control-Request-Headers: x-device-id` receives a `204` with `x-device-id` in `Access-Control-Allow-Headers`. A preflight from a disallowed origin does not receive CORS headers.

---

## Out of Scope

The following are explicitly excluded and must not be implemented:

- User authentication, login, JWT, sessions, or any auth middleware.
- Telephony, phone-call handling, or any audio streaming endpoint.
- Speech-to-text or any cloud STT integration (the frontend handles audio).
- Audio file storage, transcript storage, or any binary upload endpoint.
- Employer-facing accounts, employer portals, or employer-side API endpoints.
- Push or SMS notifications.
- Payment processing.
- An admin panel or any admin API.
- File upload endpoints of any kind.
- An "update profile" endpoint (profiles are immutable once created).
- Serverless deployment adapters (Vercel edge, AWS Lambda, etc.).
- WebSockets or server-sent events.
- Any database other than Supabase Postgres (no MySQL, MongoDB, Redis, etc.).
- Multi-tenancy or workspace isolation.
- Any endpoint not listed in FR-7.
