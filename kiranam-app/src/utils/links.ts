import { Platform } from 'react-native';

// Every share (campaigns, events, a coordinator's referral) points at the
// kiranam.online landing page, which has the store buttons. Change the link
// or the wording here and every share picks it up.
export const APP_LANDING_URL = 'https://kiranam.online';

// The landing page carries ?ref= through the install on Android (the store
// button copies the link; the app reads it once on first launch). On iPhone the
// page shows the code and the person types it on the sign-up screen.
export function referralLink(code: string): string {
  return `${APP_LANDING_URL}/?ref=${encodeURIComponent(code)}`;
}

export function campaignShareMessage(title: string): string {
  return `Support "${title}" with Karunya Kiranam, a Health Care Foundation initiative. Download the app and start contributing to Karunya Kiranam: ${APP_LANDING_URL}`;
}

export function eventShareMessage(title: string): string {
  return `You're invited to "${title}", a Karunya Kiranam event. Download the app to see the details and start contributing to Karunya Kiranam: ${APP_LANDING_URL}`;
}

export function referralShareMessage(code: string): string {
  return (
    `Join me on Karunya Kiranam, a Health Care Foundation initiative that brings care and support to people in need. ` +
    `Download the app and start contributing to Karunya Kiranam: ${referralLink(code)}\n\n` +
    `When you sign up, tap "Have a referral code?" and enter ${code}.`
  );
}

/** Notifications sent before the Volunteer → Coordinator rename link to the
 * old screen names (e.g. "/(volunteer-tabs)/dashboard"); map them onto the
 * renamed routes so tapping an old push still opens the right screen. */
export function upgradeLegacyDeepLink(link: string): string {
  const upgraded = link.replace(/volunteer/g, 'coordinator');
  // iPhone takes no payments: reminder pushes link to the amount/payment
  // screens, which don't exist on iOS. Open the home screen instead (index
  // routes contributors and coordinators to their own home).
  if (Platform.OS === 'ios' && /^\/(choose-amount|secure-payment)(\?|$)/.test(upgraded)) return '/';
  return upgraded;
}
