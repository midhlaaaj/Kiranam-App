'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { formatRupees, payOnce } from '@/lib/donor/actions';
import { CheckoutCancelled } from '@/lib/donor/razorpay';
import { friendlyError } from '@/lib/donor/errors';
import { DonorSignIn } from '@/components/donor/DonorSignIn';
import { AmountPicker, type AmountOption } from '@/components/donor/AmountPicker';
import { ReturnToApp } from '@/components/donor/ReturnToApp';
import { useDonor } from '@/components/donor/useDonor';
import { AppButton, BackButton, ErrorText, HintPill, Spinner, Subtitle, inter } from '@/components/donor/ui';

// Same choices as the app's campaign amount screen.
const OPTIONS: AmountOption[] = [
  { value: 30 },
  { value: 50 },
  { value: 100, sub: 'Recommended' },
  { value: 250 },
  { value: 500 },
  { value: 1000 },
];

/** The campaign page's sticky "Donate Now" bar, and the full-screen donate
 * flow it opens — sign in (first visit only), then the app's amount screen,
 * then Razorpay. Same edge functions as the Android app's campaign donation
 * (label = campaign title, campaignId set), so the campaign's raised total
 * updates through the existing database trigger. */
export function DonateBox({ campaignId, title, remaining, open }: { campaignId: string; title: string; remaining: number; open: boolean }) {
  const { state, refresh, signOut, client } = useDonor();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [amount, setAmount] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  // The app opens this page with #donate (plus its one-time sign-in code,
  // which useDonor takes out of the address bar): go straight into the flow.
  useEffect(() => {
    if (open && new URLSearchParams(window.location.hash.replace(/^#/, '')).has('donate')) {
      const t = setTimeout(() => setSheetOpen(true), 0);
      return () => clearTimeout(t);
    }
  }, [open]);

  // The flow covers the page; stop the page behind it from scrolling.
  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sheetOpen]);

  const fallback = 100 <= remaining ? 100 : null;
  const selected = amount === undefined ? fallback : amount;
  const amountError =
    selected === null || selected <= 0
      ? 'Enter an amount.'
      : selected > remaining
        ? `This campaign needs only ${formatRupees(remaining)} more — please give up to that amount.`
        : null;

  function close() {
    setSheetOpen(false);
    setError(null);
    if (done !== null) {
      setDone(null);
      setAmount(undefined);
    }
  }

  async function donate() {
    if (state.status !== 'ready' || selected === null || amountError) return;
    setError(null);
    setBusy(true);
    try {
      await payOnce(client, state.profile, { amount: selected, label: title, campaignId });
      setDone(selected);
      await refresh();
    } catch (e) {
      if (!(e instanceof CheckoutCancelled)) setError(friendlyError(e instanceof Error ? e.message : null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* Sticky bottom bar — as in the app */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#F1EEEA] bg-white shadow-[0_-6px_10px_rgba(0,0,0,0.04)]">
        <div className="mx-auto max-w-[480px] px-[22px] pb-[calc(20px+env(safe-area-inset-bottom))] pt-5">
          {open ? (
            <AppButton onClick={() => setSheetOpen(true)}>Donate Now</AppButton>
          ) : (
            <div className="text-center">
              <p className="text-[15px] font-bold">{remaining <= 0 ? 'This campaign reached its goal — thank you!' : 'This campaign has ended.'}</p>
              <Link href="/donate" className="mt-1 inline-flex h-10 items-center text-sm font-bold text-[#EC2028]">
                See other campaigns
              </Link>
            </div>
          )}
        </div>
      </div>

      {sheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Donate to ${title}`}
          className={`${inter.className} fixed inset-0 z-50 overflow-y-auto bg-[#EEF0F1] text-[#0C0C0D] antialiased`}
        >
          <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
            {done !== null ? (
              <div className="flex flex-1 flex-col px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-4">
                <div className="flex flex-1 flex-col items-center justify-center text-center">
                  <span className="flex size-20 items-center justify-center rounded-full bg-[#EAF7EF]">
                    <CheckCircle2 className="size-10 text-[#157A3E]" aria-hidden />
                  </span>
                  <h1 className="mt-6 text-[25px] font-bold leading-[33px] tracking-[-0.6px]">Thank you!</h1>
                  <p className="mt-2 max-w-[300px] text-sm leading-5 text-[#7A756E]">
                    Your {formatRupees(done)} donation to {title} was received. Your receipt is in the app, under History.
                  </p>
                </div>
                <ReturnToApp href={`kiranamapp://campaign-detail?id=${encodeURIComponent(campaignId)}`} />
                <button onClick={close} className="mt-2 h-11 w-full text-sm font-bold text-[#0C0C0D] underline">
                  Close
                </button>
              </div>
            ) : state.status === 'loading' ? (
              <Spinner className="flex-1" />
            ) : state.status === 'signed-out' ? (
              <DonorSignIn
                onBack={close}
                intro="Sign in with the phone number you use in the Karunya Kiranam app, so your donation and receipt appear there. We’ll send a code on WhatsApp."
              />
            ) : state.status === 'incomplete' ? (
              <div className="flex flex-1 flex-col px-6 pb-6 pt-4">
                <BackButton onClick={close} />
                <h1 className="mt-8 text-[25px] font-bold leading-[33px] tracking-[-0.6px]">Finish signing up in the app</h1>
                <Subtitle className="mt-2">Open the Karunya Kiranam app and complete your details, then come back here to donate.</Subtitle>
                <button onClick={signOut} className="mt-auto h-11 w-full text-sm font-bold text-[#0C0C0D] underline">
                  Sign out
                </button>
              </div>
            ) : (
              // The app's choose-amount screen, campaign mode.
              <div className="flex flex-1 flex-col px-[22px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-3">
                <BackButton onClick={close} />
                <h1 className="mt-5 text-[25px] font-bold leading-[33px] tracking-[-0.6px]">
                  Support Campaign:
                  <br />
                  {title}
                </h1>
                <Subtitle className="mb-6 mt-2">Your donation goes directly to fund active on-ground relief operations.</Subtitle>
                {remaining <= 1000 && (
                  <div className="mb-4 flex">
                    <HintPill>Only {formatRupees(remaining)} left to fully fund this campaign</HintPill>
                  </div>
                )}
                <AmountPicker options={OPTIONS} value={selected} onChange={setAmount} max={remaining} />
                {amountError && amount !== undefined && <ErrorText className="mt-2.5 px-1">{amountError}</ErrorText>}
                {error && (
                  <p role="alert" className="mt-4 rounded-[20px] bg-[#F9E5E5] p-4 text-[13px] leading-5 text-[#BA1A1A]">
                    {error}
                  </p>
                )}
                <div className="mt-auto pt-8">
                  <AppButton onClick={donate} loading={busy} disabled={!!amountError}>
                    {selected && !amountError ? `Donate ${formatRupees(selected)}` : 'Donate'}
                  </AppButton>
                  <p className="mt-4 text-center text-[13px] text-[#7A756E]">
                    Signed in as +{state.profile.phone.replace(/^\+/, '')} ·{' '}
                    <button onClick={signOut} className="font-bold text-[#0C0C0D] underline">
                      Sign out
                    </button>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
