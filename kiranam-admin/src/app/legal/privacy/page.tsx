import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — Kiranam",
  description: "How Kiranam collects, uses, and protects your information.",
};

const LAST_UPDATED = "October 19, 2026";

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-bold text-kiranam-ink">Privacy Policy</h1>
      <p className="mt-2 text-sm text-kiranam-ink/50">Last updated: {LAST_UPDATED}</p>

      <div className="mt-10 space-y-8 text-[15px] leading-7 text-kiranam-ink/80">
        <Section title="1. Introduction">
          This Privacy Policy explains how Kiranam (&quot;Kiranam&quot;, &quot;we&quot;,
          &quot;us&quot;, &quot;our&quot;) — operated by Health Care Foundation,
          having its registered office at P.O. Kattippara, Poonoor, Kozhikode, Kerala 673573, India — collects, uses,
          discloses, stores, and protects personal information when you use the
          Kiranam mobile application, this admin panel, and related services (the
          &quot;Services&quot;). This Policy is published in line with the Digital
          Personal Data Protection Act, 2023 (&quot;DPDP Act&quot;) and the
          Information Technology Act, 2000, to the extent applicable. By creating
          an account or using the Services, you agree to the collection and use
          of information as described here. If you don&apos;t agree, please
          don&apos;t use the Services.
        </Section>

        <Section title="2. Information we collect">
          <p className="font-medium text-kiranam-ink/90">Information you give us directly</p>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li>
              Account details: your full name, phone number, email address,
              and an optional profile photo. The phone number is also the
              WhatsApp number we send your one-time login code to.
            </li>
            <li>
              A referral code, if you were invited by a coordinator — entered
              by you at sign-up, or carried in the invite link you tapped. On
              Android only, the first time the app opens after install it
              checks the clipboard once for a Kiranam invite link that our
              website copied when you tapped &ldquo;Get it on Google Play&rdquo;;
              nothing else on the clipboard is read or kept. The iPhone app
              never reads the clipboard.
            </li>
            <li>
              Coordinator application details: your motivation, availability,
              skills, and anything else you submit in that application.
            </li>
            <li>
              Your communication preferences and consent choices (e.g. WhatsApp
              reminders, push notifications).
            </li>
          </ul>
          <p className="mt-4 font-medium text-kiranam-ink/90">
            Information generated as you use the Services
          </p>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li>
              Contribution details: amount, date, campaign, and status of each
              contribution, processed through our payment partner Razorpay
              Software Private Limited. We do not collect or store your card
              number, CVV, UPI PIN, or net-banking credentials — Razorpay
              collects and secures that information directly under its own
              privacy and security policies.
            </li>
            <li>
              Coordinator activity records: contributor assignments and status
              updates recorded within the Services.
            </li>
            <li>
              Device and technical information: device/browser type, OS
              version, app version, unique identifiers, and IP address. We don&apos;t use a
              crash-reporting or analytics SDK.
            </li>
            <li>
              A push-notification device token (via Firebase Cloud Messaging
              and Expo&apos;s push service) so we can deliver notifications you
              haven&apos;t opted out of.
            </li>
          </ul>
          <p className="mt-4 font-medium text-kiranam-ink/90">What we don&apos;t collect</p>
          <p className="mt-2">
            We don&apos;t access your contacts, photos (other than a profile
            picture you choose to upload), files, or messages, and we don&apos;t
            use third-party advertising or tracking SDKs.
          </p>
        </Section>

        <Section title="3. How we use your information">
          We use your information to: create and manage your account; process
          and record contributions and issue receipts/acknowledgements; match
          and match coordinators with contributors; send transactional
          messages needed to run the Services — including your one-time login
          code, which we deliver over WhatsApp, and payment confirmations; send contribution reminders, receipts and updates about our campaigns and events via WhatsApp or push/in-app notification — you agree to these WhatsApp messages when you sign up, because WhatsApp is how we deliver your login code and receipts; you can switch off campaign and event updates any time in Profile → Messages; detect and prevent fraud, abuse, and security
          incidents; and comply with applicable law.
        </Section>

        <Section title="4. Who we share it with">
          We do not sell, rent, or trade your personal data. We share the
          minimum necessary information with:
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li>Supabase, Inc. — our database, authentication, and file storage provider.</li>
            <li>Razorpay Software Private Limited — payment processing for contributions.</li>
            <li>Meta Platforms, Inc. (WhatsApp Business Platform) — delivery of your login code (always, since it&apos;s how you sign in) and contribution reminders (only if you&apos;ve opted in).</li>
            <li>Google LLC (Firebase Cloud Messaging) and Expo — delivery of push notifications.</li>
            <li>Coordinators and administrators, on a need-to-know basis, where necessary to manage a coordinator-contributor relationship.</li>
          </ul>
          <p className="mt-4">
            We may also disclose information where required by law, court
            order, or governmental request, or to protect the rights, property,
            or safety of Kiranam, our users, or the public — and as part of any
            merger, acquisition, or sale of assets, subject to this Policy or
            one at least as protective.
          </p>
        </Section>

        <Section title="5. Cross-border data transfer">
          Some of our service providers (e.g. Supabase, Meta, Google) may
          process or store data outside India. Where personal data is
          transferred outside India, we take reasonable steps to keep it
          protected consistent with the DPDP Act and this Policy.
        </Section>

        <Section title="6. Data retention">
          We keep account and profile data for as long as your account is
          active, plus a reasonable period after deletion to prevent fraud and
          resolve disputes. Contribution and financial records are retained for
          the period required under applicable accounting and tax regulations
          (typically up to 8 years), even after account deletion, because
          we&apos;re legally required to keep them. Coordinator application data
          is kept for the duration of your coordinator relationship and a
          reasonable period after. When data is no longer needed, we securely
          delete, anonymize, or aggregate it.
        </Section>

        <Section title="7. Data security">
          We use reasonable technical and organizational safeguards
          appropriate to the sensitivity of the data we process, including
          encryption in transit (TLS), role-based access controls, and row-level security on our database.
          No method of transmission or storage is 100% secure, and we
          can&apos;t guarantee absolute security. If we become aware of a
          personal data breach likely to affect you, we&apos;ll notify you and
          the relevant authorities as required by law.
        </Section>

        <Section title="8. Your rights">
          Subject to applicable law, including the DPDP Act, you can: review
          and correct your profile information; withdraw consent for anything consent-based (e.g. push notifications) at any time — you can switch off WhatsApp news and events any time in Profile → Messages; withdrawing consent to login codes and receipts means you can no longer use the app, so you would delete your account instead, without affecting processing that already happened;
          permanently delete your account and associated data from Profile →
          Delete Account (in the app), subject to the retention described in
          Section 6; and nominate another individual to exercise these rights
          on your behalf in the event of your death or incapacity — contact us
          to register a nominee. See Section 11 for how to raise a grievance.
        </Section>

        <Section title="9. Children's privacy">
          The Services are not directed at, and may not be used by, anyone
          under 18. We do not knowingly collect personal data from anyone
          under 18. If we learn we&apos;ve inadvertently collected data from a
          child, we&apos;ll delete it promptly — contact us if you believe this
          has happened.
        </Section>

        <Section title="10. Cookies (admin panel)">
          This admin panel uses strictly necessary cookies to maintain your
          authenticated session and, where used, essential functional cookies
          to remember your preferences. We do not use third-party advertising
          or cross-site tracking cookies.
        </Section>

        <Section title="11. Third-party links and services">
          The Services link to or integrate with third parties such as UPI
          payment apps and WhatsApp. This Policy doesn&apos;t apply to, and
          we&apos;re not responsible for, their privacy practices — please
          review their own policies.
        </Section>

        <Section title="12. Grievance redressal">
          In accordance with the DPDP Act, 2023 and the Information Technology
          Act, 2000, we&apos;ve appointed a Grievance Officer for concerns
          about this Policy or our handling of your personal data:
          <p className="mt-3">
            Grievance Officer: Navas
            <br />
            Email:{" "}
            <a href="mailto:support@kiranam.online" className="underline">
              support@kiranam.online
            </a>
            <br />
            Phone: +91 99466 61059
            <br />
            Address: P.O. Kattippara, Poonoor, Kozhikode, Kerala 673573, India
          </p>
          <p className="mt-3">
            We&apos;ll acknowledge your grievance and aim to resolve it within
            the timelines prescribed by applicable law. If you&apos;re not
            satisfied with our response, you may approach the Data Protection
            Board of India or other competent authority.
          </p>
        </Section>

        <Section title="13. Changes to this policy">
          If we make material changes to this policy, we&apos;ll update the
          &quot;Last updated&quot; date above and, where appropriate, notify
          you in the app or by email before the changes take effect.
        </Section>

        <Section title="14. Contact us">
          If you have questions about this policy or your data, contact us at{" "}
          <a href="mailto:support@kiranam.online" className="underline">
            support@kiranam.online
          </a>{" "}
          or at P.O. Kattippara, Poonoor, Kozhikode, Kerala 673573, India.
        </Section>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-kiranam-ink">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}
