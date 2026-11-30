  -- VELORIS MEET — optional SQL helpers
  -- The API generates meeting codes in application code; this function is a
  -- convenient fallback for manual inserts and admin tooling.

  create or replace function public.generate_meeting_code()
  returns text
  language sql
  volatile
  set search_path = ''
  as $$
    select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  $$;

  revoke all on function public.generate_meeting_code() from public;
  grant execute on function public.generate_meeting_code() to authenticated, service_role;

  comment on function public.generate_meeting_code() is
    'Returns an uppercase 8-character meeting code. Uniqueness is enforced by meetings_code_key.';
