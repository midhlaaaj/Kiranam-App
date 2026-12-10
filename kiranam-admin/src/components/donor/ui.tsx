import Link from 'next/link';
import Image from 'next/image';
import { Inter } from 'next/font/google';
import { ArrowLeft, Loader2 } from 'lucide-react';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

// Building blocks for the public donor pages (kiranam.online/contribute and
// /donate). They copy kiranam-app's own components value for value — Inter,
// the #EEF0F1 screen, 56px pill buttons with the red glow, #F9F8F6 chips,
// 26px white cards — so going from the iPhone app to Safari feels like the
// same app. Source of each value: kiranam-app/src/components/Button.tsx,
// Card.tsx, Input.tsx and the login / otp / choose-amount / campaign screens.

export const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], display: 'swap' });

export const APP_GRADIENT = 'linear-gradient(155deg, #FF3B3B 0%, #EC2028 30%, #7A0D12 65%, #3D0709 100%)';

type Variant = 'primary' | 'dark' | 'outline' | 'secondary' | 'glass';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-[#EC2028] text-white shadow-[0_8px_15px_rgba(236,32,40,0.25)] hover:bg-[#DD1A22]',
  dark: 'bg-[#0C0C0D] text-white',
  outline: 'border-[1.5px] border-[#E4E1DC] bg-transparent text-[#0C0C0D] hover:bg-white/60',
  secondary: 'bg-[#F9F8F6] text-[#0C0C0D]',
  // On the red commitment card, like the app's "paid" pill.
  glass: 'bg-white/[0.12] text-white',
};

export function appButtonClass(variant: Variant = 'primary', className = '') {
  return `flex h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-base font-bold transition-[transform,background-color,opacity] active:scale-[0.98] ${VARIANT[variant]} ${className}`;
}

export function AppButton({
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  // Like the app: a disabled (invalid) button greys out; a loading one keeps
  // its colour and shows a spinner.
  const greyed = disabled && !loading;
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={
        greyed
          ? `flex h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-base font-bold bg-[#F1EEEA] text-[#C7C3BD] ${className}`
          : appButtonClass(variant, className)
      }
    >
      {loading ? <Loader2 className="size-5 animate-spin" aria-label="Working" /> : children}
    </button>
  );
}

export function AppLinkButton({
  variant = 'primary',
  className = '',
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant }) {
  return <a {...rest} className={appButtonClass(variant, className)} />;
}

/** 44×44 round back button (#F9F8F6), as on the app's pushed screens. */
export function BackButton({ href, onClick, label = 'Back', elevated = false }: { href?: string; onClick?: () => void; label?: string; elevated?: boolean }) {
  const cls = `flex size-11 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 ${
    elevated ? 'bg-white shadow-[0_2px_5px_rgba(0,0,0,0.1)]' : 'bg-[#F9F8F6]'
  }`;
  const icon = <ArrowLeft className="size-5 text-[#0C0C0D]" aria-hidden />;
  return href ? (
    <Link href={href} className={cls} aria-label={label}>
      {icon}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} aria-label={label}>
      {icon}
    </button>
  );
}

/** Small brand mark for the top of a screen — the only thing the app doesn't
 * need, but someone landing in Safari should see whose page this is. */
export function BrandMark() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Karunya Kiranam home">
      <Image src="/kiranam-icon.png" alt="" width={32} height={32} className="size-8 rounded-[10px]" />
      <span className="text-[15px] font-bold tracking-[-0.2px] text-[#0C0C0D]">Karunya Kiranam</span>
    </Link>
  );
}

export function ScreenTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h1 className={`whitespace-pre-line text-[25px] font-bold leading-[33px] tracking-[-0.6px] text-[#0C0C0D] ${className}`}>{children}</h1>;
}

export function Subtitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`text-sm leading-5 text-[#7A756E] ${className}`}>{children}</p>;
}

export function SectionLabel({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <h2 id={id} className={`text-xs font-semibold uppercase tracking-[0.4px] text-[#7A756E] ${className}`}>
      {children}
    </h2>
  );
}

export function AppCard({ children, className = '', ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section {...rest} className={`rounded-[26px] bg-white p-4 shadow-[0_4px_10px_rgba(0,0,0,0.04)] ${className}`}>
      {children}
    </section>
  );
}

/** The amber "Only ₹X left" pill from the app's amount screen. */
export function HintPill({ children }: { children: ReactNode }) {
  return <p className="self-start rounded-[10px] bg-[#FBF3E7] px-3 py-2 text-[12.5px] font-semibold text-[#B0752E]">{children}</p>;
}

export function ErrorText({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p role="alert" className={`text-[12.5px] leading-[18px] text-[#BA1A1A] ${className}`}>
      {children}
    </p>
  );
}

export function ProgressBar({ pct, thin = false, label }: { pct: number; thin?: boolean; label?: string }) {
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-[#F1EEEA] ${thin ? 'h-[7px]' : 'h-2'}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label ?? `${pct}% funded`}
    >
      <div className="h-full rounded-full bg-[#EC2028]" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <div className={`flex justify-center py-16 ${className}`} role="status" aria-label="Loading">
      <Loader2 className="size-6 animate-spin text-[#EC2028]" />
    </div>
  );
}
