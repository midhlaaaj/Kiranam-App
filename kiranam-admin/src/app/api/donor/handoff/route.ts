import { createHash, randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseAdmin } from '@/lib/whatsapp/flows/admin-client';

// POST /api/donor/handoff — called by the Kiranam app (signed in) right
// before it opens kiranam.online for a payment. Returns a one-time code the
// app puts in the page link (after the #), so the page opens already signed
// in. The code lasts 60 seconds and works once; only its hash is stored.
// See supabase/migrations/053_web_handoffs.sql.

const CODE_TTL_SECONDS = 60;

export async function POST(request: NextRequest) {
  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const admin = supabaseAdmin();
  // Proves the token is a live session of a real user (checked with Supabase Auth).
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const code = randomBytes(32).toString('base64url');
  const codeHash = createHash('sha256').update(code).digest('hex');

  await admin.rpc('purge_web_handoffs');
  const { error: insertError } = await admin.from('web_handoffs').insert({
    code_hash: codeHash,
    user_id: data.user.id,
    access_token: token,
    expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString(),
  });
  if (insertError) {
    console.error('[donor/handoff] insert failed', insertError.message);
    return NextResponse.json({ error: 'could not create link' }, { status: 500 });
  }

  return NextResponse.json({ code }, { headers: { 'Cache-Control': 'no-store' } });
}
