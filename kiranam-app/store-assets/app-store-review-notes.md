# App Store — Notes for Review (Karunya Kiranam 1.2.0)

Paste the text between the lines into App Store Connect → App Review Information → Notes.
Before pasting, fill in the contact phone `[FILL IN]` value and confirm both demo numbers are listed in
Supabase → Authentication → Phone → Test numbers with OTP 710099 (otherwise no code arrives).

---

Karunya Kiranam is the app of Health Care Foundation, a registered charitable society in Kerala, India (Reg. SRA No. 423/2010).

DEMO ACCOUNTS (fixed one-time code, no WhatsApp message is sent)
1. Contributor: phone +91 90000 00001, code 710099. On the first screen tap "Get Started", keep the country as India (+91), enter 90000 00001, tap Continue, then enter 710099.
2. Coordinator (approved): phone +91 90000 00002, code 710099. Same steps; this account opens on the coordinator dashboard.

CONTRIBUTIONS ARE MADE ON OUR WEBSITE (Guideline 3.2.2(iv))
The iOS app does not collect money and contains no payment SDK. Every contribution is made on our website, kiranam.online, opened in Safari:
• Profile → "Set monthly contribution" (or "Change monthly contribution") opens kiranam.online/contribute, where the person chooses their monthly amount, pays for the month or sets up autopay.
• Home → "Contribute on our website" opens the same page when this month's contribution is due.
• A campaign's "Donate on our website" button opens that campaign's page, kiranam.online/donate/<campaign id>.
The website opens already signed in to the same account through a one-time link (it expires after 60 seconds and works once), so there is no second sign-in; if that link can't be used, the website asks for the phone number and WhatsApp code instead. The amount is always chosen on the website, never in the app. The app shows campaign progress, contribution history, receipts, payment reminders and autopay status, and lets people turn autopay off (cancelling collects nothing). Payments made on the website appear in the app automatically.

WHAT EACH ROLE CAN DO
Contributor (bottom tabs):
• Home — monthly contribution status and due date, active campaigns, upcoming events, setup checklist.
• Campaigns — active and completed campaigns; each shows photos, description and progress (raised / goal / %).
• Events — upcoming and past events with details and photos.
• History — every contribution with a downloadable receipt.
• Profile — monthly contribution (opens the website), turn autopay off, pause/resume contributions, Messages (campaign & event updates on WhatsApp and as app notifications, both off unless turned on), edit photo/email, Help & Support, About, Terms, Privacy, Delete Account.
• Notifications (bell icon) — receipts, reminders, updates.
Coordinator (approved coordinators only — demo account 2):
• Dashboard — their own monthly contribution plus a summary of the contributors they look after and their referral code to invite people.
• Contributors — the contributors assigned to them, each person's monthly status, and a WhatsApp link to contact them.
• Referrals — people who joined with their code and monthly totals.
• Record offline contribution (open a contributor → "Record Contribution") — bookkeeping only: it records money a contributor handed to the foundation directly (cash or bank transfer outside the app). No money moves through the app.
Anyone can apply to become a coordinator from Profile; applications are reviewed by the foundation.

OTHER BEHAVIOUR YOU MAY SEE
• Update required screen — if our server's minimum supported version is newer than the installed one, the app asks the person to update. On iPhone its button always opens this app's App Store page (https://apps.apple.com/app/id6837139621); the link is fixed in the app, not set by the server.
• Invite links — kiranamapp://join?ref=CODE opens the app and pre-fills a coordinator's referral code at sign-up. The web link kiranam.online/join?ref=CODE, opened in Safari, hands off to the same app link (Safari asks to open the app), or sends the person to the App Store if the app isn't installed.
• Sign-up asks for agreement to the Terms and Privacy Policy and to transactional WhatsApp messages (login codes, receipts, payment reminders) with a required checkbox. Campaign and event updates (WhatsApp and push) are a separate, optional, unticked checkbox, and can be turned off in Profile → Messages with one tap.

DIFFERENCES BY PLATFORM OR REGION
• UPI payment options on the website are available only for Indian bank accounts; cards work from anywhere.
• The Android app takes payments in the app; the iOS app does not (see above).
• Android only: on first launch the app reads a referral link from the clipboard once. This never runs on iPhone; iPhone users type the code.

We're happy to provide a screen recording or join a call. Contact: support@kiranam.online, [FILL IN phone].

---

## Checklist before submitting (from the resubmission plan)

- [ ] kiranam.online/contribute and /donate/<id> are live (deploy kiranam-admin) and work from an iPhone in Safari
- [ ] Both demo numbers are Supabase test numbers; the coordinator one is an approved coordinator with some contributors
- [ ] Contributor demo account has realistic history (a monthly amount and a few receipts)
- [ ] Fresh install on an iPhone with region set to US: both logins work
- [ ] No screen in the iOS app starts a payment; /choose-amount and /secure-payment redirect away
- [ ] The iOS build contains no Razorpay (check the build's Podfile.lock / binary for "razorpay")
- [ ] Screenshots retaken from the iOS build (no splash/login, no in-app payment buttons)
- [ ] App Store Connect privacy answers re-checked now that the iOS app takes no payments
- [ ] Freeze app_config and server feature changes while in review
