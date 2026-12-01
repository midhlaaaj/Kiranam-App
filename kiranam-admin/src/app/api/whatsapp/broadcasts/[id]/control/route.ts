import { after, NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/whatsapp/auth/account';
import { createAdminClient } from '@/lib/supabase/admin';
import { resumeQueuedBroadcasts } from '@/lib/whatsapp/broadcast-resume';

// Controls for a background broadcast: start, pause, resume, cancel, send the
// next batch now, and retry the failed people. The sending itself is done by the
// server-side sender (lib/whatsapp/broadcast-resume.ts), which this route kicks
// so things begin within seconds instead of waiting for the next minute tick.
export const maxDuration = 60;

type Action = 'start' | 'pause' | 'resume' | 'cancel' | 'send-now' | 'retry-failed';
const ACTIONS: Action[] = ['start', 'pause', 'resume', 'cancel', 'send-now', 'retry-failed'];

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let ctx;
  try {
    ctx = await requireRole('agent');
  } catch (err) {
    return toErrorResponse(err);
  }

  const body = (await request.json().catch(() => ({}))) as { action?: string };
  const action = body.action as Action;
  if (!ACTIONS.includes(action)) return NextResponse.json({ error: 'Unknown action' }, { status: 400 });

  const admin = createAdminClient();
  const { data: broadcast } = await admin
    .from('broadcasts')
    .select('id, account_id, status')
    .eq('id', id)
    .maybeSingle();
  if (!broadcast || broadcast.account_id !== ctx.accountId) {
    return NextResponse.json({ error: 'Broadcast not found' }, { status: 404 });
  }

  const status = broadcast.status as string;
  const kick = () =>
    after(async () => {
      try {
        await resumeQueuedBroadcasts({ broadcastId: id, budgetMs: 50_000 });
      } catch (err) {
        console.error('[broadcast control] run failed', err);
      }
    });

  if (action === 'start') {
    if (status !== 'sending') return NextResponse.json({ ok: true, status });
    kick();
    return NextResponse.json({ ok: true, status });
  }

  if (action === 'pause') {
    if (status !== 'sending' && status !== 'queued') {
      return NextResponse.json({ error: 'Only a running broadcast can be paused.' }, { status: 409 });
    }
    await admin.from('broadcasts').update({ status: 'paused', pause_reason: 'Paused by your team.' }).eq('id', id);
    return NextResponse.json({ ok: true, status: 'paused' });
  }

  if (action === 'cancel') {
    if (!['sending', 'queued', 'paused'].includes(status)) {
      return NextResponse.json({ error: 'This broadcast is not running.' }, { status: 409 });
    }
    // People not yet messaged simply stay "pending"; nobody else gets it.
    await admin.from('broadcasts').update({ status: 'cancelled', pause_reason: null }).eq('id', id);
    return NextResponse.json({ ok: true, status: 'cancelled' });
  }

  if (action === 'resume' || action === 'send-now') {
    if (!['paused', 'queued'].includes(status)) {
      return NextResponse.json({ error: 'This broadcast is not paused or waiting.' }, { status: 409 });
    }
    // "Send now" starts the next batch straight away; resume carries on the current one.
    await admin
      .from('broadcasts')
      .update({
        status: 'sending',
        background: true,
        next_batch_at: null,
        pause_reason: null,
        ...(action === 'send-now' || status === 'queued' ? { batch_sent: 0 } : {}),
      })
      .eq('id', id);
    kick();
    return NextResponse.json({ ok: true, status: 'sending' });
  }

  // retry-failed: put the failed people back in the queue and let the server send them.
  if (status === 'sending' || status === 'queued') {
    return NextResponse.json({ error: 'Wait until this broadcast stops, then retry.' }, { status: 409 });
  }
  const { count } = await admin
    .from('broadcast_recipients')
    .select('id', { count: 'exact', head: true })
    .eq('broadcast_id', id)
    .eq('status', 'failed');
  if (!count) return NextResponse.json({ ok: true, status, retried: 0 });
  const { error } = await admin
    .from('broadcast_recipients')
    .update({ status: 'pending', error_message: null, claimed_at: null })
    .eq('broadcast_id', id)
    .eq('status', 'failed');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await admin
    .from('broadcasts')
    .update({ status: 'sending', background: true, batch_sent: 0, next_batch_at: null, pause_reason: null })
    .eq('id', id);
  kick();
  return NextResponse.json({ ok: true, status: 'sending', retried: count });
}
