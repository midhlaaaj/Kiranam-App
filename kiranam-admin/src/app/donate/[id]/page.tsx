import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { DonorShell } from '@/components/donor/DonorShell';
import { getCampaign } from '@/lib/donor/campaigns';
import { formatRupees } from '@/lib/donor/format';
import { DonateBox } from './DonateBox';

// kiranam.online/donate/<campaign id> — generated for every campaign in the
// admin panel, no extra work. The iPhone app's "Donate on our website" opens
// this page in Safari (the iOS app takes no payments).

// Raised totals change with every donation — always render fresh.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const campaign = await getCampaign(id);
  if (!campaign) return { title: 'Campaign not found — Karunya Kiranam' };
  return {
    title: `${campaign.title} — Karunya Kiranam`,
    description: campaign.description.slice(0, 160) || 'Support this Karunya Kiranam campaign.',
    openGraph: {
      title: campaign.title,
      description: campaign.description.slice(0, 160),
      images: campaign.coverImageUrl ? [campaign.coverImageUrl] : undefined,
    },
  };
}

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaign = await getCampaign(id);
  if (!campaign) notFound();

  const remaining = Math.max(0, campaign.goal - campaign.raised);
  const open = campaign.status === 'active' && remaining > 0;

  return (
    <DonorShell>
      <Link href="/donate" className="inline-flex h-11 items-center gap-1.5 text-sm font-semibold text-kiranam-muted hover:text-kiranam-ink">
        <ArrowLeft className="size-4" aria-hidden /> All campaigns
      </Link>

      <article className="mt-2 space-y-5">
        {campaign.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={campaign.coverImageUrl}
            alt=""
            className="aspect-[16/9] w-full rounded-2xl bg-kiranam-surface-alt object-cover"
          />
        )}

        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-kiranam-ink sm:text-3xl">{campaign.title}</h1>
          {campaign.endDate && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-kiranam-muted">
              <CalendarDays className="size-4" aria-hidden />
              Ends {new Date(campaign.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          )}
        </div>

        {/* Progress */}
        <section className="rounded-2xl bg-kiranam-surface p-5" aria-label="Progress">
          <div className="flex items-end justify-between gap-3">
            <p>
              <span className="text-2xl font-extrabold text-kiranam-ink">{formatRupees(campaign.raised)}</span>
              <span className="text-sm text-kiranam-muted"> raised of {formatRupees(campaign.goal)}</span>
            </p>
            <p className="text-lg font-bold text-kiranam-primary">{campaign.pct}%</p>
          </div>
          <div
            className="mt-3 h-3 overflow-hidden rounded-full bg-kiranam-surface-alt"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={campaign.pct}
            aria-label={`${campaign.pct}% of the goal raised`}
          >
            <div className="h-full rounded-full bg-kiranam-primary" style={{ width: `${campaign.pct}%` }} />
          </div>
          {open && <p className="mt-2 text-sm text-kiranam-muted">{formatRupees(remaining)} still needed</p>}
        </section>

        {campaign.description && (
          <section className="whitespace-pre-line text-base leading-relaxed text-kiranam-ink">{campaign.description}</section>
        )}

        {campaign.galleryUrls.length > 0 && (
          <section aria-label="Photos" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {campaign.galleryUrls.map((url) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-kiranam-surface-alt object-cover" />
              </a>
            ))}
          </section>
        )}

        <section id="donate" aria-label="Donate">
          {open ? (
            <DonateBox campaignId={campaign.id} title={campaign.title} remaining={remaining} />
          ) : (
            <div className="rounded-2xl bg-kiranam-surface p-5 text-center">
              <p className="text-base font-bold text-kiranam-ink">
                {remaining <= 0 ? 'This campaign reached its goal — thank you!' : 'This campaign has ended.'}
              </p>
              <Link href="/donate" className="mt-2 inline-flex h-11 items-center text-sm font-semibold text-kiranam-primary underline">
                See other campaigns
              </Link>
            </div>
          )}
        </section>
      </article>
    </DonorShell>
  );
}
