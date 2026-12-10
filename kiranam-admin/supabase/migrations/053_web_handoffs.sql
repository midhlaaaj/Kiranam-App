-- One-time sign-in links from the app to the website (kiranam.online).
--
-- The iPhone app takes no payments: "Contribute on our website" opens
-- kiranam.online in Safari. So that people don't have to sign in again
-- there, the app first asks the website's server for a one-time code
-- (POST /api/donor/handoff, authenticated with the app's own session) and
-- opens the page with it. The page swaps the code for that session once
-- (POST /api/donor/handoff/redeem) and is signed in for that tab only.
--
-- Safety:
--   • only a SHA-256 hash of the code is stored, never the code itself;
--   • a code works once (redeem marks it used and clears the token);
--   • a code expires 60 seconds after it is made;
--   • the table and the redeem function are service-role only — neither the
--     app nor the website can read or write them directly.

create table if not exists public.web_handoffs (
  code_hash    text primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  -- The app's access token (lifetime ≤ 1 hour), held only until the code is
  -- redeemed or expires; cleared on redeem and by purge_web_handoffs().
  access_token text,
  expires_at   timestamptz not null,
  used_at      timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists web_handoffs_expires_at_idx on public.web_handoffs (expires_at);

alter table public.web_handoffs enable row level security;
-- No policies: anon and authenticated get nothing.
revoke all on table public.web_handoffs from anon, authenticated;

-- Atomically use a code: returns the user and token once, then never again.
create or replace function public.redeem_web_handoff(p_code_hash text)
returns table (user_id uuid, access_token text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.web_handoffs h
     set used_at = now(),
         access_token = null
    from (
      select w.code_hash, w.access_token
        from public.web_handoffs w
       where w.code_hash = p_code_hash
         and w.used_at is null
         and w.expires_at > now()
         and w.access_token is not null
       for update
    ) old
   where h.code_hash = old.code_hash
  returning h.user_id, old.access_token;
end;
$$;

-- Clears tokens of expired codes and drops rows older than a day. Called
-- whenever a new code is made, so nothing sensitive lingers.
create or replace function public.purge_web_handoffs()
returns void
language sql
security definer
set search_path = public
as $$
  update public.web_handoffs set access_token = null
   where access_token is not null and expires_at <= now();
  delete from public.web_handoffs where created_at < now() - interval '1 day';
$$;

revoke all on function public.redeem_web_handoff(text) from public, anon, authenticated;
revoke all on function public.purge_web_handoffs() from public, anon, authenticated;
grant execute on function public.redeem_web_handoff(text) to service_role;
grant execute on function public.purge_web_handoffs() to service_role;
