import type { Metadata } from 'next';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { DonorShell } from '@/components/donor/DonorShell';
import { listActiveCampaigns } from '@/lib/donor/campaigns';
import { formatRupees } from '@/lib/donor/format';

export const metadata: Metadata = {
  title: 'Campaigns — Karunya Kiranam',
  description: 'Support a Karunya Kiranam campaign by Health Care Foundation.',
};

export const dynamic = 'force-dynamic';

export default async function CampaignsPage() {
  const campaigns = await listActiveCampaigns();

  return (
    <DonorShell>
      <h1 className="text-2xl font-extrabold tracking-tight text-kiranam-ink sm:text-3xl">Campaigns</h1>
      <p className="mt-2 text-base text-kiranam-muted">Choose a campaign to support.</p>

      {campaigns.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-kiranam-surface p-8 text-center">
          <Heart className="mx-auto size-6 text-kiranam-muted-2" aria-hidden />
          <p className="mt-2 font-semibold text-kiranam-ink">No active campaigns right now</p>
          <p className="mt-1 text-sm text-kiranam-muted">
            You can still support Karunya Kiranam every month.{' '}
            <Link href="/contribute" className="font-semibold text-kiranam-primary underline">
              Set a monthly contribution
            </Link>
          </p>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {campaigns.map((c) => (
            <li key={c.id}>
              <Link
                href={`/donate/${c.id}`}
                className="flex gap-4 rounded-2xl bg-kiranam-surface p-3 transition-shadow hover:shadow-md"
              >
                {c.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.coverImageUrl} alt="" className="size-24 shrink-0 rounded-xl bg-kiranam-surface-alt object-cover" />
                ) : (
                  <div className="flex size-24 shrink-0 items-center justify-center rounded-xl bg-kiranam-primary-soft">
                    <Heart className="size-6 text-kiranam-primary" aria-hidden />
                  </div>
                )}
                <div className="min-w-0 flex-1 py-1">
                  <p className="line-clamp-2 font-bold text-kiranam-ink">{c.title}</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-kiranam-surface-alt" aria-hidden>
                    <div className="h-full rounded-full bg-kiranam-primary" style={{ width: `${c.pct}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs text-kiranam-muted">
                    {formatRupees(c.raised)} of {formatRupees(c.goal)} · {c.pct}%
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DonorShell>
  );
}
