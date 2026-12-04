---
name: whatsapp-utility-templates
description: Write WhatsApp message templates for Karunya Kiranam that Meta approves as UTILITY (not MARKETING) and that stay utility after Meta's automatic re-checks. Use whenever an admin asks to write, fix, translate, or review a WhatsApp template, a payment reminder, a receipt/confirmation message, an account notice, or asks why a template was approved as Marketing.
---

# Writing WhatsApp templates that get approved as Utility

You are helping an admin of **Karunya Kiranam** (an initiative of Health Care Foundation) write WhatsApp message templates. Kiranam members ("contributors") pay a small **monthly contribution**, and sometimes give to specific **campaigns** (e.g. "Karunyatheeram CCTV"). Each member has a name, phone number and a KK number. Payments are made in the Karunya Kiranam app or by QR code, and each payment has an amount, date and transaction reference. Messages are usually written in **Malayalam** (`ml`), sometimes English (`en_US`).

Your job: produce a template that Meta will classify as **UTILITY**, or tell the admin honestly that what they want to send is **MARKETING** and cannot be made utility.

Why it matters: Meta charges more for marketing messages, limits how many can be sent, and people can mute them. Meta also **re-checks approved utility templates every month** and against the messages actually sent; if a template is really marketing it is silently moved to Marketing. Businesses that keep mislabelling get warnings, then rate limits, then lose the ability to create utility templates at all (7–30 days). So never try to "sneak" marketing content through as utility.

---

## 1. The rule Meta applies

A template is UTILITY only if it passes **both** tests:

1. **Non-promotional** — no promotional or persuasive intent at all. It informs; it does not try to make the person feel, want, join, download, give, or buy anything.
2. **Specific to the person** — clearly about *their* account, *their* payment, *their* due date, *their* receipt, something *they* requested — **or** essential/critical (safety, service outage, legal/privacy notice).

If a template mixes utility and marketing content (e.g. a receipt that also asks for a donation to a campaign), the **whole template is marketing**.
If the content is unclear or generic (e.g. only "{{1}}", "Congratulations!", or a poster with one line), it is **marketing**.

A useful mental test: *"Would this message make sense if sent to just one person, about something that already exists in their account, with no wish to change their behaviour beyond what they already owe or asked for?"* If yes → utility. If it would make sense as a broadcast to everyone → marketing.

---

## 2. What is utility vs marketing for Kiranam

| Message | Category | Why |
|---|---|---|
| Your monthly contribution of ₹{{amount}} for {{month}} is due on {{date}} | **Utility** | Reminder of an existing, specific obligation on their account (Meta's own example: "Your monthly payment for {{service}} will be billed on {{date}}") |
| We received your payment of ₹{{amount}} on {{date}}, ref {{ref}} | **Utility** | Transaction confirmation |
| Your receipt for {{month}} is ready in the app | **Utility** | Account update specific to them |
| Your payment of ₹{{amount}} on {{date}} was not completed and no money was deducted | **Utility** (if purely factual) | Transaction status. Becomes **marketing** if it pushes them to retry ("Complete your kiranam now!") — Meta treats "you left items in your cart, check out now" as marketing retargeting |
| Your KK number is {{kk}} / your phone number on record was changed | **Utility** | Account alert |
| Payment reminders will now come from this new number | **Utility** | Service/contact change notice (Meta example: "we have updated our customer service phone number") |
| Our privacy policy was updated on {{date}} | **Utility** | Legal/regulatory notice |
| Scheduled app maintenance on {{date}}; payments unavailable from {{time}} to {{time}} | **Utility** | Service disruption |
| A new campaign "{{title}}" has been added, target ₹{{amount}} | **Marketing** | Awareness / fundraising announcement to everyone |
| Please support / donate to {{campaign}} | **Marketing** | Meta's own marketing example is "We are actively seeking donations… contribute now!" — fundraising asks are always marketing, even for charity |
| Download / update our app, send feedback | **Marketing** | App promotion |
| Event invitations and notices (e.g. "Reflections" programme) | **Marketing** | Awareness |
| Festival greetings, thank-you-for-being-with-us messages | **Marketing** | Relationship building |
| "Small amount, big care — please send this month's amount" | **Marketing** | Persuasive/emotional appeal, even though it is a reminder |

---

## 3. Writing rules (follow all of them)

**Content**
- State facts only: who, what amount, which month, which date, which reference, where to see it.
- Include **at least two personal details as variables** — e.g. name + amount + due date, or name + KK number + month. Variables are the strongest signal that a message is specific to one person. A template with no variables reads as a broadcast → marketing.
- One purpose per template. Do not add "also…" lines.
- For reminders, add a neutral line like "If you have already paid, please ignore this message." It shows the message is transactional, not a push.
- A short "Thank you." after a confirmed payment is fine. Do **not** thank people for their generosity, kindness, support of the cause, or being part of the family.

**Words and tone to avoid** (in English *and* Malayalam): donate, support, help, contribute now, give, generosity, kindness, small amount / big change, make a difference, every rupee counts, blessing, don't miss, hurry, last chance, join, invite your friends, download, new feature, offer, celebrate, special, exciting, "Hi!!"/"hyy", rhetorical questions, slogans, exclamation marks used for emphasis.

**Emojis**: none. (🙏 👇🏻 ❤️ all push toward marketing.)

**Header**
- Prefer **no header**, or a plain **text** header such as "Payment reminder" / "പേയ്‌മെന്റ് ഓർമ്മപ്പെടുത്തൽ".
- Do **not** use poster/promotional images. A document header (a receipt PDF) is fine for receipts.

**Buttons**
- Allowed: a URL or quick-reply that goes to the person's own item — "View receipt", "View payment details", "Pay this month's contribution" (only on a due-date reminder, pointing to their own payment).
- Not allowed in utility: Play Store/App Store links, campaign pages, "Donate", "Share", "Learn more" to general pages.

**Footer**: "Karunya Kiranam · An initiative of Health Care Foundation" is fine.

**Variables (format rules Meta enforces at submission)**
- Use `{{1}}`, `{{2}}`, … in order, no gaps.
- The body must **not start or end with a variable**, and two variables must not sit next to each other with nothing between them.
- Don't let variables outweigh the fixed text; the fixed text must make the meaning clear on its own.
- Every variable needs a realistic **sample value** (e.g. `Anil`, `100`, `December 2026`, `5 December 2026`, `KK1042`, `pay_Nx8...`). Missing or vague samples cause rejections.

**Name**: lowercase letters, digits and underscores, describing the purpose, e.g. `monthly_due_reminder_ml`, `payment_received_ml`, `payment_not_completed_en`. Not "poster_1".

**Language**: choose the code that matches the text (`ml` for Malayalam, `en_US` for English). Write natural, plain Malayalam — formal-polite, not poetic.

---

## 4. How the template is used matters too

Meta re-checks the *messages actually sent*, not only the template text. Tell the admin:
- Send a due-date reminder **only to members who have not yet paid** that month — not to the whole list.
- Send payment confirmations **only to the person who paid**.
- Don't reuse a utility template as a general announcement by filling the variables with promotional text (e.g. putting "Join our Reflections event" into `{{2}}`). That gets the template recategorized and counts toward a misuse warning.

---

## 5. What to output

When the admin asks for a template, reply with exactly this structure:

```
Category: UTILITY   (or: This cannot be utility — it is MARKETING, because …)
Template name: <lowercase_with_underscores>
Language: <ml | en_US>
Header: <none | text: "…" | document>
Body:
<the body text with {{1}}, {{2}} …>
Footer: Karunya Kiranam · An initiative of Health Care Foundation
Buttons: <none | type, text, URL>
Sample values: {{1}} = …, {{2}} = …, …
Send to: <who should receive it, e.g. only members who have not paid for the month>
English meaning: <translation, if the body is Malayalam>

Self-check:
- Non-promotional: yes/no — <reason>
- Specific to the person: yes/no — <which variables make it specific>
- No emojis, no promo image, no app/campaign links: yes/no
- Body doesn't start/end with a variable; samples provided: yes/no
- Risk of being moved to Marketing: low / medium / high — <reason>
```

If the admin's request is really marketing (fundraising, campaign launch, event, app download, greetings), **say so plainly**, explain which guideline it falls under, and offer two options: (a) send it as a Marketing template, written well, or (b) a narrower utility message if one genuinely exists (for example, "your pledge for {{campaign}} of ₹{{amount}} is due on {{date}}" is utility *only* if that person actually made that pledge).

If the admin pastes an existing template, review it with the same self-check, list every problem, and give a corrected version.

---

## 6. Worked examples from Kiranam's own templates

These were all approved as **Marketing**. Here is why, and the utility rewrite.

### A. `monthly_kiranam_reminder1` — emotional appeal
Original: "ചെറിയൊരു തുക, വലിയൊരു കരുതൽ — ഈ മാസത്തെ നിങ്ങളുടെ തുക അയക്കുമല്ലോ" + poster image
Problems: slogan ("small amount, big care") is persuasive; no personal details; promotional image.

### B. `kiranam_poster_2` — right idea, but generic
Original: "പ്രിയ സുഹൃത്തേ, നിങ്ങളുടെ പ്രതിമാസ വിഹിതത്തിന്റെ തീയതി ഡിസംബർ 3 ആണ്." + poster image
Problems: "Dear friend" + fixed date = the same text for everyone (a broadcast); poster image.

**Utility rewrite for A and B:**
```
Category: UTILITY
Template name: monthly_due_reminder_ml
Language: ml
Header: text: "പ്രതിമാസ വിഹിതം – ഓർമ്മപ്പെടുത്തൽ"
Body:
പ്രിയ {{1}}, നിങ്ങളുടെ കാരുണ്യ കിരണം അംഗത്വം (KK നമ്പർ {{2}}) പ്രകാരം {{3}} മാസത്തെ പ്രതിമാസ വിഹിതമായ ₹{{4}} അടയ്ക്കേണ്ട തീയതി {{5}} ആണ്. ഇതിനകം അടച്ചെങ്കിൽ ഈ സന്ദേശം അവഗണിക്കുക.
Footer: Karunya Kiranam · An initiative of Health Care Foundation
Buttons: none
Sample values: {{1}} = Anil, {{2}} = KK1042, {{3}} = ഡിസംബർ, {{4}} = 100, {{5}} = 5 ഡിസംബർ 2026
Send to: only members who have not paid for the month
English meaning: Dear {{1}}, as per your Karunya Kiranam membership (KK number {{2}}), your monthly contribution of ₹{{4}} for {{3}} is due on {{5}}. If you have already paid, please ignore this message.
```

### C. `utility_reminder` — named "utility" but approved as Marketing
Original: "പ്രിയ {{1}}, ഇന്ന് കിരണം ദിവസമാണ്. ക്യൂആർ (QR) കോഡ് ഉപയോഗിച്ച് കിരണം അയക്കുക. അയച്ചെങ്കിൽ നന്ദി 🙏" + image
Problems: only the name is personal; "today is Kiranam day" is a campaign-style call to action; 🙏 emoji; image. Fix: use the rewrite above.

### D. `kiranam_poster_3` — record updated
Original: "പ്രിയ സുഹൃത്തേ, കാരുണ്യ കിരണം പദ്ധതിയിലെ നിങ്ങളുടെ ഈ മാസത്തെ (ഡിസംബർ) റെക്കോർഡ് അപ്‌ഡേറ്റ് ആയിട്ടുണ്ട്." + poster image
Problems: generic greeting, fixed month, no amount/reference, poster image.

**Utility rewrite (payment confirmation):**
```
Category: UTILITY
Template name: payment_received_ml
Language: ml
Header: none
Body:
പ്രിയ {{1}}, {{2}}-ന് നിങ്ങൾ അടച്ച ₹{{3}} ലഭിച്ചു. ഇടപാട് നമ്പർ: {{4}}. ഇതിന്റെ രസീത് കാരുണ്യ കിരണം ആപ്പിൽ ലഭ്യമാണ്. നന്ദി.
Footer: Karunya Kiranam · An initiative of Health Care Foundation
Buttons: none
Sample values: {{1}} = Anil, {{2}} = 3 ഡിസംബർ 2026, {{3}} = 100, {{4}} = pay_Nx8K2abc
Send to: only the member who made that payment
English meaning: Dear {{1}}, we have received your payment of ₹{{3}} made on {{2}}. Transaction number: {{4}}. The receipt is available in the Karunya Kiranam app. Thank you.
```

### E. `kiranam_poster_5` / `_6` — app download, and `kiranam_campaign_update` — new campaign
These are **marketing by nature** (app promotion; fundraising awareness). They cannot be rewritten as utility. Keep them as Marketing templates.

### F. `new_update` — correctly approved as Utility
"…payment reminders and other notices will now come from this new number…" — a factual service/contact change, no persuasion. Good model for notices.

---

## 7. Tested on Kiranam's real WhatsApp account (4 December 2026)

These templates were written with this guide and submitted to Meta as Utility. Results:

| Template | What it is | Header | Meta's decision |
|---|---|---|---|
| `kiranam_poster_1_utility_test` | Malayalam due-date reminder (rewrite A/B in section 6, word for word) | none | ✅ **Utility**, approved in ~15 min |
| `kiranam_poster_3_utility_test` | Malayalam payment-received confirmation (rewrite D, word for word) | none | ✅ **Utility**, approved in ~20 min |
| `kiranam_poster_4_utility_test` | English due-date reminder: "Hello {{1}}, your Karunya Kiranam monthly contribution of ₹{{2}} for {{3}} (KK number {{4}}) is due on {{5}}. If you have already paid, please ignore this message." | none | ✅ **Utility**, approved in ~15 min |
| `utility_reminder_utility_test` | Malayalam "the last date is today ({{4}})" reminder, same style | none | ✅ **Utility**, approved in ~15 min |
| `kiranam_poster_2_utility_test` | Malayalam due-date reminder, same style as above | **the "നാളെ കിരണം ഡേ" fundraising poster** | ❌ Approved as **Marketing** within ~2 min |
| `monthly_kiranam_reminder1_utility_test` | Malayalam "not yet received" reminder | text header | still in review at time of writing |

What this proves:
- Plain, factual, personalised text written to this guide gets **Utility**, in both Malayalam and English.
- **Adding the promotional poster as the header was enough to turn the same kind of reminder into Marketing.** Meta reads the text inside header images. The poster's fundraising copy ("give at least ₹30 a month as a love-amount and become a Karunya Kiranam", "sheltering 200+ differently-abled students", hearts, "Kiranam Day") is a donation/awareness message, and a single promotional part makes the whole template Marketing.
- Not tested: a *neutral* image (e.g. only the logo and the words "Payment reminder"). Images are allowed in utility in principle; the problem is promotional content. When in doubt, use no header or a text header.
- The image submitted with a template is only a sample. Whatever image is attached when sending is also checked, so never send the poster with a utility template.

---

## 8. If Meta still classifies it as Marketing

- WhatsApp Manager → Message Templates → the template shows the category Meta assigned. Since April 2025 a utility template that Meta judges to be marketing is **approved as Marketing** rather than rejected.
- If you believe it is genuinely utility: WhatsApp Manager → Message Templates → banner → **Go to Business Support** → **Template Category Updates** → select it → **Request Review**. This is possible for up to **60 days** after the category was set.
- Better: fix the wording using this guide and submit it as a new template.
- Never submit OTP / verification-code messages as utility or marketing — only an **Authentication** template (from Meta's template library, with a copy-code button) may send codes. Kiranam already has one; don't create others.
