'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/whatsapp/supabase/client';
import { loadDonor, type Commitment, type DonorProfile } from '@/lib/donor/actions';
import { clearHandoff, getHandoff, handoffClient, type Handoff } from '@/lib/donor/handoff';
import { openedFromApp } from './ReturnToApp';

export type DonorState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  /** Signed in, but sign-up wasn't finished in the app (no name yet). */
  | { status: 'incomplete' }
  | {
      status: 'ready';
      profile: DonorProfile;
      commitment: Commitment | null;
      payments: { id: string; amount: number; label: string; createdAt: string }[];
    };

/** The signed-in donor and their data. Signed in either by the app's
 * one-time link (this tab only — see lib/donor/handoff.ts) or by the page's
 * own phone + WhatsApp code sign-in; the app link wins while it lasts. */
export function useDonor() {
  // undefined = still finding out.
  const [handoff, setHandoff] = useState<Handoff | null | undefined>(undefined);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [state, setState] = useState<DonorState>({ status: 'loading' });

  useEffect(() => {
    // Remember ?from=app for this tab before anything else can change the URL.
    openedFromApp();
    let cancelled = false;
    getHandoff().then((h) => {
      if (!cancelled) setHandoff(h);
    });
    const { data: sub } = createClient().auth.onAuthStateChange((_event, next) => setSession(next));
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  // The app's session lasts at most an hour; a minute before it ends, drop it
  // and fall back to the page's own sign-in.
  useEffect(() => {
    if (!handoff) return;
    const t = setTimeout(() => {
      clearHandoff();
      setHandoff(null);
    }, Math.max(0, handoff.expiresAt * 1000 - 60_000 - Date.now()));
    return () => clearTimeout(t);
  }, [handoff]);

  const auth = useMemo<{ userId: string; client: SupabaseClient } | null | undefined>(() => {
    if (handoff) return { userId: handoff.userId, client: handoffClient(handoff) };
    if (handoff === undefined || session === undefined) return undefined;
    return session ? { userId: session.user.id, client: createClient() } : null;
  }, [handoff, session]);

  const refresh = useCallback(async () => {
    if (auth === undefined) return;
    if (!auth) {
      setState({ status: 'signed-out' });
      return;
    }
    const data = await loadDonor(auth.client, auth.userId);
    if (!data.profile || !data.profile.fullName) {
      setState({ status: 'incomplete' });
      return;
    }
    setState({ status: 'ready', profile: data.profile, commitment: data.commitment, payments: data.payments });
  }, [auth]);

  useEffect(() => {
    // Deferred a tick so the state update isn't a synchronous call from the effect body.
    const t = setTimeout(refresh, 0);
    return () => clearTimeout(t);
  }, [refresh]);

  const signOut = useCallback(async () => {
    clearHandoff();
    setHandoff(null);
    await createClient().auth.signOut();
  }, []);

  // The client to pay with: acts as whoever is signed in.
  const client = auth?.client ?? createClient();

  return { state, refresh, signOut, client };
}
