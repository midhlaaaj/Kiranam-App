// Android only: in-app payments through Razorpay's native checkout.
//
// The iPhone app takes no payments (they happen on kiranam.online), and none
// of this code may ship in the iOS binary: App Store Review treats payment
// code that's present but switched off as a hidden feature (Guideline 5.6).
// Metro resolves razorpayCheckout.ios.ts on iOS instead, so everything below
// (the Razorpay package, the order/subscription calls and their messages)
// stays out of the iOS bundle. The native module is already left out of the
// iOS build by react-native.config.js.
import { supabase } from '@/lib/supabase';
import { friendlyError, getEdgeFunctionErrorMessage } from '@/utils/errors';

export type CheckoutPrefill = { name?: string; email?: string; contact?: string };

/** A contribution row the server has verified and saved as 'success'. */
export type VerifiedContribution = { id: string; transaction_ref?: string | null; created_at: string };

const THEME = { color: '#EC2028' };

// Loaded lazily, only inside a payment flow: the package looks up its native
// module at import time, so it must not run at app start-up.
function razorpay(): { open: (options: Record<string, unknown>) => Promise<any> } {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-razorpay').default;
}

/** One-off payment: create an order server-side, open native checkout, then
 * have the server verify the signature and record the contribution. */
export async function startInAppPayment(opts: {
  amount: number;
  label: string;
  campaignId?: string;
  prefill: CheckoutPrefill;
}): Promise<VerifiedContribution> {
  const { amount, label, campaignId, prefill } = opts;
  const { data: orderData, error: orderError } = await supabase.functions.invoke('create-razorpay-order', {
    body: { amount, label, campaignId },
  });
  if (orderError || !orderData) throw orderError || new Error('Could not create payment order');

  const checkoutResult = await razorpay().open({
    key: orderData.keyId,
    amount: orderData.amount,
    currency: orderData.currency,
    order_id: orderData.orderId,
    name: 'Kiranam',
    description: label,
    prefill,
    theme: THEME,
  });

  const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-razorpay-payment', {
    body: {
      razorpay_order_id: checkoutResult.razorpay_order_id,
      razorpay_payment_id: checkoutResult.razorpay_payment_id,
      razorpay_signature: checkoutResult.razorpay_signature,
    },
  });
  if (verifyError || !verifyData?.record) throw verifyError || new Error('Payment verification failed');
  return verifyData.record as VerifiedContribution;
}

/** Recurring autopay via a Razorpay Subscription: the contributor authorizes a
 * UPI Autopay/card mandate once and Razorpay charges every cycle after that.
 * Same create → native checkout → verify shape as startInAppPayment, with a
 * subscription_id instead of an order_id. */
export async function authorizeAutopay(opts: {
  amount: number;
  prefill: CheckoutPrefill;
}): Promise<{ error: string | null }> {
  try {
    const { data: subData, error: subError } = await supabase.functions.invoke('create-razorpay-subscription', {
      body: { amount: opts.amount },
    });
    if (subError || !subData) {
      return { error: subError ? await getEdgeFunctionErrorMessage(subError) : 'Could not create subscription' };
    }

    const checkoutResult = await razorpay().open({
      key: subData.keyId,
      subscription_id: subData.subscriptionId,
      name: 'Kiranam',
      description: 'Monthly Autopay Authorization',
      prefill: opts.prefill,
      theme: THEME,
    });

    const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-razorpay-subscription', {
      body: {
        razorpay_subscription_id: checkoutResult.razorpay_subscription_id,
        razorpay_payment_id: checkoutResult.razorpay_payment_id,
        razorpay_signature: checkoutResult.razorpay_signature,
      },
    });
    if (verifyError || !verifyData?.record) {
      return { error: verifyError ? await getEdgeFunctionErrorMessage(verifyError) : 'Could not verify autopay' };
    }
    return { error: null };
  } catch (err) {
    // Razorpay's native SDK rejects the promise (rather than resolving with an
    // error field) on both a user-cancelled checkout and a real failure;
    // checkoutErrorMessage tells those apart.
    return { error: checkoutErrorMessage(err) };
  }
}

// react-native-razorpay rejects checkout with a plain object, not an Error
// instance — shape varies (flat `{ code, description }`, or a whole native
// failure payload one level deeper under `error`), and `description` is
// sometimes itself another JSON blob rather than human text. Never trust
// it blindly; only use a candidate that reads like real prose, and default
// to a safe generic message otherwise.
function checkoutErrorMessage(err: unknown): string {
  const e = err as Record<string, unknown> | null | undefined;
  const inner = e?.error && typeof e.error === 'object' ? (e.error as Record<string, unknown>) : e;
  const looksLikeProse = (value: unknown): value is string =>
    typeof value === 'string' && !!value.trim() && value.trim() !== 'undefined' && !value.trim().startsWith('{');

  for (const candidate of [inner?.description, inner?.reason, e?.description]) {
    if (looksLikeProse(candidate)) return friendlyError(candidate);
  }
  if (e?.code === 'PAYMENT_CANCELLED' || inner?.code === 'PAYMENT_CANCELLED') {
    return 'Autopay setup was cancelled.';
  }
  return 'The payment authorization could not be completed. Please try again or use a different payment method.';
}
