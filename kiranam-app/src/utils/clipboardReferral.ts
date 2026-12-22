import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { extractReferralCodeFromText, stashPendingReferralCode } from '@/utils/referral';

const CLIPBOARD_CHECKED_KEY = 'kiranam.referralClipboardChecked';

// ANDROID ONLY. The app has no install-referrer integration, so a coordinator's
// invite reaches a fresh Android install through the clipboard: kiranam.online
// copies the invite link when the person taps "Get it on Google Play", and this
// reads it back exactly once per install. Never runs on iPhone (App Store
// review treats a silent clipboard read as suspicious); iPhone users type the
// code, which the website shows them.
export async function checkClipboardForReferralCode(): Promise<void> {
  const alreadyChecked = await AsyncStorage.getItem(CLIPBOARD_CHECKED_KEY);
  if (alreadyChecked) return;
  await AsyncStorage.setItem(CLIPBOARD_CHECKED_KEY, '1');
  try {
    const hasString = await Clipboard.hasStringAsync();
    if (!hasString) return;
    const code = extractReferralCodeFromText(await Clipboard.getStringAsync());
    if (code) await stashPendingReferralCode(code);
  } catch {
    // Best effort only; the person can still type the code at sign-up.
  }
}
