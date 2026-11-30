-- VELORIS MEET — Firebase Google sign-in identity mapping
-- Apply after 001_initial_schema.sql (and 003_helpers.sql for set_updated_at).
--
-- This table is SERVER-ONLY. The backend links a verified Firebase UID to the
-- existing Supabase auth user UUID so Google sign-in reuses the same account,
-- profiles row, meeting ownership, and RLS rules. No client ever reads it.

create table if not exists public.firebase_identities (
  firebase_uid text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists firebase_identities_user_id_idx
  on public.firebase_identities (user_id);

-- Keep updated_at in sync with the shared helper from 001_initial_schema.sql.
drop trigger if exists firebase_identities_set_updated_at on public.firebase_identities;
create trigger firebase_identities_set_updated_at
  before update on public.firebase_identities
  for each row execute function public.set_updated_at();

-- Server-only: RLS on with no policies for client roles, and no grants.
-- The service role bypasses RLS and is the only writer.
alter table public.firebase_identities enable row level security;

revoke all on public.firebase_identities from public, anon, authenticated;

comment on table public.firebase_identities is
  'Server-only mapping from a verified Firebase UID to the Supabase auth user UUID. Managed exclusively by the backend service role.';
