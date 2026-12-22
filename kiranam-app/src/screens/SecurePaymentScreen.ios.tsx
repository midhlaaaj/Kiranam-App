import { Redirect } from 'expo-router';

// iPhone takes no payments in the app (they happen on kiranam.online), so this
// screen has no iOS version: an old push or deep link lands on Home instead.
// Keeping the real screen in SecurePaymentScreen.tsx, which only Android resolves, keeps the
// payment UI out of the iOS binary.
export default function SecurePaymentScreen() {
  return <Redirect href="/" />;
}
