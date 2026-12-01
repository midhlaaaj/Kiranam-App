'use client';

import { useState } from 'react';
import { createClient } from '@/lib/whatsapp/supabase/client';
import { useAuth } from '@/hooks/whatsapp/use-auth';
import { Contact, MessageTemplate } from '@/types/whatsapp';
import {
  engagementScores,
  fetchAllRecipients,
  resolveAudience as resolveAudienceShared,
  sortByEngagement,
  type AudienceConfig,
  type SendOptions,
} from '@/lib/whatsapp/broadcast-audience';
import { fetchKiranamDetails, needsKiranamDetails } from '@/lib/whatsapp/broadcast-fields';
import {
  batchSizeOf,
  capBatch,
  getOtpRecipientsLast24h,
  getSendLimits,
  planSend,
  recentlyMessagedContactIds,
  remainingAllowance,
} from '@/lib/whatsapp/send-limits';
import {
  fetchCustomValueIndex,
  resolveVariables,
  type VariableMapping,
} from '@/lib/whatsapp/broadcast-variables';

export type { VariableMapping } from '@/lib/whatsapp/broadcast-variables';

export type { AudienceConfig, CustomFieldFilter, CustomFieldOperator, SendOptions } from '@/lib/whatsapp/broadcast-audience';


interface BroadcastPayload {
  name: string;
  template: MessageTemplate;
  audience: AudienceConfig;
  variables: Record<string, VariableMapping>;
  /**
   * Media URL for an IMAGE/VIDEO/DOCUMENT header. Required at send
   * time for media-header templates — Meta rejects the send without
   * it. Passed through as `messageParams.headerMediaUrl`; the builder
   * falls back to the template's stored URL only when this is empty.
   */
  headerMediaUrl?: string;
  /** Batch size and "engaged people first" for this send. */
  sendOptions?: SendOptions;
}

interface UseBroadcastSendingReturn {
  createAndSendBroadcast: (payload: BroadcastPayload) => Promise<string>;
  retryFailed: (broadcastId: string, headerMediaUrl?: string) => Promise<{ retried: number; failed: number }>;
  /** Sends the people a capped broadcast left waiting, as far as today's allowance goes. */
  sendRemaining: (broadcastId: string, headerMediaUrl?: string) => Promise<{ sent: number; failed: number; stillWaiting: number }>;
  isProcessing: boolean;
  progress: number;
  /** Recipients processed so far / total — for "Sending 240 of 1,200". */
  sentSoFar: number;
  totalToSend: number;
}

/**
 * Meta rate-limit buffer. 10 per batch + 1 s pause matches the spec
 * and keeps us comfortably under Meta's per-phone-number messaging
 * rate so a large broadcast never trips the upstream limiter.
 */
const SEND_BATCH_SIZE = 10;
const SEND_BATCH_DELAY_MS = 1000;

/** `broadcast_recipients` inserts are independent of the send rate. */
const INSERT_BATCH_SIZE = 200;

/**
 * A send runs inside this browser tab. While it runs it writes a heartbeat the
 * broadcast page reads, so after you leave and come back it can still say
 * "sending in progress" instead of showing a silently greyed-out button.
 */
const beatKey = (broadcastId: string) => `wa-send-beat:${broadcastId}`;
export function readSendBeat(broadcastId: string): number {
  try {
    return Number(localStorage.getItem(beatKey(broadcastId))) || 0;
  } catch {
    return 0;
  }
}
function beat(broadcastId: string) {
  try {
    localStorage.setItem(beatKey(broadcastId), String(Date.now()));
  } catch {
    /* storage unavailable: the banner just falls back to the last-sent time */
  }
}
function clearBeat(broadcastId: string) {
  try {
    localStorage.removeItem(beatKey(broadcastId));
  } catch {
    /* ignore */
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Waits this long (at most) when the server says "slow down", then tries the batch again. */
const MAX_BATCH_ATTEMPTS = 5;
const MAX_RETRY_WAIT_MS = 30_000;

/**
 * Posts one batch. A "too many requests" or temporary server/network error is
 * waited out and retried instead of failing the whole batch, so a slow moment
 * never turns into hundreds of failed recipients.
 */
async function postBatch(body: unknown): Promise<{ results?: BroadcastApiResult[] }> {
  let lastError = 'Broadcast API request failed';
  for (let attempt = 1; attempt <= MAX_BATCH_ATTEMPTS; attempt++) {
    try {
      const res = await fetch('/api/whatsapp/whatsapp/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) return await res.json();

      const data = await res.json().catch(() => ({}));
      lastError = data.error || lastError;
      const transient = res.status === 429 || res.status >= 502;
      if (!transient || attempt === MAX_BATCH_ATTEMPTS) throw new Error(lastError);

      const retryAfter = Number(res.headers.get('Retry-After'));
      await sleep(Math.min(MAX_RETRY_WAIT_MS, (retryAfter > 0 ? retryAfter : attempt * 2) * 1000));
    } catch (err) {
      if (err instanceof TypeError && attempt < MAX_BATCH_ATTEMPTS) {
        // fetch() itself failed (dropped connection, phone went to sleep).
        lastError = 'Connection problem';
        await sleep(attempt * 2000);
        continue;
      }
      throw err;
    }
  }
  throw new Error(lastError);
}

interface BroadcastApiResult {
  phone: string;
  status: 'sent' | 'failed';
  whatsapp_message_id?: string;
  error?: string;
}

/** The header image a broadcast was sent with; older broadcasts fall back to the template's own. */
function storedHeaderMediaUrl(
  broadcast: { header_media_url?: string | null },
  template: MessageTemplate | null,
): string | undefined {
  return broadcast.header_media_url || template?.header_media_url || undefined;
}

/**
 * The header media to send with, or an error up front if the template needs
 * one and none is known. Done before the broadcast flips to "sending" so a
 * missing image can't leave it stuck there. A newly supplied file is saved on
 * the broadcast so later retries reuse it.
 */
async function resolveHeaderMedia(
  supabase: ReturnType<typeof createClient>,
  broadcast: { id: string; header_media_url?: string | null },
  template: MessageTemplate | null,
  override?: string,
): Promise<string | undefined> {
  const needsMedia = template?.header_type === 'image' || template?.header_type === 'video' || template?.header_type === 'document';
  const supplied = override?.trim();
  if (supplied) {
    await supabase.from('broadcasts').update({ header_media_url: supplied }).eq('id', broadcast.id);
    return supplied;
  }
  const stored = storedHeaderMediaUrl(broadcast, template);
  if (needsMedia && !stored) {
    throw new Error('This message has a header image, but none was saved with it. Upload the image and try again.');
  }
  return stored;
}

type RecipientWithContact = { id: string; contact: Contact | null };

/**
 * The send loop shared by a new broadcast and "Retry failed": personalises
 * each message, posts in rate-limited batches, and records every
 * recipient's outcome (sent / failed + reason). Returns the failure count.
 */
async function sendToRecipients(
  supabase: ReturnType<typeof createClient>,
  recipients: RecipientWithContact[],
  opts: {
    templateName: string;
    templateLanguage: string;
    headerType?: MessageTemplate['header_type'];
    headerMediaUrl?: string;
    variables: Record<string, VariableMapping>;
    onProgress?: (done: number) => void;
  },
): Promise<number> {
  const markFailed = (id: string, message: string) =>
    supabase.from('broadcast_recipients').update({ status: 'failed', error_message: message }).eq('id', id);

  // One bulk fetch of custom values for every contact, avoiding N+1.
  const contactIds = recipients.map((r) => r.contact?.id).filter((id): id is string => Boolean(id));
  const customValueIndex = await fetchCustomValueIndex(supabase, contactIds);
  const fieldKeys = Object.values(opts.variables).filter((v) => v.type === 'field').map((v) => v.value);
  const detailsIndex = needsKiranamDetails(fieldKeys) ? await fetchKiranamDetails(supabase, contactIds) : new Map();

  // Media-header templates need a media URL on every send; falls back to
  // the template's stored URL on the server when omitted.
  const isMediaHeader = opts.headerType === 'image' || opts.headerType === 'video' || opts.headerType === 'document';
  const headerMediaUrl = opts.headerMediaUrl?.trim();
  const messageParams = isMediaHeader && headerMediaUrl ? { headerMediaUrl } : undefined;
  if (isMediaHeader && !headerMediaUrl) {
    throw new Error('This message has a header image, but no image is saved for it. Open the template and add one, then try again.');
  }

  let failedCount = 0;
  for (let i = 0; i < recipients.length; i += SEND_BATCH_SIZE) {
    const batch = recipients.slice(i, i + SEND_BATCH_SIZE);

    // Recipients without a phone can't be sent — record why instead of
    // leaving them "pending" forever.
    for (const r of batch) {
      if (!r.contact?.phone) {
        failedCount++;
        await markFailed(r.id, 'No phone number on contact');
      }
    }
    const sendable = batch.filter((r) => r.contact?.phone);
    const apiRecipients = sendable.map((r) => ({
      phone: r.contact!.phone as string,
      params: resolveVariables(opts.variables, r.contact!, customValueIndex.get(r.contact!.id), detailsIndex.get(r.contact!.id)),
      ...(messageParams ? { messageParams } : {}),
    }));

    if (apiRecipients.length > 0) {
      try {
        const data = await postBatch({
          recipients: apiRecipients,
          template_name: opts.templateName,
          template_language: opts.templateLanguage,
        });

        const resultsByPhone = new Map<string, BroadcastApiResult>();
        for (const r of (data.results ?? []) as BroadcastApiResult[]) resultsByPhone.set(r.phone, r);

        for (const recipient of sendable) {
          const result = resultsByPhone.get(recipient.contact!.phone as string);
          if (result?.status === 'sent') {
            await supabase
              .from('broadcast_recipients')
              .update({
                status: 'sent',
                sent_at: new Date().toISOString(),
                whatsapp_message_id: result.whatsapp_message_id ?? null,
                error_message: null,
              })
              .eq('id', recipient.id);
          } else {
            failedCount++;
            await markFailed(recipient.id, result?.error ?? 'No result returned for this number');
          }
        }
      } catch (err) {
        for (const recipient of sendable) {
          failedCount++;
          await markFailed(recipient.id, err instanceof Error ? err.message : 'Unknown error');
        }
      }
    }

    opts.onProgress?.(i + batch.length);
    if (i + SEND_BATCH_SIZE < recipients.length) await sleep(SEND_BATCH_DELAY_MS);
  }
  return failedCount;
}

export function useBroadcastSending(): UseBroadcastSendingReturn {
  const { accountId } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sentSoFar, setSentSoFar] = useState(0);
  const [totalToSend, setTotalToSend] = useState(0);

  async function resolveAudience(audience: AudienceConfig): Promise<Contact[]> {
    const supabase = createClient();
    const { contacts } = await resolveAudienceShared(supabase, accountId, audience, {
      materializeCsv: (rows) => upsertCsvContacts(supabase, rows),
    });
    return contacts;
  }

  /**
   * CSV uploads arrive as raw phone/name pairs, not DB rows. Before we
   * can insert broadcast_recipients (whose contact_id FKs contacts.id),
   * we need real contacts.id UUIDs. So: look up each CSV phone in the
   * caller's contacts table; insert any that don't exist; return the
   * resolved set.
   *
   * Pre-existing implementation synthesized `csv-N` strings as
   * contact_id, which failed the UUID cast on insert — every CSV
   * broadcast silently created zero recipients.
   */
  async function upsertCsvContacts(
    supabase: ReturnType<typeof createClient>,
    csvRows: { phone: string; name?: string }[],
  ): Promise<Contact[]> {
    if (csvRows.length === 0) return [];

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      throw new Error('You are not signed in.');
    }
    if (!accountId) {
      throw new Error('Your profile is not linked to an account.');
    }

    // De-duplicate by phone within the CSV (users can paste duplicates).
    const uniqueByPhone = new Map<string, { phone: string; name?: string }>();
    for (const row of csvRows) {
      if (row.phone) uniqueByPhone.set(row.phone, row);
    }
    const phones = [...uniqueByPhone.keys()];

    // Single round-trip lookup of existing contacts by phone.
    const { data: existing, error: lookupErr } = await supabase
      .from('contacts')
      .select('*')
      .in('phone', phones);
    if (lookupErr) {
      throw new Error(`Failed to look up CSV contacts: ${lookupErr.message}`);
    }

    const byPhone = new Map<string, Contact>();
    for (const c of (existing ?? []) as Contact[]) {
      if (c.phone) byPhone.set(c.phone, c);
    }

    // Insert only missing contacts, in one batch per 200 rows (PostgREST
    // has a default payload cap — 200 keeps individual requests small).
    const missing = phones
      .filter((p) => !byPhone.has(p))
      .map((phone) => ({
        user_id: user.id,
        account_id: accountId,
        phone,
        name: uniqueByPhone.get(phone)?.name ?? null,
      }));

    const INSERT_CHUNK = 200;
    for (let i = 0; i < missing.length; i += INSERT_CHUNK) {
      const chunk = missing.slice(i, i + INSERT_CHUNK);
      const { data: inserted, error: insertErr } = await supabase
        .from('contacts')
        .insert(chunk)
        .select();
      if (insertErr) {
        throw new Error(`Failed to create CSV contacts: ${insertErr.message}`);
      }
      for (const c of (inserted ?? []) as Contact[]) {
        if (c.phone) byPhone.set(c.phone, c);
      }
    }

    // Preserve input order so analytics roughly matches the CSV order.
    return phones
      .map((p) => byPhone.get(p))
      .filter((c): c is Contact => Boolean(c));
  }

  async function createAndSendBroadcast(payload: BroadcastPayload): Promise<string> {
    setIsProcessing(true);
    setProgress(0);
    setSentSoFar(0);
    setTotalToSend(0);

    const supabase = createClient();

    try {
      // ── Step 0: Resolve current user ──────────────────────────────
      // broadcasts.user_id is NOT NULL + guarded by RLS
      // (auth.uid() = user_id). Without this, the INSERT below was
      // silently failing with 23502 / 42501 — the wizard would
      // no-op with no feedback.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        throw new Error('You are not signed in.');
      }
      if (!accountId) {
        throw new Error('Your profile is not linked to an account.');
      }

      // ── Step 1: Resolve audience contacts ─────────────────────────
      setProgress(5);
      let contacts = await resolveAudience(payload.audience);

      if (contacts.length === 0) {
        throw new Error('No contacts found for this audience.');
      }

      // People who read or replied to earlier broadcasts go first, so the first
      // batch reaches the most responsive part of the list.
      if (payload.sendOptions?.engagedFirst) {
        contacts = sortByEngagement(contacts, await engagementScores(supabase));
      }
      const batchSize = payload.sendOptions?.batchSize && payload.sendOptions.batchSize > 0 ? Math.floor(payload.sendOptions.batchSize) : undefined;
      const background = !!payload.sendOptions?.background;

      // ── Step 2: Create broadcast row ──────────────────────────────
      setProgress(10);
      const { data: broadcast, error: broadcastError } = await supabase
        .from('broadcasts')
        .insert({
          user_id: user.id,
          account_id: accountId,
          name: payload.name,
          template_name: payload.template.name,
          template_language: payload.template.language ?? 'en_US',
          template_variables: payload.variables,
          header_media_url: payload.headerMediaUrl?.trim() || null,
          audience_filter: {
            type: payload.audience.type,
            tagIds: payload.audience.tagIds,
            contactIds: payload.audience.contactIds,
            customField: payload.audience.customField,
            excludeTagIds: payload.audience.excludeTagIds,
            excludeUndeliverable: payload.audience.excludeUndeliverable,
            engagedFirst: payload.sendOptions?.engagedFirst,
            batchSize,
          },
          // A background broadcast stays a draft until every recipient row exists, so the
          // server cannot start (or finish) on a half-written list.
          status: background ? 'draft' : 'sending',
          total_recipients: contacts.length,
          sent_count: 0,
          delivered_count: 0,
          read_count: 0,
          replied_count: 0,
          failed_count: 0,
          // Only sent when on, so a normal send never needs the background columns.
          ...(background ? { background: true, batch_sent: 0 } : {}),
        })
        .select()
        .single();

      if (broadcastError || !broadcast) {
        throw new Error(
          `Failed to create broadcast: ${broadcastError?.message ?? 'unknown error'}`,
        );
      }

      // ── Step 3: Insert recipient rows ─────────────────────────────
      setProgress(20);
      // created_at rises by 1 ms per person: that is the send order (fetchAllRecipients sorts by it).
      const queuedAt = Date.now();
      const recipientRows = contacts.map((contact, index) => ({
        broadcast_id: broadcast.id,
        contact_id: contact.id,
        status: 'pending' as const,
        created_at: new Date(queuedAt + index).toISOString(),
      }));

      for (let i = 0; i < recipientRows.length; i += INSERT_BATCH_SIZE) {
        const batch = recipientRows.slice(i, i + INSERT_BATCH_SIZE);
        const { error: recipientError } = await supabase
          .from('broadcast_recipients')
          .insert(batch);
        if (recipientError) {
          // Previous impl logged and marched on — the broadcast then ran
          // with an incomplete recipient set, so webhook status updates
          // couldn't find some rows and the aggregate counts drifted.
          // Flip the broadcast to failed so the user sees the problem
          // immediately, then throw to abort the send loop.
          await supabase
            .from('broadcasts')
            .update({
              status: 'failed',
              failed_count: contacts.length,
            })
            .eq('id', broadcast.id);
          throw new Error(
            `Failed to insert recipient batch ${i / INSERT_BATCH_SIZE + 1}: ${recipientError.message}`,
          );
        }
      }

      // Background: the server sends from here on, so the browser can be closed.
      if (background) {
        setProgress(90);
        await supabase.from('broadcasts').update({ status: 'sending' }).eq('id', broadcast.id);
        const res = await fetch(`/api/whatsapp/broadcasts/${broadcast.id}/control`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'start' }),
        }).catch(() => null);
        // Even if this kick-off fails, the every-minute sender picks the broadcast up.
        void res;
        setProgress(100);
        return broadcast.id;
      }

      // ── Step 4: Fetch recipients (joined contact) + preload custom values
      setProgress(30);
      // Paged — a single select caps at 1000 rows, which silently skipped
      // everyone past the first 1000 recipients.
      const recipients = await fetchAllRecipients<{
        id: string;
        contact: Contact | null;
      }>(supabase, broadcast.id);
      setTotalToSend(recipients.length);

      // Stop at the daily limit: whoever doesn't fit stays 'pending' and the
      // broadcast is marked 'queued' until the rest can go out.
      const limits = await getSendLimits(supabase, accountId);
      const alreadyMessaged = limits ? await recentlyMessagedContactIds(supabase, accountId) : new Set<string>();
      const otpRecipients = limits ? await getOtpRecipientsLast24h(supabase) : 0;
      const { now: toSend, later: waiting } = capBatch(
        planSend(recipients, alreadyMessaged, remainingAllowance(limits, alreadyMessaged, otpRecipients)),
        batchSize,
      );
      setTotalToSend(toSend.length);

      const totalRecipients = toSend.length;
      const failedCount = await sendToRecipients(supabase, toSend, {
        templateName: payload.template.name,
        templateLanguage: payload.template.language ?? 'en_US',
        headerType: payload.template.header_type,
        headerMediaUrl: payload.headerMediaUrl,
        variables: payload.variables,
        onProgress: (done) => {
          setProgress(30 + Math.round((done / totalRecipients) * 60));
          setSentSoFar(done);
          beat(broadcast.id);
        },
      });
      clearBeat(broadcast.id);

      // ── Step 5: Finalize status ───────────────────────────────────
      // Aggregate counts are maintained by the DB trigger (migration
      // 003); we only flip the final status here.
      setProgress(95);
      const finalStatus = waiting.length > 0 ? 'queued' : failedCount === totalRecipients ? 'failed' : 'sent';
      await supabase
        .from('broadcasts')
        .update({ status: finalStatus })
        .eq('id', broadcast.id);

      setProgress(100);
      return broadcast.id;
    } finally {
      setIsProcessing(false);
    }
  }

  /**
   * Re-sends to just the recipients that failed, with the broadcast's
   * original template + variable mapping. Nobody who already received it
   * gets it twice.
   */
  async function retryFailed(broadcastId: string, headerMediaUrl?: string): Promise<{ retried: number; failed: number }> {
    setIsProcessing(true);
    setSentSoFar(0);
    setTotalToSend(0);
    const supabase = createClient();
    try {
      const { data: broadcast, error } = await supabase.from('broadcasts').select('*').eq('id', broadcastId).single();
      if (error || !broadcast) throw new Error('Broadcast not found.');
      const { data: template } = await supabase
        .from('message_templates')
        .select('*')
        .eq('name', broadcast.template_name)
        .eq('language', broadcast.template_language ?? 'en_US')
        .maybeSingle();

      const failed = (await fetchAllRecipients<RecipientWithContact & { status: string }>(supabase, broadcastId)).filter(
        (r) => r.status === 'failed',
      );
      if (failed.length === 0) return { retried: 0, failed: 0 };
      const headerUrl = await resolveHeaderMedia(supabase, broadcast, template as MessageTemplate | null, headerMediaUrl);
      setTotalToSend(failed.length);

      await supabase.from('broadcasts').update({ status: 'sending' }).eq('id', broadcastId);
      beat(broadcastId);
      const failedAgain = await sendToRecipients(supabase, failed, {
        templateName: broadcast.template_name,
        templateLanguage: broadcast.template_language ?? 'en_US',
        headerType: (template as MessageTemplate | null)?.header_type,
        headerMediaUrl: headerUrl,
        variables: (broadcast.template_variables ?? {}) as Record<string, VariableMapping>,
        onProgress: (done) => {
          setSentSoFar(done);
          beat(broadcastId);
        },
      });
      clearBeat(broadcastId);
      const { count: stillPending } = await supabase
        .from('broadcast_recipients')
        .select('id', { count: 'exact', head: true })
        .eq('broadcast_id', broadcastId)
        .neq('status', 'failed');
      await supabase
        .from('broadcasts')
        .update({ status: (stillPending ?? 0) === 0 ? 'failed' : 'sent' })
        .eq('id', broadcastId);
      return { retried: failed.length, failed: failedAgain };
    } finally {
      setIsProcessing(false);
    }
  }

  async function sendRemaining(broadcastId: string, headerMediaUrl?: string): Promise<{ sent: number; failed: number; stillWaiting: number }> {
    if (!accountId) throw new Error('Your profile is not linked to an account.');
    setIsProcessing(true);
    setSentSoFar(0);
    setTotalToSend(0);
    const supabase = createClient();
    try {
      const { data: broadcast, error } = await supabase.from('broadcasts').select('*').eq('id', broadcastId).single();
      if (error || !broadcast) throw new Error('Broadcast not found.');
      const { data: template } = await supabase
        .from('message_templates')
        .select('*')
        .eq('name', broadcast.template_name)
        .eq('language', broadcast.template_language ?? 'en_US')
        .maybeSingle();

      const pending = (await fetchAllRecipients<RecipientWithContact & { status: string }>(supabase, broadcastId)).filter(
        (r) => r.status === 'pending',
      );
      if (pending.length === 0) return { sent: 0, failed: 0, stillWaiting: 0 };
      const headerUrl = await resolveHeaderMedia(supabase, broadcast, template as MessageTemplate | null, headerMediaUrl);

      const limits = await getSendLimits(supabase, accountId);
      const alreadyMessaged = limits ? await recentlyMessagedContactIds(supabase, accountId) : new Set<string>();
      const otpRecipients = limits ? await getOtpRecipientsLast24h(supabase) : 0;
      const { now: toSend, later: waiting } = capBatch(
        planSend(pending, alreadyMessaged, remainingAllowance(limits, alreadyMessaged, otpRecipients)),
        batchSizeOf(broadcast),
      );
      if (toSend.length === 0) {
        throw new Error('No sending allowance is free right now. Allowance returns as messages from the last 24 hours age out.');
      }
      setTotalToSend(toSend.length);

      await supabase.from('broadcasts').update({ status: 'sending' }).eq('id', broadcastId);
      beat(broadcastId);
      const failed = await sendToRecipients(supabase, toSend, {
        templateName: broadcast.template_name,
        templateLanguage: broadcast.template_language ?? 'en_US',
        headerType: (template as MessageTemplate | null)?.header_type,
        headerMediaUrl: headerUrl,
        variables: (broadcast.template_variables ?? {}) as Record<string, VariableMapping>,
        onProgress: (done) => {
          setSentSoFar(done);
          beat(broadcastId);
        },
      });
      clearBeat(broadcastId);
      const { count: reached } = await supabase
        .from('broadcast_recipients')
        .select('id', { count: 'exact', head: true })
        .eq('broadcast_id', broadcastId)
        .neq('status', 'failed')
        .neq('status', 'pending');
      await supabase
        .from('broadcasts')
        .update({ status: waiting.length > 0 ? 'queued' : (reached ?? 0) === 0 ? 'failed' : 'sent' })
        .eq('id', broadcastId);
      return { sent: toSend.length - failed, failed, stillWaiting: waiting.length };
    } finally {
      setIsProcessing(false);
    }
  }

  return { createAndSendBroadcast, retryFailed, sendRemaining, isProcessing, progress, sentSoFar, totalToSend };
}
