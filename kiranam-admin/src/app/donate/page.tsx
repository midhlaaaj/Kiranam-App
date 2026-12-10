import type { Metadata } from 'next';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { DonorShell } from '@/components/donor/DonorShell';
import { APP_GRADIENT, AppCard, ProgressBar } from '@/components/donor/ui';
import { listActiveCampaigns } from '@/lib/donor/campaigns';
import { formatRupees } from '@/lib/donor/format';

export const metadata: Metadata = {
  title: 'Campaigns — Karunya Kiranam',
  description: 'Support a Karunya Kiranam campaign by Health Care Foundation.',
};

export const dynamic = 'force-dynamic';

/** The app's Campaigns tab: white cards with a 132px cover, title, thin red
 * progress bar and "raised of goal". */
export default async function CampaignsPage() {
  const campaigns = await listActiveCampaigns();

  return (
    <DonorShell>
      <div className="px-5 pb-6 pt-3">
        <header className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-[-0.6px]">Campaigns</h1>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kiranam-icon.png" alt="Karunya Kiranam" width={40} height={40} className="size-10 rounded-xl" />
        </header>

        {campaigns.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-white">
              <Heart className="size-7 text-[#C7C3BD]" aria-hidden />
            </span>
            <p className="mt-4 text-base font-bold">No active campaigns right now</p>
            <p className="mt-1 text-sm leading-5 text-[#7A756E]">Check back soon — new campaigns are added regularly.</p>
            <Link href="/contribute" className="mt-5 text-sm font-bold text-[#EC2028]">
              Set a monthly contribution
            </Link>
          </div>
        ) : (
          <ul className="space-y-4">
            {campaigns.map((c) => (
              <li key={c.id}>
                <Link href={`/donate/${c.id}`} className="block transition-transform active:scale-[0.99]">
                  <AppCard className="shadow-[0_10px_24px_rgba(0,0,0,0.04)]">
                    {c.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.coverImageUrl} alt="" className="mb-3 h-[132px] w-full rounded-[18px] bg-[#FBEAEA] object-cover" />
                    ) : (
                      <div className="mb-3 flex h-[132px] items-center justify-center rounded-[18px]" style={{ background: APP_GRADIENT }}>
                        <Heart className="size-[22px] text-white/70" strokeWidth={1.5} aria-hidden />
                      </div>
                    )}
                    <p className="mb-2.5 text-base font-bold tracking-[-0.2px]">{c.title}</p>
                    <ProgressBar pct={c.pct} thin />
                    <p className="mt-2.5 text-[13px] text-[#7A756E]">
                      <span className="font-bold text-[#0C0C0D]">{formatRupees(c.raised)}</span> raised of {formatRupees(c.goal)} goal
                    </p>
                  </AppCard>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DonorShell>
  );
}
