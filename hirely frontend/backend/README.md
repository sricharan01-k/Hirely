# Hirely Backend

Voice-first job-application assistant for blue-collar workers in India. This is the REST API backend.

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Copy env template and fill in values
cp .env.example .env

# 3. (Supabase mode only) Run schema and seed in Supabase SQL editor
#    supabase/schema.sql  — creates tables, enums, indexes, RLS
#    supabase/seed.sql    — inserts 10 sample jobs (idempotent)

# 4. Validate environment and connectivity
npm run check:env

# 5. Start dev server (memory mode, no credentials needed)
DATA_MODE=memory npm run dev
```

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8787` | HTTP port |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `ALLOWED_ORIGIN` | `http://localhost:5173` | Comma-separated browser origins |
| `RATE_LIMIT_PER_MIN` | `60` | Requests per IP per minute for all `/api` routes |
| `EXTRACT_RATE_LIMIT_PER_MIN` | `20` | Extra limit for `/api/profile/extract` |
| `TRUST_PROXY` | `0` | Express `trust proxy` setting (number of hops) |
| `DATA_MODE` | `memory` | `memory` or `supabase` |
| `SUPABASE_URL` | — | Required when `DATA_MODE=supabase` |
| `SUPABASE_SERVICE_ROLE_KEY` | — | Required when `DATA_MODE=supabase` |
| `GEMINI_API_KEY` | — | Optional; enables `POST /api/profile/extract` |
| `GEMINI_MODEL` | `gemini-2.0-flash-lite` | Gemini model name |
| `LLM_TIMEOUT_MS` | `4000` | Hard timeout for LLM calls |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Dev server with hot reload (tsx watch) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled server |
| `npm test` | Run test suite (Vitest) |
| `npm run typecheck` | TypeScript type check without emit |
| `npm run lint` | Alias for typecheck |
| `npm run check:env` | Validate env + connectivity checks |

## API endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/profile/extract` | Extract field from spoken transcript via LLM |
| `POST` | `/api/profiles` | Create worker profile |
| `DELETE` | `/api/profiles/:id` | Delete profile (requires `x-device-id`) |
| `GET` | `/api/jobs/match` | Match jobs by category/area |
| `POST` | `/api/applications` | Submit job application |
| `GET` | `/api/applications` | List applications for a device |

## Deploy (Render / similar)

1. Set `NODE_ENV=production`, `DATA_MODE=supabase`, and all Supabase/Gemini env vars.
2. Build command: `npm install && npm run build`
3. Start command: `npm start`
4. `DATA_MODE=memory` is rejected in production — Supabase credentials are required.
