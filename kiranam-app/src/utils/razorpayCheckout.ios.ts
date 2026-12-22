// iPhone: the app takes no payments. Contributions are made on kiranam.online
// in Safari. Metro picks this file on iOS instead of razorpayCheckout.ts, so no
// payment code ships in the iOS binary (see the note there).
import type { CheckoutPrefill, VerifiedContribution } from './razorpayCheckout';

const ON_WEBSITE = 'Payments are made on our website.';

export async function startInAppPayment(_opts: {
  amount: number;
  label: string;
  campaignId?: string;
  prefill: CheckoutPrefill;
}): Promise<VerifiedContribution> {
  throw new Error(ON_WEBSITE);
}

export async function authorizeAutopay(_opts: {
  amount: number;
  prefill: CheckoutPrefill;
}): Promise<{ error: string | null }> {
  return { error: ON_WEBSITE };
}
