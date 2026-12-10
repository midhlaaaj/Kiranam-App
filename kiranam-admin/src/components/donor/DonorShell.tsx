import Image from 'next/image';
import Link from 'next/link';

/** Header + footer for the public donor pages on kiranam.online. */
export function DonorShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-kiranam-bg">
      <header className="border-b border-kiranam-border bg-kiranam-surface">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/kiranam-icon.png" alt="" width={36} height={36} className="size-9 rounded-lg" />
            <span className="text-base font-extrabold tracking-tight text-kiranam-ink">Karunya Kiranam</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:py-10">{children}</main>

      <footer className="border-t border-kiranam-border bg-kiranam-surface">
        <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 py-6 text-sm text-kiranam-muted sm:flex-row sm:items-center sm:justify-between">
          <p>An initiative of Health Care Foundation, Kerala · Reg. SRA No. 423/2010</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-4 gap-y-1 font-medium">
            <Link href="/legal/privacy" className="hover:text-kiranam-ink">
              Privacy
            </Link>
            <Link href="/legal/terms" className="hover:text-kiranam-ink">
              Terms
            </Link>
            <a href="mailto:support@kiranam.online" className="hover:text-kiranam-ink">
              Support
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
