# Tasks: Hirely (one-day build plan)

Priority: **P0** = must work for the demo, **P1** = nice to have, **P2** = only if time remains. Build in order. Cut from the bottom.
Rule: after every phase the app must still run.

## Phase 0: Setup (30 min)
- [ ] P0 Create repo, Vite + React + TypeScript + Tailwind
- [ ] P0 Add folders from the README structure
- [ ] P0 Add i18n files (`te`, `hi`, `en`) with all strings from `design.md`
- [ ] P0 Add `.env` from `.env.example`

## Phase 1: Voice core (2 h) **(most important)**
- [ ] P0 `recognition.ts`: start/stop, language, 8 s silence timeout, error mapping
- [ ] P0 `synthesis.ts`: pick voice by language, speak, onend callback
- [ ] P0 `intents.ts`: yes/no/next/stop in te/hi/en
- [ ] P0 `extract.ts`: job category keywords, years (digits plus number words), fuzzy area match
- [ ] P0 Unit tests for intents and extraction with Telugu, Hindi, English and mixed inputs
- [ ] P0 Test Telugu recognition on the real demo phone; decide the demo language

## Phase 2: Conversation UI (2 h)
- [ ] P0 State machine (`stateMachine.ts`) with Zustand
- [ ] P0 MicButton (ready / listening / thinking), AgentLine, YouSaidCard, ProgressBar
- [ ] P0 Confirm steps for work, years, area
- [ ] P0 ProfileCard
- [ ] P0 JobCard with sample data and "SAMPLE" badge; Apply / Next / Stop by voice and tap
- [ ] P0 Success screen
- [ ] P0 Error handling: retries, silence, tap-button fallback, mic denied, unsupported browser
- [ ] P1 My applications screen plus read aloud
- [ ] P1 Demo mode (scripted conversation without mic)

## Phase 3: Landing and intro (2 h)
- [ ] P1 Hero layout: headline, sub line, 2 CTAs
- [ ] P1 Intro loader: overlay, hand video, progress, touch moment, fade out, Skip, reduced-motion
- [ ] P1 Set `TOUCH_TIME_SEC` by watching the video once
- [ ] P1 Particle cloud and cursor fluid from the AXON brief (lazy loaded)
- [ ] P1 2D canvas fallback if float textures fail
- [ ] P1 Left cards (4 CSS mini-animations) and right text column
- [ ] P1 Responsive: bottom sheet below 760 px

## Phase 4: Backend (1.5 h)
- [ ] P1 Supabase project, run `schema.sql` and `seed.sql`
- [ ] P1 Express server with `/health`, `/jobs/match`, `/profiles`, `/applications`
- [ ] P2 `/profile/extract` with Gemini fallback, timeout, JSON-only output
- [ ] P1 Client falls back to in-memory data when the API fails
- [ ] P1 Zod validation, rate limit, CORS

## Phase 5: Polish and ship (1.5 h)
- [ ] P0 Test the full flow on the real phone in Chrome, in noise, in all 3 languages
- [ ] P0 Keyboard focus, aria-labels, contrast check
- [ ] P0 Deploy to Vercel/Netlify (HTTPS) and test the live link
- [ ] P0 Record a 60-second backup demo video
- [ ] P1 Native speaker reviews Telugu and Hindi strings
- [ ] P1 Final README, screenshots, `.env.example` check (no real keys)

## Cut line if time is short
Keep: Phase 1, Phase 2 (P0), deploy, backup video. Drop: backend, fluid simulation, My applications, LLM fallback.

## Demo script (60 seconds)
1. Open the link, the intro plays, the hands touch, the site opens.
2. Tap "Try the voice demo", pick Telugu.
3. Answer 3 questions by voice, confirming each.
4. Hear a job, say "yes", and see "Application sent".
5. Say one line about the impact target: first application in under 5 minutes.
