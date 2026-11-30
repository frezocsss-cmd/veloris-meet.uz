-- VELORIS MEET — row level security
-- Requires 001_initial_schema.sql to be applied first.

-- SECURITY DEFINER helpers bypass RLS internally, which avoids recursive
-- policies when a policy needs to inspect meetings or participants.
create or replace function public.is_meeting_host(p_meeting_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.meetings
    where id = p_meeting_id and host_id = p_user_id
  );
$$;

create or replace function public.is_meeting_member(p_meeting_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_meeting_host(p_meeting_id, p_user_id)
    or exists (
      select 1
      from public.meeting_participants
      where meeting_id = p_meeting_id and user_id = p_user_id
    );
$$;

revoke all on function public.is_meeting_host(uuid, uuid) from public;
revoke all on function public.is_meeting_member(uuid, uuid) from public;
grant execute on function public.is_meeting_host(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_meeting_member(uuid, uuid) to authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.meeting_messages enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
drop policy if exists "Profiles are readable by authenticated users" on public.profiles;
create policy "Profiles are readable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- meetings
-- ---------------------------------------------------------------------------
drop policy if exists "Hosts and participants can read meetings" on public.meetings;
create policy "Hosts and participants can read meetings"
  on public.meetings for select
  to authenticated
  using (public.is_meeting_member(id, auth.uid()));

drop policy if exists "Authenticated users can create their own meetings" on public.meetings;
create policy "Authenticated users can create their own meetings"
  on public.meetings for insert
  to authenticated
  with check (host_id = auth.uid());

drop policy if exists "Only the host can update a meeting" on public.meetings;
create policy "Only the host can update a meeting"
  on public.meetings for update
  to authenticated
  using (host_id = auth.uid())
  with check (host_id = auth.uid());

drop policy if exists "Only the host can delete a meeting" on public.meetings;
create policy "Only the host can delete a meeting"
  on public.meetings for delete
  to authenticated
  using (host_id = auth.uid());

-- ---------------------------------------------------------------------------
-- meeting_participants
-- ---------------------------------------------------------------------------
-- Security model:
-- - Participant rows are managed exclusively by the authenticated backend using
--   the Supabase service role (server-side only). The service role bypasses RLS.
-- - Direct client writes are intentionally denied. This prevents users from
--   joining arbitrary meetings, bypassing lock/ended checks, or changing their
--   own/others' participation status by inserting/updating/deleting rows via the
--   Supabase anon/authenticated client.
-- - The backend enforces: authenticated identity, meeting existence, ended
--   state, locked state (host bypass), host-only management actions, and
--   participant status transitions.
drop policy if exists "Participants, self and host can read participants" on public.meeting_participants;
drop policy if exists "Users can join as themselves" on public.meeting_participants;
drop policy if exists "Self or host can update participants" on public.meeting_participants;
drop policy if exists "Self or host can delete participants" on public.meeting_participants;
-- Legacy policy names (from earlier revisions) are dropped defensively.
drop policy if exists "Meeting members can read participants" on public.meeting_participants;
drop policy if exists "No direct participant inserts" on public.meeting_participants;
drop policy if exists "No direct participant updates" on public.meeting_participants;
drop policy if exists "No direct participant deletes" on public.meeting_participants;

create policy "Participants, self and host can read participants"
  on public.meeting_participants for select
  to authenticated
  using (user_id = auth.uid() or public.is_meeting_host(meeting_id, auth.uid()));

-- No INSERT/UPDATE/DELETE policies for authenticated role.
-- With RLS enabled, absence of a permissive policy denies direct client writes.
-- Backend service role manages participant rows after server-side authorization.

-- ---------------------------------------------------------------------------
-- meeting_messages
-- ---------------------------------------------------------------------------
drop policy if exists "Meeting members can read messages" on public.meeting_messages;
create policy "Meeting members can read messages"
  on public.meeting_messages for select
  to authenticated
  using (public.is_meeting_member(meeting_id, auth.uid()));

drop policy if exists "Members can send messages as themselves" on public.meeting_messages;
create policy "Members can send messages as themselves"
  on public.meeting_messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_meeting_member(meeting_id, auth.uid())
  );

-- ---------------------------------------------------------------------------
-- Grants (RLS still applies to the authenticated role)
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;

grant select on public.profiles to authenticated;
grant update on public.profiles to authenticated;

grant select, insert, update, delete on public.meetings to authenticated;
-- meeting_participants writes are backend-only (service role). Authenticated users may read
-- only through the "Participants, self and host can read participants" policy.
revoke insert, update, delete on public.meeting_participants from authenticated;
revoke insert, update, delete on public.meeting_participants from anon;
grant select on public.meeting_participants to authenticated;
grant select, insert on public.meeting_messages to authenticated;
