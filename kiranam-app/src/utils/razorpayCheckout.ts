// Android: Razorpay's native checkout. The iPhone app takes no payments, so
// Metro picks razorpayCheckout.ios.ts there instead and the Razorpay package
// never enters the iOS JavaScript bundle (the native module is already left
// out of the iOS build by react-native.config.js).
//
// Loaded lazily, only inside a payment flow: the package looks up its native
// module at import time, so it must not run at app start-up.
export type RazorpayCheckoutModule = { open: (options: Record<string, unknown>) => Promise<any> };

export function getRazorpayCheckout(): RazorpayCheckoutModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-razorpay').default;
}
