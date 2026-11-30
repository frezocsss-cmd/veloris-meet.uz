# VELORIS MEET — Deployment Guide

This guide covers production deployment for **VELORIS MEET** using Supabase, LiveKit Cloud, Railway (backend), and Vercel (frontend).

## 1. Required credentials

Prepare these before deploying. **Never commit real values.**

### Supabase
- `SUPABASE_URL` — Project URL, e.g. `https://xxxx.supabase.co`
- `SUPABASE_ANON_KEY` — Project anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` — Service role key (**backend only**, never frontend)

Get them from: Supabase Dashboard → Project Settings → API.

### LiveKit
- `LIVEKIT_URL` — WebSocket URL, e.g. `wss://your-project.livekit.cloud`
- `LIVEKIT_API_KEY` — API key (**backend only**)
- `LIVEKIT_API_SECRET` — API secret (**backend only**)

Get them from: LiveKit Cloud → Project → Settings / Keys.

### Firebase (optional — Google Sign-In)
- `FIREBASE_PROJECT_ID` — Firebase project ID (**backend only**)
- `FIREBASE_CLIENT_EMAIL` — service account email (**backend only**)
- `FIREBASE_PRIVATE_KEY` — service account private key (**backend only**)
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` — public Firebase web config (frontend)

Get the Admin credentials from: Firebase Console → Project settings → Service accounts → **Generate new private key**. The public web config is under Project settings → Your apps → Web app. Google sign-in stays hidden/disabled when these are not set; email/password auth is unaffected.

### App URLs
- `FRONTEND_URL` — deployed frontend origin, e.g. `https://veloris-meet.vercel.app`
- `VITE_API_URL` — deployed backend URL, e.g. `https://veloris-meet-api.up.railway.app`

## 2. Supabase setup

1. Create a new Supabase project.
2. Open **SQL Editor** and run migrations in order:
   - `database/migrations/001_initial_schema.sql`
   - `database/migrations/002_row_level_security.sql`
   - `database/migrations/003_helpers.sql`
   - `database/migrations/004_firebase_auth.sql` (Google sign-in identity mapping; safe to apply even without Google)
3. Verify tables exist: `profiles`, `meetings`, `meeting_participants`, `meeting_messages`, `firebase_identities`.
4. In **Authentication → Providers → Email**, enable email auth.
5. In **Authentication → URL Configuration**:
   - Site URL: your frontend URL (e.g. `https://veloris-meet.vercel.app`)
   - Redirect URLs: add `https://veloris-meet.vercel.app/reset-password` and `http://localhost:5173/reset-password` for local dev.
6. (Optional but recommended) Configure custom SMTP in Supabase for reliable password reset emails.
7. Confirm RLS is enabled on all four tables (the migration does this).
8. `firebase_identities` in migration 004 is server-only: RLS is enabled, all `anon`/`authenticated` access is revoked, and only the backend service role reads/writes it.
8. **Participant security check:** confirm `meeting_participants` has no direct authenticated/anon INSERT/UPDATE/DELETE grants or policies. The updated `002_row_level_security.sql` enforces this. Participant joins/status changes must go through the backend API, which uses the service role key server-side only and checks auth, meeting status, and lock state.

## 3. Firebase Google sign-in (optional)

Email/password auth works without this section. Google sign-in activates only when both the frontend web config and the backend service account are present; otherwise the button is hidden and the API reports configuration as missing.

1. Create or select a Firebase project at https://console.firebase.google.com.
2. Add a **Web app** (Project settings → Your apps → Web), then copy `apiKey`, `authDomain`, `projectId`, and `appId`.
3. **Authentication → Sign-in method → Google**: enable it and choose a support email.
4. **Authentication → Settings → Authorized domains**: add `localhost` (present by default) and the production Vercel domain, e.g. `veloris-meet.vercel.app`. Add preview domains too if needed, or Google sign-in fails with `auth/unauthorized-domain`.
5. Google Cloud console (same project) → **APIs & Services → OAuth consent screen**: complete the consent screen (app name, support email, developer contact) and add your domain under authorized domains if you use a custom one. Publish the app (or add test users while it is in testing mode), otherwise only listed accounts can sign in.
6. **APIs & Services → Credentials → OAuth 2.0 Client IDs → Web client**: ensure **Authorized JavaScript origins** includes `https://your-app.vercel.app` and `http://localhost:5173` (plus any preview origin you use). Firebase's own redirect URL (`https://YOUR_PROJECT.firebaseapp.com/__/auth/handler`) is managed by Firebase.
7. **Project settings → Service accounts → Generate new private key**: add the values to Railway as `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. Keep the private key quoted and preserve its `\n` escapes; the backend converts them to real newlines. Never expose these to Vercel or the browser.
8. Add the public `VITE_FIREBASE_*` values in Vercel and in `frontend/.env` for local development.
9. Verify: `POST /api/auth/firebase` returns `503 FIREBASE_NOT_CONFIGURED` until all three Admin values are set. With credentials, Google sign-in returns a real Supabase session; existing accounts with the same verified email are linked rather than duplicated.

How the bridge works: the browser proves identity with Firebase, the backend verifies the ID token with the Firebase Admin SDK, maps the Firebase UID to the Supabase user UUID in the server-only `firebase_identities` table, and returns a Supabase session. All existing API calls, RLS policies, LiveKit tokens, and logout flows keep using Supabase as before.

## 4. LiveKit Cloud setup

1. Create a LiveKit Cloud project at https://cloud.livekit.io.
2. Create an API key/secret pair.
3. Copy the WebSocket URL (`wss://...livekit.cloud`).
4. No extra room configuration is required; rooms are created dynamically when participants connect with server-issued tokens.
5. For production, review LiveKit project limits, egress/recording settings (not enabled by default here), and region.

## 5. Backend deployment (Railway)

The backend is an Express/TypeScript service. It requires **Node.js 22+ LTS** (`backend/package.json` engines and Docker images are pinned to Node 22).

### Fix `Root Directory currently backend/Dockerfile, which is a file and not a folder`

This is a **Railway dashboard setting error**, not a repository bug. Railway's **Root Directory** expects a **folder**; **Dockerfile Path** expects a **file**.

**Fastest fix (recommended):**

| Railway field | Value |
|---|---|
| **Root Directory** | leave empty (repository root) |
| **Builder** | `Dockerfile` |
| **Dockerfile Path** | `Dockerfile` (the root Dockerfile) |
| **Build Command** | leave empty |
| **Start Command** | leave empty |

Clear `backend/Dockerfile` out of **Root Directory**. Never put a filename in that field.

If you intentionally want a backend-only service, set **Root Directory** to `backend` (folder only) and leave **Dockerfile Path** as `Dockerfile`; because build commands operate inside the root directory, it resolves to `backend/Dockerfile`.

### How Railway resolves this repository

Railway's config file (`railway.json`) **does not follow Root Directory**. It is loaded from the repository root unless you set an explicit Config-as-Code path (for example `/backend/railway.json`). Both `railway.json` files in this repo contain identical settings, and each layout has a `Dockerfile` at its source root, so Railway detects the correct one automatically.

| Layout | Root Directory | Dockerfile used | Build context |
|---|---|---|---|
| **Repository root** (recommended) | empty | root `Dockerfile` | repository root |
| **Backend-only** | `backend` | `backend/Dockerfile` | `backend/` |

Do not mix contexts: the root `Dockerfile` copies `backend/package*.json`, while `backend/Dockerfile` copies `package*.json`. Using the wrong Dockerfile for a context causes failed builds.

### Option A: repository-root service (recommended)
1. Push the repository to GitHub.
2. In Railway, create a new project → **Deploy from GitHub repo**.
3. Open the service → **Settings → Source**:
   - **Root Directory**: leave empty (repository root)
4. **Settings → Build**:
   - **Builder**: `Dockerfile`
   - **Dockerfile Path**: `Dockerfile`
   - **Build Command**: leave empty (the Dockerfile runs `npm ci && npm run build`)
   - **Start Command**: leave empty (the Dockerfile `CMD` runs `node dist/index.js`)
5. Leave Config-as-Code on the default repo-root `railway.json` (healthcheck `/api/health`, timeout `120`).
6. Add environment variables in Railway → Variables:

   ```env
   PORT=3001
   HOST=0.0.0.0
   FRONTEND_URL=https://your-frontend.vercel.app
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   LIVEKIT_URL=wss://your-project.livekit.cloud
   LIVEKIT_API_KEY=your-livekit-api-key
   LIVEKIT_API_SECRET=your-livekit-api-secret
   ```

   `PORT` is optional: Railway injects its own `PORT` automatically. The app always listens on `process.env.PORT` and `0.0.0.0`, so do not hardcode a different port in code.
7. Deploy. Check deploy logs for:
   `[api] VELORIS MEET API listening on 0.0.0.0:<port>`
8. Verify: `https://your-api.up.railway.app/api/health` returns `{ "status": "ok", ... }`.
9. Set `FRONTEND_URL` to the exact Vercel origin after frontend deployment.

### Option B: backend-only service
1. **Root Directory**: `backend` (folder only, no trailing slash and no filename).
2. **Builder**: `Dockerfile`; **Dockerfile Path**: `Dockerfile` (resolves to `backend/Dockerfile`).
3. **Build Command** and **Start Command**: leave empty.
4. To make `backend/railway.json` drive this service, set **Config-as-Code path** to `/backend/railway.json`. Otherwise the repo-root `railway.json` applies with identical settings.
5. Add the same environment variables as Option A.

### Railway healthcheck notes
- Health endpoints: `/api/health` (primary) and `/health` (alias). Both return `200` without credentials and bypass rate limiting.
- The server binds explicitly to `0.0.0.0`, not only `localhost`/IPv6, so Railway can reach it.
- `healthcheckTimeout` is set to `120` seconds in both Railway configs to allow cold starts.
- Keep Railway's public networking **target port** aligned with `PORT`. If you set `PORT=3001`, expose `3001`. If Railway injects `PORT`, leave the target port on automatic/Railway's provided port.
- `SUPABASE_SERVICE_ROLE_KEY` and LiveKit secrets must exist **only** in the backend service variables, never in Vercel/frontend env vars.

## 6. Frontend deployment (Vercel)

1. Push repo to GitHub.
2. In Vercel, import the project.
3. Set **Root Directory** to `frontend`.
4. Framework preset: Vite (auto-detected).
5. Build command: `npm run build`
6. Output directory: `dist`
7. Add environment variables (Project → Settings → Environment Variables → Production):

   ```env
   VITE_API_URL=https://veloris-meetuz-production.up.railway.app
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   VITE_LIVEKIT_URL=wss://your-project.livekit.cloud
   VITE_FIREBASE_API_KEY=your-firebase-web-api-key
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project
   VITE_FIREBASE_APP_ID=your-firebase-app-id
   ```

   `VITE_API_URL` must be the Railway public URL **without** a trailing slash. The app also falls back to `https://veloris-meetuz-production.up.railway.app` for production builds when the variable is unset, but setting it explicitly in Vercel is recommended so you can point a preview/staging deployment at another API.

8. Deploy.
9. `frontend/vercel.json` includes SPA rewrites so routes like `/dashboard` and `/meeting/:id` work on refresh.

### Frontend ↔ backend integration

- All HTTP calls go through the single centralized client in `frontend/src/lib/api.ts`
  (`apiFetch`). It attaches the Supabase access token as `Authorization: Bearer <jwt>`,
  applies a 20s timeout, and maps network/timeout/server errors to readable messages.
- Authentication and registration use **Supabase Auth directly** (browser client).
  Google sign-in additionally starts in Firebase and calls `POST /api/auth/firebase`,
  which returns a Supabase session; every protected request still sends the Supabase
  JWT, verified by `supabase.auth.getUser()`.
- Meetings use the real routes implemented in `backend/src/routes/meetings.ts`:
  `GET|POST /api/meetings`, `GET /api/meetings/by-code/:code`,
  `POST /api/meetings/:id/join`, `POST /api/meetings/:id/end`,
  `GET|PATCH /api/meetings/:id`, participants and messages endpoints.
- Real-time media, participant events, and chat use **LiveKit WebRTC + data channels**.
  There is no Socket.IO/WebSocket server in this repository, so no socket connection is opened.
- LiveKit tokens are issued by `POST /api/meetings/:id/join` (and can be refreshed via
  `POST /api/livekit/token`). The client connects to the `url` returned by the backend.
- CORS on the backend must include the exact Vercel origin. Set `FRONTEND_URL` in Railway
  to the production domain, or a comma-separated list for production plus preview domains:
  `FRONTEND_URL=https://your-app.vercel.app,https://your-app-git-main.vercel.app`.

## 7. Post-deploy checklist

- [ ] Supabase migrations applied in order (including `004_firebase_auth.sql`).
- [ ] Firebase authorized domains include the production Vercel domain and `localhost`.
- [ ] Google sign-in works; signing in twice reuses the same profile (no duplicate account).
- [ ] Google sign-in popup fallback to redirect completes after the page reload.
- [ ] Google logout clears both Firebase and Supabase sessions; refresh keeps the Supabase session.
- [ ] Email/password login, password reset, and LiveKit join still work.
- [ ] Supabase Auth redirect URLs include production `/reset-password`.
- [ ] Backend `/api/health` returns OK.
- [ ] Frontend can sign up, log in, and persist session.
- [ ] `VITE_API_URL` in Vercel equals the Railway URL (no trailing slash).
- [ ] `FRONTEND_URL` on backend includes the exact Vercel origin (CORS).
- [ ] Browser preflight/API calls from the Vercel origin succeed (no CORS error).
- [ ] `SUPABASE_SERVICE_ROLE_KEY`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are set only in backend env vars.
- [ ] Creating a meeting works (backend has Supabase service role key).
- [ ] Joining a meeting issues a LiveKit token (backend has LiveKit keys).
- [ ] Direct client writes to `meeting_participants` are denied by RLS/grants (expected).
- [ ] Locked/ended meetings cannot be joined by non-hosts through the API.
- [ ] Two browsers/devices can see/hear each other in the same room.
- [ ] Screen sharing works.
- [ ] Chat messages appear live and persist.
- [ ] Host end/remove/mute/lock controls work; non-hosts cannot perform host actions.
- [ ] Disconnecting a client shows the **Disconnected** status with a working Reconnect button.

## 8. Local development

```bash
# Terminal 1 - backend
cd backend
cp .env.example .env
npm install
npm run dev

# Terminal 2 - frontend
cd frontend
cp .env.example .env
npm install
npm run dev
```

## 9. Troubleshooting

- **`Root Directory currently ... which is a file and not a folder`** — Root Directory must be a folder (`backend`) or empty (repository root). Put `Dockerfile` in **Dockerfile Path**, never `backend/Dockerfile` in Root Directory. See section 4.
- **503 CONFIG_NOT_CONFIGURED** — backend missing env vars; check Railway variables.
- **401 UNAUTHORIZED** — missing/expired Supabase session; sign in again.
- **CORS error** — `FRONTEND_URL` must match the exact frontend origin (no trailing slash). For multiple domains, use a comma-separated list; redeploy after changing Railway variables.
- **Frontend shows “API URL is not configured”** — set `VITE_API_URL` in Vercel (Production) and redeploy; Vite only reads env vars at build time.
- **LiveKit token fails** — verify `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` on backend.
- **Camera/mic not working** — browser permissions must allow media; use HTTPS in production.
- **Password reset link lands on wrong URL** — update Supabase Auth redirect URLs.
- **Blank page on refresh in Vercel** — ensure `frontend/vercel.json` rewrite is deployed.
- **Participant insert/update/delete denied from client** — expected. `meeting_participants` is backend-managed only; use `/api/meetings/:id/join` and host management endpoints. Ensure backend has `SUPABASE_SERVICE_ROLE_KEY`.