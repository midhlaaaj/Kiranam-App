import { Linking } from 'react-native';
import { APP_LANDING_URL } from '@/utils/links';
import { supabase } from '@/lib/supabase';

/**
 * On iPhone the app collects no money (App Store Guideline 3.2.2(iv)): it shows
 * progress, history and reminders, and every payment — one-off, campaign
 * donation, setting the monthly amount, autopay setup — happens on
 * kiranam.online, opened in Safari. Android keeps the in-app Razorpay flow.
 *
 * The Android payment code must not ship in the iOS binary at all: App Store
 * Review treats payment code that is present but switched off as a hidden
 * feature (Guideline 5.6). So:
 * - the payment screens and the Razorpay calls live in platform files
 *   (screens/*Screen.ios.tsx, utils/razorpayCheckout.ios.ts), and
 * - screens that branch on iPhone vs Android define their own
 *   `const PAYMENTS_ON_WEBSITE = process.env.EXPO_OS === 'ios'`. Expo fixes
 *   that at build time and the minifier drops the Android branch. An
 *   imported constant would not be removed, so don't export one from here.
 */

export const CONTRIBUTE_URL = `${APP_LANDING_URL}/contribute`;

export function campaignWebUrl(campaignId: string): string {
  return `${APP_LANDING_URL}/donate/${encodeURIComponent(campaignId)}`;
}

// ?from=app tells the website it was opened from here, so after a successful
// payment it brings the person straight back to the app (kiranamapp://).
// Campaign pages open on the campaign details; the person taps Donate Now.
//
// #k=<code> is a one-time sign-in code (lasts 60 seconds, works once) so the
// page opens already signed in as this person — no second sign-in on the
// website. It's made by the website's server from this app's own session
// (kiranam-admin /api/donor/handoff). It sits after the "#", which browsers
// never send to any server, and the page removes it from the address bar as
// soon as it loads. If it can't be made (offline, slow), the page simply
// opens without it and asks the person to sign in as before.

const HANDOFF_TIMEOUT_MS = 4000;
let opening = false;

async function oneTimeSignInCode(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    let session = data.session;
    // The website uses this session for the payment, so make sure it has
    // plenty of life left (access tokens last an hour).
    if (session && (session.expires_at ?? 0) * 1000 - Date.now() < 15 * 60_000) {
      session = (await supabase.auth.refreshSession()).data.session;
    }
    if (!session) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HANDOFF_TIMEOUT_MS);
    try {
      const res = await fetch(`${APP_LANDING_URL}/api/donor/handoff`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const { code } = (await res.json()) as { code?: string };
      return typeof code === 'string' && code ? code : null;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

async function openOnWebsite(url: string, fragment: string[]): Promise<void> {
  if (opening) return; // a second tap while the first is still opening
  opening = true;
  try {
    const code = await oneTimeSignInCode();
    const parts = code ? [...fragment, `k=${encodeURIComponent(code)}`] : fragment;
    // Opens in Safari (not an in-app browser) so UPI app hand-off works.
    await Linking.openURL(parts.length ? `${url}#${parts.join('&')}` : url).catch(() => {});
  } finally {
    opening = false;
  }
}

export function openContributePage(): void {
  void openOnWebsite(`${CONTRIBUTE_URL}?from=app`, []);
}

export function openCampaignWebPage(campaignId: string): void {
  void openOnWebsite(`${campaignWebUrl(campaignId)}?from=app`, []);
}
