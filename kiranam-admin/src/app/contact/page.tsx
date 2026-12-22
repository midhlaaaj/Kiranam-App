import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact Us — Kiranam",
  description: "How to reach Karunya Kiranam and Health Care Foundation.",
};

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-bold text-kiranam-ink">Contact Us</h1>
      <p className="mt-2 text-[15px] leading-7 text-kiranam-ink/70">
        Karunya Kiranam is an initiative of Health Care Foundation. For help
        with your account, a contribution, a receipt or a refund, get in touch
        using any of the details below.
      </p>

      <dl className="mt-10 space-y-8 text-[15px] leading-7 text-kiranam-ink/80">
        <Item label="Organisation">
          Health Care Foundation
          <br />
          Reg. SRA No. 423/2010
        </Item>

        <Item label="Registered office">
          <address className="not-italic">
            P.O. Kattippara, Poonoor
            <br />
            Kozhikode, Kerala 673573
            <br />
            India
          </address>
        </Item>

        <Item label="Phone and WhatsApp">
          <a href="tel:+919946661059" className="underline">
            +91 99466 61059
          </a>
        </Item>

        <Item label="Email">
          <a href="mailto:support@kiranam.online" className="underline">
            support@kiranam.online
          </a>
        </Item>
      </dl>

      <p className="mt-12 text-sm leading-6 text-kiranam-ink/60">
        See also our{" "}
        <Link href="/legal/terms" className="underline">
          Terms &amp; Conditions
        </Link>
        ,{" "}
        <Link href="/legal/privacy" className="underline">
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link href="/legal/refund" className="underline">
          Refund &amp; Cancellation Policy
        </Link>
        .
      </p>
    </main>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-base font-semibold text-kiranam-ink">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
