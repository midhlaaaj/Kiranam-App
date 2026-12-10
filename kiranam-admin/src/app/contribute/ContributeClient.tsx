'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, RefreshCcw } from 'lucide-react';
import { createClient } from '@/lib/whatsapp/supabase/client';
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
import { DonorSignIn } from '@/components/donor/DonorSignIn';
import { AmountPicker } from '@/components/donor/AmountPicker';
import { useDonor } from '@/components/donor/useDonor';

const PRESETS = [30, 50, 100, 250, 500, 1000];
const APP_LINK = 'kiranamapp://';

type Busy = null | 'pay' | 'autopay' | 'autopay-off' | 'save';

export function ContributeClient() {
  const { state, refresh, signOut } = useDonor();
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmRepeat, setConfirmRepeat] = useState(false);

  if (state.status === 'loading') {
    return (
      <div className="flex justify-center py-16" role="status" aria-label="Loading">
        <Loader2 className="size-6 animate-spin text-kiranam-primary" />
      </div>
    );
  }

  if (state.status === 'signed-out') {
    return (
      <div className="space-y-6">
        <Intro />
        <DonorSignIn />
      </div>
    );
  }

  if (state.status === 'incomplete') {
    return (
      <div className="space-y-6">
        <Intro />
        <div className="rounded-2xl bg-kiranam-surface p-6">
          <h2 className="text-lg font-bold text-kiranam-ink">Finish signing up in the app</h2>
          <p className="mt-2 text-sm text-kiranam-muted">
            Open the Karunya Kiranam app and complete your details. Then come back here to set your monthly contribution.
          </p>
          <button onClick={signOut} className="mt-4 h-11 text-sm font-semibold text-kiranam-primary underline">
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const { profile, commitment, payments } = state;
  const supabase = createClient();
  const saved = commitment?.monthlyAmount && commitment.monthlyAmount > 0 ? commitment.monthlyAmount : null;
  const selected = amount ?? saved ?? 100;
  const paid = isPaidThisCycle(commitment);
  const autopayOn = autopayHealthy(commitment);
  const autopayNeedsFix = !!commitment?.autopayEnabled && !autopayOn;
  const paused = !!commitment?.paused;
  const firstName = profile.fullName.trim().split(/\s+/)[0];
  const amountError = selected < MIN_MONTHLY_AMOUNT ? `The minimum monthly contribution is ${formatRupees(MIN_MONTHLY_AMOUNT)}.` : null;

  async function run(kind: Exclude<Busy, null>, task: () => Promise<string>) {
    setError(null);
    setSuccess(null);
    setBusy(kind);
    try {
      const message = await task();
      setSuccess(message);
      setAmount(null);
      setConfirmRepeat(false);
      await refresh();
    } catch (e) {
      if (!(e instanceof CheckoutCancelled)) setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  const pay = () =>
    run('pay', async () => {
      await payOnce(supabase, profile, { amount: selected, label: MONTHLY_LABEL });
      return `Thank you! Your ${formatRupees(selected)} contribution for this month was received.`;
    });

  const autopay = () =>
    run('autopay', async () => {
      await setUpAutopay(supabase, profile, selected, commitment);
      return `Autopay is on. ${formatRupees(selected)} will be collected every month.`;
    });

  const autopayOff = () =>
    run('autopay-off', async () => {
      await turnOffAutopay(supabase);
      return 'Autopay is off. Nothing more will be collected automatically.';
    });

  const save = () =>
    run('save', async () => {
      await saveMonthlyAmount(supabase, profile.id, selected);
      return `Saved. Your monthly contribution is now ${formatRupees(selected)}.`;
    });

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold text-kiranam-muted">Hi {firstName},</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-kiranam-ink sm:text-3xl">Your monthly contribution</h1>
      </div>

      {success && (
        <div role="status" className="rounded-2xl bg-kiranam-success-soft p-4">
          <p className="flex items-start gap-2 text-sm font-semibold text-kiranam-success">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            {success}
          </p>
          <a
            href={APP_LINK}
            className="mt-3 inline-flex h-11 items-center rounded-xl bg-kiranam-ink px-4 text-sm font-bold text-white"
          >
            Back to the app
          </a>
        </div>
      )}

      {/* Current status */}
      <section className="rounded-2xl bg-kiranam-surface p-5" aria-labelledby="status-title">
        <h2 id="status-title" className="text-sm font-semibold text-kiranam-muted">
          This month
        </h2>
        {saved ? (
          <>
            <p className="mt-1 text-3xl font-extrabold text-kiranam-ink">
              {formatRupees(saved)}
              <span className="text-base font-semibold text-kiranam-muted"> / month</span>
            </p>
            <p className="mt-2 text-sm text-kiranam-ink">
              {paid
                ? `Paid — thank you. Next due ${formatDueDate(commitment?.nextDueDate ?? null)}.`
                : autopayOn
                  ? `Autopay is on — next charge ${formatDueDate(commitment?.nextDueDate ?? null) || 'on your due date'}.`
                  : commitment?.nextDueDate
                    ? `Due ${formatDueDate(commitment.nextDueDate)}.`
                    : 'Due now.'}
            </p>
          </>
        ) : (
          <p className="mt-1 text-base text-kiranam-ink">You haven’t chosen a monthly amount yet.</p>
        )}
        {paused && (
          <p className="mt-3 rounded-xl bg-kiranam-warning-soft p-3 text-sm text-kiranam-ink">
            Your contributions are paused. You can still pay for this month here; to set up autopay again, resume your
            contributions in the app (Profile → Resume my contributions).
          </p>
        )}
        {autopayNeedsFix && (
          <p className="mt-3 rounded-xl bg-kiranam-warning-soft p-3 text-sm text-kiranam-ink">
            Your autopay mandate is {commitment?.mandateStatus}. Set it up again below to keep contributing automatically.
          </p>
        )}
      </section>

      {/* Amount */}
      <section className="rounded-2xl bg-kiranam-surface p-5" aria-labelledby="amount-title">
        <h2 id="amount-title" className="text-base font-bold text-kiranam-ink">
          {saved ? 'Change your monthly amount' : 'Choose your monthly amount'}
        </h2>
        <p className="mt-1 text-sm text-kiranam-muted">Every rupee goes to Health Care Foundation’s care for people in need.</p>
        <div className="mt-4">
          <AmountPicker
            presets={PRESETS}
            value={selected}
            onChange={setAmount}
            min={MIN_MONTHLY_AMOUNT}
            recommended={100}
            idPrefix="monthly"
          />
        </div>
        {amountError && amount !== null && (
          <p role="alert" className="mt-2 text-sm text-kiranam-danger">
            {amountError}
          </p>
        )}
      </section>

      {/* Actions */}
      <section className="space-y-3" aria-label="Pay">
        {error && (
          <p role="alert" className="rounded-xl bg-kiranam-danger-soft p-3 text-sm text-kiranam-danger">
            {error}
          </p>
        )}

        {paid && !confirmRepeat ? (
          <div className="rounded-2xl bg-kiranam-surface p-4 text-center">
            <p className="flex items-center justify-center gap-2 text-sm font-bold text-kiranam-success">
              <CheckCircle2 className="size-4" aria-hidden /> Thank you, paid for this month
            </p>
            <button
              onClick={() => setConfirmRepeat(true)}
              className="mt-2 h-11 text-sm font-semibold text-kiranam-muted underline"
            >
              Contribute again this month
            </button>
          </div>
        ) : !autopayOn || paid ? (
          <>
            {confirmRepeat && (
              <p className="rounded-xl bg-kiranam-warning-soft p-3 text-sm text-kiranam-ink">
                You’ve already paid for this month. Continue only if you’d like to give an extra {formatRupees(selected)}.
              </p>
            )}
            <button
              onClick={pay}
              disabled={!!busy || !!amountError}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-kiranam-primary text-base font-bold text-white transition-colors hover:bg-kiranam-primary-strong disabled:opacity-60"
            >
              {busy === 'pay' && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Pay {formatRupees(selected)} {confirmRepeat ? 'extra' : 'for this month'}
            </button>
          </>
        ) : null}

        {!paused && (
          <div className="rounded-2xl bg-kiranam-surface p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-kiranam-ink">
              <RefreshCcw className="size-4 text-kiranam-muted" aria-hidden />
              Autopay
            </p>
            {autopayOn ? (
              <>
                <p className="mt-1 text-sm text-kiranam-muted">
                  On — {formatRupees(saved ?? selected)} is collected automatically every month through UPI Autopay or your card.
                </p>
                {saved !== null && selected !== saved && (
                  <button
                    onClick={autopay}
                    disabled={!!busy || !!amountError}
                    className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-kiranam-ink text-sm font-bold text-white disabled:opacity-60"
                  >
                    {busy === 'autopay' && <Loader2 className="size-4 animate-spin" aria-hidden />}
                    Change autopay to {formatRupees(selected)} / month
                  </button>
                )}
                <button
                  onClick={autopayOff}
                  disabled={!!busy}
                  className="mt-2 h-11 w-full text-sm font-semibold text-kiranam-primary underline disabled:opacity-60"
                >
                  {busy === 'autopay-off' ? 'Turning off…' : 'Turn off autopay'}
                </button>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm text-kiranam-muted">
                  Approve once in your UPI app and {formatRupees(selected)} is collected every month — no reminders needed. You
                  can turn it off anytime, here or in the app.
                </p>
                <button
                  onClick={autopay}
                  disabled={!!busy || !!amountError}
                  className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-kiranam-ink text-sm font-bold text-kiranam-ink disabled:opacity-60"
                >
                  {busy === 'autopay' && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  Set up autopay for {formatRupees(selected)} / month
                </button>
              </>
            )}
          </div>
        )}

        {saved !== selected && !autopayOn && !amountError && (
          <button
            onClick={save}
            disabled={!!busy}
            className="h-11 w-full text-sm font-semibold text-kiranam-muted underline disabled:opacity-60"
          >
            {busy === 'save' ? 'Saving…' : `Just save ${formatRupees(selected)} as my monthly amount, pay later`}
          </button>
        )}
      </section>

      {payments.length > 0 && (
        <section className="rounded-2xl bg-kiranam-surface p-5" aria-labelledby="recent-title">
          <h2 id="recent-title" className="text-base font-bold text-kiranam-ink">
            Recent contributions
          </h2>
          <ul className="mt-3 divide-y divide-kiranam-border">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-kiranam-ink">{p.label}</span>
                  <span className="text-kiranam-muted">
                    {new Date(p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </span>
                <span className="font-bold text-kiranam-ink">{formatRupees(p.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-kiranam-muted">Receipts for every payment are in the app, under History.</p>
        </section>
      )}

      <p className="text-center text-sm text-kiranam-muted">
        Signed in as {profile.phone}.{' '}
        <button onClick={signOut} className="font-semibold text-kiranam-ink underline">
          Sign out
        </button>
      </p>
    </div>
  );
}

function Intro() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-kiranam-ink sm:text-3xl">Your monthly contribution</h1>
      <p className="mt-2 text-base text-kiranam-muted">
        Choose how much you’d like to give each month to Karunya Kiranam, pay for this month, or set up autopay.
      </p>
    </div>
  );
}
