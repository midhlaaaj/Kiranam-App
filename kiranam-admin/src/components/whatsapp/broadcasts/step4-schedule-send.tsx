'use client';

import { Skeleton, SkeletonRegion } from '@/components/whatsapp/ui/skeleton';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Loader2, Send } from 'lucide-react';
import { MessageTemplate, Tag } from '@/types/whatsapp';
import { createClient } from '@/lib/whatsapp/supabase/client';
import { Button } from '@/components/whatsapp/ui/button';
import { Input } from '@/components/whatsapp/ui/input';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { TemplatePreview, fillPlaceholders } from '@/components/whatsapp/template-preview';
import type { AudienceConfig, SendOptions } from '@/lib/whatsapp/broadcast-audience';
import type { VariableMapping } from '@/hooks/whatsapp/use-broadcast-sending';
import { AudienceSummary, audienceKey } from './audience-summary';
import { languageName } from '@/lib/whatsapp/language-names';

interface Step4Props {
  name: string;
  onNameChange: (name: string) => void;
  template: MessageTemplate;
  audience: AudienceConfig;
  variables: Record<string, VariableMapping>;
  headerMediaUrl?: string;
  sendOptions: SendOptions;
  onSendOptionsChange: (options: SendOptions) => void;
  onSend: () => void;
  onBack: () => void;
  isProcessing: boolean;
  sentSoFar: number;
  totalToSend: number;
}

const FIELD_LABEL: Record<string, string> = { name: 'Name', phone: 'Phone', email: 'Email', company: 'Company' };

/** Placeholder values for the review preview: static text as-is, per-contact
 * fields as a readable token, e.g. "[Name]". */
function previewValues(variables: Record<string, VariableMapping>) {
  return Object.fromEntries(
    Object.entries(variables).map(([k, v]) => [
      k,
      v.type === 'static' ? v.value : v.type === 'field' ? `[${FIELD_LABEL[v.value] ?? v.value}]` : '[custom field]',
    ])
  );
}

function useCostEstimate(category: string) {
  const [rate, setRate] = useState<{ perMessage: number; currency: string } | null | 'unavailable'>(null);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/whatsapp/whatsapp/usage?days=30')
      .then((r) => r.json())
      .then((json: { available?: boolean; currency?: string | null; byCategory?: { category: string; conversations: number; cost: number }[] }) => {
        if (cancelled) return;
        const row = json.byCategory?.find((c) => c.category === category.toLowerCase());
        if (!json.available || !row || !row.conversations) setRate('unavailable');
        else setRate({ perMessage: row.cost / row.conversations, currency: json.currency || 'INR' });
      })
      .catch(() => !cancelled && setRate('unavailable'));
    return () => {
      cancelled = true;
    };
  }, [category]);
  return rate;
}

export function Step4ScheduleSend({
  name,
  onNameChange,
  template,
  audience,
  variables,
  headerMediaUrl,
  sendOptions,
  onSendOptionsChange,
  onSend,
  onBack,
  isProcessing,
  sentSoFar,
  totalToSend,
}: Step4Props) {
  const t = useTranslations('Broadcasts.wizard');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [count, setCount] = useState<{ value: number; key: string } | null>(null);
  const [tagNames, setTagNames] = useState<Record<string, string>>({});
  const rate = useCostEstimate(template.category);
  // Today's sending allowance (the Sending limits page).
  const [allowance, setAllowance] = useState<{ remaining: number | null; autoResume: boolean } | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/whatsapp/whatsapp/limits', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!cancelled && j) setAllowance({ remaining: j.remaining, autoResume: !!j.autoResume });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const currentKey = audienceKey(audience);
  const recipients = count?.key === currentKey ? count.value : null;
  const values = previewValues(variables);

  useEffect(() => {
    const ids = [...(audience.tagIds ?? []), ...(audience.excludeTagIds ?? [])];
    if (!ids.length) return;
    createClient()
      .from('tags')
      .select('id, name')
      .in('id', ids)
      .then(({ data }) => setTagNames(Object.fromEntries(((data ?? []) as Pick<Tag, 'id' | 'name'>[]).map((x) => [x.id, x.name]))));
  }, [audience.tagIds, audience.excludeTagIds]);

  // A send runs from this tab — closing it mid-way would stop it.
  // (Not for background sends, which the server carries on.)
  useEffect(() => {
    if (!isProcessing || sendOptions.background) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isProcessing, sendOptions.background]);

  const audienceDescription =
    audience.type === 'all'
      ? t('scheduleSend.audienceAll')
      : audience.type === 'tags'
        ? `Tagged ${(audience.tagIds ?? []).map((id) => tagNames[id] ?? '…').join(', ')}`
        : audience.type === 'csv'
          ? t('scheduleSend.audienceCsv')
          : audience.type === 'contacts'
            ? t('scheduleSend.audienceContacts', { count: audience.contactIds?.length ?? 0 })
            : t('scheduleSend.audienceField');
  const excluded = (audience.excludeTagIds ?? []).map((id) => tagNames[id] ?? '…');

  const fmt = (n: number, currency: string) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);

  const batchSize = sendOptions.batchSize && sendOptions.batchSize > 0 ? sendOptions.batchSize : null;
  const batchCount = batchSize && recipients ? Math.ceil(recipients / batchSize) : null;
  const canSend = !!name.trim() && recipients !== null && recipients > 0 && !isProcessing;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{t('scheduleSend.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Check everything below — a sent broadcast can’t be recalled.</p>
      </div>

      <div>
        <label htmlFor="broadcast-name" className="mb-1.5 block text-sm font-medium text-foreground">
          {t('scheduleSend.broadcastName')}
        </label>
        <Input
          id="broadcast-name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder={t('scheduleSend.broadcastNamePlaceholder')}
          aria-describedby="broadcast-name-hint"
        />
        <p id="broadcast-name-hint" className="mt-1 text-xs text-muted-foreground">
          Only your team sees this name.
        </p>
      </div>

      <ol className="space-y-4">
        <li className="rounded-lg border border-border bg-card shadow-elevation-md p-4">
          <p className="text-sm font-medium text-foreground">1. The message</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Template <span className="font-medium text-foreground">{template.name}</span> · {template.category} ·{' '}
            {languageName(template.language)}. Words in [brackets] are filled in per person.
          </p>
          <TemplatePreview
            className="mt-3"
            headerType={template.header_type}
            headerText={template.header_content ? fillPlaceholders(template.header_content, values) : null}
            headerMediaUrl={headerMediaUrl || template.header_media_url}
            body={fillPlaceholders(template.body_text, values)}
            footer={template.footer_text}
            buttons={template.buttons}
          />
        </li>

        <li className="space-y-3 rounded-lg border border-border bg-card shadow-elevation-md p-4">
          <div>
            <p className="text-sm font-medium text-foreground">2. Who receives it</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {audienceDescription}
              {excluded.length > 0 && <> · excluding {excluded.join(', ')}</>}
            </p>
          </div>
          <AudienceSummary audience={audience} onCount={(value, key) => setCount({ value, key })} />
          {allowance && allowance.remaining !== null && recipients !== null && recipients > allowance.remaining && (
            <p role="status" className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">
              Only about {allowance.remaining.toLocaleString('en-IN')} more people can be messaged right now (daily limit). The
              other {(recipients - allowance.remaining).toLocaleString('en-IN')} will wait
              {allowance.autoResume ? ' and go out automatically as allowance frees up.' : ' — press “Send remaining” on the broadcast later.'}
            </p>
          )}
        </li>

        <li className="space-y-3 rounded-lg border border-border bg-card shadow-elevation-md p-4">
          <p className="text-sm font-medium text-foreground">3. How it is sent</p>

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={!!sendOptions.background}
              onChange={(e) => onSendOptionsChange({ ...sendOptions, background: e.target.checked })}
              disabled={isProcessing}
            />
            <span>
              <span className="block text-sm text-foreground">Send in the background</span>
              <span className="block text-xs text-muted-foreground">
                The server does the sending, so it carries on if you close this page, lock your phone or quit the browser. Open the
                broadcast any time to see how many people it has reached. You can pause or cancel it there.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={!!sendOptions.engagedFirst}
              onChange={(e) => onSendOptionsChange({ ...sendOptions, engagedFirst: e.target.checked || undefined })}
              disabled={isProcessing}
            />
            <span>
              <span className="block text-sm text-foreground">Send people who engage first</span>
              <span className="block text-xs text-muted-foreground">
                People who replied to or read earlier broadcasts go first, so the first batch reaches the most responsive part of
                your list. Everyone else follows.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={!!batchSize}
              onChange={(e) =>
                onSendOptionsChange({
                  ...sendOptions,
                  batchSize: e.target.checked ? Math.max(1, Math.ceil((recipients ?? 1000) / 3)) : undefined,
                })
              }
              disabled={isProcessing || recipients === null}
            />
            <span>
              <span className="block text-sm text-foreground">Send in batches</span>
              <span className="block text-xs text-muted-foreground">
                The first batch goes out now. The rest wait and go out one batch a day, which keeps each day small and protects your
                number’s quality rating.
              </span>
            </span>
          </label>

          {batchSize && recipients ? (
            <div className="space-y-2 pl-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Split into</span>
                {[2, 3, 4, 6].map((parts) => (
                  <button
                    key={parts}
                    type="button"
                    disabled={isProcessing}
                    onClick={() => onSendOptionsChange({ ...sendOptions, batchSize: Math.max(1, Math.ceil(recipients / parts)) })}
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${
                      batchCount === parts ? 'border-foreground bg-foreground text-background' : 'border-border text-foreground'
                    }`}
                  >
                    {parts} batches
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="batch-size" className="text-xs text-muted-foreground">
                  People per batch
                </label>
                <Input
                  id="batch-size"
                  type="number"
                  min={1}
                  max={recipients}
                  value={batchSize}
                  disabled={isProcessing}
                  onChange={(e) => {
                    const n = Math.floor(Number(e.target.value));
                    onSendOptionsChange({ ...sendOptions, batchSize: Number.isFinite(n) && n > 0 ? Math.min(n, recipients) : 1 });
                  }}
                  className="h-8 w-28"
                />
              </div>
              <p role="status" className="text-xs text-foreground">
                {batchCount === 1
                  ? 'Everyone fits in one batch, so this sends all at once.'
                  : `${batchCount} batches of up to ${batchSize.toLocaleString('en-IN')} people: the first goes out now, then one batch a day (around 9:30 am IST).`}
              </p>
              {batchCount !== null && batchCount > 1 && allowance && !allowance.autoResume && (
                <p role="status" className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">
                  “Continue automatically” is off, so the later batches won’t go out by themselves. Switch it on in Sending limits, or
                  press “Send remaining” on the broadcast each day.
                </p>
              )}
              {allowance && allowance.remaining !== null && batchSize > allowance.remaining && (
                <p role="status" className="text-xs text-muted-foreground">
                  Today’s daily limit leaves room for about {allowance.remaining.toLocaleString('en-IN')} people, so the first batch
                  will be smaller than this.
                </p>
              )}
            </div>
          ) : null}
        </li>

        <li className="rounded-lg border border-border bg-card shadow-elevation-md p-4">
          <p className="text-sm font-medium text-foreground">4. Estimated cost</p>
          <p className="mt-1 text-sm text-foreground">
            {rate === null || recipients === null ? (
              <SkeletonRegion label="Estimating the cost" className="inline-block">
                <Skeleton className="h-4 w-56 max-w-full" />
              </SkeletonRegion>
            ) : rate === 'unavailable' ? (
              <span className="text-muted-foreground">
                Meta bills each delivered {template.category.toLowerCase()} message to your WhatsApp account. There isn’t
                enough recent spend data here to estimate this one.
              </span>
            ) : (
              <>
                About <span className="font-semibold">{fmt(rate.perMessage * recipients, rate.currency)}</span>{' '}
                <span className="text-muted-foreground">
                  ({recipients.toLocaleString('en-IN')} × ~{fmt(rate.perMessage, rate.currency)}, based on your last 30 days of{' '}
                  {template.category.toLowerCase()} messages)
                </span>
              </>
            )}
          </p>
        </li>
      </ol>

      {isProcessing && (
        <div role="status" className="rounded-lg border border-border bg-card shadow-elevation-md p-4">
          <div className="mb-2 flex items-center justify-between gap-3 text-sm">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {totalToSend
                ? `Sending ${sentSoFar.toLocaleString('en-IN')} of ${totalToSend.toLocaleString('en-IN')}…`
                : 'Preparing recipients…'}
            </p>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted">
            <div
              className="h-1.5 rounded-full bg-foreground transition-all duration-300"
              style={{ width: `${totalToSend ? Math.round((sentSoFar / totalToSend) * 100) : 5}%` }}
            />
          </div>
          <p className="mt-2 text-xs font-medium text-foreground">Keep this tab open until it finishes — closing it stops the send.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 sticky bottom-0 z-10 border-t border-border bg-background py-4">
        <Button variant="outline" onClick={onBack} disabled={isProcessing}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('back')}
        </Button>
        <Button onClick={() => setConfirmOpen(true)} disabled={!canSend}>
          <Send className="h-4 w-4" aria-hidden />
          {recipients === null ? t('scheduleSend.sendNow') : `Send to ${recipients.toLocaleString('en-IN')} people`}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={batchSize && batchCount && batchCount > 1 ? `Start sending in ${batchCount} batches?` : `Send to ${recipients?.toLocaleString('en-IN') ?? '…'} people now?`}
        description={`“${template.name}” goes out on WhatsApp immediately. It can’t be unsent.`}
        consequences={[
          ...(sendOptions.background
            ? ['Sends in the background: you can close this page once it starts']
            : ['Keep this tab open until sending finishes']),
          ...(batchSize && batchCount && batchCount > 1
            ? [`${batchCount} batches of up to ${batchSize.toLocaleString('en-IN')}: the first goes now, the rest one a day`]
            : []),
          ...(rate && rate !== 'unavailable' && recipients
            ? [`Cost roughly ${fmt(rate.perMessage * recipients, rate.currency)}, billed by Meta`]
            : []),
        ]}
        confirmLabel={`Send to ${recipients?.toLocaleString('en-IN') ?? ''} people`}
        onConfirm={() => {
          setConfirmOpen(false);
          onSend();
        }}
      />
    </div>
  );
}
