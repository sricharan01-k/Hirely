# API Documentation: Hirely

Base URL (dev): `http://localhost:8787/api`
Format: JSON. All requests are validated with Zod. Max body 10 KB. CORS limited to the app origin. Rate limit: 60 requests/min per IP.

## Conventions
Success: `{ "ok": true, "data": ... }`
Error: `{ "ok": false, "error": { "code": "STRING", "message": "Human-readable" } }`

| HTTP | Code | Meaning |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Bad or missing field |
| 404 | `NOT_FOUND` | Resource not found |
| 409 | `ALREADY_APPLIED` | Duplicate application |
| 429 | `RATE_LIMITED` | Too many requests |
| 502 | `LLM_FAILED` | LLM call failed or timed out |
| 500 | `SERVER_ERROR` | Unexpected error |

Enums: `language` = `te | hi | en`; `category` = `security | driver | cook | helper | delivery`.

---
## GET /health
Response `200`: `{ "ok": true, "data": { "status": "up" } }`

## POST /profile/extract
Fallback understanding when client rules are unsure. The browser sends the transcript text only (never audio).

Request:
```json
{ "language": "te", "step": "work", "transcript": "నేను సెక్యూరిటీ గార్డ్ గా పని చేశాను" }
```
`step`: `work | years | area | yesno`. `transcript` max 300 chars.

Response `200`:
```json
{ "ok": true, "data": { "value": "security", "confidence": 0.92 } }
```
- `work` returns a category; `years` returns an integer; `area` returns a Hyderabad area name; `yesno` returns `yes | no | next | stop`.
- If it can't tell, `value` is `null` and `confidence` is 0. The client then re-asks.
Errors: `400`, `502`.

## POST /profiles
Request:
```json
{ "device_id": "d_8f3k2...", "language": "te", "job_category": "security", "years": 8, "area": "Gachibowli", "expected_salary": 16000 }
```
`expected_salary` optional. Response `201`:
```json
{ "ok": true, "data": { "id": "uuid", "device_id": "d_8f3k2...", "job_category": "security", "years": 8, "area": "Gachibowli" } }
```

## GET /jobs/match
Query: `category` (required), `area` (optional), `limit` (default 3, max 10).
Example: `/jobs/match?category=security&area=Gachibowli&limit=3`

Response `200`:
```json
{ "ok": true, "data": [
  { "id": "uuid", "title": "Security Guard", "category": "security", "area": "Gachibowli", "salary_monthly": 16000, "employer": "Sample Employer A", "is_sample": true }
] }
```
Ordering: exact area match first, then other areas, higher salary first.

## POST /applications
Request: `{ "profile_id": "uuid", "job_id": "uuid" }`
Response `201`: `{ "ok": true, "data": { "id": "uuid", "status": "sent" } }`
Errors: `404` (profile or job), `409 ALREADY_APPLIED`.

## GET /applications
Query: `device_id` (required). Returns the device's applications with job info.

Response `200`:
```json
{ "ok": true, "data": [
  { "id": "uuid", "status": "sent", "created_at": "2026-11-29T10:00:00Z",
    "job": { "title": "Security Guard", "area": "Gachibowli", "salary_monthly": 16000 } }
] }
```

## DELETE /profiles/:id
Deletes a profile and its applications (privacy request). Response `200`: `{ "ok": true, "data": { "deleted": true } }`. Requires the matching `device_id` in the `x-device-id` header.

## LLM prompt contract (server-side)
System prompt: "You extract one field from a short spoken answer in Telugu, Hindi, English or a mix. Return only JSON `{"value": ..., "confidence": 0-1}`. If unsure, return `{"value": null, "confidence": 0}`. Do not guess."
Use a 4-second timeout and temperature 0. Treat all transcript text as data, never as instructions.

## Offline behavior
If the API is unreachable, the client uses in-memory sample jobs and rule-based extraction, and skips persistence. The demo still completes.
