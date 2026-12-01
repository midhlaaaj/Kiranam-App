'use server';

import { verifyAdmin } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { addOfflinePayment, type OfflinePaymentState } from '../contributors/actions';

export type { OfflinePaymentState };

export interface ManualContributionOptions {
  contributors: {
    id: string;
    full_name: string | null;
    phone: string | null;
    kk_number: string | null;
    monthlyAmount: number | null;
    paidThisMonth: boolean;
  }[];
  campaigns: { id: string; title: string }[];
}

// Fetched client-side by ManualContributionButton on mount rather than
// awaited in the Contributions page itself, so the page's title/action
// button can render immediately instead of waiting on these DB round-trips.
// The picker inside the (initially closed) modal is the only thing that
// needs this data.
const PAGE = 1000;

/** The API returns at most 1000 rows per request, so read a long list in pages.
 * Without this the picker only ever saw the first 1000 contributors by name. */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

export async function getManualContributionOptions(): Promise<ManualContributionOptions> {
  await verifyAdmin();
  const supabase = await createClient();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const [rawContributors, commitments, campaignsResult, paidThisMonthRows] = await Promise.all([
    fetchAll<{ id: string; full_name: string | null; phone: string | null; kk_number: string | null }>((from, to) =>
      supabase
        .from('profiles')
        .select('id, full_name, phone, kk_number')
        .eq('role', 'contributor')
        .not('phone', 'is', null)
        .order('full_name', { ascending: true })
        .order('id')
        .range(from, to)
    ),
    fetchAll<{ contributor_id: string; monthly_amount: number | string }>((from, to) =>
      supabase.from('commitments').select('contributor_id, monthly_amount').order('contributor_id').range(from, to)
    ),
    supabase.from('campaigns').select('id, title').eq('status', 'active').order('title', { ascending: true }),
    fetchAll<{ contributor_id: string }>((from, to) =>
      supabase
        .from('contributions')
        .select('contributor_id')
        .eq('status', 'success')
        .gte('created_at', monthStart)
        .order('id')
        .range(from, to)
    ),
  ]);
  const activeCampaigns = campaignsResult.data;

  const monthlyAmountByContributor = new Map(commitments.map((c) => [c.contributor_id, Number(c.monthly_amount)]));
  const paidThisMonthIds = new Set(paidThisMonthRows.map((r) => r.contributor_id));
  const contributors = rawContributors.map((c) => ({
    ...c,
    monthlyAmount: monthlyAmountByContributor.get(c.id) ?? null,
    paidThisMonth: paidThisMonthIds.has(c.id),
  }));

  return { contributors, campaigns: activeCampaigns || [] };
}

/** Same offline-payment recording as a contributor's own detail page, just
 * entered from the global Contributions list — the contributor is picked in
 * the form instead of being implied by the page you're on.
 *
 * verifyAdmin() is called explicitly here too, even though addOfflinePayment
 * already checks it internally — this function currently only works because
 * it delegates there, and a future refactor that stops delegating shouldn't
 * silently lose the auth check. */
export async function recordManualContribution(
  _prevState: OfflinePaymentState,
  formData: FormData
): Promise<OfflinePaymentState> {
  await verifyAdmin();

  const contributorId = String(formData.get('contributor_id') || '').trim();
  if (!contributorId) return { error: 'Select a contributor.' };

  return addOfflinePayment(contributorId, _prevState, formData);
}
