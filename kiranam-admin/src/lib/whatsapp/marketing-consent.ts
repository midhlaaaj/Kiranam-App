import { supabaseAdmin } from '@/lib/whatsapp/flows/admin-client';

/**
 * The single pre-send gate for WhatsApp campaign messages (migration 051).
 *
 * People who turned off campaign & event updates in the app — or paused their
 * contributions — must never get a broadcast or a Marketing template, from any
 * path: the broadcast wizard, background broadcasts, the public API, the inbox
 * or automations. Every one of those calls this BEFORE contacting Meta.
 *
 * The decision is made in the database (whatsapp_send_block_reason), so it
 * can't drift between paths. Fails closed: if the check itself can't run, the
 * send is refused.
 *
 * Still allowed for opted-out people: Utility templates (receipts, reminders),
 * Authentication templates (login codes) and free-form replies.
 */
export async function getWhatsappSendBlockReason(input: {
  accountId: string;
  phone: string;
  templateName: string | null;
  templateLanguage?: string | null;
  isBroadcast: boolean;
}): Promise<string | null> {
  const { data, error } = await supabaseAdmin().rpc('whatsapp_send_block_reason', {
    p_account_id: input.accountId,
    p_phone: input.phone,
    p_template_name: input.templateName,
    p_template_language: input.templateLanguage ?? null,
    p_is_broadcast: input.isBroadcast,
  });
  if (error) {
    console.error('[marketing-consent] consent check failed — refusing to send:', error.message);
    return 'Could not confirm this person’s message preferences, so nothing was sent. Try again.';
  }
  return (data as string | null) ?? null;
}
