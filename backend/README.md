# VELORIS MEET API

Express + TypeScript REST API for VELORIS MEET.

**Runtime:** Node.js **22 LTS or newer** (`engines.node >= 22`). Docker images use Node 22.

## Setup

1. Copy `.env.example` to `.env` and fill in Supabase and LiveKit credentials.
2. Apply the SQL migrations in `../database/migrations` to your Supabase project.
3. `npm ci`
4. `npm run dev` (or `npm run build && npm start`)

The service binds to `HOST` (default `0.0.0.0`) and listens on `PORT` (default `3001`).
`GET /api/health` (and `/health`) works without credentials; protected routes require
`Authorization: Bearer <supabase-access-token>` and return `503 CONFIG_NOT_CONFIGURED`
when required environment variables are absent.

## Railway deployment

Use **one** of these layouts. Railway's **Root Directory** must be a folder, never a file.

**Option A — `backend/` service root:**

| Railway setting | Value |
|---|---|
| Root Directory | `backend` |
| Builder | `Dockerfile` |
| Dockerfile Path | `Dockerfile` (resolves to `backend/Dockerfile`) |
| Build Command | empty |
| Start Command | empty (Dockerfile `CMD`) |
| Config-as-Code path | `/backend/railway.json` (optional; repo-root `railway.json` applies otherwise with identical settings) |

**Option B — repository-root service (recommended):**

| Railway setting | Value |
|---|---|
| Root Directory | empty |
| Builder | `Dockerfile` |
| Dockerfile Path | `Dockerfile` (root `Dockerfile`) |

> **Config Error `Root Directory currently backend/Dockerfile, which is a file and not a folder`** means a filename was typed into **Root Directory**. Clear it (repository root) or set it to the folder `backend`, and keep `Dockerfile` in **Dockerfile Path**.

- Healthcheck: `/api/health`, timeout 120s.
- Do not hardcode the port; Railway injects `PORT`. The app listens on `0.0.0.0` for platform probes.

## Endpoints

- `GET /api/health`
- `POST /api/meetings`, `GET /api/meetings`
- `GET /api/meetings/by-code/:code`
- `POST /api/meetings/:id/join`, `POST /api/meetings/:id/end`
- `GET /api/meetings/:id`, `PATCH /api/meetings/:id`
- `GET|PATCH|DELETE /api/meetings/:id/participants[/:identity]`
- `GET|POST /api/meetings/:id/messages`
- `POST /api/livekit/token`

All errors use `{ "error": { "code": "...", "message": "..." } }`.

Security: JWTs are verified server-side with Supabase, all authorization is checked
against the database, LiveKit tokens are minted server-side with scoped grants,
CORS is restricted to configured origins, request bodies are size-limited, and
rate limits protect global and token endpoints.
