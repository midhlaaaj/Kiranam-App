import type { NextRequest } from 'next/server';

// POST /api/donor/functions/<name> — the donor pages' way to reach the
// payment Edge Functions. Those functions were written for the mobile app and
// don't answer a browser's CORS preflight (OPTIONS → 405), so the website
// can't call them directly. This same-origin route forwards the request
// server-to-server, carrying the signed-in person's own token, so each
// function still sees exactly who is paying — and the functions the Android
// app uses stay untouched.

const ALLOWED = new Set([
  'create-razorpay-order',
  'verify-razorpay-payment',
  'create-razorpay-subscription',
  'verify-razorpay-subscription',
  'cancel-razorpay-subscription',
]);

export async function POST(request: NextRequest, ctx: RouteContext<'/api/donor/functions/[name]'>) {
  const { name } = await ctx.params;
  if (!ALLOWED.has(name)) return Response.json({ error: 'not found' }, { status: 404 });

  const auth = request.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return Response.json({ error: 'Please sign in again.' }, { status: 401 });

  const body = await request.text();
  if (body.length > 10_000) return Response.json({ error: 'invalid body' }, { status: 400 });

  let upstream: Response;
  try {
    upstream = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        Authorization: auth,
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        'Content-Type': 'application/json',
      },
      body: body || '{}',
      cache: 'no-store',
    });
  } catch {
    return Response.json({ error: 'Could not reach the payment service. Please try again.' }, { status: 502 });
  }

  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json', 'Cache-Control': 'no-store' },
  });
}
