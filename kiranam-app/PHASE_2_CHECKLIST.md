# App phase 2 checklist

Work planned for the next app release (after 1.2.0 is approved on both stores).

## Done

- [x] WhatsApp updates switch moved off the Profile page: Profile → Messages → "WhatsApp news and events" opens the WhatsApp messages page, which holds the switch, with a confirm dialog before turning updates off (commit `ab6f486`, in the builds after iOS build 4 / Android version code 5).

## Android: shrink the app and get readable crash reports (Play Console warning)

Play Console warns on every upload: "There is no deobfuscation file associated with this App Bundle." It doesn't block publishing; it means release builds don't use R8 (code shrinking), so the app is larger than it needs to be, and if R8 were on, crash reports would be unreadable without the mapping file.

- [ ] Turn on R8 for release builds with the `expo-build-properties` config plugin (`android.enableMinifyInReleaseBuilds: true`, optionally `enableShrinkResourcesInReleaseBuilds: true`). A package.json change: do a full clean reinstall (remove node_modules and package-lock.json) before building, or EAS fails on `npm ci`.
- [ ] Add ProGuard keep rules where libraries need them, especially Razorpay (`react-native-razorpay` / `com.razorpay.**`); without them payments can crash in release only.
- [ ] Upload the mapping file (`android/app/build/outputs/mapping/release/mapping.txt`, available from the EAS build artifacts) to Play Console with each release: App bundle explorer → the version → Downloads → ReProguard/deobfuscation file.
- [ ] Test a full payment (one-off and autopay), sign-in, image upload and push notifications on a release build before submitting.

## Quick Pay: change the amount for this payment only

Goal: let people give a little more in a given month without changing their monthly contribution.

### Safeguard 1: the monthly amount must not change

- [ ] Stop a successful monthly payment from overwriting the monthly amount. Today `applySuccessfulPayment` in `src/context/AppContext.tsx` (around line 1165) upserts `commitments.monthly_amount` with the amount just paid, so paying ₹500 once would silently set the monthly amount to ₹500 and every later reminder would ask for ₹500.
- [ ] Change it so a payment only marks the month as paid and moves `next_due_date`. The monthly amount changes only when the person edits it (Profile → Monthly commitment → Update).
- [ ] Check the server side does not do the same: the `verify-razorpay-payment` and `create-razorpay-order` Edge Functions, and any database trigger on `contributions`.

### Safeguard 2: paying less than the monthly amount

- [ ] Allow any amount from ₹30 up (same minimum as the monthly amount). Decide before building whether to allow lowering at all; if not, set the minimum to the person's monthly amount.
- [ ] Any amount marks the month as paid, so nobody is chased for the difference.
- [ ] If the amount is below their monthly amount, show a gentle note: "This is less than your usual ₹100."

### Secure Payment page (`src/app/secure-payment.tsx`)

- [ ] Show the amount (e.g. "₹100") with a small **Change amount** link under it.
- [ ] Line under it: "Want to give a little more this month? Change the amount for this payment only. Your monthly contribution stays ₹100."
- [ ] **Change amount** opens an inline field with quick chips: **+₹50**, **+₹100**, **+₹250**.
- [ ] The Pay button updates to match, e.g. "Pay ₹200 Now".
- [ ] Applies only to the monthly Quick Pay (and "Pay again"). Campaign donations already let people choose the amount; leave them as they are.
- [ ] Autopay: people with healthy autopay don't see Quick Pay, so nothing changes for them. Confirm this still holds.

### Check before release

- [ ] Pay a different amount with a test account; confirm the receipt shows the amount paid and the monthly amount on Home and Profile is unchanged.
- [ ] Confirm the reminder cron (`kiranam-admin/src/lib/kiranam-notify/reminders.ts`) treats the month as paid and still uses the monthly amount for the next reminder.
- [ ] Confirm admin reports (Overview, contributor detail) show the actual amount paid.
- [ ] New iOS and Android builds; submit both.
