-- ============================================================
-- 049_whatsapp_updates_consent.sql
--
-- Splits WhatsApp consent in two (App Store Guideline 5.1.1: an app may not
-- force people to agree to promotional messages in order to use it):
--
--   profiles.whatsapp_consent          required at sign-up: login codes,
--                                      receipts and reminders for the
--                                      person's own monthly contribution.
--   profiles.whatsapp_updates_consent  optional: campaign news, events and
--                                      other broadcasts.
--
-- Broadcasts are gated on contacts.whatsapp_consent, so that now follows
-- BOTH flags: a contact gets broadcasts only if they agreed to updates.
-- Reminders (kiranam-notify) keep reading profiles.whatsapp_consent.
--
-- Existing people agreed to the old bundled wording, which included updates,
-- and admin-registered people were consented by the team, so the new column
-- defaults to true. Nothing changes for anyone until they untick it.
-- ============================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS whatsapp_updates_consent boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.sync_profile_to_wacrm_contact()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_id uuid;
  v_contact_id uuid;
  v_tag_name text;
  v_tag_id uuid;
  v_kk_name text;
  v_kk_tag_id uuid;
  v_name text;
  v_broadcast_ok boolean;
BEGIN
  IF NEW.role NOT IN ('contributor', 'coordinator') THEN
    RETURN NEW;
  END IF;
  IF NEW.phone IS NULL OR NEW.phone = '' THEN
    RETURN NEW;
  END IF;

  SELECT id INTO v_account_id FROM public.accounts WHERE name = 'Kiranam' LIMIT 1;
  IF v_account_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Broadcasts only to people who agreed to WhatsApp at all AND to updates.
  v_broadcast_ok := COALESCE(NEW.whatsapp_consent, false) AND COALESCE(NEW.whatsapp_updates_consent, true);

  INSERT INTO public.contacts (account_id, user_id, phone, name, kiranam_profile_id, whatsapp_consent)
  VALUES (v_account_id, NEW.id, NEW.phone, COALESCE(NULLIF(NEW.full_name, ''), NEW.phone), NEW.id, v_broadcast_ok)
  ON CONFLICT (kiranam_profile_id) WHERE kiranam_profile_id IS NOT NULL
  DO UPDATE SET phone = EXCLUDED.phone, name = EXCLUDED.name, whatsapp_consent = EXCLUDED.whatsapp_consent
  RETURNING id INTO v_contact_id;

  v_tag_name := CASE NEW.role WHEN 'contributor' THEN 'Contributor' ELSE 'Coordinator' END;

  SELECT id INTO v_tag_id FROM public.tags WHERE account_id = v_account_id AND name = v_tag_name;
  IF v_tag_id IS NULL THEN
    INSERT INTO public.tags (account_id, user_id, name)
    VALUES (v_account_id, NEW.id, v_tag_name)
    RETURNING id INTO v_tag_id;
  END IF;

  IF v_tag_id IS NOT NULL AND v_contact_id IS NOT NULL THEN
    INSERT INTO public.contact_tags (contact_id, tag_id)
    VALUES (v_contact_id, v_tag_id)
    ON CONFLICT (contact_id, tag_id) DO NOTHING;
  END IF;

  -- KK / KKG series tag: drop whichever of the two no longer applies, add the right one.
  IF v_contact_id IS NOT NULL THEN
    v_kk_name := CASE
      WHEN NEW.kk_number ILIKE 'KKG%' THEN 'KKG'
      WHEN NEW.kk_number ILIKE 'KK%' THEN 'KK'
      ELSE NULL
    END;

    FOREACH v_name IN ARRAY ARRAY['KK', 'KKG'] LOOP
      SELECT id INTO v_kk_tag_id FROM public.tags WHERE account_id = v_account_id AND name = v_name;
      IF v_kk_tag_id IS NULL THEN
        INSERT INTO public.tags (account_id, user_id, name)
        VALUES (v_account_id, NEW.id, v_name)
        RETURNING id INTO v_kk_tag_id;
      END IF;

      IF v_name = v_kk_name THEN
        INSERT INTO public.contact_tags (contact_id, tag_id)
        VALUES (v_contact_id, v_kk_tag_id)
        ON CONFLICT (contact_id, tag_id) DO NOTHING;
      ELSE
        DELETE FROM public.contact_tags WHERE contact_id = v_contact_id AND tag_id = v_kk_tag_id;
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Failed to sync profile % to wacrm contact: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

-- Re-sync when the updates choice changes too.
DROP TRIGGER IF EXISTS on_profile_sync_wacrm_contact ON public.profiles;
CREATE TRIGGER on_profile_sync_wacrm_contact
  AFTER INSERT OR UPDATE OF full_name, phone, role, whatsapp_consent, whatsapp_updates_consent, kk_number ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_to_wacrm_contact();
