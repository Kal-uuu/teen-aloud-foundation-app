-- Per-caller rate limit for Data API (PostgREST) writes.
--
-- Runs before every Data API request via pgrst.db_pre_request.
-- - Key: the signed-in user's id, or the client IP for signed-in-less calls.
--   Keying on the user (not the IP) matters for this app: a whole youth group
--   on one church/school Wi-Fi shares a single public IP.
-- - Limit: 60 writes per user per minute. The app makes a handful of writes per
--   session (streak sync, adding a friend), so only scripts/bots hit this.
-- - Reads (GET/HEAD and any read-only transaction) are not counted: Postgres
--   can't record anything inside a read-only transaction. Supabase's own
--   network-level protections cover read floods.
-- - service_role (Edge Functions / dashboard) is never limited.
-- - Over the limit -> HTTP 429 with a readable message.
--
-- One counter row per caller (fixed 1-minute window), so the table stays small
-- with no cleanup job. UNLOGGED: counters needn't survive a crash.
--
-- To switch the limiter off instantly:
--   alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';

create schema if not exists private;
revoke all on schema private from anon, authenticated;

create unlogged table if not exists private.api_rate_limits (
  caller text primary key,
  window_start timestamptz not null,
  request_count int not null
);

create or replace function public.check_request_rate_limit()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_writes_per_minute constant int := 60;
  req_method text := current_setting('request.method', true);
  claims json := nullif(current_setting('request.jwt.claims', true), '')::json;
  caller text;
  current_count int;
begin
  if req_method is null or req_method in ('GET', 'HEAD', 'OPTIONS')
     or current_setting('transaction_read_only', true) = 'on'
     or coalesce(claims->>'role', '') = 'service_role' then
    return;
  end if;

  caller := coalesce(
    'user:' || nullif(claims->>'sub', ''),
    'ip:' || nullif(trim(split_part(
      coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1)), ''),
    'unknown'
  );

  insert into private.api_rate_limits as r (caller, window_start, request_count)
  values (caller, date_trunc('minute', now()), 1)
  on conflict (caller) do update
    set request_count = case
          when r.window_start = date_trunc('minute', now()) then r.request_count + 1
          else 1
        end,
        window_start = date_trunc('minute', now())
  returning request_count into current_count;

  if current_count > max_writes_per_minute then
    raise sqlstate 'PT429' using
      message = 'Too many requests. Please wait a minute and try again.',
      hint = 'rate_limited';
  end if;
end;
$$;

-- Pre-request functions run as the request's role, so anon/authenticated need
-- EXECUTE. Calling it directly via /rpc only bumps the caller's own counter.
revoke all on function public.check_request_rate_limit() from public;
grant execute on function public.check_request_rate_limit() to anon, authenticated;

alter role authenticator set pgrst.db_pre_request = 'public.check_request_rate_limit';
notify pgrst, 'reload config';
