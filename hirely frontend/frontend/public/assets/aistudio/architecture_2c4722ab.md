# Architecture: Hirely

## 1. Overview
A single-page React app handles the whole voice conversation in the browser. A small Node API provides profile extraction fallback, job matching, and persistence in Supabase. The demo must keep working if the API is down.

```mermaid
flowchart LR
  U[Worker speaks] --> SR[Web Speech STT]
  SR --> INT[Intent and extraction rules]
  INT -- unsure --> API[/POST /api/profile/extract/]
  API --> LLM[Gemini API]
  INT --> SM[Conversation state machine]
  SM --> TTS[speechSynthesis]
  SM --> UI[React UI]
  SM --> API2[/Jobs and applications API/]
  API2 --> DB[(Supabase Postgres)]
```

## 2. Modules
| Module | Responsibility |
| --- | --- |
| `voice/recognition.ts` | Wrap SpeechRecognition: start/stop, language, timeout, errors |
| `voice/synthesis.ts` | Wrap speechSynthesis: pick voice by language, speak, cancel, onend |
| `voice/intents.ts` | Yes/no/next/stop detection in te/hi/en |
| `voice/extract.ts` | Job category, years, area from a transcript (rules first) |
| `voice/stateMachine.ts` | Conversation states and transitions |
| `three/ParticleCloud.ts` | GPU particle cloud and fluid (landing only, lazy loaded) |
| `i18n/*.json` | All user-facing strings |
| `server/routes/*` | REST endpoints |
| `server/services/llm.ts` | Gemini call with JSON schema and timeout |
| `server/services/jobs.ts` | Matching and ranking |

## 3. Conversation state machine
```
IDLE -> GREETING -> ASK_WORK -> CONFIRM_WORK -> ASK_YEARS -> CONFIRM_YEARS
     -> ASK_AREA -> CONFIRM_AREA -> PROFILE_REVIEW -> JOB_OFFER -> APPLIED -> ENDED
```
Rules:
- Each ASK state: speak, wait for the mic tap, listen (max 8 s silence), extract.
- Failed extraction: retry (max 2) then show tap-button fallback.
- CONFIRM state: "yes" goes forward; "no" returns to the matching ASK state.
- JOB_OFFER: "yes" goes to APPLIED; "next" shows the next job; "stop" goes to ENDED.
Store: `{ state, language, retries, profile{category, years, area, salary}, jobIndex, matches[] }`.

## 4. Understanding pipeline
1. Normalize text (lowercase, trim, convert Telugu/Hindi digits and number words).
2. Run rules: keyword map, number parsing, fuzzy area match (Levenshtein threshold).
3. If confidence is below threshold and the API is reachable, call `/api/profile/extract` (timeout 4 s).
4. If still unsure, mark "unclear" and re-ask. **Never guess.**

## 5. Data flow
1. Landing loads. The intro plays while three.js and assets load. After the touch moment, the site reveals.
2. "Try the voice demo" opens the conversation. The device id is created in localStorage (guarded) or memory.
3. On PROFILE_REVIEW confirmation: `POST /api/profiles`.
4. JOB_OFFER fetches `GET /api/jobs/match` (falls back to in-memory sample jobs on failure).
5. On "yes": `POST /api/applications`. The UI shows success either way, and retries in the background if offline.

## 6. Error handling
| Failure | Behavior |
| --- | --- |
| Mic permission denied | Friendly message, retry button, demo mode |
| SpeechRecognition unsupported | "Use Chrome" message, demo mode, tap buttons |
| No Telugu voice | Show text prominently, try Hindi voice |
| API down | Use sample jobs and rules only; skip persistence |
| LLM timeout | Treat as unclear and re-ask |
| WebGL float textures unsupported | 2D canvas particle fallback |

## 7. Security and privacy
- Secrets only on the server. Browser gets only the public anon key (if used at all).
- Supabase RLS enabled on every table; the server uses the service-role key.
- Validate every request with Zod; limit transcript length to 300 chars.
- Rate-limit by IP and device id. Restrict CORS to the app origin.
- Do not store audio. Store only confirmed profile fields. Show a consent note before first mic use.
- No third-party personal data collected beyond optional phone number (not in MVP).

## 8. Performance
- Lazy-load three.js and the particle cloud after first paint.
- 262,144 particles on desktop, 16,384 on mobile; 2D fallback if float targets fail.
- Preload TTS voices on language select. Keep spoken lines short.
- Pause the particle loop when the demo overlay is open.

## 9. Deployment
Frontend and API on Vercel (or Netlify + Render), Supabase hosted. Env vars set in the host dashboard; see `.env.example`. HTTPS is required for microphone access.

## 10. Observability
Console-only logging in the prototype. Log event names (not transcripts): `session_start`, `step_completed`, `retry`, `fallback_buttons`, `application_sent`.
