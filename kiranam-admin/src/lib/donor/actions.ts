'use client';

import type { SupabaseClient } from '@supabase/supabase-js';
import { openRazorpayCheckout } from './razorpay';
import { handoffTokenFor } from './handoff';
import { friendlyError } from './errors';

// Donor-side payment actions for kiranam.online. They call the SAME Supabase
// Edge Functions and write the SAME tables as the Android app
// (kiranam-app/src/context/AppContext.tsx: makeRazorpayPayment,
// enableAutopay, disableAutopay, setCommitmentAmount, applySuccessfulPayment),
// so a payment made here shows up in the app straight away.

export const MONTHLY_LABEL = 'Monthly Contribution';
export const MIN_MONTHLY_AMOUNT = 30;

export interface DonorProfile {
  id: string;
  fullName: string;
  phone: string;
  email: string;
}

export interface Commitment {
  monthlyAmount: number;
  autopayEnabled: boolean;
  mandateStatus: string | null;
  nextDueDate: string | null;
  paused: boolean;
}

/** Turns a supabase.functions.invoke error into the function's own message. */
async function edgeError(error: unknown, fallback: string): Promise<string> {
  const ctx = (error as { context?: unknown })?.context;
  if (ctx instanceof Response) {
    try {
      const body = await ctx.clone().json();
      if (body?.error) return friendlyError(String(body.error));
    } catch {
      /* not JSON */
    }
  }
  return fallback;
}

/** The signed-in person's access token, whichever way they signed in. */
async function accessTokenFor(supabase: SupabaseClient): Promise<string | null> {
  const handed = handoffTokenFor(supabase);
  if (handed) return handed;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Calls a payment Edge Function through our own /api/donor/functions route
 * (the functions don't accept browser calls directly — no CORS). Same
 * { data, error } shape as supabase.functions.invoke, so edgeError() works. */
async function invokeFn(
  supabase: SupabaseClient,
  name: string,
  body: Record<string, unknown>,
): Promise<{ data: any; error: { context?: Response } | null }> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const token = await accessTokenFor(supabase);
  if (!token) return { data: null, error: {} };
  try {
    const res = await fetch(`/api/donor/functions/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    if (!res.ok) return { data: null, error: { context: res } };
    return { data: await res.json().catch(() => null), error: null };
  } catch {
    return { data: null, error: {} };
  }
}

export async function loadDonor(supabase: SupabaseClient, uid: string) {
  const [{ data: profile }, { data: commitment }, { data: payments }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, phone, email').eq('id', uid).maybeSingle(),
    supabase
      .from('commitments')
      .select('monthly_amount, autopay_enabled, mandate_status, next_due_date, contribution_paused')
      .eq('contributor_id', uid)
      .maybeSingle(),
    supabase
      .from('contributions')
      .select('id, amount, label, status, created_at, transaction_ref')
      .eq('contributor_id', uid)
      .in('status', ['success'])
      .order('created_at', { ascending: false })
      .limit(5),
  ]);
  return {
    profile: profile
      ? {
          id: profile.id as string,
          fullName: (profile.full_name as string | null) ?? '',
          phone: (profile.phone as string | null) ?? '',
          email: (profile.email as string | null) ?? '',
        }
      : null,
    commitment: commitment
      ? {
          monthlyAmount: Number(commitment.monthly_amount) || 0,
          autopayEnabled: !!commitment.autopay_enabled,
          mandateStatus: (commitment.mandate_status as string | null) ?? null,
          nextDueDate: (commitment.next_due_date as string | null) ?? null,
          paused: !!commitment.contribution_paused,
        }
      : null,
    payments: (payments ?? []).map((p) => ({
      id: p.id as string,
      amount: Number(p.amount) || 0,
      label: (p.label as string | null) ?? '',
      createdAt: p.created_at as string,
    })),
  };
}

/** Same rule as the app: next_due_date in the future means this cycle is paid. */
export function isPaidThisCycle(c: Commitment | null): boolean {
  return !!c?.nextDueDate && new Date(c.nextDueDate).getTime() > Date.now();
}

export function autopayHealthy(c: Commitment | null): boolean {
  return !!c?.autopayEnabled && (c.mandateStatus === 'authenticated' || c.mandateStatus === 'active');
}

/** One-time payment: monthly contribution (no campaignId) or a campaign donation. */
export async function payOnce(
  supabase: SupabaseClient,
  donor: DonorProfile,
  input: { amount: number; label: string; campaignId?: string },
): Promise<{ id: string }> {
  const { data: order, error: orderError } = await invokeFn(supabase, 'create-razorpay-order', { amount: input.amount, label: input.label, campaignId: input.campaignId });
  if (orderError || !order) throw new Error(await edgeError(orderError, 'Could not start the payment. Please try again.'));

  const result = await openRazorpayCheckout({
    key: order.keyId,
    orderId: order.orderId,
    amountPaise: order.amount,
    currency: order.currency,
    description: input.label,
    prefill: { name: donor.fullName || undefined, email: donor.email || undefined, contact: donor.phone || undefined },
  });

  const { data: verified, error: verifyError } = await invokeFn(supabase, 'verify-razorpay-payment', {
      razorpay_order_id: result.razorpay_order_id,
      razorpay_payment_id: result.razorpay_payment_id,
      razorpay_signature: result.razorpay_signature,
    });
  if (verifyError || !verified?.record) {
    throw new Error(
      await edgeError(
        verifyError,
        'Your payment went through but we couldn’t confirm it yet. It will appear in the app shortly — please don’t pay again.',
      ),
    );
  }

  await afterSuccessfulPayment(supabase, donor.id, input.amount, input.label, verified.record);
  return { id: (verified.record.transaction_ref as string) || (verified.record.id as string) };
}

/** Mirrors the app's applySuccessfulPayment bookkeeping. Best effort: the
 * payment itself is already recorded by verify-razorpay-payment. */
async function afterSuccessfulPayment(
  supabase: SupabaseClient,
  uid: string,
  amount: number,
  label: string,
  record: { id: string; transaction_ref?: string | null; created_at: string },
) {
  if (label === MONTHLY_LABEL) {
    const next = new Date();
    next.setMonth(next.getMonth() + 1);
    const { error } = await supabase.from('commitments').upsert(
      {
        contributor_id: uid,
        monthly_amount: amount,
        // A one-off payment never implies autopay — only a verified mandate does.
        autopay_enabled: false,
        next_due_date: next.toISOString().slice(0, 10),
      },
      { onConflict: 'contributor_id' },
    );
    if (error) console.error('Failed to update commitment after payment:', error.message);
  }

  const id = record.transaction_ref || record.id;
  const date = new Date(record.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const receiptLink = `/receipt?id=${encodeURIComponent(id)}&amount=${amount}&date=${encodeURIComponent(date)}&label=${encodeURIComponent(label)}`;
  const { error: notifyError } = await supabase.rpc('notify', {
    p_profile_id: uid,
    p_title: 'Payment Successful',
    p_body: `Your ₹${amount.toLocaleString('en-IN')} payment for "${label}" was successful.`,
    p_category: label === MONTHLY_LABEL ? 'contribution' : 'campaign',
    p_deep_link: receiptLink,
  });
  if (notifyError) console.error('Failed to create payment notification:', notifyError.message);
}

/** Saves the monthly amount without paying (and without touching autopay). */
export async function saveMonthlyAmount(supabase: SupabaseClient, uid: string, amount: number) {
  const { error } = await supabase
    .from('commitments')
    .upsert({ contributor_id: uid, monthly_amount: amount }, { onConflict: 'contributor_id' });
  if (error) throw new Error('Could not save your monthly amount. Please try again.');
}

/** Sets up a Razorpay Subscription (UPI Autopay / card mandate). If autopay is
 * already on at a different amount, the old mandate is cancelled first, same
 * as the app — a mandate's ceiling can't be changed in place. */
export async function setUpAutopay(
  supabase: SupabaseClient,
  donor: DonorProfile,
  amount: number,
  current: Commitment | null,
) {
  if (current?.autopayEnabled && current.monthlyAmount !== amount) {
    await turnOffAutopay(supabase);
  }

  const { data: sub, error: subError } = await invokeFn(supabase, 'create-razorpay-subscription', { amount });
  if (subError || !sub) throw new Error(await edgeError(subError, 'Could not start autopay setup. Please try again.'));

  const result = await openRazorpayCheckout({
    key: sub.keyId,
    subscriptionId: sub.subscriptionId,
    description: 'Monthly Autopay Authorization',
    prefill: { name: donor.fullName || undefined, email: donor.email || undefined, contact: donor.phone || undefined },
  });

  const { data: verified, error: verifyError } = await invokeFn(supabase, 'verify-razorpay-subscription', {
      razorpay_subscription_id: result.razorpay_subscription_id,
      razorpay_payment_id: result.razorpay_payment_id,
      razorpay_signature: result.razorpay_signature,
    });
  if (verifyError || !verified?.record) {
    throw new Error(await edgeError(verifyError, 'We couldn’t confirm autopay yet. Check the app in a few minutes.'));
  }
}

export async function turnOffAutopay(supabase: SupabaseClient) {
  const { error } = await invokeFn(supabase, 'cancel-razorpay-subscription', {});
  if (error) throw new Error(await edgeError(error, 'Could not turn off autopay. Please try again.'));
}

export { formatRupees, formatDueDate } from './format';
