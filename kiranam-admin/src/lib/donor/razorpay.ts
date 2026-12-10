'use client';

// Razorpay Standard Checkout for the web. Same options the Android app passes
// to react-native-razorpay; on a phone browser Razorpay hands UPI payments to
// the person's UPI app (GPay, PhonePe, Paytm…).

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

type RazorpayHandlerResponse = {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature: string;
};

type RazorpayInstance = {
  open: () => void;
  on: (event: 'payment.failed', cb: (resp: { error?: { description?: string; reason?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let loading: Promise<void> | null = null;

export function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Not in a browser'));
  if (window.Razorpay) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error('Could not load the payment page. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
  return loading;
}

export class CheckoutCancelled extends Error {
  constructor() {
    super('Payment was cancelled.');
    this.name = 'CheckoutCancelled';
  }
}

/** Opens Razorpay Checkout and resolves with the signed response, or rejects
 * with CheckoutCancelled (closed by the person) or an Error (payment failed). */
export async function openRazorpayCheckout(options: {
  key: string;
  orderId?: string;
  subscriptionId?: string;
  amountPaise?: number;
  currency?: string;
  description: string;
  prefill?: { name?: string; email?: string; contact?: string };
}): Promise<RazorpayHandlerResponse> {
  await loadRazorpayCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error('Could not load the payment page.');

  return new Promise<RazorpayHandlerResponse>((resolve, reject) => {
    let settled = false;
    // Razorpay keeps its sheet open after a failed attempt so the person can
    // try another method — remember the failure, report it only on close.
    let lastFailure: string | null = null;
    const rzp = new Razorpay({
      key: options.key,
      ...(options.orderId ? { order_id: options.orderId } : {}),
      ...(options.subscriptionId ? { subscription_id: options.subscriptionId } : {}),
      ...(options.amountPaise ? { amount: options.amountPaise } : {}),
      currency: options.currency ?? 'INR',
      name: 'Karunya Kiranam',
      description: options.description,
      prefill: options.prefill ?? {},
      theme: { color: '#EC2028' },
      handler: (resp: RazorpayHandlerResponse) => {
        settled = true;
        resolve(resp);
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(lastFailure ? new Error(lastFailure) : new CheckoutCancelled());
          }
        },
      },
    });
    rzp.on('payment.failed', (resp) => {
      lastFailure = resp.error?.description || 'The payment didn’t go through. No money was taken.';
    });
    rzp.open();
  });
}
