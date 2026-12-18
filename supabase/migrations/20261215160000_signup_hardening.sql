-- Sign-up hardening (found by scripts/loadtest-signup.mjs, 100 simultaneous sign-ups).
--
-- 1. The app's "is this username free?" check ran as a signed-out user, but RLS
--    only lets signed-in users read profiles, so it always said "free". Taken
--    usernames then failed inside the trigger below and sign-up returned a raw
--    500 ("duplicate key value violates unique constraint ...").
--    -> is_username_available(): a narrow, read-only lookup anyone can call.
--
-- 2. handle_new_user() could abort the whole sign-up when:
--      - two people claim the same username at the same moment (race), or
--      - the e-mail-derived fallback handle is longer than 20 chars
--        (violates profiles_username_check).
--    It also stripped capitals before lower-casing ("Grace" -> "race").
--    -> never fail a sign-up: normalise properly, cap at 20 chars, and if the
--       handle is taken add a short numeric suffix.
--
-- Idempotent: safe to run more than once.

create or replace function public.is_username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select candidate ~ '^[a-z0-9_]{3,20}$'
     and not exists (select 1 from public.profiles where username = candidate);
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  base_handle text;
  candidate text;
  attempt int := 0;
begin
  base_handle := left(
    regexp_replace(
      lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1))),
      '[^a-z0-9_]', '', 'g'
    ),
    20
  );
  if length(base_handle) < 3 then
    base_handle := 'teen_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  candidate := base_handle;
  loop
    begin
      insert into public.profiles (id, username, display_name, avatar_url, current_streak, longest_streak)
      values (
        new.id,
        candidate,
        coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), initcap(base_handle)),
        'https://api.dicebear.com/9.x/avataaars/png?seed=' || candidate,
        1,
        1
      )
      on conflict (id) do nothing;
      return new;
    exception when unique_violation then
      -- Username taken (possibly by someone signing up this same instant).
      attempt := attempt + 1;
      if attempt > 8 then
        candidate := 'teen_' || substr(replace(new.id::text, '-', ''), 1, 12);
      else
        candidate := left(base_handle, 15) || '_' || (floor(random() * 9000) + 1000)::int;
      end if;
      if attempt > 9 then
        raise;
      end if;
    end;
  end loop;
end;
$function$;
