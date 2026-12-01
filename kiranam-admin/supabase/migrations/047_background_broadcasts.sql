-- Background broadcasts: the server keeps sending after the browser is closed.
--
-- 1. Columns the server-side sender needs.
-- 2. paused / cancelled broadcast statuses.
-- 3. claim_broadcast_recipients(): hands each pending person to exactly one
--    sender run, so two overlapping runs can never message the same person.
-- 4. A pg_cron job that calls the sender endpoint every minute.
--
-- AFTER running this, store the endpoint's secret ONCE (same value as CRON_SECRET
-- in Vercel). It is deliberately not in this file:
--
--   select vault.create_secret('<CRON_SECRET value from Vercel>', 'broadcast_cron_secret');
--
-- Until that secret exists the every-minute call is rejected (401) and nothing is sent.

ALTER TABLE public.broadcasts
  ADD COLUMN IF NOT EXISTS background boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS next_batch_at timestamptz,
  ADD COLUMN IF NOT EXISTS batch_sent integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_run_at timestamptz,
  ADD COLUMN IF NOT EXISTS pause_reason text;

ALTER TABLE public.broadcast_recipients
  ADD COLUMN IF NOT EXISTS claimed_at timestamptz;

ALTER TABLE public.broadcasts DROP CONSTRAINT IF EXISTS broadcasts_status_check;
ALTER TABLE public.broadcasts ADD CONSTRAINT broadcasts_status_check
  CHECK (status = ANY (ARRAY['draft','scheduled','sending','sent','failed','queued','paused','cancelled']::text[]));

-- Sender runs find work by status; keep that lookup cheap.
CREATE INDEX IF NOT EXISTS broadcasts_background_status_idx
  ON public.broadcasts (status) WHERE background OR status = 'queued';
CREATE INDEX IF NOT EXISTS broadcast_recipients_pending_idx
  ON public.broadcast_recipients (broadcast_id, created_at, id) WHERE status = 'pending';

-- Claims up to p_limit pending people of a broadcast, oldest-queued first.
-- A claim older than 5 minutes is treated as abandoned (the run that took it
-- died), so those people are picked up again.
CREATE OR REPLACE FUNCTION public.claim_broadcast_recipients(p_broadcast_id uuid, p_limit integer)
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  UPDATE public.broadcast_recipients r
     SET claimed_at = now()
   WHERE r.id IN (
     SELECT id FROM public.broadcast_recipients
      WHERE broadcast_id = p_broadcast_id
        AND status = 'pending'
        AND (claimed_at IS NULL OR claimed_at < now() - interval '5 minutes')
      ORDER BY created_at, id
      LIMIT greatest(p_limit, 0)
      FOR UPDATE SKIP LOCKED
   )
  RETURNING r.id;
$$;

REVOKE ALL ON FUNCTION public.claim_broadcast_recipients(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_broadcast_recipients(uuid, integer) TO service_role;

-- Every minute: ask the app to send the next slice of any running broadcast.
-- The call is asynchronous (pg_net); each run stops itself after ~50 seconds.
DO $$
BEGIN
  PERFORM cron.unschedule('broadcast-sender');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

SELECT cron.schedule(
  'broadcast-sender',
  '* * * * *',
  $job$
  SELECT net.http_get(
    url := 'https://admin.kiranam.online/api/cron/whatsapp-broadcast-resume?budget=50',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || coalesce((SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'broadcast_cron_secret'), '')
    ),
    timeout_milliseconds := 60000
  );
  $job$
);
