# VELORIS MEET API

Express + TypeScript REST API for VELORIS MEET.

## Setup

1. Copy `.env.example` to `.env` and fill in Supabase and LiveKit credentials.
2. Apply the SQL migrations in `../database/migrations` to your Supabase project.
3. `npm install`
4. `npm run dev` (or `npm run build && npm start`)

The service listens on `PORT` (default `3001`). `GET /api/health` works without any
credentials; protected routes require `Authorization: Bearer <supabase-access-token>`
and return `503 CONFIG_NOT_CONFIGURED` when required environment variables are absent.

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
