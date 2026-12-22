// iPhone never reads the clipboard: iPhone users type the referral code, which
// the website shows them. Metro picks this file on iOS instead of
// clipboardReferral.ts, so the clipboard-reading code isn't in the iOS binary.
export async function checkClipboardForReferralCode(): Promise<void> {}
