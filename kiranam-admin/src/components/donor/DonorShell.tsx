import Link from 'next/link';
import { inter } from './ui';

/** Frame for the public donor pages on kiranam.online: the app's #EEF0F1
 * screen in a phone-width column, Inter throughout, and a quiet legal footer
 * styled like the app's own fine print. Pages own their top bar and padding,
 * so a campaign cover can run edge to edge like it does in the app. */
export function DonorShell({ children, bottomBar = false }: { children: React.ReactNode; bottomBar?: boolean }) {
  return (
    // The admin's global CSS sets headings in Urbanist; here they stay Inter, like the app.
    <div className={`${inter.className} flex min-h-dvh flex-col bg-[#EEF0F1] text-[#0C0C0D] antialiased [&_:is(h1,h2,h3)]:[font-family:inherit]`}>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col">{children}</div>
      <footer className={`mx-auto w-full max-w-[480px] px-6 pt-4 text-center text-[11.5px] leading-[18px] text-[#7A756E] ${bottomBar ? 'pb-36' : 'pb-8'}`}>
        <p>An initiative of Health Care Foundation · Reg. SRA No. 423/2010</p>
        <nav aria-label="Legal" className="mt-1 flex justify-center gap-4 font-semibold">
          <Link href="/legal/privacy" className="py-1 hover:text-[#0C0C0D]">
            Privacy
          </Link>
          <Link href="/legal/terms" className="py-1 hover:text-[#0C0C0D]">
            Terms
          </Link>
          <Link href="/legal/refund" className="py-1 hover:text-[#0C0C0D]">
            Refunds
          </Link>
          <Link href="/contact" className="py-1 hover:text-[#0C0C0D]">
            Contact
          </Link>
        </nav>
      </footer>
    </div>
  );
}
