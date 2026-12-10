'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/whatsapp/supabase/client';
import { formatRupees, payOnce } from '@/lib/donor/actions';
import { CheckoutCancelled } from '@/lib/donor/razorpay';
import { DonorSignIn } from '@/components/donor/DonorSignIn';
import { AmountPicker } from '@/components/donor/AmountPicker';
import { useDonor } from '@/components/donor/useDonor';

const PRESETS = [100, 250, 500, 1000, 2500, 5000];

/** Donate to one campaign. Same edge functions as the Android app's
 * campaign donation (label = campaign title, campaignId set), so the
 * campaign's raised total updates through the existing database trigger. */
export function DonateBox({ campaignId, title, remaining }: { campaignId: string; title: string; remaining: number }) {
  const { state, refresh, signOut } = useDonor();
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  // Cap at what the campaign still needs, like the app does.
  const presets = PRESETS.filter((p) => p <= remaining);
  const selected = amount ?? presets[1] ?? presets[0] ?? null;
  const amountError =
    selected === null || selected <= 0
      ? 'Enter an amount.'
      : selected > remaining
        ? `This campaign needs ${formatRupees(remaining)} more — please give up to that amount.`
        : null;

  if (done !== null) {
    return (
      <div role="status" className="rounded-2xl bg-kiranam-success-soft p-5">
        <p className="flex items-start gap-2 text-base font-bold text-kiranam-success">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
          Thank you for your {formatRupees(done)} donation!
        </p>
        <p className="mt-2 text-sm text-kiranam-ink">Your receipt is in the Karunya Kiranam app, under History.</p>
        <a
          href={`kiranamapp://campaign-detail?id=${encodeURIComponent(campaignId)}`}
          className="mt-4 inline-flex h-11 items-center rounded-xl bg-kiranam-ink px-4 text-sm font-bold text-white"
        >
          Back to the app
        </a>
      </div>
    );
  }

  if (state.status === 'loading') {
    return (
      <div className="flex justify-center rounded-2xl bg-kiranam-surface py-10" role="status" aria-label="Loading">
        <Loader2 className="size-6 animate-spin text-kiranam-primary" />
      </div>
    );
  }

  if (state.status === 'signed-out') {
    return <DonorSignIn intro="Sign in with the mobile number you use in the Karunya Kiranam app so your donation and receipt appear there. We’ll send a code on WhatsApp." />;
  }

  if (state.status === 'incomplete') {
    return (
      <div className="rounded-2xl bg-kiranam-surface p-5">
        <p className="text-sm text-kiranam-ink">Finish signing up in the Karunya Kiranam app, then come back here to donate.</p>
        <button onClick={signOut} className="mt-3 h-11 text-sm font-semibold text-kiranam-primary underline">
          Sign out
        </button>
      </div>
    );
  }

  const profile = state.profile;

  async function donate() {
    if (selected === null || amountError) return;
    setError(null);
    setBusy(true);
    try {
      await payOnce(createClient(), profile, { amount: selected, label: title, campaignId });
      setDone(selected);
      await refresh();
    } catch (e) {
      if (!(e instanceof CheckoutCancelled)) setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-kiranam-surface p-5">
      <h2 className="text-base font-bold text-kiranam-ink">Choose an amount</h2>
      <div className="mt-4">
        <AmountPicker presets={presets} value={selected} onChange={setAmount} max={remaining} idPrefix="campaign" />
      </div>
      {amountError && amount !== null && (
        <p role="alert" className="mt-2 text-sm text-kiranam-danger">
          {amountError}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-kiranam-danger-soft p-3 text-sm text-kiranam-danger">
          {error}
        </p>
      )}
      <button
        onClick={donate}
        disabled={busy || !!amountError}
        className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-kiranam-primary text-base font-bold text-white transition-colors hover:bg-kiranam-primary-strong disabled:opacity-60"
      >
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Donate {selected ? formatRupees(selected) : ''}
      </button>
      <p className="mt-3 text-center text-xs text-kiranam-muted">
        Signed in as {profile.phone}.{' '}
        <button onClick={signOut} className="font-semibold text-kiranam-ink underline">
          Sign out
        </button>
      </p>
    </div>
  );
}
