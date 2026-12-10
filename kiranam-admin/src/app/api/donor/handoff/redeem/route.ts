import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseAdmin } from '@/lib/whatsapp/flows/admin-client';

// POST /api/donor/handoff/redeem — called by the donor page itself with the
// one-time code from its link. Hands back the session the app made the code
// with, exactly once; a used, expired or unknown code gets 410 and the page
// falls back to its normal phone + WhatsApp code sign-in.

const NO_STORE = { 'Cache-Control': 'no-store' };

function tokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  let code: unknown;
  try {
    ({ code } = await request.json());
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400, headers: NO_STORE });
  }
  if (typeof code !== 'string' || code.length < 20 || code.length > 100) {
    return NextResponse.json({ error: 'invalid code' }, { status: 400, headers: NO_STORE });
  }

  const codeHash = createHash('sha256').update(code).digest('hex');
  const { data, error } = await supabaseAdmin().rpc('redeem_web_handoff', { p_code_hash: codeHash });
  if (error) {
    console.error('[donor/handoff/redeem] failed', error.message);
    return NextResponse.json({ error: 'could not sign in' }, { status: 500, headers: NO_STORE });
  }

  const row = Array.isArray(data) ? data[0] : null;
  const accessToken: string | undefined = row?.access_token;
  const expiresAt = accessToken ? tokenExpiry(accessToken) : null;
  // Gone, used, or the session it carried has (nearly) run out.
  if (!row || !accessToken || !expiresAt || expiresAt * 1000 < Date.now() + 60_000) {
    return NextResponse.json({ error: 'link expired' }, { status: 410, headers: NO_STORE });
  }

  return NextResponse.json({ accessToken, userId: row.user_id, expiresAt }, { headers: NO_STORE });
}
