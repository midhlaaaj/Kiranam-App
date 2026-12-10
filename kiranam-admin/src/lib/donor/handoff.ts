'use client';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// One-time sign-in links from the Kiranam app (see
// supabase/migrations/053_web_handoffs.sql and /api/donor/handoff). The app
// opens a donor page with #k=<code>; the page swaps the code for the app's
// session once and stays signed in for this tab only (sessionStorage), until
// that session's own expiry (at most an hour). Anything that goes wrong just
// leaves the page on its normal phone + WhatsApp code sign-in.

export type Handoff = { accessToken: string; userId: string; expiresAt: number };

const STORAGE_KEY = 'kiranam-handoff';
// Stop using a session a minute before it runs out, so a payment never
// starts on a token that dies halfway through.
const MARGIN_MS = 60_000;

let pending: Promise<Handoff | null> | null = null;
const clients = new Map<string, SupabaseClient>();
const tokens = new WeakMap<SupabaseClient, string>();

export function handoffUsable(h: Handoff | null): h is Handoff {
  return !!h && h.expiresAt * 1000 - MARGIN_MS > Date.now();
}

function readStored(): Handoff | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const h = raw ? (JSON.parse(raw) as Handoff) : null;
    return handoffUsable(h) ? h : null;
  } catch {
    return null;
  }
}

function store(h: Handoff | null) {
  try {
    if (h) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(h));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode etc. — the sign-in still works for this page view.
  }
}

/** Takes the code out of the address bar right away (so it never sits in
 * history or gets copied along with the link) and keeps the rest of the
 * fragment, e.g. #donate. */
function takeCodeFromUrl(): string | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  const code = params.get('k');
  if (!code) return null;
  params.delete('k');
  // URLSearchParams writes a bare key as "donate=" — keep it as "donate".
  const rest = params.toString().replace(/=(&|$)/g, '$1');
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${rest ? `#${rest}` : ''}`);
  return code;
}

async function redeem(code: string): Promise<Handoff | null> {
  try {
    const res = await fetch('/api/donor/handoff/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const h = (await res.json()) as Handoff;
    return handoffUsable(h) ? h : null;
  } catch {
    return null;
  }
}

/** The tab's app sign-in, if any: a fresh code in the link wins, otherwise
 * one already redeemed earlier in this tab. Runs once per page load. */
export function getHandoff(): Promise<Handoff | null> {
  if (!pending) {
    const code = takeCodeFromUrl();
    pending = code
      ? redeem(code).then((h) => {
          if (h) store(h);
          return h ?? readStored();
        })
      : Promise.resolve(readStored());
  }
  return pending;
}

export function clearHandoff() {
  store(null);
  pending = Promise.resolve(null);
}

/** A Supabase client that acts as the handed-off user (database reads and
 * the payment edge functions), without touching the site's own sign-in. */
export function handoffClient(h: Handoff): SupabaseClient {
  let client = clients.get(h.accessToken);
  if (!client) {
    const token = h.accessToken;
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      accessToken: async () => token,
    });
    clients.set(token, client);
    tokens.set(client, token);
  }
  return client;
}

/** The token behind a client made by handoffClient(), if it is one. */
export function handoffTokenFor(client: SupabaseClient): string | null {
  return tokens.get(client) ?? null;
}
