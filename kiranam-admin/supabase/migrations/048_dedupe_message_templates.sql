-- Each admin used to keep a private copy of every WhatsApp template. Now that
-- admins share everything (046), the same template exists twice and "Sync from
-- Meta" fails with "multiple rows" for each pair. Keep the most recently
-- updated copy of each template and make the pair unique per account.
-- Nothing references message_templates by id (broadcasts use the template name).
DELETE FROM public.message_templates t
USING (
  SELECT id,
         row_number() OVER (
           PARTITION BY account_id, name, language
           ORDER BY updated_at DESC NULLS LAST, id
         ) AS rn
  FROM public.message_templates
) d
WHERE t.id = d.id AND d.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS message_templates_account_name_language_key
  ON public.message_templates (account_id, name, language);
