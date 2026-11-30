# Hirely

**Apply for jobs by just talking.** Hirely is a voice-first job-application assistant for blue-collar workers in India (security guards, drivers, cooks, helpers, delivery riders) who can't read English forms or type comfortably. It speaks Telugu, Hindi and English.

Built for the **India Runs on Voice** hackathon (Scaler x Wispr Flow).

## What it does
1. The worker taps one big mic button and speaks in their language.
2. Hirely asks 3 short questions (work, years, area) and repeats each answer back for confirmation.
3. It builds a simple profile and reads out matching nearby jobs.
4. The worker says "yes" and the application is sent.

> Status: the demo uses **sample job listings**. Real employer integration and ID verification are out of scope for this prototype.

## Tech
React + Vite + TypeScript + Tailwind, three.js (landing visuals), Web Speech API (speech in/out), Node/Express API, Supabase (Postgres), Gemini API (fallback understanding). See `tech_stack.md`.

## Quick start
```bash
git clone <your-repo-url> hirely && cd hirely
cp .env.example .env        # fill in values (never commit .env)
npm install
npm run dev                 # frontend on http://localhost:5173
npm run dev:api             # API on http://localhost:8787
```
Open in **Chrome** (best Web Speech support). Microphone needs HTTPS or localhost.

## Scripts
| Command | Purpose |
| --- | --- |
| `npm run dev` | Start frontend |
| `npm run dev:api` | Start API server |
| `npm run build` | Production build |
| `npm run test` | Unit tests (intent + extraction rules) |
| `npm run seed` | Insert sample jobs into Supabase |

## Project structure
```
/src
  /components      MicButton, AgentLine, YouSaidCard, ProfileCard, JobCard ...
  /screens         Landing, Intro, Demo, Success, Applications
  /voice           recognition.ts, synthesis.ts, intents.ts, extract.ts, stateMachine.ts
  /i18n            te.json, hi.json, en.json
  /three           ParticleCloud.ts, fluid.ts
  /data            sampleJobs.ts
/server            index.ts, routes/, services/
/supabase          schema.sql, seed.sql
/docs              the 10 other documents
```

## Documentation
`prd.md` product scope | `design.md` UI/UX | `tech_stack.md` | `architecture.md` | `database_schema.md` | `api_documentation.md` | `user_flow.md` | `tasks.md` | `acceptance_criteria.md`

## Known limitations
- Web Speech recognition quality for Telugu varies by device and browser. Hindi/English fallbacks and tap buttons are built in.
- No login. Users are identified by an anonymous device id.
- Job data is sample data.

## Privacy
Audio is processed by the browser's speech engine and is never stored by Hirely. Only the confirmed profile fields are saved. Show a one-line consent note before the first mic use.
