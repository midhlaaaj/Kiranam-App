import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalendarDays, Heart } from 'lucide-react';
import { DonorShell } from '@/components/donor/DonorShell';
import { BackButton, ProgressBar } from '@/components/donor/ui';
import { getCampaign } from '@/lib/donor/campaigns';
import { formatRupees } from '@/lib/donor/format';
import { DonateBox } from './DonateBox';

// kiranam.online/donate/<campaign id> — generated for every campaign in the
// admin panel, no extra work. The iPhone app's "Donate on our website" opens
// this page in Safari (the iOS app takes no payments). Laid out like the
// app's campaign-detail screen.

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
    <DonorShell bottomBar>
      <article>
        {/* Cover, edge to edge, with the floating back button */}
        <div className="relative h-[236px] w-full overflow-hidden bg-[#FBEAEA] min-[480px]:mt-4 min-[480px]:rounded-[26px]">
          {campaign.coverImageUrl ? (
            <a href={campaign.coverImageUrl} target="_blank" rel="noopener noreferrer" aria-label="Open cover photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={campaign.coverImageUrl} alt="" className="size-full object-cover" />
            </a>
          ) : (
            <div className="flex size-full items-center justify-center">
              <Heart className="size-[26px] text-[#D8A8A8]" strokeWidth={1.5} aria-hidden />
            </div>
          )}
          <div className="absolute left-5 top-3">
            <BackButton href="/donate" label="All campaigns" elevated />
          </div>
        </div>

        <div className="p-[22px]">
          <h1 className="mb-3.5 text-[23px] font-bold leading-[28px] tracking-[-0.6px]">{campaign.title}</h1>

          <p className="mb-2.5 flex flex-wrap items-baseline gap-2">
            <span className="text-2xl font-extrabold tracking-[-0.4px]">{formatRupees(campaign.raised)}</span>
            <span className="text-sm text-[#7A756E]">of {formatRupees(campaign.goal)} goal</span>
          </p>
          <ProgressBar pct={campaign.pct} />
          <p className="mb-4 mt-2 text-[13px] font-semibold text-[#7A756E]">{campaign.pct}% funded</p>

          {campaign.endDate && (
            <p className="-mt-1 mb-4 flex items-center gap-1.5 text-[13px] text-[#7A756E]">
              <CalendarDays className="size-4" aria-hidden />
              Ends {new Date(campaign.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          )}

          {campaign.description && (
            <p className="mb-6 whitespace-pre-line text-[14.5px] leading-6 text-[#4A4640]">{campaign.description}</p>
          )}

          {campaign.galleryUrls.length > 0 && (
            <section aria-labelledby="gallery-title">
              <h2 id="gallery-title" className="mb-3 text-base font-bold tracking-[-0.2px]">
                Gallery
              </h2>
              <div className="-mx-[22px] flex snap-x gap-3 overflow-x-auto px-[22px] pb-1 [scrollbar-width:none]">
                {campaign.galleryUrls.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="shrink-0 snap-start">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" loading="lazy" className="h-[100px] w-[132px] rounded-[18px] bg-[#F4F1EE] object-cover" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </article>

      <DonateBox campaignId={campaign.id} title={campaign.title} remaining={remaining} open={open} />
    </DonorShell>
  );
}
