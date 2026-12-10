-- ============================================================
-- 052_promotional_push_ios_only_optin.sql
--
-- Promotional push opt-in (050) applies to iPhone only (App Store Guideline
-- 4.5.4). Android keeps the behaviour it always had: campaign, event and
-- broadcast pushes go to everyone.
--
-- notify_promotional() now pushes (via notify()) when EITHER:
--   * the person opted in (profiles.push_updates_consent), or
--   * they have no iPhone registered (no push_tokens row with platform 'ios').
-- Otherwise (iPhone user who hasn't opted in) only the in-app notification
-- row is created.
--
-- Edge case: someone with both an iPhone and an Android phone who hasn't
-- opted in gets no promotional push on either (notify() pushes to all of a
-- person's devices at once).
-- ============================================================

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
  v_has_iphone boolean;
BEGIN
  SELECT push_updates_consent INTO v_opted_in FROM public.profiles WHERE id = p_profile_id;
  SELECT EXISTS (
    SELECT 1 FROM public.push_tokens WHERE profile_id = p_profile_id AND lower(platform) = 'ios'
  ) INTO v_has_iphone;

  IF COALESCE(v_opted_in, false) OR NOT v_has_iphone THEN
    -- In-app row + push, as before.
    PERFORM public.notify(p_profile_id, p_title, COALESCE(p_body, ''), p_category, p_deep_link);
  ELSE
    -- iPhone user who hasn't opted in: in-app row only, no push.
    INSERT INTO public.notifications (profile_id, title, body, category, deep_link, is_read)
    VALUES (p_profile_id, p_title, COALESCE(p_body, ''), p_category, p_deep_link, false);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_promotional(uuid, text, text, text, text) FROM public, anon, authenticated;
