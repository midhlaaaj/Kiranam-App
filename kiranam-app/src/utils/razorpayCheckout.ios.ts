// iPhone: no in-app payments — contributions are made on kiranam.online in
// Safari. This stub keeps the Razorpay package out of the iOS bundle.
import type { RazorpayCheckoutModule } from './razorpayCheckout';

export function getRazorpayCheckout(): RazorpayCheckoutModule {
  return { open: () => Promise.reject(new Error('Payments are made on our website.')) };
}
