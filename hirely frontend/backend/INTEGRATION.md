# Hirely Backend — Frontend Integration Guide

## Base URL

Development: `http://localhost:8787/api`  
Production: set via your deployment host (e.g. `https://hirely-backend.onrender.com/api`)

## Device ID

Every request that creates or reads user data requires a stable `device_id`. The frontend must generate this once per device and persist it (e.g. in `localStorage`).

**Generation:** generate a random 20-character alphanumeric string matching `^[A-Za-z0-9_-]{16,64}$`. Example using the Web Crypto API:

```ts
function generateDeviceId(): string {
  const bytes = new Uint8Array(15);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
    .slice(0, 20);
}
```

Pass it as the `x-device-id` request header on every call.

## Endpoints reference

### POST /api/profile/extract
Extracts one structured field from a transcript.

```ts
const res = await fetch('/api/profile/extract', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-device-id': deviceId },
  body: JSON.stringify({ language: 'te', step: 'work', transcript: spokenText }),
});
const { ok, data, error } = await res.json();
// data: { value: 'security' | null, confidence: 0–1 }
```

**Confidence threshold:** treat `confidence < 0.6` as uncertain; re-prompt the user.  
**502 LLM_FAILED:** retry once after a brief delay; if it fails again, fall back to on-device processing or manual UI input.

### POST /api/profiles
Creates a worker profile after the voice onboarding flow.

```ts
const res = await fetch('/api/profiles', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-device-id': deviceId },
  body: JSON.stringify({ device_id: deviceId, language: 'te', job_category: 'security', years: 3, area: 'Gachibowli' }),
});
// 201: { ok: true, data: { id, device_id, job_category, years, area } }
```

### GET /api/jobs/match
```ts
const res = await fetch(`/api/jobs/match?category=security&area=Gachibowli&limit=3`, {
  headers: { 'x-device-id': deviceId },
});
// 200: { ok: true, data: Job[] }
```

### POST /api/applications
```ts
const res = await fetch('/api/applications', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-device-id': deviceId },
  body: JSON.stringify({ profile_id: profileId, job_id: jobId }),
});
// 201: { ok: true, data: { id, status: 'sent' } }
// 409 ALREADY_APPLIED: ignore silently or show "already applied" message
```

### GET /api/applications
```ts
const res = await fetch('/api/applications', {
  headers: { 'x-device-id': deviceId },
});
// 200: { ok: true, data: [{ id, status, created_at, job: { title, area, salary_monthly } }] }
```

### DELETE /api/profiles/:id
```ts
const res = await fetch(`/api/profiles/${profileId}`, {
  method: 'DELETE',
  headers: { 'x-device-id': deviceId },
});
// 200: { ok: true, data: { deleted: true } }
```

## Error envelope

All errors use:
```json
{ "ok": false, "error": { "code": "ERROR_CODE", "message": "Human-readable message" } }
```

| Code | Status | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Invalid input |
| `NOT_FOUND` | 404 | Resource not found or device mismatch |
| `ALREADY_APPLIED` | 409 | Duplicate application; ignore or notify user |
| `LLM_FAILED` | 502 | Gemini unavailable; use fallback |
| `RATE_LIMITED` | 429 | Too many requests; back off and retry |
| `SERVER_ERROR` | 500 | Unexpected error |

## Retry semantics

- `409 ALREADY_APPLIED`: do not retry; show "already applied" state.
- `502 LLM_FAILED`: retry once after 2 s; if it still fails, fall back to manual text input.
- `429 RATE_LIMITED`: back off exponentially, retry after 5–10 s.
- `5xx` other: retry once; if it still fails, show an error and let the user retry manually.

## Demo / offline mode

Set `DATA_MODE=memory` (the default) in development. The server seeds 10 sample jobs and runs entirely in memory — no Supabase or Gemini credentials needed. All endpoints work normally. This is the mode used for all automated tests.

`DATA_MODE=memory` is rejected at startup when `NODE_ENV=production`.

## CORS

The server allows only the origins listed in `ALLOWED_ORIGIN`. Add your production frontend URL there.  
The `x-device-id` header is listed in `Access-Control-Allow-Headers` so browsers allow it.

## Notes

- Profiles are immutable after creation; to restart the flow, `DELETE` the profile and create a new one.
- `GET /api/applications` returns only the fields needed to display job cards — `device_id`, profile fields, and other internals are never returned.
- Telugu and Hindi Unicode text is handled as UTF-8 throughout; no transcoding is needed.
