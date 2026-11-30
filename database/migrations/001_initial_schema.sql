-- VELORIS MEET — initial schema
-- Apply in the Supabase SQL editor or with the Supabase CLI.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums (idempotent)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'meeting_status' and typnamespace = 'public'::regnamespace) then
    create type public.meeting_status as enum ('scheduled', 'live', 'ended');
  end if;
  if not exists (select 1 from pg_type where typname = 'participant_status' and typnamespace = 'public'::regnamespace) then
    create type public.participant_status as enum ('waiting', 'joined', 'left');
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Shared trigger function
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create index if not exists profiles_email_idx on public.profiles (email);

-- ---------------------------------------------------------------------------
-- meetings
-- ---------------------------------------------------------------------------
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  title text not null default 'Untitled Meeting',
  description text,
  host_id uuid not null references public.profiles (id) on delete cascade,
  scheduled_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  status public.meeting_status not null default 'scheduled',
  locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meetings_code_format check (code ~ '^[A-Z0-9]{8}$'),
  constraint meetings_description_length check (char_length(description) <= 2000),
  constraint meetings_title_length check (char_length(title) between 1 and 120),
  constraint meetings_lifecycle check (
    (status = 'scheduled' and ends_at is null) or
    (status = 'live' and ends_at is null) or
    (status = 'ended' and ends_at is not null)
  )
);

create unique index if not exists meetings_code_key on public.meetings (code);
create index if not exists meetings_host_id_idx on public.meetings (host_id);
create index if not exists meetings_created_at_idx on public.meetings (created_at desc);
create index if not exists meetings_status_idx on public.meetings (status);

drop trigger if exists meetings_set_updated_at on public.meetings;
create trigger meetings_set_updated_at
before update on public.meetings
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- meeting_participants
-- ---------------------------------------------------------------------------
create table if not exists public.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  display_name text not null default '',
  status public.participant_status not null default 'waiting',
  joined_at timestamptz,
  left_at timestamptz,
  created_at timestamptz not null default now(),
  constraint meeting_participants_user_key unique (meeting_id, user_id),
  constraint meeting_participants_display_name_length check (char_length(display_name) <= 100)
);

create index if not exists meeting_participants_meeting_id_idx
  on public.meeting_participants (meeting_id);
create index if not exists meeting_participants_user_id_idx
  on public.meeting_participants (user_id);
create index if not exists meeting_participants_status_idx
  on public.meeting_participants (meeting_id, status);

-- ---------------------------------------------------------------------------
-- meeting_messages
-- ---------------------------------------------------------------------------
create table if not exists public.meeting_messages (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  sender_name text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  constraint meeting_messages_body_length check (char_length(body) between 1 and 2000)
);

create index if not exists meeting_messages_meeting_created_idx
  on public.meeting_messages (meeting_id, created_at desc);
create index if not exists meeting_messages_sender_id_idx
  on public.meeting_messages (sender_id);

-- ---------------------------------------------------------------------------
-- Auto-create a profile for every new auth user
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1),
      'User'
    ),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
