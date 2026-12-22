# Karunya Kiranam — App Store submission pack, iOS 1.2.0

Everything needed to publish iOS 1.2.0 (App Store Connect app ID 6837139621, bundle `com.kiranam.app`).
Work through Part A in order; Parts B–F are the texts to paste.

---

## Part A — Step-by-step checklist

### 1. Build
- [ ] Use **build 8 or later**. Build 7 (in TestFlight now) works, but its Home card shows a stray "·" when a person has no due date yet. That is fixed in the code and goes out in the next build. The screenshots already show the fixed text.
- [ ] Install the build from TestFlight and run the full test in Part F once, with both demo accounts.

### 2. Demo accounts (Apple signs in with these)
- [ ] Supabase → Authentication → Phone → Test numbers lists **919000000001** and **919000000002**, both with OTP **710099**.
- [ ] 9000000001 is a contributor with a monthly amount and a few past contributions, so History and receipts aren't empty.
- [ ] 9000000002 is an **approved** coordinator with some assigned contributors and referrals.
- [ ] Nothing in `app_config` (for example `min_app_version`) will block 1.2.0 while it's in review. Freeze server changes until it's approved.

### 3. Website (where iOS payments happen)
- [ ] On an iPhone in Safari, kiranam.online/contribute and kiranam.online/donate/&lt;id&gt; load, sign in, and open Razorpay.
- [ ] The Razorpay dashboard lists **kiranam.online** as the business website.

### 4. App Store Connect → the 1.2.0 version page
- [ ] **Screenshots → iPhone 6.9" display:** upload the five `ios/1.2.0/0X-*-1320x2868.png` files in order (01 → 05).
- [ ] **iPhone 6.5" display:** upload `*-1284x2778.png` only if Connect asks for this size. It normally scales the 6.9" set.
- [ ] Remove every older screenshot. The old Home one shows a "Quick Pay" button, which no longer exists on iPhone.
- [ ] Promotional text, Description, Keywords, Support URL and Marketing URL from **Part B**.
- [ ] What's New from **Part B** (only shown if an earlier version is already on the App Store).
- [ ] Select **build 8** under "Build".
- [ ] **App Review Information:** sign-in required **ON**. User name `9000000001`, password `710099`.
- [ ] **Notes:** paste **Part C**. It's under Apple's 4,000-character limit.
- [ ] **Contact information:** name, email and phone. A real phone number is required.
- [ ] **Attachments (required — Part C says they're attached):** a 60–90 second screen recording of Part F on a physical iPhone with build 9 (sign-in, Home, contribute on the website and return, receipts, Profile, Delete Account on a throwaway number, not a demo account), and `app-store-1.2.0-reviewer-guide.pdf` regenerated from the current Part D.
- [ ] Version release: "Manually release this version" is the safest choice.

### 5. App Store Connect → app-level pages
- [ ] **App Privacy:** answers in **Part E**. Re-save them even if nothing changed.
- [ ] **Pricing and Availability:** Free. Turn **off** "Make this app available on Mac" (Apple Silicon) and on Apple Vision Pro. The app is iPhone-only.
- [ ] **Age rating:** 4+ (no objectionable content, no user-to-user chat, no gambling).
- [ ] **Category:** Lifestyle.
- [ ] **App Information → Content Rights:** "Does not contain, show or access third-party content."
- [ ] **Encryption:** already answered in the build (`ITSAppUsesNonExemptEncryption = false`).

### 6. Submit
- [ ] Add for Review → Submit. Then reply within a day to any message in Resolution Center.

### 7. After approval
- [ ] Set `IOS_STORE_URL` on the website (kiranam-admin env) to `https://apps.apple.com/app/id6837139621` so "Get the app" links work.
- [ ] Release the version if you chose manual release.

---

## Part B — Store listing text

**Name (30):** Karunya Kiranam
**Subtitle (30):** Monthly giving & campaigns
**Promotional text (170):**
Follow Karunya Kiranam campaigns, keep track of your monthly contribution, join events and keep every receipt in one place. Contributions are made on kiranam.online.

**Keywords (100):**
donate,charity,giving,donation,kerala,campaigns,receipts,volunteer,foundation,monthly,events,80G

**Support URL:** https://kiranam.online
**Marketing URL:** https://kiranam.online
**Privacy Policy URL:** https://kiranam.online/legal/privacy
**Account deletion page (if asked):** https://kiranam.online/legal/data-deletion

**Description (4000):**

```
Karunya Kiranam is the giving app of Health Care Foundation, a registered charitable society in Kerala, India (Reg. SRA No. 423/2010).

Follow the foundation's campaigns, keep track of your monthly contribution, join events and keep a clear record of everything you have given — all in one place.

WHAT YOU CAN DO
• See your monthly contribution, whether this month is done, and get a reminder when it's due
• Follow every campaign's goal, photos and progress
• See upcoming and past events with dates and places
• Keep a full history of your contributions and download a receipt for each one
• Choose whether to get campaign and event updates on WhatsApp or as notifications — they're off unless you turn them on
• Pause your contributions, or turn off autopay, any time from Profile
• Apply to become a coordinator and look after contributors in your community

CONTRIBUTIONS ARE MADE ON OUR WEBSITE
The app itself does not take payments. When you want to choose or change your monthly amount, pay for the month, set up autopay or donate to a campaign, the app opens our website, kiranam.online, in Safari — already signed in to your account. Payments there are handled by Razorpay; we never see or store your card or UPI details. After paying you're brought straight back to the app, and the payment appears in your history automatically.

FOR COORDINATORS
Approved coordinators get their own dashboard: the contributors they look after and their monthly status, a personal referral code to invite new contributors, and a record of everyone who joined with it.

SIMPLE AND SAFE
• Sign in with your phone number — we send a one-time code on WhatsApp. Numbers from India and other countries are supported.
• No passwords to remember.
• Delete your account and its data any time from Profile → Delete Account.

Health Care Foundation is approved under Section 80G of the Income Tax Act, 1961, so contributions may be eligible for a tax deduction, subject to the conditions of the Act.

Questions? support@kiranam.online
```

**What's New in 1.2.0:**

```
• Contributions now happen on our website, kiranam.online. It opens already signed in, and brings you back to the app when you're done.
• Sign in with mobile numbers from outside India.
• The WhatsApp code now fills in with one tap.
• Clearer, friendlier messages when something goes wrong, like a lost connection.
• Faster profile photo uploads and many small fixes.
```

**Screenshot captions** (already drawn on the images in `ios/1.2.0/`):

| # | File | Eyebrow | Headline | Subtext |
|---|---|---|---|---|
| 1 | 01-home | Monthly giving | Your giving, at a glance | See what's due and contribute on our website. |
| 2 | 02-campaigns | Campaigns | Follow the causes you care about | See every campaign's goal and progress. |
| 3 | 03-contributions | Receipts | Every contribution, on record | A clear history of what you have given. |
| 4 | 04-events | Events | Be part of every gathering | Meetings and events, with dates and places. |
| 5 | 05-profile | Your account | You stay in control | Your details and choices, all in one place. |

The name shown is "User" and the phone number is +919100000000. No real person's details appear.

---

## Part C — Notes for Review (paste into App Review Information → Notes)

```
Karunya Kiranam is the member app of Health Care Foundation, a registered non-profit in Kozhikode, Kerala, India (Reg. SRA No. 423/2010; approved under Section 80G of the Income Tax Act, approval no. AAATH8790C28KC02). The foundation is the developer of this app. Donations go only to this charity.

WHAT CHANGED IN THIS BUILD (our response to Guideline 5.6)
Earlier iOS builds still contained inactive in-app payment code shared with our Android app. It could not be reached on iPhone, but it was in the binary. This build removes it: the iOS app has no payment SDK, payment screens or payment-provider calls, and never reads the clipboard. Every feature is described below and reachable with the demo accounts.

SCREEN RECORDING
A recording of the full flow on an iPhone is attached (sign-in, Home, campaigns, contributing on the website and returning to the app, receipts, Profile, Delete Account).

DEMO ACCOUNTS (fixed code, no WhatsApp message is sent)
1. Contributor: +91 90000 00001, code 710099
2. Coordinator (approved): +91 90000 00002, code 710099
Tap "Get Started", keep India (+91), enter the 10-digit number, tap Continue, enter 710099.
Both accounts stay active, with this fixed code and no other verification, for the whole review.

USUAL SIGN-IN (real users)
No passwords: choose a country, enter a mobile number, then the 6-digit code sent on WhatsApp (valid 10 minutes). New users add their name and accept the consents below.

PAYMENTS: NONE IN THE iOS APP (Guidelines 3.1.1 / 3.2.2(iv))
The iOS app never collects money. Home > "Contribute on our website" or Profile > "Change monthly contribution" opens kiranam.online/contribute in Safari; Campaign > "Donate on our website" opens kiranam.online/donate/<id>. The site opens already signed in (one-time code, valid 60 seconds, single use), takes payment by Razorpay, then returns to the app via kiranamapp://. The app shows history, receipts and autopay status, and can turn autopay off (this never charges).

ROLES
Contributor tabs: Home, Campaigns, Events, Contributions (history and shareable receipts), Profile (monthly amount via website, autopay off, pause contributions, messages, edit details, support, terms, privacy, Delete Account). Bell = notifications.
Coordinator tabs (demo 2): Dashboard (own contribution, team summary, referral code), Contributors (assigned people and monthly status), Explore, Referrals, Profile. "Record contribution" only logs cash or bank money given to the foundation outside the app; no money moves in the app.
Becoming a coordinator: Profile > "Become a Coordinator" > read what it involves > write why > agree to the code of conduct > submit. An admin approves or rejects; meanwhile the person stays a contributor.

CONSENT AND PERMISSIONS
Sign-up: name, a required checkbox (Terms, Privacy Policy, transactional WhatsApp: login codes, receipts, reminders) and a separate optional unticked checkbox for campaign/event updates (WhatsApp + push), changeable in Profile > Messages. Optional referral code.
Permissions, only when used: notifications (after sign-in), photo library or camera (only when changing the profile photo). No location, contacts, tracking or ads.

ACCOUNT DELETION
Profile > Delete Account > type "delete my account" > Delete. This removes the account and sign-in immediately.

EXTERNAL SERVICES
- Supabase: accounts and app data
- WhatsApp Business Platform (Meta): login codes, receipts, reminders
- Razorpay: payments, on our website only
- Apple Push Notification service (via Expo): notifications

REGIONAL DIFFERENCES
The app works the same in every region. On the website, UPI needs an Indian bank account; cards work everywhere.

OTHER
- "Update required" screen opens this app's App Store page only.
- kiranam.online/join?ref=CODE invite links open the app with the code pre-filled.

Contact: Muhammed Midhlaj, +91 99466 61059, support@kiranam.online. Happy to join a call.```

---

## Part D — Detailed reviewer guide (attach as PDF; also our internal reference)

### D1. Who we are
Karunya Kiranam is the official member app of **Health Care Foundation**, a registered non-profit in Kozhikode, Kerala, India (Reg. SRA No. 423/2010), approved under Section 80G of the Income Tax Act (approval no. AAATH8790C28KC02). The foundation itself is the developer of this app. People use it to support the foundation every month, follow its fundraising campaigns, attend its events and keep receipts. Money goes only to the foundation. There is no peer-to-peer giving and no marketplace.

### D2. Payments
| | iPhone app | Website kiranam.online |
|---|---|---|
| Takes payments | **No**. No payment SDK or payment code in the binary. | Yes (Razorpay Standard Checkout) |
| Choose/change monthly amount | Opens website | Yes |
| One-time donation to a campaign | Opens website | Yes |
| Autopay (UPI/card mandate) set-up | Opens website | Yes |
| Turn autopay off | In app (never charges) | Yes |
| History and receipts | Yes | Recent contributions |

### D3. Accounts and roles
| Role | How someone gets it | What they can do |
|---|---|---|
| **Contributor** | Signs up in the app with a phone number | Monthly contribution (paid on the website from iPhone), campaigns, events, history and receipts, notifications, profile, delete account |
| **Coordinator applicant** | Applies from Profile, or chooses "Want to be a coordinator instead?" at sign-in | Sees the "under review" screen. Existing contributors keep full contributor access while waiting. |
| **Coordinator** | An admin approves the application in the web admin | Everything a contributor can do, plus Dashboard, Contributors, Explore, Referrals, and logging offline contributions |
| **Rejected applicant** | An admin rejects the application, optionally with a note | Sees the admin's note and can continue as a contributor ("Become a Contributor Instead" / "Continue to Home") |
| **Admin / staff** | Foundation staff only; **not in the app** | Web admin panel: campaigns, events, approvals, reports, messages |

Some contributors were added by the foundation before the app existed. These are **pre-created accounts**: people who gave offline and were entered by staff. When such a person first signs in, the app shows **"Confirm your details"**. They check their name and accept the terms, and their earlier contributions are already there.

### D4. Sign-up and sign-in, step by step
1. **Splash:** Karunya Kiranam → **Get Started**. People already signed in skip this.
2. **Phone:** choose a country (India +91 is the default; other countries are supported), enter the mobile number → **Continue**. A link under the button switches between "contributor" and "coordinator" sign-up.
3. **Code:** a 6-digit code is sent on WhatsApp and is valid for 10 minutes. iOS offers it above the keyboard, and one tap fills all six boxes. **Resend code** works after 30 seconds. Demo numbers always use 710099 and nothing is sent.
4. **New people only, "Tell us about yourself":**
   - Full name (required).
   - "Have a referral code?" (optional, contributors only). This links the person to the coordinator who invited them.
   - **Required checkbox:** "I agree to the Terms & Conditions and Privacy Policy, and to receiving login codes, receipts and payment reminders on WhatsApp." The links open each document inside the app. **Create Account** stays disabled until this is ticked.
   - **Optional checkbox, unticked by default:** "Send me updates about campaigns and events on WhatsApp and as app notifications. You can change this anytime in Profile." A "What we send" link explains the messages.
5. **Where people land:**
   - A contributor goes to Home. On iPhone there is no amount step; Home invites them to choose an amount on the website.
   - A coordinator applicant goes to the coordinator application.
   - An approved coordinator goes to the one-time coordinator welcome screen, then the Dashboard.
6. **Notification permission:** iOS asks once, after sign-in. Declining is fine; in-app notifications still appear under the bell.

### D5. Contributor screens
- **Home:** greeting; the **Monthly commitment** card (amount, Active/Paused, "Your contribution for this month is due", **Contribute on our website**; once paid it shows "Thank you, paid for this month" and the next due date); a Getting started checklist (profile photo, email); Active campaigns; Upcoming events.
- **Campaigns:** Active / Completed tabs. Each card shows the cover, title, progress bar and "₹raised of ₹goal". Tap for details: photos, story, progress, and **Donate on our website**. There's a share button for the campaign link.
- **Events:** Upcoming / Past tabs, with date, time, place, photos and details.
- **Contributions:** every payment with date, amount and status. Tap one to see its receipt; **Save Receipt** creates a PDF to share or save.
- **Profile:**
  - Monthly commitment and **Change monthly contribution** (opens the website).
  - Autopay status. Autopay can be turned **off** in the app; turning it on happens on the website.
  - **Pause my contributions**: turns off autopay and WhatsApp updates until resumed; history is kept.
  - **Messages:** campaign and event updates, with separate WhatsApp and push switches.
  - **Name, phone & email:** edit name, email and photo. The phone number is the sign-in and is fixed.
  - **Become a Coordinator.**
  - About Kiranam, Help & Support (FAQ and contact), Terms, Privacy Policy.
  - Log out and **Delete Account**.
- **Notifications (bell):** receipts, reminders, campaign updates and approval results.

### D6. Paying on the website (iPhone)
1. In the app, tap **Contribute on our website** (Home), **Change monthly contribution** (Profile) or **Donate on our website** (a campaign).
2. The app asks our server for a **one-time sign-in code**. The code is random, stored only as a hash, valid for 60 seconds, works once, and lives in the part of the link browsers never send to servers. The app then opens the page in Safari.
3. The website exchanges the code for a session that lasts only for that browser tab, and removes the code from the address bar. A forwarded or reused link shows the normal sign-in instead.
4. **/contribute** page:
   - Commitment card and a **Change monthly contribution** button that opens the amount editor.
   - A separate **Autopay** card.
   - Recent contributions.
   - A button pinned to the bottom: **Pay ₹X for this month**. If autopay is on, it shows when autopay will collect instead.
5. **/donate/&lt;id&gt;** page: the campaign details with **Donate Now** pinned to the bottom. That opens the amount choice: suggested amounts or a custom amount, capped at what the campaign still needs.
6. Razorpay Checkout takes the payment (UPI for Indian bank accounts; cards from anywhere). Our server checks the payment signature with Razorpay before recording it.
7. The website shows **"Thank you!"** with **Return to the app**. If the page was opened from the app, it goes back to the app automatically after about 2 seconds, using `kiranamapp://`.
8. The app refreshes. The payment shows in Contributions, and a receipt is sent on WhatsApp.

### D7. Coordinator screens (demo account 2)
- **Dashboard:** the coordinator's own monthly contribution (paid on the website from iPhone), a summary of the contributors they look after with a shortcut to follow up on due and overdue ones, and their **referral code** to invite people.
- **Contributors:** people assigned to this coordinator, each with their monthly amount and paid/unpaid status for this month. Opening one shows their history, a WhatsApp button to message them, and **Record contribution**. This logs cash or a bank transfer the person gave the foundation directly. It is bookkeeping only; nothing is charged and no money moves in the app.
- **Explore:** campaigns and events.
- **Referrals:** everyone who joined with this coordinator's code and their monthly totals.
- **Profile:** same as the contributor profile.

### D8. Becoming a coordinator
1. Profile → **Become a Coordinator**, or "Want to be a coordinator instead?" on the sign-in screen.
2. **"Before you apply"** explains three things:
   - It's a real responsibility: you'll follow up with assigned contributors.
   - An admin reviews each application, usually within a few days.
   - For existing contributors, their own giving doesn't change.
3. **Form:** "Why do you want to be a coordinator?" (required) and a checkbox, "I agree to Kiranam's coordinator code of conduct and privacy policy" (required). Then **Apply to be a Coordinator**.
4. **"Your application is under review."** Existing contributors can keep using the app ("Continue to Home").
5. Foundation staff approve or reject in the web admin. The app shows the result the next time the person opens it.
6. **Approved:** a one-time welcome screen, then the coordinator dashboard. **Rejected:** the admin's note, with options to continue as a contributor.

### D9. Consents and messages
| What | When asked | Default | Where to change |
|---|---|---|---|
| Terms & Privacy Policy | Sign-up (required checkbox) | Unticked; must tick | Delete Account to withdraw |
| Transactional WhatsApp (login codes, receipts, payment reminders) | Sign-up (same required checkbox) | Unticked; must tick | Needed to use the service. Delete Account stops it. Pause stops reminders. |
| Campaign and event updates (WhatsApp and push) | Sign-up (optional checkbox) | **Off** | Profile → Messages (separate WhatsApp and push switches) |
| Coordinator code of conduct | Coordinator application | Unticked; must tick | — |
| Push notification permission | iOS prompt after sign-in | iOS default | iOS Settings |

### D10. Device permissions
| Permission | Why | When it's asked |
|---|---|---|
| Notifications | Receipts, reminders, approvals, optional updates | Once, after sign-in |
| Photo library | Choosing a profile photo | Only when "Choose from library" is tapped |
| Camera | Taking a profile photo | Only when "Take Photo" is tapped |
| Not used | Location, contacts, microphone, tracking (ATT), advertising, clipboard | — |

### D11. Data and privacy
- **Collected:** name, phone number, email (optional), profile photo (optional), contribution history, push token. Everything is linked to the account and used only to run the app. Nothing is used for tracking or advertising.
- **Not collected by the app:** card or UPI details. Razorpay handles these on the website; we never see them.
- **Delete Account:** Profile → Delete Account → type "delete my account" → Delete. This removes the account and sign-in and signs the person out. Contribution and financial records are kept for the period accounting and tax rules require (typically up to 8 years), as the Privacy Policy explains.

### D12. Other behaviour
- **Update required:** if the server's minimum version is higher than the installed one, the app shows an update screen. Its button only opens this app's App Store page. The link is built into the app.
- **Invite links:** `kiranam.online/join?ref=CODE` in Safari opens the app (or the App Store) with the referral code pre-filled.
- **Errors:** connection problems, expired codes, too many attempts and server problems show plain, friendly messages, never technical errors.
- **Region:** works anywhere. Sign-in supports many countries. UPI on the website needs an Indian bank account; cards work worldwide.

---

## Part E — App Privacy answers (App Store Connect → App Privacy)

"Do you or your third-party partners collect data from this app?" → **Yes**

| Data type | Collected | Linked to user | Used for tracking | Purpose |
|---|---|---|---|---|
| Contact Info → Name | Yes | Yes | No | App Functionality |
| Contact Info → Email Address | Yes | Yes | No | App Functionality |
| Contact Info → Phone Number | Yes | Yes | No | App Functionality |
| User Content → Photos or Videos | Yes (profile photo) | Yes | No | App Functionality |
| User Content → Other User Content | Yes (coordinator application text, coordinators' notes about contributors) | Yes | No | App Functionality |
| Identifiers → User ID | Yes | Yes | No | App Functionality |
| Identifiers → Device ID | Yes (push token) | Yes | No | App Functionality |
| Purchases → Purchase History | Yes (contribution history) | Yes | No | App Functionality |
| Financial Info, Location, Contacts, Health, Browsing, Search, Diagnostics, Usage Data | **No** | — | — | — |

These match the privacy manifest in the build (`app.json` → `ios.privacyManifests`).

---

## Part F — Final test on the TestFlight build (do this before submitting)

1. Delete the app and install the build fresh from TestFlight. Ideally, set the phone's region to United States, as reviewers do.
2. **Get Started** → +91 9000000001 → Continue → enter 710099. Check that tapping the code above the keyboard fills all six boxes. Allow notifications.
3. Go through Home, Campaigns (open one), Events, Contributions (open a receipt and share it) and Profile.
4. Check that no screen offers to pay inside the app. Every payment button says "…on our website".
5. Home → **Contribute on our website**. Safari opens already signed in. Change the amount, then tap **Pay ₹X for this month** and pay ₹30. Check the "Thank you" screen and the automatic return to the app. Check the payment appears in Contributions.
6. Campaign → **Donate on our website**. The campaign details open with **Donate Now** at the bottom. Donate ₹30 and confirm you're returned to the app.
7. Profile → Messages: turn updates on and off. Pause contributions, then resume. Edit your photo with both camera and library.
8. Log out. Sign in as +91 9000000002 / 710099 and check Dashboard, Contributors (open one), Explore, Referrals and Profile. Tap "Contribute on our website" from the Dashboard.
9. With a spare number, try Become a Coordinator → apply → see "under review". Reject it in the web admin afterwards.
10. With a spare test number, try Delete Account and check that you're signed out and the account is gone.
