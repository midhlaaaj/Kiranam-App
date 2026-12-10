import { Linking, Platform } from 'react-native';
import { APP_LANDING_URL } from '@/utils/links';

/**
 * On iPhone the app collects no money (App Store Guideline 3.2.2(iv)): it shows
 * progress, history and reminders, and every payment — one-off, campaign
 * donation, setting the monthly amount, autopay setup — happens on
 * kiranam.online, opened in Safari. Android keeps the in-app Razorpay flow.
 *
 * Every payment entry point branches on this one flag, so the Android code
 * paths stay exactly as they were.
 */
export const PAYMENTS_ON_WEBSITE = Platform.OS === 'ios';

export const CONTRIBUTE_URL = `${APP_LANDING_URL}/contribute`;

export function campaignWebUrl(campaignId: string): string {
  return `${APP_LANDING_URL}/donate/${encodeURIComponent(campaignId)}`;
}

// ?from=app tells the website it was opened from here, so after a successful
// payment it brings the person straight back to the app (kiranamapp://).
// #donate opens a campaign page directly on its donate step.

/** Opens in Safari (not an in-app browser) so UPI app hand-off works. */
export function openContributePage(): void {
  Linking.openURL(`${CONTRIBUTE_URL}?from=app`).catch(() => {});
}

export function openCampaignWebPage(campaignId: string): void {
  Linking.openURL(`${campaignWebUrl(campaignId)}?from=app#donate`).catch(() => {});
}
