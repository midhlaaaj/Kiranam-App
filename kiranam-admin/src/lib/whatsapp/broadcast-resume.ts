import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { decrypt } from '@/lib/whatsapp/whatsapp/encryption';
import { sendBroadcastMessage } from '@/lib/whatsapp/whatsapp/send-broadcast-message';
import { isMessageTemplate } from '@/lib/whatsapp/whatsapp/template-row-guard';
import { fetchKiranamDetails, needsKiranamDetails } from '@/lib/whatsapp/broadcast-fields';
import { fetchCustomValueIndex, resolveVariables, type VariableMapping } from '@/lib/whatsapp/broadcast-variables';
import {
  batchSizeOf,
  getOtpRecipientsLast24h,
  getSendLimits,
  planSend,
  recentlyMessagedContactIds,
  remainingAllowance,
} from '@/lib/whatsapp/send-limits';
import type { Contact, MessageTemplate } from '@/types/whatsapp';

// The server-side sender. Runs every minute (pg_cron -> the cron route) and once
// a day (Vercel cron), and can be kicked for one broadcast right after it is
// created. It sends broadcasts marked `background`, so they keep going with the
// browser closed, and also continues older browser broadcasts that stopped at the
// daily limit when "Continue automatically" is on.
//
// Safety:
//  - claim_broadcast_recipients() hands each person to one run only, so
//    overlapping runs never message the same person twice;
//  - every chunk re-reads the broadcast's status, so Pause / Cancel take effect
//    within seconds;
//  - batches (batch size saved with the broadcast) are sent one per day;
//  - if Meta starts restricting the number the broadcast pauses itself.

const CONCURRENCY = 10;
const CHUNK = 50;
const DEFAULT_BUDGET_MS = 240_000;
/** Pause when this many sends in one run were refused by Meta's sending restrictions. */
const RESTRICTION_PAUSE_MIN = 10;
const RESTRICTION_PAUSE_SHARE = 0.3;
const RESTRICTION_RE = /131048|131056|130429|restrictions on how many messages|spam|rate limit/i;

interface Recipient {
  id: string;
  contact: Contact | null;
}

export interface ResumeResult {
  broadcastId: string;
  name: string;
  sent: number;
  failed: number;
  status: string;
}

interface BroadcastRow {
  id: string;
  name: string;
  account_id: string;
  status: string;
  background: boolean;
  next_batch_at: string | null;
  batch_sent: number;
  header_media_url: string | null;
  template_name: string;
  template_language: string | null;
  template_variables: unknown;
  audience_filter: unknown;
}

/** The next 04:00 UTC (9:30 am IST) that is at least 6 hours away: one batch a day. */
export function nextBatchTime(from = new Date()): Date {
  const t = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), 4, 0, 0));
  while (t.getTime() - from.getTime() < 6 * 3600_000) t.setUTCDate(t.getUTCDate() + 1);
  return t;
}

export async function resumeQueuedBroadcasts(
  opts: { budgetMs?: number; broadcastId?: string } = {}
): Promise<ResumeResult[]> {
  const budgetMs = opts.budgetMs ?? DEFAULT_BUDGET_MS;
  const supabase = createAdminClient();
  const startedAt = Date.now();
  const timeLeft = () => budgetMs - (Date.now() - startedAt);
  const results: ResumeResult[] = [];

  const { data: configs } = await supabase
    .from('whatsapp_config')
    .select('account_id, phone_number_id, access_token, auto_resume')
    .eq('status', 'connected');

  const seen = new Set<string>();
  for (const config of configs ?? []) {
    if (!config.account_id || seen.has(config.account_id)) continue;
    seen.add(config.account_id);
    const accountId = config.account_id as string;
    const accessToken = decrypt(config.access_token);

    let q = supabase
      .from('broadcasts')
      .select('*')
      .eq('account_id', accountId)
      .in('status', ['sending', 'queued'])
      .order('created_at', { ascending: true });
    if (opts.broadcastId) q = q.eq('id', opts.broadcastId);
    const { data: candidates } = await q;

    let limits: Awaited<ReturnType<typeof getSendLimits>> | undefined;
    let messaged: Set<string> | undefined;
    let otpRecipients = 0;

    for (const b of (candidates ?? []) as BroadcastRow[]) {
      if (timeLeft() < 5_000) return results;

      // Which broadcasts this run may touch.
      if (b.status === 'sending' && !b.background) continue; // still driven by someone's browser
      if (b.status === 'queued') {
        const due = !b.next_batch_at || new Date(b.next_batch_at).getTime() <= Date.now();
        const allowed = b.background || !!config.auto_resume;
        if (!due || !allowed) continue;
        // Start the next batch.
        await supabase
          .from('broadcasts')
          .update({ status: 'sending', background: true, batch_sent: 0, next_batch_at: null, pause_reason: null })
          .eq('id', b.id)
          .eq('status', 'queued');
        b.status = 'sending';
        b.batch_sent = 0;
      }

      limits ??= await getSendLimits(supabase, accountId);
      messaged ??= await recentlyMessagedContactIds(supabase, accountId);
      if (!otpRecipients && limits) otpRecipients = await getOtpRecipientsLast24h(supabase);
      const sentToday = messaged;

      const { data: rawTemplate } = await supabase
        .from('message_templates')
        .select('*')
        .eq('account_id', accountId)
        .eq('name', b.template_name)
        .eq('language', b.template_language ?? 'en_US')
        .maybeSingle();
      const template: MessageTemplate | null = rawTemplate && isMessageTemplate(rawTemplate) ? rawTemplate : null;

      const needsMedia =
        template?.header_type === 'image' || template?.header_type === 'video' || template?.header_type === 'document';
      const headerMediaUrl = b.header_media_url || template?.header_media_url || undefined;
      if (needsMedia && !headerMediaUrl) {
        await supabase
          .from('broadcasts')
          .update({
            status: 'paused',
            pause_reason:
              'This message has a header image but none is saved with the broadcast. Open the template, add one, then resume.',
          })
          .eq('id', b.id);
        results.push({ broadcastId: b.id, name: b.name, sent: 0, failed: 0, status: 'paused' });
        continue;
      }
      const messageParams = needsMedia && headerMediaUrl ? { headerMediaUrl } : undefined;
      const variables = (b.template_variables ?? {}) as Record<string, VariableMapping>;
      const fieldKeys = Object.values(variables)
        .filter((v) => v.type === 'field')
        .map((v) => v.value);
      const batchSize = batchSizeOf(b);

      let sent = 0;
      let failed = 0;
      let restricted = 0;
      let finalStatus = 'sending';

      while (timeLeft() > 5_000) {
        // Pause / Cancel (and a run on another worker finishing it) show up here.
        const { data: live } = await supabase
          .from('broadcasts')
          .select('status, batch_sent')
          .eq('id', b.id)
          .maybeSingle();
        if (!live || live.status !== 'sending') {
          finalStatus = live?.status ?? 'cancelled';
          break;
        }

        const batchLeft = batchSize ? Math.max(0, batchSize - (live.batch_sent ?? 0)) : Number.POSITIVE_INFINITY;
        if (batchLeft === 0) {
          const { count: stillPending } = await supabase
            .from('broadcast_recipients')
            .select('id', { count: 'exact', head: true })
            .eq('broadcast_id', b.id)
            .eq('status', 'pending');
          if ((stillPending ?? 0) > 0) {
            await supabase
              .from('broadcasts')
              .update({ status: 'queued', background: true, next_batch_at: nextBatchTime().toISOString() })
              .eq('id', b.id);
            finalStatus = 'queued';
            break;
          }
        }

        const { data: claimedIds } = await supabase.rpc('claim_broadcast_recipients', {
          p_broadcast_id: b.id,
          p_limit: Math.min(CHUNK, Number.isFinite(batchLeft) ? batchLeft : CHUNK),
        });
        const ids = (claimedIds ?? []) as string[];
        if (ids.length === 0) {
          const { count: pendingLeft } = await supabase
            .from('broadcast_recipients')
            .select('id', { count: 'exact', head: true })
            .eq('broadcast_id', b.id)
            .eq('status', 'pending');
          if ((pendingLeft ?? 0) === 0) {
            const { count: reached } = await supabase
              .from('broadcast_recipients')
              .select('id', { count: 'exact', head: true })
              .eq('broadcast_id', b.id)
              .neq('status', 'failed')
              .neq('status', 'pending');
            finalStatus = (reached ?? 0) === 0 ? 'failed' : 'sent';
            await supabase
              .from('broadcasts')
              .update({ status: finalStatus, last_run_at: new Date().toISOString() })
              .eq('id', b.id);
          }
          break; // finished, or what is left is claimed by another run
        }

        const { data: rows } = await supabase.from('broadcast_recipients').select('id, contact:contacts(*)').in('id', ids);
        const claimed = ((rows ?? []) as unknown as Recipient[]).sort((a, c) => ids.indexOf(a.id) - ids.indexOf(c.id));

        // Daily limit: whoever doesn't fit goes back to waiting.
        const allowance = remainingAllowance(limits ?? null, sentToday, otpRecipients);
        const { now: toSend, later } = planSend(claimed, sentToday, allowance);
        if (later.length) {
          await supabase
            .from('broadcast_recipients')
            .update({ claimed_at: null })
            .in('id', later.map((r) => r.id));
        }
        if (toSend.length === 0) {
          // No allowance left today: wait and look again in half an hour.
          await supabase
            .from('broadcasts')
            .update({
              status: 'queued',
              background: true,
              next_batch_at: new Date(Date.now() + 30 * 60_000).toISOString(),
              last_run_at: new Date().toISOString(),
            })
            .eq('id', b.id);
          finalStatus = 'queued';
          break;
        }

        const contactIds = toSend.map((r) => r.contact?.id).filter((id): id is string => !!id);
        const customValues = await fetchCustomValueIndex(supabase, contactIds);
        const details = needsKiranamDetails(fieldKeys) ? await fetchKiranamDetails(supabase as never, contactIds) : new Map();

        const queue = [...toSend];
        let chunkProcessed = 0;
        const unsentIds: string[] = [];

        const worker = async () => {
          for (let r = queue.shift(); r; r = queue.shift()) {
            if (timeLeft() < 3_000) {
              unsentIds.push(r.id);
              continue;
            }
            const contact = r.contact;
            const fail = async (message: string) => {
              failed++;
              chunkProcessed++;
              if (RESTRICTION_RE.test(message)) restricted++;
              await supabase
                .from('broadcast_recipients')
                .update({ status: 'failed', error_message: message, claimed_at: null })
                .eq('id', r.id);
            };
            if (!contact?.phone) {
              await fail('No phone number on contact');
              continue;
            }
            // Consent can be withdrawn between the broadcast and today.
            if (contact.whatsapp_consent === false) {
              await fail('Contact no longer consents to WhatsApp messages');
              continue;
            }
            const outcome = await sendBroadcastMessage({
              phoneNumberId: config.phone_number_id,
              accessToken,
              phone: contact.phone,
              accountId,
              inboxAccountId: accountId,
              templateName: b.template_name,
              language: b.template_language ?? 'en_US',
              template,
              params: resolveVariables(variables, contact, customValues.get(contact.id), details.get(contact.id)),
              ...(messageParams ? { messageParams } : {}),
            });
            if (outcome.ok) {
              sent++;
              chunkProcessed++;
              sentToday.add(contact.id);
              await supabase
                .from('broadcast_recipients')
                .update({
                  status: 'sent',
                  sent_at: new Date().toISOString(),
                  whatsapp_message_id: outcome.messageId,
                  error_message: null,
                  claimed_at: null,
                })
                .eq('id', r.id);
            } else {
              await fail(outcome.error);
            }
          }
        };
        await Promise.all(Array.from({ length: CONCURRENCY }, worker));

        if (unsentIds.length) {
          await supabase.from('broadcast_recipients').update({ claimed_at: null }).in('id', unsentIds);
        }
        await supabase
          .from('broadcasts')
          .update({ batch_sent: (live.batch_sent ?? 0) + chunkProcessed, last_run_at: new Date().toISOString() })
          .eq('id', b.id);

        // Meta is refusing messages from this number: stop before making it worse.
        if (restricted >= RESTRICTION_PAUSE_MIN && restricted / Math.max(1, sent + failed) >= RESTRICTION_PAUSE_SHARE) {
          await supabase
            .from('broadcasts')
            .update({
              status: 'paused',
              pause_reason: `Meta started refusing messages from this number (${restricted} refused). Paused to protect it. Check the failure reasons and your number's quality rating, then resume.`,
            })
            .eq('id', b.id)
            .eq('status', 'sending');
          finalStatus = 'paused';
          break;
        }
      }

      results.push({ broadcastId: b.id, name: b.name, sent, failed, status: finalStatus });
    }
  }
  return results;
}
