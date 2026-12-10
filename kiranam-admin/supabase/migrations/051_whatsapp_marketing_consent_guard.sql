-- ============================================================
-- 051_whatsapp_marketing_consent_guard.sql
--
-- Nobody who has turned off campaign & event updates — or paused their
-- contributions — may be sent a broadcast or a Marketing template on
-- WhatsApp, from any path (broadcast wizard, background broadcasts, public
-- API, inbox, automations), and the opt-out cannot be overridden by staff.
--
-- Who counts as opted out of marketing (any one is enough):
--   * contacts.whatsapp_consent = false
--   * linked profile: whatsapp_consent = false OR whatsapp_updates_consent = false
--   * linked profile has paused contributions (commitments.contribution_paused)
--   * contact carries the "Paused" tag
-- Matching is by contact id AND by phone (last 10 digits), so a duplicate
-- contact row for the same number can't be used to get around it.
--
-- What is still allowed for opted-out people (they agreed to these as part
-- of using the app): Utility templates (receipts, payment reminders),
-- Authentication templates (login codes), and free-form replies inside a
-- conversation they started.
--
-- Enforcement:
--   1. whatsapp_send_block_reason() — every server send path calls it
--      BEFORE contacting Meta, and refuses to send if it returns a reason
--      (or if the check itself fails).
--   2. broadcast_recipients: opted-out contacts can never be queued as
--      broadcast recipients (rows are dropped at INSERT).
--   3. contacts.whatsapp_consent can never be raised above the person's own
--      choice in the app, and an opted-out unlinked contact stays opted out.
--   4. profiles.whatsapp_updates_consent / push_updates_consent can only be
--      turned back ON by the person themselves (auth.uid() = id) — not by
--      admins, not by the service role.
-- ============================================================

-- Last 10 digits of a phone number, for matching across formats
-- (+91 98…, 098…, 98…).
CREATE OR REPLACE FUNCTION public.phone_key(p_phone text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT NULLIF(right(regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g'), 10), '');
$$;

-- Is this profile opted out of marketing (updates off, WhatsApp off, or paused)?
CREATE OR REPLACE FUNCTION public.profile_marketing_opted_out(p_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = p_profile_id
      AND (p.whatsapp_consent IS FALSE OR p.whatsapp_updates_consent IS FALSE)
  ) OR EXISTS (
    SELECT 1 FROM public.commitments c
    WHERE c.contributor_id = p_profile_id AND c.contribution_paused IS TRUE
  );
$$;

-- Is this phone number opted out of marketing, through any contact row or
-- profile that shares it?
CREATE OR REPLACE FUNCTION public.phone_marketing_opted_out(p_phone text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_key text := public.phone_key(p_phone);
BEGIN
  IF v_key IS NULL THEN
    RETURN false;
  END IF;

  -- Any contact row for this number that is opted out, paused-tagged, or
  -- linked to an opted-out profile.
  IF EXISTS (
    SELECT 1 FROM public.contacts ct
    WHERE public.phone_key(ct.phone) = v_key
      AND (
        ct.whatsapp_consent IS FALSE
        OR (ct.kiranam_profile_id IS NOT NULL AND public.profile_marketing_opted_out(ct.kiranam_profile_id))
        OR EXISTS (
          SELECT 1 FROM public.contact_tags ctg
          JOIN public.tags tg ON tg.id = ctg.tag_id
          WHERE ctg.contact_id = ct.id AND tg.name = 'Paused'
        )
      )
  ) THEN
    RETURN true;
  END IF;

  -- Any app profile for this number that is opted out (even if no contact
  -- row exists yet).
  RETURN EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE public.phone_key(p.phone) = v_key
      AND public.profile_marketing_opted_out(p.id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.contact_marketing_opted_out(p_contact_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT ct.whatsapp_consent IS FALSE
        OR (ct.kiranam_profile_id IS NOT NULL AND public.profile_marketing_opted_out(ct.kiranam_profile_id))
        OR public.phone_marketing_opted_out(ct.phone)
    FROM public.contacts ct
    WHERE ct.id = p_contact_id
  ), false);
$$;

-- The pre-send check. Returns NULL when the send is allowed, otherwise a
-- human-readable reason. p_is_broadcast: every broadcast is a campaign
-- message, whatever the template's category.
CREATE OR REPLACE FUNCTION public.whatsapp_send_block_reason(
  p_account_id uuid,
  p_phone text,
  p_template_name text,
  p_template_language text,
  p_is_broadcast boolean
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_category text;
BEGIN
  IF NOT public.phone_marketing_opted_out(p_phone) THEN
    RETURN NULL;
  END IF;

  IF p_is_broadcast THEN
    RETURN 'This person has turned off campaign and event updates (or paused their contributions), so they can''t receive broadcasts.';
  END IF;

  IF p_template_name IS NULL THEN
    RETURN NULL; -- free-form reply inside a conversation they started
  END IF;

  SELECT mt.category INTO v_category
  FROM public.message_templates mt
  WHERE mt.account_id = p_account_id
    AND mt.name = p_template_name
    AND mt.language = COALESCE(p_template_language, mt.language)
  ORDER BY (mt.language = p_template_language) DESC NULLS LAST
  LIMIT 1;

  -- Unknown template: fail closed for opted-out people.
  IF v_category IS NULL OR lower(v_category) = 'marketing' THEN
    RETURN 'This person has turned off campaign and event updates (or paused their contributions), so they can''t receive Marketing templates. Utility templates (receipts, reminders) are still allowed.';
  END IF;

  RETURN NULL;
END;
$$;

-- Server-only: the send paths call these with the service-role client.
-- Not callable by app users (would let anyone probe a number's opt-out).
REVOKE ALL ON FUNCTION public.whatsapp_send_block_reason(uuid, text, text, text, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_send_block_reason(uuid, text, text, text, boolean) TO service_role;
REVOKE ALL ON FUNCTION public.contact_marketing_opted_out(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contact_marketing_opted_out(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.phone_marketing_opted_out(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_marketing_opted_out(text) TO service_role;
REVOKE ALL ON FUNCTION public.profile_marketing_opted_out(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.profile_marketing_opted_out(uuid) TO service_role;

-- Phone lookups run once per recipient; keep them indexed.
CREATE INDEX IF NOT EXISTS contacts_phone_key_idx ON public.contacts (public.phone_key(phone));
CREATE INDEX IF NOT EXISTS profiles_phone_key_idx ON public.profiles (public.phone_key(phone));

-- ── 2. Opted-out contacts can never be queued as broadcast recipients.
CREATE OR REPLACE FUNCTION public.broadcast_recipients_block_opted_out()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.contact_marketing_opted_out(NEW.contact_id) THEN
    RETURN NULL; -- drop the row silently; the rest of the broadcast goes ahead
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS broadcast_recipients_block_opted_out ON public.broadcast_recipients;
CREATE TRIGGER broadcast_recipients_block_opted_out
  BEFORE INSERT ON public.broadcast_recipients
  FOR EACH ROW EXECUTE FUNCTION public.broadcast_recipients_block_opted_out();

-- ── 3. contacts.whatsapp_consent can't be raised above the person's choice.
CREATE OR REPLACE FUNCTION public.contacts_enforce_whatsapp_consent()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allowed boolean;
BEGIN
  IF NEW.kiranam_profile_id IS NOT NULL THEN
    -- Linked to an app profile: never more than what the person chose.
    SELECT COALESCE(p.whatsapp_consent, false) AND COALESCE(p.whatsapp_updates_consent, true)
      INTO v_allowed
    FROM public.profiles p WHERE p.id = NEW.kiranam_profile_id;
    NEW.whatsapp_consent := COALESCE(NEW.whatsapp_consent, true) AND COALESCE(v_allowed, false);
  ELSIF TG_OP = 'UPDATE' AND OLD.whatsapp_consent IS FALSE THEN
    -- Not linked: once opted out, stays opted out.
    NEW.whatsapp_consent := false;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contacts_enforce_whatsapp_consent ON public.contacts;
CREATE TRIGGER contacts_enforce_whatsapp_consent
  BEFORE INSERT OR UPDATE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.contacts_enforce_whatsapp_consent();

-- ── 4. Only the person can turn their updates consent back on.
CREATE OR REPLACE FUNCTION public.profiles_guard_updates_consent()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.whatsapp_updates_consent IS FALSE AND NEW.whatsapp_updates_consent IS TRUE
     AND auth.uid() IS DISTINCT FROM NEW.id THEN
    RAISE EXCEPTION 'Only the person can turn campaign and event updates back on (from the app).'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.push_updates_consent IS FALSE AND NEW.push_updates_consent IS TRUE
     AND auth.uid() IS DISTINCT FROM NEW.id THEN
    RAISE EXCEPTION 'Only the person can turn app notification updates on (from the app).'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_guard_updates_consent ON public.profiles;
CREATE TRIGGER profiles_guard_updates_consent
  BEFORE UPDATE OF whatsapp_updates_consent, push_updates_consent ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_guard_updates_consent();
