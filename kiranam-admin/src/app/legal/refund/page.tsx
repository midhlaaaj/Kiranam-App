import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy — Kiranam",
  description:
    "How refunds and cancellations work for contributions and donations made through Kiranam.",
};

const LAST_UPDATED = "December 22, 2026";

export default function RefundPolicyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-bold text-kiranam-ink">Refund &amp; Cancellation Policy</h1>
      <p className="mt-2 text-sm text-kiranam-ink/50">Last updated: {LAST_UPDATED}</p>

      <div className="mt-10 space-y-8 text-[15px] leading-7 text-kiranam-ink/80">
        <Section title="1. About this policy">
          Kiranam is an initiative of Health Care Foundation (Reg. SRA No.
          423/2010), P.O. Kattippara, Poonoor, Kozhikode, Kerala 673573,
          India. This policy explains how refunds and cancellations work for
          monthly contributions and campaign donations made through the
          Kiranam app or on kiranam.online. It forms part of our{" "}
          <Link href="/legal/terms" className="underline">
            Terms &amp; Conditions
          </Link>
          .
        </Section>

        <Section title="2. Contributions are voluntary donations">
          Every contribution and donation is a voluntary gift to a charitable
          cause. We don&apos;t sell goods or services, so there is nothing to
          ship, deliver or return. Once a contribution is completed it is
          used for the foundation&apos;s programmes and is generally not
          refundable, except as described below.
        </Section>

        <Section title="3. When we will refund">
          We will refund a contribution in full if:
          <ul className="mt-2 list-disc space-y-1 pl-6">
            <li>you were charged more than once for the same contribution;</li>
            <li>you were charged an amount different from the one you chose;</li>
            <li>
              money was deducted from your account but the payment failed or
              was not recorded against your contribution;
            </li>
            <li>an autopay charge was taken after you had turned autopay off; or</li>
            <li>a refund is otherwise required by law.</li>
          </ul>
        </Section>

        <Section title="4. How to ask for a refund">
          Contact us within 7 days of the payment at{" "}
          <a href="mailto:support@kiranam.online" className="underline">
            support@kiranam.online
          </a>{" "}
          or{" "}
          <a href="tel:+919946661059" className="underline">
            +91 99466 61059
          </a>
          , with your registered mobile number, the date and amount, and the
          payment or transaction ID shown on your receipt. We&apos;ll review
          your request and reply within 7 working days.
        </Section>

        <Section title="5. How refunds are paid">
          Approved refunds go back to the original payment method (the same
          UPI account, card or bank account) through our payment partner,
          Razorpay. We don&apos;t refund in cash or to a different account.
          Once we start the refund it usually reaches you within 5–7 working
          days, depending on your bank. If a refunded contribution had an 80G
          receipt, that receipt is cancelled.
        </Section>

        <Section title="6. Cancelling a monthly contribution or autopay">
          You can stop a monthly contribution at any time, at no cost:
          <ul className="mt-2 list-disc space-y-1 pl-6">
            <li>
              <strong>Autopay:</strong> turn it off from Profile in the app,
              or with &quot;Turn off autopay&quot; on{" "}
              <Link href="/contribute" className="underline">
                kiranam.online/contribute
              </Link>
              . The mandate is cancelled with Razorpay straight away and no
              further charges are made. Turning autopay off never charges you.
            </li>
            <li>
              <strong>Pausing:</strong> choose &quot;Pause my
              contributions&quot; in the app&apos;s Profile to stop
              contributions and reminders until you resume.
            </li>
            <li>
              <strong>Deleting your account:</strong> Profile → Delete
              Account in the app cancels autopay and closes your account.
            </li>
          </ul>
          <p className="mt-2">
            Cancelling stops future payments only. Contributions already
            completed before you cancelled are not refunded, except as
            described in section 3.
          </p>
        </Section>

        <Section title="7. Campaigns">
          Campaign donations are used for the campaign you chose. If a
          campaign is cancelled or raises more than it needs, the funds go to
          the foundation&apos;s other charitable programmes rather than being
          refunded, unless the law requires otherwise.
        </Section>

        <Section title="8. Contact us">
          Questions about this policy? See our{" "}
          <Link href="/contact" className="underline">
            Contact page
          </Link>{" "}
          or write to{" "}
          <a href="mailto:support@kiranam.online" className="underline">
            support@kiranam.online
          </a>
          .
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
