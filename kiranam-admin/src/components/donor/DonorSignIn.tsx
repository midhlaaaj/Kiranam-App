'use client';

import { useState } from 'react';
import { createClient } from '@/lib/whatsapp/supabase/client';
import { ANDROID_STORE_URL, IOS_STORE_URL } from '@/lib/store-links';

/** Sign in with the same phone number + WhatsApp code as the app. Existing
 * accounts only (shouldCreateUser: false): accounts are created in the app,
 * where people accept the terms and choose their message preferences. */
export function DonorSignIn({ intro }: { intro?: string }) {
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [countryCode, setCountryCode] = useState('+91');
  const [number, setNumber] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noAccount, setNoAccount] = useState(false);

  const e164 = `${countryCode.replace(/[^\d+]/g, '').replace(/^(?!\+)/, '+')}${number.replace(/\D/g, '')}`;

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNoAccount(false);
    const digits = number.replace(/\D/g, '');
    if (digits.length < 6) {
      setError('Enter your mobile number.');
      return;
    }
    setBusy(true);
    const { error: otpError } = await createClient().auth.signInWithOtp({
      phone: e164,
      options: { shouldCreateUser: false },
    });
    setBusy(false);
    if (otpError) {
      // Supabase answers a number with no account with "Signups not allowed for otp".
      if (/signup|not allowed|not found/i.test(otpError.message)) {
        setNoAccount(true);
      } else if (/rate|too many|seconds/i.test(otpError.message)) {
        setError('Please wait a minute before asking for another code.');
      } else {
        setError('We couldn’t send a code right now. Please try again.');
      }
      return;
    }
    setStep('code');
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (code.replace(/\D/g, '').length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setBusy(true);
    const { error: verifyError } = await createClient().auth.verifyOtp({
      phone: e164,
      token: code.replace(/\D/g, ''),
      type: 'sms',
    });
    setBusy(false);
    if (verifyError) {
      setError(/expired/i.test(verifyError.message) ? 'That code has expired. Ask for a new one.' : 'That code isn’t right. Check it and try again.');
    }
    // On success the page's auth listener takes over.
  }

  return (
    <div className="rounded-2xl bg-kiranam-surface p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold text-kiranam-ink">Sign in</h2>
      <p className="mt-1 text-sm text-kiranam-muted">
        {intro ?? 'Use the mobile number you registered with in the Karunya Kiranam app. We’ll send a code on WhatsApp.'}
      </p>

      {step === 'phone' ? (
        <form onSubmit={sendCode} className="mt-5 space-y-4" noValidate>
          <div>
            <label htmlFor="donor-phone" className="text-sm font-semibold text-kiranam-ink">
              Mobile number
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                aria-label="Country code"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                inputMode="tel"
                className="h-12 w-20 rounded-xl border border-kiranam-input-border bg-white px-3 text-base text-kiranam-ink"
              />
              <input
                id="donor-phone"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98765 43210"
                className="h-12 min-w-0 flex-1 rounded-xl border border-kiranam-input-border bg-white px-3 text-base text-kiranam-ink"
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-kiranam-danger">
              {error}
            </p>
          )}
          {noAccount && (
            <div role="alert" className="rounded-xl bg-kiranam-warning-soft p-3 text-sm text-kiranam-ink">
              <p className="font-semibold">No account with this number yet.</p>
              <p className="mt-1 text-kiranam-muted">
                Create your account in the Karunya Kiranam app first, then come back and sign in here.
              </p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-semibold">
                {IOS_STORE_URL && (
                  <a className="text-kiranam-primary underline" href={IOS_STORE_URL}>
                    App Store
                  </a>
                )}
                <a className="text-kiranam-primary underline" href={ANDROID_STORE_URL}>
                  Google Play
                </a>
              </p>
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="h-12 w-full rounded-xl bg-kiranam-primary text-base font-bold text-white transition-colors hover:bg-kiranam-primary-strong disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Send code on WhatsApp'}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="mt-5 space-y-4" noValidate>
          <div>
            <label htmlFor="donor-code" className="text-sm font-semibold text-kiranam-ink">
              6-digit code sent to {e164}
            </label>
            <input
              id="donor-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className="mt-1.5 h-12 w-full rounded-xl border border-kiranam-input-border bg-white px-3 text-center text-xl tracking-[0.4em] text-kiranam-ink"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-kiranam-danger">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="h-12 w-full rounded-xl bg-kiranam-primary text-base font-bold text-white transition-colors hover:bg-kiranam-primary-strong disabled:opacity-60"
          >
            {busy ? 'Checking…' : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('phone');
              setCode('');
              setError(null);
            }}
            className="h-11 w-full text-sm font-semibold text-kiranam-muted underline"
          >
            Use a different number
          </button>
        </form>
      )}
    </div>
  );
}
