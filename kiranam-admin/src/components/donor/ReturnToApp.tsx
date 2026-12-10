'use client';

import { useEffect, useState } from 'react';
import { AppLinkButton } from './ui';

const KEY = 'kiranam-from-app';

/** True when the page was opened by the Kiranam app's "… on our website"
 * buttons (they add ?from=app). Remembered for the tab, so a reload or the
 * sign-in step doesn't lose it. */
export function openedFromApp(): boolean {
  if (typeof window === 'undefined') return false;
  const fromUrl = new URLSearchParams(window.location.search).get('from') === 'app';
  try {
    if (fromUrl) sessionStorage.setItem(KEY, '1');
    return fromUrl || sessionStorage.getItem(KEY) === '1';
  } catch {
    return fromUrl;
  }
}

/** "Back to the app" after a successful payment. When the page was opened
 * from the app, it also goes back on its own after a moment (Safari asks
 * "Open in Kiranam?" the first time). Opened any other way — a shared link,
 * a computer — it only shows the button, so nobody gets a broken app link. */
export function ReturnToApp({ href, variant = 'primary', className = '' }: { href: string; variant?: 'primary' | 'dark'; className?: string }) {
  const [auto] = useState(openedFromApp);

  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => {
      window.location.href = href;
    }, 1800);
    return () => clearTimeout(t);
  }, [auto, href]);

  return (
    <div className={className}>
      <AppLinkButton href={href} variant={variant}>
        Back to the app
      </AppLinkButton>
      {auto && (
        <p className="mt-2.5 text-center text-[12.5px] text-[#7A756E]" role="status">
          Taking you back to the app…
        </p>
      )}
    </div>
  );
}
