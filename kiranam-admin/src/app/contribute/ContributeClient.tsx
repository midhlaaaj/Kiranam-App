'use client';

import { useEffect, useState } from 'react';
import { Check, CheckCircle2, ChevronRight, RefreshCcw, TriangleAlert } from 'lucide-react';
import {
  MIN_MONTHLY_AMOUNT,
  MONTHLY_LABEL,
  autopayHealthy,
  formatDueDate,
  formatRupees,
  isPaidThisCycle,
  payOnce,
  saveMonthlyAmount,
  setUpAutopay,
  turnOffAutopay,
} from '@/lib/donor/actions';
import { CheckoutCancelled } from '@/lib/donor/razorpay';
import { friendlyError } from '@/lib/donor/errors';
import { DonorSignIn } from '@/components/donor/DonorSignIn';
import { AmountPicker, type AmountOption } from '@/components/donor/AmountPicker';
import { ReturnToApp } from '@/components/donor/ReturnToApp';
import { useDonor } from '@/components/donor/useDonor';
import {
  APP_GRADIENT,
  AppButton,
  AppCard,
  AppLinkButton,
  BackButton,
  BrandMark,
  ErrorText,
  ScreenTitle,
  Spinner,
  Subtitle,
  inter,
} from '@/components/donor/ui';

// Same choices and labels as the app's monthly amount screen.
const OPTIONS: AmountOption[] = [
  { value: 30, sub: 'Minimum' },
  { value: 50 },
  { value: 100, sub: 'Recommended' },
  { value: 250 },
  { value: 500 },
  { value: 1000 },
];
const RECOMMENDED = 100;
const APP_LINK = 'kiranamapp://';

type Busy = null | 'pay' | 'autopay' | 'autopay-off' | 'save';

export function ContributeClient() {
  const { state, refresh, signOut, client: supabase } = useDonor();
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmRepeat, setConfirmRepeat] = useState(false);
  const [editing, setEditing] = useState(false);

  if (state.status === 'loading') return <Spinner className="flex-1" />;

  if (state.status === 'signed-out') {
    return <DonorSignIn intro="Sign in with the phone number you use in the Karunya Kiranam app to set your monthly contribution. We’ll send a code on WhatsApp." />;
  }

  if (state.status === 'incomplete') {
    return (
      <div className="flex flex-1 flex-col px-6 pb-6 pt-4">
        <BrandMark />
        <ScreenTitle className="mt-10">Finish signing up in the app</ScreenTitle>
        <Subtitle className="mt-2">
          Open the Karunya Kiranam app and complete your details. Then come back here to set your monthly contribution.
        </Subtitle>
        <div className="mt-auto pt-10">
          <AppLinkButton href={APP_LINK}>Open the app</AppLinkButton>
          <button onClick={signOut} className="mt-3 h-11 w-full text-sm font-bold text-[#0C0C0D] underline">
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const { profile, commitment, payments } = state;
  const saved = commitment?.monthlyAmount && commitment.monthlyAmount > 0 ? commitment.monthlyAmount : null;
  const paid = isPaidThisCycle(commitment);
  const autopayOn = autopayHealthy(commitment);
  const autopayNeedsFix = !!commitment?.autopayEnabled && !autopayOn;
  const paused = !!commitment?.paused;
  const firstName = profile.fullName.trim().split(/\s+/)[0];
  const nextDue = formatDueDate(commitment?.nextDueDate ?? null);

  async function run(kind: Exclude<Busy, null>, task: () => Promise<string>) {
    setError(null);
    setSuccess(null);
    setBusy(kind);
    try {
      const message = await task();
      setSuccess(message);
      setConfirmRepeat(false);
      setEditing(false);
      await refresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      if (!(e instanceof CheckoutCancelled)) setError(friendlyError(e instanceof Error ? e.message : null));
    } finally {
      setBusy(null);
    }
  }

  const pay = () =>
    saved &&
    run('pay', async () => {
      await payOnce(supabase, profile, { amount: saved, label: MONTHLY_LABEL });
      return `Thank you! Your ${formatRupees(saved)} contribution for this month was received.`;
    });
  const autopay = (amount: number) =>
    run('autopay', async () => {
      await setUpAutopay(supabase, profile, amount, commitment);
      return `Autopay is on. ${formatRupees(amount)} will be collected every month.`;
    });
  const autopayOff = () =>
    run('autopay-off', async () => {
      await turnOffAutopay(supabase);
      return 'Autopay is off. Nothing more will be collected automatically.';
    });
  const saveAmount = (amount: number) =>
    autopayOn
      ? // A mandate's amount can't be changed in place — set it up again (as the app does).
        autopay(amount)
      : run('save', async () => {
          await saveMonthlyAmount(supabase, profile.id, amount);
          return `Saved. Your monthly contribution is now ${formatRupees(amount)}.`;
        });

  return (
    <div className="flex flex-1 flex-col px-5 pb-6 pt-3">
      {/* Header, like the app's Home */}
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-[#7A756E]">Hi {firstName},</p>
          <h1 className="truncate text-2xl font-bold tracking-[-0.6px]">Monthly contribution</h1>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/kiranam-icon.png" alt="Karunya Kiranam" width={40} height={40} className="size-10 rounded-xl" />
      </header>

      {success && (
        <div role="status" className="mt-5 rounded-[26px] bg-white p-5 shadow-[0_4px_10px_rgba(0,0,0,0.04)]">
          <p className="flex items-start gap-2.5 text-[15px] font-bold leading-[22px] text-[#157A3E]">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
            {success}
          </p>
          <p className="mt-1.5 pl-[30px] text-[13px] text-[#7A756E]">It’s already in the app, with your receipt under History.</p>
          <ReturnToApp href={APP_LINK} variant="dark" className="mt-4" />
        </div>
      )}

      {/* Commitment card — the app's red gradient card */}
      <section className="relative mt-5 overflow-hidden rounded-[26px] p-6 text-white" style={{ background: APP_GRADIENT }} aria-labelledby="commitment-title">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="commitment-title" className="text-xs font-bold uppercase tracking-[0.4px] text-white/55">
            Monthly Commitment
          </h2>
          {saved && !paused && (
            <span className="flex items-center gap-1.5 rounded-xl bg-[rgba(74,222,128,0.15)] px-3 py-[5px] text-xs font-bold text-[#4ADE80]">
              <span className="size-[5px] rounded-full bg-[#4ADE80]" aria-hidden />
              Active
            </span>
          )}
          {paused && <span className="rounded-xl bg-white/15 px-3 py-[5px] text-xs font-bold text-white">Paused</span>}
        </div>
        {saved ? (
          <>
            <p className="text-[40px] font-extrabold leading-[48px] tracking-[-0.8px]">
              {formatRupees(saved)}
              <span className="text-[15px] font-medium tracking-normal text-white/50"> /month</span>
            </p>
            <p className="mb-4 mt-1.5 text-[13px] text-white/50">
              {autopayOn && !paid ? `Autopay active · Next charge ${nextDue || 'on your due date'}` : nextDue ? `${paid ? 'Paid · ' : ''}Next due ${nextDue}` : 'Due now'}
            </p>
            <div className="flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-white/[0.12] px-4 py-2 text-center text-[15px] font-bold">
              {paid || autopayOn ? (
                <>
                  <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />
                  {paid ? 'Thank you, paid for this month' : 'Autopay is on'}
                </>
              ) : (
                <span className="text-sm font-semibold">Your contribution for this month is due</span>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="text-[40px] font-extrabold leading-[48px] tracking-[-0.8px]">Not set yet</p>
            <p className="mt-1.5 text-[13px] text-white/50">Choose your monthly contribution to start.</p>
          </>
        )}
      </section>

      {/* Change amount — opens the app's amount screen */}
      <button
        type="button"
        onClick={() => {
          setError(null);
          setEditing(true);
        }}
        className="mt-4 flex items-center justify-between gap-3 rounded-[20px] bg-white px-5 py-4 text-left shadow-[0_4px_10px_rgba(0,0,0,0.04)] transition-transform active:scale-[0.99]"
      >
        <span>
          <span className="block text-[15px] font-bold">{saved ? 'Change monthly contribution' : 'Choose monthly contribution'}</span>
          <span className="block text-[13px] text-[#7A756E]">{saved ? `Currently ${formatRupees(saved)} a month` : `From ${formatRupees(MIN_MONTHLY_AMOUNT)} a month`}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-[#7A756E]" aria-hidden />
      </button>

      {(paused || autopayNeedsFix) && (
        <div className="mt-4 flex gap-3 rounded-[20px] bg-[#FBF3E7] p-4 text-[13px] leading-5 text-[#6B4A16]">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#B0752E]" aria-hidden />
          <p>
            {paused
              ? 'Your contributions are paused. You can still pay for this month here. To set up autopay again, resume your contributions in the app (Profile → Resume my contributions).'
              : `Your autopay mandate is ${commitment?.mandateStatus}. Set it up again below to keep contributing automatically.`}
          </p>
        </div>
      )}

      {error && !editing && (
        <p role="alert" className="mt-4 rounded-[20px] bg-[#F9E5E5] p-4 text-[13px] leading-5 text-[#BA1A1A]">
          {error}
        </p>
      )}

      {/* Autopay — its own card */}
      {!paused && saved && (
        <AppCard className="mt-4 !p-5" aria-labelledby="autopay-title">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#F9F8F6]">
              <RefreshCcw className="size-[18px] text-[#0C0C0D]" aria-hidden />
            </span>
            <div>
              <h2 id="autopay-title" className="text-base font-bold tracking-[-0.2px]">
                Autopay
              </h2>
              <p className={`text-[13px] font-semibold ${autopayOn ? 'text-[#157A3E]' : 'text-[#7A756E]'}`}>{autopayOn ? 'On' : 'Off'}</p>
            </div>
          </div>
          <p className="mt-3 text-[13.5px] leading-5 text-[#7A756E]">
            {autopayOn
              ? `${formatRupees(saved)} is collected automatically every month through UPI Autopay or your card.`
              : `Approve once in your UPI app and ${formatRupees(saved)} is collected every month — no reminders needed. You can turn it off anytime, here or in the app.`}
          </p>
          {autopayOn ? (
            <button onClick={autopayOff} disabled={!!busy} className="mt-3 h-11 w-full text-sm font-bold text-[#EC2028] disabled:opacity-50">
              {busy === 'autopay-off' ? 'Turning off…' : 'Turn off autopay'}
            </button>
          ) : (
            <AppButton variant="dark" className="mt-4 h-[50px]" onClick={() => autopay(saved)} loading={busy === 'autopay'} disabled={!!busy}>
              Set up autopay for {formatRupees(saved)} / month
            </AppButton>
          )}
        </AppCard>
      )}

      {payments.length > 0 && (
        <AppCard className="mt-4 !p-5" aria-labelledby="recent-title">
          <h2 id="recent-title" className="text-base font-bold tracking-[-0.2px]">
            Recent contributions
          </h2>
          <ul className="mt-2 divide-y divide-[#F1EEEA]">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.label}</span>
                  <span className="text-xs text-[#7A756E]">
                    {new Date(p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </span>
                <span className="text-[15px] font-bold">{formatRupees(p.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-[#7A756E]">Receipts for every payment are in the app, under History.</p>
        </AppCard>
      )}

      <p className="mt-6 text-center text-[13px] text-[#7A756E]">
        Signed in as +{profile.phone.replace(/^\+/, '')} ·{' '}
        <button onClick={signOut} className="font-bold text-[#0C0C0D] underline">
          Sign out
        </button>
      </p>

      {/* Sticky pay bar — always in view */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#F1EEEA] bg-white shadow-[0_-6px_10px_rgba(0,0,0,0.04)]">
        <div className="mx-auto max-w-[480px] px-[22px] pb-[calc(16px+env(safe-area-inset-bottom))] pt-4">
          {!saved ? (
            <AppButton onClick={() => setEditing(true)}>Choose monthly contribution</AppButton>
          ) : autopayOn && !paid ? (
            <p className="flex h-14 items-center justify-center gap-2 text-center text-sm font-semibold text-[#157A3E]">
              <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />
              Autopay will collect {formatRupees(saved)}
              {nextDue ? ` on ${nextDue}` : ''}
            </p>
          ) : paid && !confirmRepeat ? (
            <AppButton variant="outline" onClick={() => setConfirmRepeat(true)}>
              Pay {formatRupees(saved)} again this month
            </AppButton>
          ) : (
            <>
              {confirmRepeat && (
                <p className="mb-3 text-center text-[12.5px] leading-[18px] text-[#6B4A16]">
                  You’ve already paid for this month. Continue only if you’d like to give an extra {formatRupees(saved)}.
                </p>
              )}
              <AppButton onClick={pay} loading={busy === 'pay'} disabled={!!busy}>
                {confirmRepeat ? `Pay ${formatRupees(saved)} extra` : `Pay ${formatRupees(saved)} for this month`}
              </AppButton>
            </>
          )}
        </div>
      </div>

      {editing && (
        <AmountSheet
          initial={saved ?? RECOMMENDED}
          hasSaved={!!saved}
          autopayOn={autopayOn}
          busy={busy === 'save' || busy === 'autopay'}
          error={error}
          onClose={() => {
            setEditing(false);
            setError(null);
          }}
          onSave={saveAmount}
        />
      )}
    </div>
  );
}

/** Full-screen amount editor — the app's choose-amount screen. */
function AmountSheet({
  initial,
  hasSaved,
  autopayOn,
  busy,
  error,
  onClose,
  onSave,
}: {
  initial: number;
  hasSaved: boolean;
  autopayOn: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (amount: number) => void;
}) {
  // undefined = untouched (show the current amount); null = custom box open but empty.
  const [amount, setAmount] = useState<number | null | undefined>(undefined);
  const selected = amount === undefined ? initial : amount;
  const amountError =
    selected === null
      ? 'Enter an amount.'
      : selected < MIN_MONTHLY_AMOUNT
        ? `The minimum monthly contribution is ${formatRupees(MIN_MONTHLY_AMOUNT)}.`
        : null;
  const unchanged = hasSaved && selected === initial;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="amount-sheet-title"
      className={`${inter.className} fixed inset-0 z-50 overflow-y-auto bg-[#EEF0F1] text-[#0C0C0D] antialiased`}
    >
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-[22px] pt-3">
        <BackButton onClick={onClose} />
        <h1 id="amount-sheet-title" className="mt-5 text-[25px] font-bold leading-[33px] tracking-[-0.6px]">
          {hasSaved ? 'Change your monthly contribution' : 'Choose your monthly contribution'}
        </h1>
        <Subtitle className="mb-6 mt-2">You can change or pause this commitment anytime.</Subtitle>
        <AmountPicker options={OPTIONS} value={selected} onChange={setAmount} />
        {amountError && amount !== undefined && <ErrorText className="mt-2.5 px-1">{amountError}</ErrorText>}
        {autopayOn && !unchanged && !amountError && (
          <p className="mt-4 text-[13px] leading-5 text-[#7A756E]">Autopay will be set up again for the new amount — you’ll approve it once in your UPI app.</p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-[20px] bg-[#F9E5E5] p-4 text-[13px] leading-5 text-[#BA1A1A]">
            {error}
          </p>
        )}
        <div className="sticky bottom-0 -mx-[22px] mt-auto bg-[#EEF0F1] px-[22px] pb-[calc(20px+env(safe-area-inset-bottom))] pt-6">
          <AppButton onClick={() => selected && onSave(selected)} loading={busy} disabled={!!amountError || unchanged}>
            {unchanged ? 'No change' : autopayOn ? 'Save and update autopay' : `Save ${selected ? formatRupees(selected) : ''} / month`}
          </AppButton>
        </div>
      </div>
    </div>
  );
}
