import { NextResponse, type NextRequest } from 'next/server';
import { resumeQueuedBroadcasts } from '@/lib/whatsapp/broadcast-resume';

// The server-side broadcast sender. Called every minute by the database
// scheduler (pg_cron, `?budget=50` so each run ends within a minute) and once a
// day by Vercel Cron (vercel.json, default budget). Sends broadcasts marked
// "background" and continues ones that stopped at the daily limit, for accounts
// with "Continue automatically" switched on. Authenticated with
// `Authorization: Bearer $CRON_SECRET`.
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const budgetSeconds = Number(request.nextUrl.searchParams.get('budget'));
  const budgetMs = Number.isFinite(budgetSeconds) && budgetSeconds >= 10 && budgetSeconds <= 280 ? budgetSeconds * 1000 : undefined;
  try {
    const results = await resumeQueuedBroadcasts({ budgetMs });
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    console.error('[cron/whatsapp-broadcast-resume]', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'failed' }, { status: 500 });
  }
}
