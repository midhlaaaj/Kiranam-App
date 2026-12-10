'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { createClient } from '@/lib/whatsapp/supabase/client';
import { loadDonor, type Commitment, type DonorProfile } from '@/lib/donor/actions';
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

/** The signed-in donor and their data, kept in step with Supabase auth. */
export function useDonor() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [state, setState] = useState<DonorState>({ status: 'loading' });

  useEffect(() => {
    // Remember ?from=app for this tab before anything else can change the URL.
    openedFromApp();
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => sub.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    if (session === undefined) return;
    if (!session) {
      setState({ status: 'signed-out' });
      return;
    }
    const data = await loadDonor(createClient(), session.user.id);
    if (!data.profile || !data.profile.fullName) {
      setState({ status: 'incomplete' });
      return;
    }
    setState({ status: 'ready', profile: data.profile, commitment: data.commitment, payments: data.payments });
  }, [session]);

  useEffect(() => {
    // Deferred a tick so the state update isn't a synchronous call from the effect body.
    const t = setTimeout(refresh, 0);
    return () => clearTimeout(t);
  }, [refresh]);

  const signOut = useCallback(async () => {
    await createClient().auth.signOut();
  }, []);

  return { state, refresh, signOut };
}
