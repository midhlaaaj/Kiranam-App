import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Href } from 'expo-router';
import { supabase } from '@/lib/supabase';

// iPhone takes no payments in the app. Defined here, not imported, so the
// value is fixed at build time and the Android-only payment branches below
// are left out of the iOS bundle (see utils/webPayments.ts).
const PAYMENTS_ON_WEBSITE = process.env.EXPO_OS === 'ios';

const welcomeSeenKey = (uid: string) => `kiranam.volunteerWelcomeSeen.${uid}`;
const rejectionSeenKey = (uid: string) => `kiranam.rejectionAckedApplicationId.${uid}`;

export async function hasSeenCoordinatorWelcome(uid: string): Promise<boolean> {
  const seen = await AsyncStorage.getItem(welcomeSeenKey(uid));
  return seen === '1';
}

export async function markCoordinatorWelcomeSeen(uid: string): Promise<void> {
  await AsyncStorage.setItem(welcomeSeenKey(uid), '1');
}

// Stores the id of the most recently *acknowledged* rejected application —
// not a plain boolean — so a reapply-then-reject-again cycle surfaces the
// rejection screen again instead of staying silently suppressed forever.
export async function markRejectionAcknowledged(uid: string, applicationId: string): Promise<void> {
  await AsyncStorage.setItem(rejectionSeenKey(uid), applicationId);
}

async function getLatestApplication(uid: string) {
  const { data, error } = await supabase
    .from('coordinator_applications')
    .select('id, status')
    .eq('profile_id', uid)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  // Throw rather than treating a failed lookup as "no application" — callers
  // catch and offer a retry instead of silently routing to the wrong place.
  if (error) throw new Error(error.message);
  return data;
}

// Returns '/coordinator-rejected' if the latest application was rejected and
// hasn't been acknowledged yet for this uid, else null. Split out from
// resolvePostAuthRoute so pending.tsx's already-active-contributor fast
// path (which must never get blocked waiting on '/pending') can still
// catch a fresh rejection without going through the full resolver.
export async function checkFreshRejection(uid: string): Promise<Href | null> {
  const application = await getLatestApplication(uid);
  if (application?.status !== 'rejected') return null;
  const ackedId = await AsyncStorage.getItem(rejectionSeenKey(uid));
  if (ackedId === application.id) return null;
  return '/coordinator-rejected';
}

// Single source of truth for "where does an approved coordinator go next" —
// called from otp.tsx (fresh login), index.tsx (session already active),
// pending.tsx (manual recheck), and coordinator-welcome.tsx (after the
// welcome page itself). Duplicating this decision across call sites is
// exactly the kind of drift that caused two earlier bugs this session
// (a stray router.push in otp.tsx and register.tsx where every other
// screen in the same flow had already moved to router.replace) — one
// function, everyone calls it. Return type is expo-router's own `Href`
// (not a loose custom shape) so it satisfies typed-routes' literal
// pathname union directly at every call site.
export async function resolveApprovedCoordinatorRoute(uid: string): Promise<Href> {
  const seenWelcome = await hasSeenCoordinatorWelcome(uid);
  if (!seenWelcome) {
    return '/coordinator-welcome';
  }

  // Same "does this coordinator already have a commitment" gate used at
  // signup for contributors — deferred to approval time for coordinators
  // since asking before an admin has actually approved them doesn't make
  // sense. Gated on real data (not a one-time flag) so it naturally stops
  // appearing the moment they've actually set one.
  const { data: commitment, error: commitmentError } = await supabase
    .from('commitments')
    .select('id')
    .eq('contributor_id', uid)
    .maybeSingle();
  if (commitmentError) throw new Error(commitmentError.message);

  // iPhone: the monthly amount is set on the website, never in the app.
  if (!commitment && !PAYMENTS_ON_WEBSITE) {
    return { pathname: '/choose-amount', params: { onboarding: '1', role: 'coordinator' } };
  }
  return '/(coordinator-tabs)/dashboard';
}

// Single source of truth for "where does a just-authenticated user land" —
// called from otp.tsx (post-verify) and index.tsx (session already
// active). Same duplication-avoidance rationale as resolveApprovedCoordinatorRoute
// above: this exact profile-role/application-status branch used to be
// copy-pasted across both call sites.
export async function resolvePostAuthRoute(uid: string): Promise<Href> {
  const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
  if (profileError) throw new Error(profileError.message);
  const application = await getLatestApplication(uid);

  // The role is what grants access, not the application row: coordinators
  // registered directly by an admin never filed an application.
  if (profile?.role === 'coordinator') {
    return resolveApprovedCoordinatorRoute(uid);
  }

  const rejectedRoute = await checkFreshRejection(uid);
  if (rejectedRoute) return rejectedRoute;

  if (application?.status === 'pending' || application?.status === 'approved') {
    // A contributor who applied from their Profile already has a working Home.
    // They see the "under review" screen once, right after applying, and are not
    // sent back to it on every launch; approval and rejection still get their own
    // screens (above). Only someone with no commitment yet (a coordinator-only
    // applicant) has nowhere else to go and waits on /pending.
    const { data: commitment, error: commitmentError } = await supabase
      .from('commitments')
      .select('id')
      .eq('contributor_id', uid)
      .maybeSingle();
    if (commitmentError) throw new Error(commitmentError.message);
    if (commitment) return '/(tabs)/home';
    return '/pending';
  }
  return '/(tabs)/home';
}

/** Where a just-authenticated user goes next. Accounts an admin created
 * (contributors/coordinators registered in the admin panel) already have a
 * name, role, KK number and payment history, but have never accepted the
 * terms — `terms_accepted_at` is only ever set by the app's own sign-up
 * screen. They get that screen once ("claim"), prefilled with what the admin
 * entered, then carry on normally; saving updates their existing profile, so
 * nothing already attached to the account is lost. */
export async function resolveEntryRoute(uid: string): Promise<Href> {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('full_name, role, terms_accepted_at, whatsapp_consent')
    .eq('id', uid)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);

  // Admins sign in to the admin panel, never through this onboarding — and
  // saving it would overwrite their role.
  // WhatsApp consent is required for everyone: accounts created before it was
  // (self-signed-up without ticking it, or created by an admin) are asked once.
  if ((!profile?.terms_accepted_at || !profile?.whatsapp_consent) && profile?.role !== 'admin') {
    const claiming = !!profile?.full_name;
    return {
      pathname: '/register',
      params: { role: profile?.role === 'coordinator' ? 'coordinator' : 'contributor', ...(claiming ? { claim: '1' } : {}) },
    };
  }
  return resolvePostAuthRoute(uid);
}

/** Re-reads whether this account's role is already 'coordinator'. Used by the
 * pending screen to tell "still under review" apart from "approved, role not
 * applied yet". */
export async function fetchIsCoordinatorRole(uid: string): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.role === 'coordinator';
}

/** Whether the latest application has been approved by an admin. */
export async function fetchApplicationStatus(uid: string): Promise<string | null> {
  const application = await getLatestApplication(uid);
  return application?.status ?? null;
}
