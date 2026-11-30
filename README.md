# VELORIS MEET

**Connect. Collaborate. Create.**

VELORIS MEET is a production-ready, real-time video conferencing platform built with React, Express, Supabase, and LiveKit. It is a real application — no fake participants, no simulated calls, no hardcoded authentication.

## Features

- **Authentication** — Supabase Auth: sign up, login, logout, forgot/reset password, profile editing, persistent sessions, protected routes. Optional Google Sign-In via Firebase is verified server-side and bridged into the same Supabase session.
- **Dashboard** — Welcome, instant meeting, join by code, schedule meeting, upcoming/recent/history, copy invitation, settings.
- **Real video meetings** — LiveKit Cloud/WebRTC: real camera/mic streaming, participant grid, active speaker, screen sharing, device selection, reconnection handling, permission handling.
- **Meeting controls** — Mic, camera, screen share, chat, participants, copy invite, leave, host end-for-everyone with confirmation.
- **Real-time chat** — LiveKit data channels for live delivery + persisted in Supabase via API.
- **Participant management** — Host identification, server-enforced host controls, mute/remove participant, meeting lock.
- **Scheduling** — Title, date/time, description, unique invitation URL, upcoming/past history in Supabase.
- **Security** — Server-issued LiveKit tokens, JWT verification on backend, RLS policies, rate limiting, CORS, validation, no exposed secrets.

## Project structure

```text
verloris meet/
├── backend/                  # Express + TypeScript API
│   ├── src/
│   │   ├── config.ts         # Env loading/validation
│   │   ├── db.ts             # Supabase service client + data helpers
│   │   ├── livekit.ts        # LiveKit token/room/host control helpers
│   │   ├── errors.ts
│   │   ├── app.ts
│   │   ├── index.ts
│   │   ├── middleware/       # auth, validation, security, errors
│   │   ├── routes/           # health, meetings, livekit
│   │   ├── types/            # contracts + db types
│   │   └── utils/
│   ├── Dockerfile            # for Railway service root = backend/
│   ├── railway.json
│   ├── .env.example
│   └── package.json
├── database/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   ├── 002_row_level_security.sql
│   │   └── 003_helpers.sql
│   └── README.md
├── frontend/                 # React + Vite + TypeScript + Tailwind
│   ├── public/
│   ├── src/
│   │   ├── components/       # UI + meeting components
│   │   ├── hooks/            # auth, toast
│   │   ├── lib/              # api, supabase, config, format
│   │   ├── pages/            # Landing, auth, dashboard, meeting
│   │   ├── types.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── vercel.json
│   ├── .env.example
│   └── package.json
├── shared/
│   └── types/index.ts        # Shared frontend/backend contracts
├── Dockerfile              # for Railway service root = repository root
├── .dockerignore
├── .nvmrc                  # Node 22
├── .gitignore
├── railway.json
├── README.md
└── DEPLOYMENT.md
```

## Railway backend deployment

Railway's **Root Directory** must be a folder, never a file. Use one of these layouts (full guide in [DEPLOYMENT.md](./DEPLOYMENT.md)):

**Recommended — repository-root service:**

| Railway setting | Value |
|---|---|
| Root Directory | empty (repository root) |
| Builder | `Dockerfile` |
| Dockerfile Path | `Dockerfile` (root `Dockerfile`) |
| Build/Start Command | empty (handled by the Dockerfile) |

**Alternative — `backend/` service root:**

| Railway setting | Value |
|---|---|
| Root Directory | `backend` (folder only) |
| Builder | `Dockerfile` |
| Dockerfile Path | `Dockerfile` (resolves to `backend/Dockerfile`) |

If you want `backend/railway.json` to drive a backend-only service, set **Config-as-Code path** to `/backend/railway.json`; otherwise the repo-root `railway.json` applies with identical settings.

If Railway shows `Root Directory currently backend/Dockerfile, which is a file and not a folder`, clear the **Root Directory** field. Never put a filename there; the Dockerfile belongs in **Dockerfile Path**.

## Local development

### 1. Prerequisites
- Node.js 22 LTS or newer (`backend/package.json` enforces `>=22`)
- npm
- Supabase project
- LiveKit Cloud project (or self-hosted LiveKit)

### 2. Database
Apply SQL migrations in Supabase SQL Editor in order:
1. `database/migrations/001_initial_schema.sql`
2. `database/migrations/002_row_level_security.sql`
3. `database/migrations/003_helpers.sql`

### 3. Backend
```bash
cd backend
cp .env.example .env   # fill values
npm install
npm run dev
```
API runs at `http://localhost:3001`. Health check: `GET /api/health` (also available as `/health` for platform probes).

The server binds to `HOST` (default `0.0.0.0`) and listens on `PORT` (default `3001`), which is required for Railway/container healthchecks.

### 4. Frontend
```bash
cd frontend
cp .env.example .env   # fill values
npm install
npm run dev
```
App runs at `http://localhost:5173`.

## Environment variables

### Backend (`backend/.env`)
| Variable | Required | Description |
|---|---:|---|
| `PORT` | No | API port, default `3001`. Railway injects this automatically. |
| `HOST` | No | Bind address, default `0.0.0.0` (required for container healthchecks). |
| `FRONTEND_URL` | Yes | Allowed frontend origin(s) for CORS. Single origin or comma-separated list, e.g. `https://your-app.vercel.app,https://your-app-git-main.vercel.app` |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_ANON_KEY` | Yes | Supabase anon key (used for client-context where needed) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key — **server only** |
| `LIVEKIT_URL` | Yes | LiveKit websocket URL, e.g. `wss://your.livekit.cloud` |
| `LIVEKIT_API_KEY` | Yes | LiveKit API key — **server only** |
| `LIVEKIT_API_SECRET` | Yes | LiveKit API secret — **server only** |
| `FIREBASE_PROJECT_ID` | No | Firebase project ID for Google sign-in (server only) |
| `FIREBASE_CLIENT_EMAIL` | No | Firebase service account email (server only) |
| `FIREBASE_PRIVATE_KEY` | No | Firebase service account private key with `\n` escapes (server only). When any Firebase Admin value is missing, Google sign-in returns 503 while email/password auth keeps working. |

### Frontend (`frontend/.env`)
| Variable | Required | Description |
|---|---:|---|
| `VITE_API_URL` | Yes | Backend API URL, e.g. `https://veloris-meetuz-production.up.railway.app` (no trailing slash). Production builds fall back to this Railway URL if unset. |
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase anon key |
| `VITE_LIVEKIT_URL` | Yes | LiveKit websocket URL |
| `VITE_FIREBASE_API_KEY` | No | Firebase web API key; required to show Google sign-in |
| `VITE_FIREBASE_AUTH_DOMAIN` | No | Firebase auth domain, e.g. `your-project.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | No | Firebase project ID |
| `VITE_FIREBASE_APP_ID` | No | Firebase web app ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | No | Optional Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | No | Optional Firebase sender ID |

Google sign-in is hidden when the four required `VITE_FIREBASE_*` values are missing. See `DEPLOYMENT.md` for the Firebase console, OAuth consent, and authorized-domain checklist.

## API endpoints

| Method | Path | Auth | Description |
|---|---|---:|---|
| GET | `/api/health` | No | Health check |
| POST | `/api/auth/firebase` | No (Firebase ID token in body) | Verify Google sign-in and bridge to a Supabase session |
| POST | `/api/meetings` | Yes | Create meeting |
| POST | `/api/meetings/:id/join` | Yes | Join meeting, returns LiveKit token |
| POST | `/api/meetings/:id/end` | Yes (host) | End meeting for everyone |
| GET | `/api/meetings` | Yes | List user meetings |
| GET | `/api/meetings/:id` | Yes (member) | Meeting details + participants |
| GET | `/api/meetings/by-code/:code` | Yes | Lookup meeting by code |
| PATCH | `/api/meetings/:id` | Yes (host) | Update/lock meeting |
| GET | `/api/meetings/:id/participants` | Yes (member) | List participants |
| PATCH | `/api/meetings/:id/participants/:identity` | Yes (host) | Mute participant (server-enforced) |
| DELETE | `/api/meetings/:id/participants/:identity` | Yes (host) | Remove participant (server-enforced) |
| GET | `/api/meetings/:id/messages` | Yes (member) | List chat messages |
| POST | `/api/meetings/:id/messages` | Yes (member) | Persist chat message |
| POST | `/api/livekit/token` | Yes | Issue LiveKit token |

## Frontend ↔ backend integration

- All HTTP requests flow through `frontend/src/lib/api.ts` (`apiFetch`), which attaches the Supabase JWT, enforces a 20s timeout, and returns readable errors.
- Login/signup use Supabase Auth directly; the backend verifies the Supabase JWT on protected routes.
- Real-time media, participant events, and chat use LiveKit WebRTC/data channels. This repo has **no Socket.IO/WebSocket server**, so no socket connection is opened.
- There is **no whiteboard component or backend whiteboard endpoint** in this repository. Whiteboard synchronization is therefore not implemented; adding it would require a new frontend surface and a real backend/storage contract.

## Quality & security notes

- LiveKit tokens are issued only by the backend; secrets never reach the browser.
- Supabase service role key is backend-only.
- All protected endpoints verify Supabase JWTs server-side.
- Host controls (mute/remove/end/lock) are enforced on the server.
- Request validation uses Zod; CORS is restricted; rate limiting is enabled.
- RLS policies are included in SQL migrations.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Supabase, LiveKit, Railway, and Vercel setup.
# veloris-meet.uz
