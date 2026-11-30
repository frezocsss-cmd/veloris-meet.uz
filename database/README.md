# VELORIS MEET database

PostgreSQL / Supabase schema for the platform.

## Applying migrations

**Supabase SQL editor:** paste each file in numeric order into the SQL editor and run:

1. `migrations/001_initial_schema.sql`
2. `migrations/002_row_level_security.sql`
3. `migrations/003_helpers.sql` (optional)
4. `migrations/004_firebase_auth.sql` (Google sign-in; safe to apply even if unused)

**Supabase CLI:**

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

## What is included

- `profiles` — one row per `auth.users` row, created by a trigger on signup.
- `meetings` — unique 8-character uppercase code, host, lifecycle status, lock flag.
- `meeting_participants` — unique `(meeting_id, user_id)` join table with roster state.
- `meeting_messages` — persisted chat with client-supplied UUIDs for idempotent sends.
- `firebase_identities` — server-only mapping from a verified Firebase UID to the Supabase user UUID (Google sign-in).
- Row level security on all application tables, backed by SECURITY DEFINER membership helpers
  with pinned `search_path` to avoid recursive policies.
- `updated_at` triggers and indexes for the main query patterns.

## Security model (meeting participants)

`meeting_participants` is **backend-managed only**:

- Authenticated/anon clients **cannot** `INSERT`, `UPDATE`, or `DELETE` participant rows directly.
  RLS remains enabled and no permissive write policies exist for these roles; table write grants are revoked.
- Authenticated clients may `SELECT` only their own participant row or rows for meetings they host.
- The backend uses the Supabase **service role** key **server-side only**. Service role bypasses RLS, so
  the backend performs explicit authorization before any participant mutation:
  - join: authenticated user identity, meeting exists, meeting not ended, meeting not locked for non-hosts
  - host controls (mute/remove/end/lock): host-only checks
  - status changes: backend-owned transitions (`joined`/`left`) only
- Do **not** expose `SUPABASE_SERVICE_ROLE_KEY` to the frontend, browser, or mobile client.

If you have an existing database that used an older `002_row_level_security.sql`, re-run the updated
`002_row_level_security.sql` in the Supabase SQL editor to revoke direct participant write access.

## Column contract

Column names and types match `shared/types/index.ts`:

- `profiles`: `id, email, full_name, avatar_url, created_at, updated_at`
- `meetings`: `id, code, title, description, host_id, scheduled_at, starts_at, ends_at, status, locked, created_at, updated_at`
- `meeting_participants`: `id, meeting_id, user_id, display_name, status, joined_at, left_at, created_at`
- `meeting_messages`: `id, meeting_id, sender_id, sender_name, body, created_at`
