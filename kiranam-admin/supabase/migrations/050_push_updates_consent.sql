-- ============================================================
-- 050_push_updates_consent.sql
--
-- App Store Guideline 4.5.4: push notifications used for promotions need
-- explicit in-app opt-in and an in-app opt-out.
--
--   profiles.push_updates_consent   optional, set by the unticked sign-up box
--                                   and the "App notifications" switch in
--                                   Profile → Messages. Defaults to false for
--                                   EVERYONE: nobody has opted in yet.
--
-- Promotional pushes (all now go through notify_promotional()):
--   * admin free-text broadcasts           (notify_broadcast, admin panel)
--   * new campaign                          (trg_notify_new_campaign)
--   * new event                             (trg_notify_new_event)
--   * campaign at 80% — "share it"          (trg_notify_campaign_80_percent)
--   * campaign goal reached                 (trg_notify_campaign_goal_reached)
-- notify_promotional(): opted-in people go through notify() as before
-- (in-app row + push); everyone else gets only the in-app row, no push.
--
-- Transactional pushes keep calling notify() directly and are not affected:
-- payment results, receipts, reminders, coordinator decisions, assignments,
-- admin notes.
--
-- notify() itself is left untouched (it inserts the row, then calls the
-- send-push-notification Edge Function via pg_net; admins never get a push).
--
-- Category: notifications.category only allows contribution/campaign/system,
-- so the admin panel's old notify(..., 'broadcast') calls failed the check
-- constraint (no admin broadcast has gone out since 27 Jul 2026). Broadcasts
-- are stored as 'system', which is what worked before.
-- ============================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS push_updates_consent boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.push_updates_consent IS
  'Opt-in for promotional push (campaign/event news and admin broadcasts). Guideline 4.5.4.';

-- ── The one place promotional notifications are created.
CREATE OR REPLACE FUNCTION public.notify_promotional(
  p_profile_id uuid,
  p_title text,
  p_body text,
  p_category text,
  p_deep_link text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_opted_in boolean;
BEGIN
  SELECT push_updates_consent INTO v_opted_in FROM public.profiles WHERE id = p_profile_id;

  IF COALESCE(v_opted_in, false) THEN
    -- In-app row + push, exactly as before.
    PERFORM public.notify(p_profile_id, p_title, COALESCE(p_body, ''), p_category, p_deep_link);
  ELSE
    -- In-app row only: no push for people who haven't opted in.
    INSERT INTO public.notifications (profile_id, title, body, category, deep_link, is_read)
    VALUES (p_profile_id, p_title, COALESCE(p_body, ''), p_category, p_deep_link, false);
  END IF;
END;
$$;

-- Internal: only triggers and notify_broadcast() call it.
REVOKE ALL ON FUNCTION public.notify_promotional(uuid, text, text, text, text) FROM public, anon, authenticated;

-- ── Admin free-text broadcasts (admin panel → Notifications).
CREATE OR REPLACE FUNCTION public.notify_broadcast(
  p_profile_id uuid,
  p_title text,
  p_body text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can send broadcasts' USING ERRCODE = '42501';
  END IF;
  PERFORM public.notify_promotional(p_profile_id, p_title, p_body, 'system');
END;
$$;

REVOKE ALL ON FUNCTION public.notify_broadcast(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.notify_broadcast(uuid, text, text) TO authenticated;

-- ── Campaign / event triggers: same recipients and wording as before, but
-- through notify_promotional().
CREATE OR REPLACE FUNCTION public.trg_notify_new_campaign()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile record;
BEGIN
  FOR v_profile IN SELECT id FROM public.profiles WHERE role IN ('contributor', 'coordinator') LOOP
    PERFORM public.notify_promotional(
      v_profile.id,
      'New campaign: ' || NEW.title,
      'A new campaign just launched — take a look and help spread the word.',
      'campaign',
      '/campaign-detail?id=' || NEW.id
    );
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_notify_new_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile record;
BEGIN
  FOR v_profile IN SELECT id FROM public.profiles WHERE role IN ('contributor', 'coordinator') LOOP
    PERFORM public.notify_promotional(
      v_profile.id,
      'New event: ' || NEW.title,
      'A new Kiranam event was just announced.',
      'system',
      '/event-detail?id=' || NEW.id
    );
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_notify_campaign_80_percent()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_contributor record;
  v_remaining numeric;
BEGIN
  IF NEW.goal > 0
    AND (OLD.raised / NEW.goal) < 0.8
    AND (NEW.raised / NEW.goal) >= 0.8
    AND NEW.raised < NEW.goal
  THEN
    v_remaining := NEW.goal - NEW.raised;
    FOR v_contributor IN
      SELECT DISTINCT contributor_id AS id FROM public.contributions WHERE campaign_id = NEW.id AND status = 'success'
    LOOP
      PERFORM public.notify_promotional(
        v_contributor.id,
        'So close: ' || NEW.title,
        'You''re ₹' || v_remaining || ' away from a goal you helped fund — share it to help finish the job.',
        'campaign',
        '/campaign-detail?id=' || NEW.id || '&share=1'
      );
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_notify_campaign_goal_reached()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recipient record;
BEGIN
  IF NEW.goal > 0 AND OLD.raised < OLD.goal AND NEW.raised >= NEW.goal THEN
    FOR v_recipient IN
      SELECT id FROM public.profiles WHERE role = 'admin'
      UNION
      SELECT DISTINCT contributor_id AS id FROM public.contributions WHERE campaign_id = NEW.id AND status = 'success'
    LOOP
      PERFORM public.notify_promotional(
        v_recipient.id,
        'Goal reached: ' || NEW.title,
        'The campaign "' || NEW.title || '" just hit its goal — thank you for being part of it!',
        'campaign',
        '/campaign-detail?id=' || NEW.id
      );
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;
