'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Pencil } from 'lucide-react';
import { createClient } from '@/lib/whatsapp/supabase/client';
import { ANDROID_STORE_URL, IOS_STORE_URL } from '@/lib/store-links';
import { friendlyError } from '@/lib/donor/errors';
import { AppButton, BackButton, ErrorText, ScreenTitle, Subtitle } from './ui';

// Countries most Kiranam supporters sign up from; "Other" takes any code.
const COUNTRIES = [
  { code: '91', flag: '🇮🇳', name: 'India' },
  { code: '971', flag: '🇦🇪', name: 'United Arab Emirates' },
  { code: '966', flag: '🇸🇦', name: 'Saudi Arabia' },
  { code: '974', flag: '🇶🇦', name: 'Qatar' },
  { code: '965', flag: '🇰🇼', name: 'Kuwait' },
  { code: '968', flag: '🇴🇲', name: 'Oman' },
  { code: '973', flag: '🇧🇭', name: 'Bahrain' },
  { code: '1', flag: '🇺🇸', name: 'United States / Canada' },
  { code: '44', flag: '🇬🇧', name: 'United Kingdom' },
  { code: '61', flag: '🇦🇺', name: 'Australia' },
  { code: '65', flag: '🇸🇬', name: 'Singapore' },
  { code: '60', flag: '🇲🇾', name: 'Malaysia' },
] as const;

const RESEND_SECONDS = 30;

/** Sign in with the same phone number + WhatsApp code as the app — laid out
 * like the app's login and code screens. Existing accounts only
 * (shouldCreateUser: false): accounts are created in the app, where people
 * accept the terms and choose their message preferences. */
export function DonorSignIn({ intro, onBack }: { intro?: string; onBack?: () => void }) {
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [country, setCountry] = useState<string>('91');
  const [otherCode, setOtherCode] = useState('');
  const [number, setNumber] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noAccount, setNoAccount] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  const dial = country === 'other' ? otherCode.replace(/\D/g, '') : country;
  const digits = number.replace(/\D/g, '');
  const e164 = `+${dial}${digits}`;
  const selectedCountry = COUNTRIES.find((c) => c.code === country);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setNoAccount(false);
    if (!dial) {
      setError('Enter your country code.');
      return;
    }
    if (digits.length < 6) {
      setError('Enter your phone number.');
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
        setError(friendlyError(otpError.message));
      }
      return;
    }
    setCode('');
    setResendIn(RESEND_SECONDS);
    setStep('code');
  }

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    const token = code.replace(/\D/g, '');
    if (token.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setBusy(true);
    const { error: verifyError } = await createClient().auth.verifyOtp({ phone: e164, token, type: 'sms' });
    setBusy(false);
    if (verifyError) {
      // A wrong or expired code ("Token has expired or is invalid") gets the
      // "isn't right or has expired" message; a dropped connection says so.
      setError(friendlyError(verifyError.message));
    }
    // On success the page's auth listener takes over.
  }

  function changeNumber() {
    setStep('phone');
    setCode('');
    setError(null);
  }

  if (step === 'code') {
    const cells = Array.from({ length: 6 }, (_, i) => code[i] ?? '');
    const activeIndex = Math.min(code.length, 5);
    return (
      <form onSubmit={verify} noValidate className="flex flex-1 flex-col px-6 pb-6 pt-4">
        <BackButton onClick={changeNumber} label="Change number" />
        <ScreenTitle className="mt-6">Enter the code sent to</ScreenTitle>
        <button
          type="button"
          onClick={changeNumber}
          className="mt-3 flex h-11 items-center gap-2.5 self-start rounded-[22px] bg-[#F9F8F6] pl-4 pr-2 transition-transform active:scale-[0.98]"
          aria-label={`Change number ${e164}`}
        >
          <span className="text-[15.5px] font-bold tracking-[-0.2px]">
            +{dial} {digits}
          </span>
          <span className="flex size-7 items-center justify-center rounded-full bg-white">
            <Pencil className="size-3.5 text-[#0C0C0D]" aria-hidden />
          </span>
        </button>
        <Subtitle className="mt-4">A 6-digit code was sent via WhatsApp. It’s valid for 10 minutes.</Subtitle>

        {/* One real input (so iOS can autofill the code) drawn as six boxes. */}
        <label htmlFor="donor-code" className="sr-only">
          6-digit code
        </label>
        <div className="relative mt-8" onClick={() => codeRef.current?.focus()}>
          <div className="flex justify-between gap-2" aria-hidden>
            {cells.map((d, i) => (
              <div
                key={i}
                className={`flex h-[58px] w-[47px] items-center justify-center rounded-[14px] border-b-[3px] bg-[#F9F8F6] text-[23px] font-bold transition-colors ${
                  d ? 'border-[#EC2028]' : i === activeIndex ? 'border-[#0C0C0D]/40' : 'border-[#E4E1DC]'
                }`}
              >
                {d}
              </div>
            ))}
          </div>
          <input
            ref={codeRef}
            id="donor-code"
            value={code}
            onChange={(e) => {
              setError(null);
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            className="absolute inset-0 h-full w-full cursor-pointer bg-transparent text-transparent caret-transparent opacity-0"
          />
        </div>

        <div className="mt-6">
          {resendIn > 0 ? (
            <p className="text-sm text-[#B0ADA8]">Resend code in 0:{String(resendIn).padStart(2, '0')}</p>
          ) : (
            <button type="button" onClick={() => sendCode()} disabled={busy} className="text-sm font-bold text-[#EC2028]">
              Resend code
            </button>
          )}
        </div>
        {error && <ErrorText className="mt-3">{error}</ErrorText>}

        <div className="mt-auto pt-10">
          <AppButton type="submit" loading={busy} disabled={code.length !== 6}>
            Verify
          </AppButton>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={sendCode} noValidate className="flex flex-1 flex-col px-6 pb-6 pt-4">
      {onBack && <BackButton onClick={onBack} />}
      <h1 className={`${onBack ? 'mt-8' : 'mt-2'} text-[34px] font-bold leading-[48px] tracking-[-0.8px]`}>
        Let’s get you
        <br />
        <span className="text-[40px] text-[#EC2028]">contributing</span>
      </h1>
      <p className="mt-2.5 text-[15px] leading-[22px] text-[#7A756E]">
        {intro ?? 'Sign in with the phone number you use in the Karunya Kiranam app. We’ll send a code on WhatsApp.'}
      </p>

      <label htmlFor="donor-phone" className="mt-8 text-xs font-semibold uppercase tracking-[0.5px] text-[#7A756E]">
        Phone Number
      </label>
      <div className="mt-2.5 flex items-start gap-2">
        <div className="relative flex h-14 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[#E4E1DC] bg-white px-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)] focus-within:border-[#EC2028]">
          <span className="text-[15px] font-bold" aria-hidden>
            {selectedCountry ? `${selectedCountry.flag} +${selectedCountry.code}` : '+'}
          </span>
          <ChevronDown className="size-3.5 text-[#7A756E]" aria-hidden />
          <select
            aria-label="Country code"
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setError(null);
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name} (+{c.code})
              </option>
            ))}
            <option value="other">Other country</option>
          </select>
        </div>
        {country === 'other' && (
          <input
            aria-label="Country code"
            value={otherCode}
            onChange={(e) => setOtherCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            placeholder="Code"
            className="h-14 w-20 shrink-0 rounded-full border-[1.5px] border-transparent bg-white px-4 text-base font-bold shadow-[0_1px_3px_rgba(0,0,0,0.05)] outline-none placeholder:font-normal placeholder:text-[#B0ADA8] focus:border-[#EC2028]"
          />
        )}
        <input
          id="donor-phone"
          value={number}
          onChange={(e) => {
            setError(null);
            setNoAccount(false);
            setNumber(e.target.value.replace(/\D/g, '').slice(0, 15));
          }}
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="Phone number"
          aria-invalid={!!error || undefined}
          className={`h-14 min-w-0 flex-1 rounded-full border-[1.5px] bg-white px-5 text-base font-bold shadow-[0_1px_3px_rgba(0,0,0,0.05)] outline-none placeholder:font-normal placeholder:text-[#B0ADA8] focus:border-[#EC2028] ${
            error ? 'border-[#BA1A1A]' : 'border-transparent'
          }`}
        />
      </div>
      {error && <ErrorText className="ml-3 mt-1.5">{error}</ErrorText>}

      {noAccount && (
        <div role="alert" className="mt-5 rounded-[20px] bg-white p-4 shadow-[0_4px_10px_rgba(0,0,0,0.04)]">
          <p className="text-[15px] font-bold">No account with this number yet</p>
          <p className="mt-1 text-sm leading-5 text-[#7A756E]">
            Create your account in the Karunya Kiranam app first, then come back and sign in here.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {IOS_STORE_URL && (
              <a href={IOS_STORE_URL} className="rounded-full bg-[#0C0C0D] px-4 py-2.5 text-sm font-bold text-white">
                App Store
              </a>
            )}
            <a href={ANDROID_STORE_URL} className="rounded-full bg-[#0C0C0D] px-4 py-2.5 text-sm font-bold text-white">
              Google Play
            </a>
          </div>
        </div>
      )}

      <div className="mt-auto pt-10">
        <AppButton type="submit" loading={busy}>
          Continue
        </AppButton>
        <p className="mt-6 text-center text-[11.5px] leading-[18px] text-[#B0ADA8]">
          By continuing, you agree to Kiranam’s{' '}
          <Link href="/legal/terms" className="underline">
            Terms
          </Link>{' '}
          &amp;{' '}
          <Link href="/legal/privacy" className="underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </form>
  );
}
