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

### App URLs
- `FRONTEND_URL` — deployed frontend origin, e.g. `https://veloris-meet.vercel.app`
- `VITE_API_URL` — deployed backend URL, e.g. `https://veloris-meet-api.up.railway.app`

## 2. Supabase setup

1. Create a new Supabase project.
2. Open **SQL Editor** and run migrations in order:
   - `database/migrations/001_initial_schema.sql`
   - `database/migrations/002_row_level_security.sql`
   - `database/migrations/003_helpers.sql`
3. Verify tables exist: `profiles`, `meetings`, `meeting_participants`, `meeting_messages`.
4. In **Authentication → Providers → Email**, enable email auth.
5. In **Authentication → URL Configuration**:
   - Site URL: your frontend URL (e.g. `https://veloris-meet.vercel.app`)
   - Redirect URLs: add `https://veloris-meet.vercel.app/reset-password` and `http://localhost:5173/reset-password` for local dev.
6. (Optional but recommended) Configure custom SMTP in Supabase for reliable password reset emails.
7. Confirm RLS is enabled on all four tables (the migration does this).
8. **Participant security check:** confirm `meeting_participants` has no direct authenticated/anon INSERT/UPDATE/DELETE grants or policies. The updated `002_row_level_security.sql` enforces this. Participant joins/status changes must go through the backend API, which uses the service role key server-side only and checks auth, meeting status, and lock state.

## 3. LiveKit Cloud setup

1. Create a LiveKit Cloud project at https://cloud.livekit.io.
2. Create an API key/secret pair.
3. Copy the WebSocket URL (`wss://...livekit.cloud`).
4. No extra room configuration is required; rooms are created dynamically when participants connect with server-issued tokens.
5. For production, review LiveKit project limits, egress/recording settings (not enabled by default here), and region.

## 4. Backend deployment (Railway)

The backend is a Dockerized Express/TypeScript service.

### Option A: Railway with Dockerfile (recommended)
1. Push the repository to GitHub.
2. In Railway, create a new project → **Deploy from GitHub repo**.
3. Set the service root / config to use `railway.json` at repo root, or configure:
   - Builder: Dockerfile
   - Dockerfile path: `backend/Dockerfile`
4. Add environment variables in Railway service Variables:

   ```env
   PORT=3001
   FRONTEND_URL=https://your-frontend.vercel.app
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   LIVEKIT_URL=wss://your-project.livekit.cloud
   LIVEKIT_API_KEY=your-livekit-api-key
   LIVEKIT_API_SECRET=your-livekit-api-secret
   ```

5. Deploy. Railway will build using `backend/Dockerfile`.
6. Verify: `https://your-api.up.railway.app/api/health` returns `{ "status": "ok", ... }`.
7. Set `FRONTEND_URL` to the exact Vercel origin after frontend deployment.

### Railway notes
- `backend/railway.json` is also provided for backend-only deployments.
- Healthcheck path: `/api/health`.
- Do not expose service role or LiveKit secrets in client env vars.

## 5. Frontend deployment (Vercel)

1. Push repo to GitHub.
2. In Vercel, import the project.
3. Set **Root Directory** to `frontend`.
4. Framework preset: Vite (auto-detected).
5. Build command: `npm run build`
6. Output directory: `dist`
7. Add environment variables:

   ```env
   VITE_API_URL=https://your-api.up.railway.app
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   VITE_LIVEKIT_URL=wss://your-project.livekit.cloud
   ```

8. Deploy.
9. `frontend/vercel.json` includes SPA rewrites so routes like `/dashboard` and `/meeting/:id` work on refresh.

## 6. Post-deploy checklist

- [ ] Supabase migrations applied in order.
- [ ] Supabase Auth redirect URLs include production `/reset-password`.
- [ ] Backend `/api/health` returns OK.
- [ ] Frontend can sign up, log in, and persist session.
- [ ] `FRONTEND_URL` on backend matches exact Vercel origin (CORS).
- [ ] `SUPABASE_SERVICE_ROLE_KEY`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are set only in backend env vars.
- [ ] Creating a meeting works (backend has Supabase service role key).
- [ ] Joining a meeting issues a LiveKit token (backend has LiveKit keys).
- [ ] Direct client writes to `meeting_participants` are denied by RLS/grants (expected).
- [ ] Locked/ended meetings cannot be joined by non-hosts through the API.
- [ ] Two browsers/devices can see/hear each other in the same room.
- [ ] Screen sharing works.
- [ ] Chat messages appear live and persist.
- [ ] Host end/remove/mute/lock controls work; non-hosts cannot perform host actions.

## 7. Local development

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

## 8. Troubleshooting

- **503 CONFIG_NOT_CONFIGURED** — backend missing env vars; check Railway variables.
- **401 UNAUTHORIZED** — missing/expired Supabase session; sign in again.
- **CORS error** — `FRONTEND_URL` must match the exact frontend origin.
- **LiveKit token fails** — verify `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` on backend.
- **Camera/mic not working** — browser permissions must allow media; use HTTPS in production.
- **Password reset link lands on wrong URL** — update Supabase Auth redirect URLs.
- **Blank page on refresh in Vercel** — ensure `frontend/vercel.json` rewrite is deployed.
- **Participant insert/update/delete denied from client** — expected. `meeting_participants` is backend-managed only; use `/api/meetings/:id/join` and host management endpoints. Ensure backend has `SUPABASE_SERVICE_ROLE_KEY`.