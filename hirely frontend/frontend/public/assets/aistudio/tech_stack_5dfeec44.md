# Tech Stack: Hirely

Pin exact versions in `package.json`. Check current versions and free-tier limits before you start; they change.

## Frontend
| Layer | Choice | Why |
| --- | --- | --- |
| Framework | React 18 + Vite + TypeScript | Fast dev loop, familiar |
| Styling | Tailwind CSS | Quick, consistent tokens |
| State | Zustand | Tiny store for the conversation state machine |
| Routing | React Router (or single page with state) | Few screens |
| 3D / landing | three.js r150 (UMD/CDN or npm) | Particle cloud and fluid from the AXON brief |
| Animation | CSS + small helpers (Framer Motion optional) | Intro loader, mic states |
| i18n | Simple JSON dictionaries (`te`, `hi`, `en`) | No heavy library needed |

## Voice
| Need | Primary | Fallback |
| --- | --- | --- |
| Speech to text | Browser Web Speech API (`SpeechRecognition`, `te-IN`, `hi-IN`, `en-IN`) | Tap buttons; optionally a cloud STT (Sarvam, Google Cloud) later |
| Text to speech | Browser `speechSynthesis` | Show text prominently; try another installed voice |
| Understanding | Rule-based intents and keyword maps | LLM extraction (Gemini API) when rules are unsure |

Caveats: Web Speech works best in Chrome; Telugu recognition and Telugu voices vary by device; speech recognition may send audio to the browser vendor's servers. Test on the actual demo phone.

## Backend
| Layer | Choice | Why |
| --- | --- | --- |
| Runtime | Node.js 20+ with Express (or Vercel serverless functions) | Simple REST API |
| Validation | Zod | Typed request validation |
| LLM | Google Gemini API (model name in env, check current name) | Cheap, multilingual, JSON output |
| Rate limiting | express-rate-limit | Protect API keys and quota |

## Data
Supabase (Postgres). The server uses the service-role key; the browser never touches protected tables directly. See `database_schema.md`.

## Hosting and tooling
| Item | Choice |
| --- | --- |
| Frontend + API | Vercel (or Netlify + Render) |
| DB | Supabase free tier |
| Source control | GitHub |
| Lint/format | ESLint, Prettier |
| Tests | Vitest for intents/extraction; manual voice tests on a real phone |

## Decision notes
- **Frontend-first:** the whole demo must work with no backend (sample jobs in memory). The API adds persistence and LLM fallback.
- **No telephony:** real phone calls need paid numbers and setup. A web conversation looks the same in a demo.
- **Secrets stay on the server.** Never put `GEMINI_API_KEY` or the Supabase service key in frontend code.

## Browser support
Chrome (Android and desktop) first. Safari/Firefox: show a clear "use Chrome for voice" message and offer demo mode and tap buttons.
