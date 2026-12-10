import React, { createContext, useState, useEffect, useContext, useCallback, useRef, useMemo } from 'react';
import { AppState, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import * as FileSystem from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';
import { formatMoney, formatDate, getDeviceLocale } from '@/utils/format';
import { peekPendingReferralCode, clearPendingReferralCode } from '@/utils/referral';
import { friendlyError, getEdgeFunctionErrorMessage, getRazorpayCheckoutErrorMessage } from '@/utils/errors';
import { getRazorpayCheckout } from '@/utils/razorpayCheckout';

// Interfaces for our app types
export interface Campaign {
  id: string;
  title: string;
  status: 'active' | 'completed';
  pct: number;
  raised: number;
  goal: number;
  raisedFmt: string;
  goalFmt: string;
  description: string;
  coverImageUrl: string | null;
  galleryUrls: string[];
}

export interface PaymentRecord {
  id: string;
  date: string;
  label: string;
  amount: number;
  ok: boolean;
  failed: boolean;
}

export interface NotificationRecord {
  id: string;
  isContribution: boolean;
  isCampaign: boolean;
  isSystem: boolean;
  title: string;
  desc: string;
  time: string;
  unread: boolean;
  cat: 'contribution' | 'campaign' | 'system';
  /** Relative in-app route to navigate to on tap (e.g. "/campaign-detail?id=…").
   * Null for purely informational notifications. */
  deepLink: string | null;
}

export interface EventRecord {
  id: string;
  title: string;
  dateStr: string;
  timeStr: string;
  location: string;
  isPast: boolean;
  desc: string;
  coverImageUrl: string | null;
  galleryUrls: string[];
}

export interface ContributorNote {
  id: string;
  body: string;
  createdAt: string;
}

export interface CoordinatorMember {
  id: string;
  name: string;
  phone: string;
  joinedLabel: string;
  status: 'active' | 'due' | 'overdue' | 'inactive';
  monthlyAmount: number;
}

interface AppContextType {
  // Auth / user state
  phone: string;
  setPhone: (phone: string) => void;
  userName: string;
  setUserName: (name: string) => void;
  userEmail: string;
  setUserEmail: (email: string) => void;
  isEmailVerified: boolean;
  emailReceipt: (receipt: { txnId: string; amount: number; label: string; dateStr: string; pdfBase64: string }) => Promise<{ error: string | null }>;
  userAvatarUrl: string;
  isLoggedIn: boolean;
  isCoordinator: boolean;
  myReferralCode: string;
  // True until the coordinator has deliberately changed their code away from
  // the auto-generated FIRSTNAME+YEAR default — drives the coordinator
  // dashboard's "set up your referral code" checklist item.
  isReferralCodeDefault: boolean;
  // True once at least one contributor has signed up using this
  // coordinator's referral code — distinct from coordinatorMembers.length,
  // which also includes admin-assigned contributors.
  hasReferredContributor: boolean;
  updateReferralCode: (code: string) => Promise<{ error: string | null }>;

  // Auth actions (backed by Supabase)
  signInWithPhone: (phoneE164: string) => Promise<{ error: string | null }>;
  verifyOtpCode: (phoneE164: string, token: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ error: string | null }>;
  saveProfile: (fields: {
    fullName: string;
    phone: string;
    role: 'contributor' | 'coordinator';
    whatsappConsent?: boolean;
    whatsappUpdatesConsent?: boolean;
    pushUpdatesConsent?: boolean;
    referralCode?: string;
  }) => Promise<{ error: string | null }>;
  /** Optional WhatsApp campaign news/events (broadcasts). Login codes,
   * receipts and reminders are covered by the required consent instead. */
  whatsappUpdates: boolean;
  setWhatsappUpdates: (on: boolean) => Promise<{ error: string | null }>;
  /** Optional promotional push (admin broadcasts about campaigns, events,
   * news) — Guideline 4.5.4. Off unless the person opted in. Transactional
   * pushes (receipts, reminders) are not affected. */
  pushUpdates: boolean;
  setPushUpdates: (on: boolean) => Promise<{ error: string | null }>;
  updateName: (fullName: string) => Promise<{ error: string | null }>;
  updateEmail: (email: string) => Promise<{ error: string | null }>;
  updateProfilePhoto: (localUri: string) => Promise<{ error: string | null; url?: string }>;
  applyForCoordinator: (motivation: string) => Promise<{ error: string | null }>;

  // App settings & configuration
  profileLoading: boolean;
  hasCommitment: boolean;
  commitmentAmount: number;
  setCommitmentAmount: (amount: number) => Promise<{ error: string | null }>;
  isAutopayEnabled: boolean;
  mandateStatus: string | null;
  enableAutopay: (amount: number) => Promise<{ error: string | null }>;
  disableAutopay: () => Promise<{ error: string | null }>;
  contributionPaused: boolean;
  setContributionPaused: (paused: boolean) => Promise<{ error: string | null }>;
  nextDueDate: string;
  setNextDueDate: (date: string) => void;
  isPaidThisCycle: boolean;

  // Data lists (loaded from Supabase)
  campaigns: Campaign[];
  payments: PaymentRecord[];
  notifications: NotificationRecord[];
  events: EventRecord[];
  coordinatorMembers: CoordinatorMember[];
  totalContributed: number;
  campaignGiving: number;

  // App Actions
  makeRazorpayPayment: (amount: number, label: string, campaignId?: string, allowRepeat?: boolean) => Promise<PaymentRecord>;
  recordOfflineContribution: (
    contributorId: string,
    amount: number,
    campaignId: string | null,
    label: string,
    note?: string
  ) => Promise<{ error: string | null }>;
  fetchContributorNotes: (contributorId: string) => Promise<{ notes: ContributorNote[]; error: string | null }>;
  addContributorNote: (contributorId: string, body: string) => Promise<{ error: string | null }>;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteAllNotifications: () => Promise<void>;
  addCampaign: (campaign: Omit<Campaign, 'id' | 'raisedFmt' | 'goalFmt' | 'pct'>) => void;

  // Manual refresh (pull-to-refresh) — data also auto-syncs via realtime
  // subscriptions and foreground/interval polling, see AppProvider.
  refreshCampaigns: () => Promise<void>;
  refreshEvents: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  refreshAll: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// Profile photos only ever show as a small circle.
const AVATAR_MAX_SIDE = 512;

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};

const formatJoinedLabel = (isoDate: string) => {
  return `Joined ${formatDate(isoDate, { month: 'short', year: 'numeric' })}`;
};

const formatDueDateLabel = (isoDate: string | null) => {
  if (!isoDate) return '';
  return formatDate(isoDate, { month: 'short', day: 'numeric', year: 'numeric' });
};

const deriveMemberStatus = (commitment?: {
  monthly_amount: number;
  autopay_enabled: boolean;
  next_due_date: string | null;
} | null): CoordinatorMember['status'] => {
  if (!commitment || !commitment.autopay_enabled) return 'inactive';
  if (!commitment.next_due_date) return 'active';
  const diffDays = (new Date(commitment.next_due_date).getTime() - Date.now()) / 86400000;
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 7) return 'due';
  return 'active';
};

// Supabase stores auth phone numbers without a leading "+" (e.g. "918086623316"),
// but the rest of the app treats `phone` as full E.164 with the "+" prefix.
const normalizePhone = (raw: string) => (raw && !raw.startsWith('+') ? `+${raw}` : raw);
// The reverse, for writes: handle_new_user's trigger-created row already
// holds phone in Supabase's no-"+" form (copied straight from
// auth.users.phone), so any app-side write to profiles.phone must match
// that same canonical form — otherwise the same real number can end up
// stored as two different-looking strings across rows, defeating the
// UNIQUE constraint's ability to actually catch a real duplicate.
const denormalizePhone = (e164: string) => e164.replace(/^\+/, '');

// Best-effort — silently no-ops on a simulator, in Expo Go (remote push
// isn't supported there as of SDK 53+), or if the user declines the
// permission prompt. Upserts on `token` (not `profile_id`) so the same
// physical device switching between accounts doesn't leave stale rows
// pointed at the wrong profile.
const registerPushToken = async (profileId: string) => {
  try {
    if (!Device.isDevice) return;
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await supabase
      .from('push_tokens')
      .upsert(
        { profile_id: profileId, token: data, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
        { onConflict: 'token' }
      );
  } catch (e) {
    console.error('Failed to register push token:', e);
  }
};

const ensureReferralCode = async (
  uid: string,
  fullName: string
): Promise<{ code: string; isDefault: boolean }> => {
  const firstName = (fullName.split(' ')[0] || 'VOL').toUpperCase().replace(/[^A-Z]/g, '') || 'VOL';

  const { data: existing } = await supabase
    .from('referrals')
    .select('referral_code, created_at')
    .eq('coordinator_id', uid)
    .maybeSingle();
  if (existing?.referral_code) {
    // Compare against what the default WOULD have been using the row's own
    // creation year, not the current year — a coordinator who signed up last
    // year and never touched their code must not look "customized" just
    // because the calendar moved on.
    const createdYear = new Date(existing.created_at).getFullYear();
    return { code: existing.referral_code, isDefault: existing.referral_code === `${firstName}${createdYear}` };
  }

  const year = new Date().getFullYear();
  const baseCode = `${firstName}${year}`;

  // referrals.referral_code has a UNIQUE constraint, so two coordinators with
  // the same first name colliding on the base code is expected — retry with
  // a random suffix until an insert succeeds (or we give up after a few
  // tries, which would mean extraordinarily bad luck on the random space).
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = attempt === 0 ? baseCode : `${baseCode}${Math.floor(10 + Math.random() * 90)}`;
    const { data: inserted, error } = await supabase
      .from('referrals')
      .insert({ coordinator_id: uid, referral_code: candidate })
      .select('referral_code')
      .single();
    if (!error && inserted) return { code: inserted.referral_code, isDefault: inserted.referral_code === baseCode };
    // Anything other than a unique-constraint violation isn't worth retrying.
    if (error && error.code !== '23505') break;
  }

  // Every attempt collided (or a non-collision error occurred) — fall back
  // to a fully random suffix that's astronomically unlikely to collide.
  // Its own randomness means it'll never equal baseCode, so isDefault is
  // always false here — reasonable, since a collision this persistent is
  // itself an unusual case not worth representing as "still the default."
  const desperateCode = `${baseCode}${Math.floor(1000 + Math.random() * 9000)}`;
  const { data: last } = await supabase
    .from('referrals')
    .insert({ coordinator_id: uid, referral_code: desperateCode })
    .select('referral_code')
    .single();
  return { code: last?.referral_code ?? desperateCode, isDefault: false };
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);

  const [phone, setPhone] = useState('');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userAvatarUrl, setUserAvatarUrl] = useState('');
  const [isCoordinator, setIsCoordinator] = useState(false);
  const [myReferralCode, setMyReferralCode] = useState('');
  const [isReferralCodeDefault, setIsReferralCodeDefault] = useState(true);
  const [hasReferredContributor, setHasReferredContributor] = useState(false);

  const [profileLoading, setProfileLoading] = useState(true);
  const [hasCommitment, setHasCommitment] = useState(false);
  const [commitmentAmount, setCommitmentAmountState] = useState(500);
  const [isAutopayEnabled, setAutopayEnabledState] = useState(false);
  const [mandateStatus, setMandateStatus] = useState<string | null>(null);
  const [contributionPaused, setContributionPausedState] = useState(false);
  const [whatsappUpdates, setWhatsappUpdatesState] = useState(true);
  const [pushUpdates, setPushUpdatesState] = useState(false);
  const [nextDueDate, setNextDueDateState] = useState('');
  // Raw ISO next_due_date, kept alongside the formatted display string so
  // payment code can compare it to "today" without re-parsing display text.
  const [nextDueDateIso, setNextDueDateIso] = useState<string | null>(null);

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [coordinatorMembers, setCoordinatorMembers] = useState<CoordinatorMember[]>([]);


  // Keep the latest userName available inside async callbacks without re-subscribing.
  const userNameRef = useRef(userName);
  const userEmailRef = useRef(userEmail);
  // Lets refreshUserData stay referentially stable across token refreshes
  // (which replace `session`) instead of re-subscribing every realtime
  // channel that depends on it.
  const sessionRef = useRef(session);

  // "Now" for render-time date comparisons (e.g. isPaidThisCycle). Kept in
  // state so render stays pure; refreshed every minute and on app resume.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = setInterval(tick, 60000);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') tick();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, []);
  useEffect(() => {
    userNameRef.current = userName;
    userEmailRef.current = userEmail;
    sessionRef.current = session;
  });

  // Clears everything scoped to the signed-in user. Called from the auth
  // handlers below when the session goes away, rather than from an effect on
  // `session`, so signing out doesn't trigger a synchronous setState cascade.
  const resetUserData = useCallback(() => {
    setUserName('');
    setUserEmail('');
    setUserAvatarUrl('');
    setPhone('');
    setIsCoordinator(false);
    setMyReferralCode('');
    setIsReferralCodeDefault(true);
    setHasReferredContributor(false);
    setPayments([]);
    setNotifications([]);
    setCoordinatorMembers([]);
    setHasCommitment(false);
    setCommitmentAmountState(500);
    setAutopayEnabledState(false);
    setMandateStatus(null);
    setContributionPausedState(false);
    setWhatsappUpdatesState(true);
    setPushUpdatesState(false);
    setNextDueDateState('');
    setProfileLoading(false);
  }, []);

  // Track auth session
  useEffect(() => {
    const applySession = (next: Session | null) => {
      if (!next) resetUserData();
      // A different user signing in shows the loading skeletons until their
      // data lands; the same user's token refresh doesn't.
      else if (sessionRef.current?.user.id !== next.user.id) setProfileLoading(true);
      setSession(next);
    };
    supabase.auth.getSession().then(({ data }) => applySession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => applySession(sess));
    return () => listener.subscription.unsubscribe();
  }, [resetUserData]);

  // Confirming a new email (see updateEmail) happens by tapping a link outside
  // the app, so there's no in-app event for it. On resume, re-check with the
  // server: getUser() reflects a freshly-confirmed email_confirmed_at (unlike
  // the cached session), and sync_confirmed_email() writes the confirmed
  // address into profiles.email and claims any matching admin invite.
  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    const reconcileEmail = async () => {
      const { data } = await supabase.auth.getUser();
      if (cancelled || !data.user) return;
      // Only touch session state (which every consumer of `session` re-runs
      // off of) when something about the user actually changed — most
      // resumes are a no-op here, and creating a new session reference every
      // foreground was forcing the whole profile to re-fetch and flash its
      // loading skeletons for no reason.
      setSession((prev) => {
        if (!prev) return prev;
        if (prev.user.email === data.user.email && prev.user.email_confirmed_at === data.user.email_confirmed_at) {
          return prev;
        }
        return { ...prev, user: data.user };
      });
      if (data.user.email_confirmed_at) {
        const { data: result } = await supabase.rpc('sync_confirmed_email');
        if (!cancelled && result?.email && result.email !== userEmailRef.current) setUserEmail(result.email);
      }
    };

    reconcileEmail();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') reconcileEmail();
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  // Load public campaign/event data regardless of auth state
  const refreshCampaigns = useCallback(async () => {
    const { data } = await supabase.from('campaigns').select('*').eq('archived', false).order('created_at', { ascending: false });
    if (!data) return;
    const ids = data.map((c) => c.id);
    const { data: images } = ids.length
      ? await supabase.from('campaign_images').select('campaign_id, image_url').in('campaign_id', ids).order('created_at', { ascending: true })
      : { data: [] };
    const galleryByCampaign = new Map<string, string[]>();
    (images || []).forEach((img) => {
      const list = galleryByCampaign.get(img.campaign_id) || [];
      list.push(img.image_url);
      galleryByCampaign.set(img.campaign_id, list);
    });

    const today = new Date().toISOString().slice(0, 10);
    setCampaigns(data.map((c) => {
      const pct = c.goal > 0 ? Math.min(100, Math.round((Number(c.raised) / Number(c.goal)) * 100)) : 0;
      // Derived defensively at read time so a campaign shows as completed the
      // moment its goal is filled or end date passes, even if the admin panel
      // hasn't re-synced its own stored status yet.
      const isCompleted = c.status === 'completed' || pct >= 100 || (c.end_date && c.end_date < today);
      return {
        id: c.id,
        title: c.title,
        status: isCompleted ? 'completed' : 'active',
        pct,
        raised: Number(c.raised),
        goal: Number(c.goal),
        raisedFmt: Number(c.raised).toLocaleString(getDeviceLocale()),
        goalFmt: Number(c.goal).toLocaleString(getDeviceLocale()),
        description: c.description || '',
        coverImageUrl: c.cover_image_url || null,
        galleryUrls: galleryByCampaign.get(c.id) || [],
      };
    }));
  }, []);

  const refreshEvents = useCallback(async () => {
    const { data } = await supabase.from('events').select('*').order('event_date', { ascending: true });
    if (!data) return;
    const ids = data.map((e) => e.id);
    const { data: images } = ids.length
      ? await supabase.from('event_images').select('event_id, image_url').in('event_id', ids).order('created_at', { ascending: true })
      : { data: [] };
    const galleryByEvent = new Map<string, string[]>();
    (images || []).forEach((img) => {
      const list = galleryByEvent.get(img.event_id) || [];
      list.push(img.image_url);
      galleryByEvent.set(img.event_id, list);
    });

    const today = new Date().toISOString().slice(0, 10);
    setEvents(data.map((e) => ({
      id: e.id,
      title: e.title,
      dateStr: e.event_date
        ? formatDate(e.event_date, { weekday: 'short', month: 'short', day: 'numeric' })
        : '',
      timeStr: e.time_label || '',
      location: e.location || '',
      // event_date is the source of truth when present — is_past is a
      // stored flag admins can toggle and a nightly sweep can set, but
      // nothing ever clears it if a date gets edited back into the future,
      // so a stale `true` must not be able to hide an event that isn't
      // actually past. Only events without a date fall back to the flag.
      isPast: e.event_date ? e.event_date < today : !!e.is_past,
      desc: e.description || '',
      coverImageUrl: e.cover_image_url || null,
      galleryUrls: galleryByEvent.get(e.id) || [],
    })));
  }, []);

  useEffect(() => {
    // Deferred a tick so the initial fetch isn't a synchronous call chain
    // from the effect body (its setState calls land after awaits anyway).
    const initialLoad = setTimeout(() => {
      refreshCampaigns();
      refreshEvents();
    }, 0);

    // Any contribution (in-app payment, or a coordinator/admin recording one
    // offline) bumps campaigns.raised via a DB trigger. Subscribing to that
    // table's changes pushes the new progress to every viewer instantly,
    // instead of waiting on the poll/foreground refresh below. Events change
    // far less often but are cheap to piggyback on the same channel.
    const campaignsChannel = supabase
      .channel('public-content')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'campaigns' }, () => {
        refreshCampaigns();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
        refreshEvents();
      })
      .subscribe();

    // Fallback for edits the realtime channel might miss (e.g. a dropped
    // connection): refresh whenever the app returns to the foreground, and
    // poll at a light interval while it's active.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        refreshCampaigns();
        refreshEvents();
      }
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        refreshCampaigns();
        refreshEvents();
      }
    }, 60000);

    return () => {
      clearTimeout(initialLoad);
      supabase.removeChannel(campaignsChannel);
      subscription.remove();
      clearInterval(interval);
    };
  }, [refreshCampaigns, refreshEvents]);

  // Fetches every table scoped to one signed-in user (profile, coordinator
  // status/network, contributions, notifications, commitment) and writes it
  // straight into state. Shared by the initial load-on-session-change effect
  // below, manual pull-to-refresh, and the realtime/foreground refresh effect
  // further down — kept dependency-free so all three stay referentially stable.
  const loadUserData = useCallback(async (uid: string) => {
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', uid).single();
    if (profile) {
      setUserName(profile.full_name || '');
      setUserEmail(profile.email || '');
      setUserAvatarUrl(profile.avatar_url || '');
      setPhone(profile.phone ? normalizePhone(profile.phone) : '');
      setWhatsappUpdatesState(profile.whatsapp_updates_consent !== false);
      setPushUpdatesState(profile.push_updates_consent === true);
    }

    const { data: application } = await supabase
      .from('coordinator_applications')
      .select('status')
      .eq('profile_id', uid)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const coordinatorEligible = profile?.role === 'coordinator' || application?.status === 'pending' || application?.status === 'approved';
    setIsCoordinator(!!coordinatorEligible);

    if (coordinatorEligible) {
      const { code, isDefault } = await ensureReferralCode(uid, profile?.full_name || userNameRef.current);
      setMyReferralCode(code);
      setIsReferralCodeDefault(isDefault);

      const { data: assignments } = await supabase
        .from('contributor_assignments')
        .select('contributor_id, source')
        .eq('coordinator_id', uid);
      const contributorIds = (assignments || []).map((a) => a.contributor_id);
      // Distinct from "assigned contributors" (which includes admin-driven
      // assignments too) — this specifically means someone signed up using
      // this coordinator's own referral code, for the "invite your first
      // contributor" checklist item.
      setHasReferredContributor((assignments || []).some((a) => a.source === 'referral'));

      if (contributorIds.length > 0) {
        const [{ data: memberProfiles }, { data: memberCommitments }] = await Promise.all([
          supabase.from('profiles').select('id, full_name, phone, created_at').in('id', contributorIds),
          supabase.from('commitments').select('contributor_id, monthly_amount, autopay_enabled, next_due_date').in('contributor_id', contributorIds),
        ]);
        const commitmentByContributor = new Map((memberCommitments || []).map((c) => [c.contributor_id, c]));
        setCoordinatorMembers((memberProfiles || []).map((p) => {
          const commitment = commitmentByContributor.get(p.id);
          return {
            id: p.id,
            name: p.full_name || 'Unnamed',
            phone: p.phone || '',
            joinedLabel: formatJoinedLabel(p.created_at),
            status: deriveMemberStatus(commitment),
            monthlyAmount: commitment ? Number(commitment.monthly_amount) : 500,
          };
        }));
      } else {
        setCoordinatorMembers([]);
      }
    } else {
      setMyReferralCode('');
      setIsReferralCodeDefault(true);
      setHasReferredContributor(false);
      setCoordinatorMembers([]);
    }

    const { data: contributions } = await supabase
      .from('contributions')
      .select('*')
      .eq('contributor_id', uid)
      .order('created_at', { ascending: false });
    if (contributions) {
      setPayments(contributions.map((c) => ({
        id: c.transaction_ref || c.id,
        date: formatDate(c.created_at),
        label: c.label,
        amount: Number(c.amount),
        ok: c.status === 'success',
        failed: c.status !== 'success',
      })));
    }

    const { data: notifs } = await supabase
      .from('notifications')
      .select('*')
      .eq('profile_id', uid)
      .order('created_at', { ascending: false });
    if (notifs) {
      setNotifications(notifs.map((n) => ({
        id: n.id,
        isContribution: n.category === 'contribution',
        isCampaign: n.category === 'campaign',
        isSystem: n.category === 'system',
        title: n.title,
        desc: n.body || '',
        time: formatDate(n.created_at, { month: 'short', day: 'numeric' }),
        unread: !n.is_read,
        cat: n.category,
        deepLink: n.deep_link || null,
      })));
    }

    const { data: commitment } = await supabase
      .from('commitments')
      .select('*')
      .eq('contributor_id', uid)
      .maybeSingle();
    if (commitment) {
      setHasCommitment(true);
      setCommitmentAmountState(Number(commitment.monthly_amount));
      setAutopayEnabledState(commitment.autopay_enabled);
      setMandateStatus(commitment.mandate_status);
      setContributionPausedState(commitment.contribution_paused);
      setNextDueDateState(formatDueDateLabel(commitment.next_due_date));
      setNextDueDateIso(commitment.next_due_date);
    } else {
      setHasCommitment(false);
      setCommitmentAmountState(500);
      setAutopayEnabledState(false);
      setMandateStatus(null);
      setContributionPausedState(false);
      setNextDueDateState('');
      setNextDueDateIso(null);
    }
  }, []);

  // Manual/realtime/foreground refresh entry point — always targets whoever
  // is currently signed in, read from a ref so this stays stable across
  // token refreshes (see sessionRef above).
  const refreshUserData = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) return;
    await loadUserData(current.user.id);
  }, [loadUserData]);

  // Load everything scoped to the signed-in user whenever the session changes
  useEffect(() => {
    if (!session) return;

    const uid = session.user.id;
    let cancelled = false;
    // Deferred a tick so the load isn't a synchronous call from the effect body.
    const start = setTimeout(() => {
      registerPushToken(uid);
      loadUserData(uid).finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(start);
    };
  // Only the signed-in *user* changing (login/logout/switch account) should
  // trigger a full reload — a session reference change for the same user
  // (token refresh, the email-reconciliation effect above, etc.) shouldn't
  // flash every card on the screen back to its loading skeleton.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, loadUserData]);

  // Any contribution, notification, or commitment change for this user (an
  // admin/coordinator recording an offline payment, autopay toggling, a new
  // notification landing) pushes instantly via realtime, with the same
  // foreground/poll fallback pattern as the public campaigns/events channel.
  useEffect(() => {
    if (!session) return;
    const uid = session.user.id;

    const userChannel = supabase
      .channel(`user-data-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contributions', filter: `contributor_id=eq.${uid}` }, () => {
        refreshUserData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `profile_id=eq.${uid}` }, () => {
        refreshUserData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commitments', filter: `contributor_id=eq.${uid}` }, () => {
        refreshUserData();
      })
      .subscribe();

    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') refreshUserData();
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') refreshUserData();
    }, 60000);

    return () => {
      supabase.removeChannel(userChannel);
      subscription.remove();
      clearInterval(interval);
    };
    // Narrowed to the user id for the same reason as the effect above —
    // a session reference change alone shouldn't tear down and resubscribe
    // this realtime channel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, refreshUserData]);

  // Giving totals are derived from the payments list.
  const { totalContributed, campaignGiving } = useMemo(() => {
    const successPayments = payments.filter((p) => p.ok);
    return {
      totalContributed: successPayments.reduce((acc, p) => acc + p.amount, 0),
      campaignGiving: successPayments
        .filter((p) => p.label !== 'Monthly Contribution')
        .reduce((acc, p) => acc + p.amount, 0),
    };
  }, [payments]);

  const signInWithPhone = async (phoneE164: string) => {
    // Delivery is WhatsApp, not SMS — Supabase Auth is configured with a
    // custom Send SMS Hook (kiranam-admin's /api/whatsapp/auth-hooks/send-sms)
    // that sends the code through Kiranam's existing WhatsApp Business number
    // instead of a paid SMS provider. No `channel` option needed here — the
    // hook receives every phone-OTP send regardless. verifyOtpCode's
    // `type: 'sms'` is unaffected either way — Supabase verifies a phone OTP
    // the same way no matter which channel sent it.
    const { error } = await supabase.auth.signInWithOtp({ phone: phoneE164 });
    return { error: error ? friendlyError(error.message) : null };
  };

  const verifyOtpCode = async (phoneE164: string, token: string) => {
    const { error } = await supabase.auth.verifyOtp({ phone: phoneE164, token, type: 'sms' });
    return { error: error ? friendlyError(error.message) : null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  // Permanently deletes the caller's own account (Apple App Store
  // Guideline 5.1.1(v)). Calls the delete_own_account() Postgres RPC
  // (SECURITY DEFINER — the mobile app has no service-role access of
  // its own), which cascades through profiles and every table FK'd to
  // it. Signs out locally afterward since the session is no longer valid.
  const deleteAccount = async () => {
    // A live UPI/card mandate lives at Razorpay, not in our database, so
    // deleting the account alone would leave it charging. Cancel it first and
    // stop if that fails, rather than deleting and leaving the charges running.
    const liveMandate =
      isAutopayEnabled || ['created', 'authenticated', 'active', 'pending', 'halted'].includes(mandateStatus ?? '');
    if (liveMandate) {
      const { error: cancelError } = await supabase.functions.invoke('cancel-razorpay-subscription', { body: {} });
      if (cancelError) {
        const message = await getEdgeFunctionErrorMessage(cancelError);
        // Nothing to cancel any more (already cancelled at Razorpay) is fine.
        if (!/no active subscription/i.test(message)) {
          return { error: `We couldn't stop your autopay, so your account was not deleted. Please try again. (${message})` };
        }
      }
    }
    const { error } = await supabase.rpc('delete_own_account');
    if (error) return { error: friendlyError(error.message) };
    await supabase.auth.signOut();
    return { error: null };
  };

  const saveProfile = async (fields: {
    fullName: string;
    phone: string;
    role: 'contributor' | 'coordinator';
    whatsappConsent?: boolean;
    whatsappUpdatesConsent?: boolean;
    pushUpdatesConsent?: boolean;
    referralCode?: string;
  }) => {
    if (!session) return { error: 'Not signed in' };
    // Writing `phone` here is (redundantly) explicit rather than relying
    // solely on the handle_new_user trigger that copies auth.users.phone
    // into profiles.phone on signup — cheap insurance, and it's what
    // sync_profile_to_wacrm_contact (fires on updates to full_name/phone/role)
    // uses to create the WhatsApp comm-center contact.
    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id,
      user_id: session.user.id,
      full_name: fields.fullName,
      phone: denormalizePhone(fields.phone),
      email: session.user.email || null,
      role: fields.role,
      whatsapp_consent: fields.whatsappConsent ?? false,
      terms_accepted_at: new Date().toISOString(),
    });
    if (error) return { error: friendlyError(error.message) };
    setUserName(fields.fullName);
    setPhone(fields.phone);
    if (fields.whatsappUpdatesConsent !== undefined || fields.pushUpdatesConsent !== undefined) {
      const update: { whatsapp_updates_consent?: boolean; push_updates_consent?: boolean } = {};
      if (fields.whatsappUpdatesConsent !== undefined) update.whatsapp_updates_consent = fields.whatsappUpdatesConsent;
      if (fields.pushUpdatesConsent !== undefined) update.push_updates_consent = fields.pushUpdatesConsent;
      const { error: updatesError } = await supabase.from('profiles').update(update).eq('id', session.user.id);
      if (updatesError) console.error('Failed to save updates choice:', updatesError.message);
      else {
        if (fields.whatsappUpdatesConsent !== undefined) setWhatsappUpdatesState(fields.whatsappUpdatesConsent);
        if (fields.pushUpdatesConsent !== undefined) setPushUpdatesState(fields.pushUpdatesConsent);
      }
    }

    // The only place a contributor gets linked to a coordinator: a valid
    // referral code typed (or from a referral link) at signup.
    // redeem_referral_code is SECURITY DEFINER because contributors have no
    // RLS access to read referrals or write contributor_assignments directly.
    // A bad/missing code is silently a no-op — it must never block signup.
    //
    // A code stashed by a /join deep link takes priority over whatever's typed in the field — that's the
    // "compulsory" auto-read path, and it should win even if the person
    // also happened to type a different code.
    if (fields.role === 'contributor') {
      const pendingCode = await peekPendingReferralCode();
      const code = pendingCode || fields.referralCode?.trim();
      if (code) {
        const { data } = await supabase.rpc('redeem_referral_code', { code });
        if (data && pendingCode) await clearPendingReferralCode();
      }
    }
    return { error: null };
  };

  const updateName = async (fullName: string) => {
    if (!session) return { error: 'Not signed in' };
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', session.user.id);
    if (error) return { error: friendlyError(error.message) };
    setUserName(fullName);
    return { error: null };
  };

  // Lets a coordinator pick their own referral code instead of the
  // auto-generated FIRSTNAME+YEAR one. referrals.referral_code has a UNIQUE
  // constraint, so a collision surfaces as a Postgres 23505 error — that's
  // translated into a friendly "already in use" message rather than a raw
  // constraint-violation string.
  const updateReferralCode = async (code: string) => {
    if (!session) return { error: 'Not signed in' };
    const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (normalized.length < 4) return { error: 'Referral code must be at least 4 characters.' };
    if (normalized.length > 20) return { error: 'Referral code must be 20 characters or fewer.' };

    const { error } = await supabase
      .from('referrals')
      .update({ referral_code: normalized })
      .eq('coordinator_id', session.user.id);
    if (error) {
      if (error.code === '23505') return { error: 'That referral code is already in use — try a different one.' };
      return { error: friendlyError(error.message) };
    }
    setMyReferralCode(normalized);
    // A deliberate save always counts as "customized," regardless of
    // whether the chosen code happens to coincidentally match the
    // FIRSTNAME+YEAR default pattern — intent is what this tracks.
    setIsReferralCodeDefault(false);
    return { error: null };
  };

  // Changing email requires confirming the new address via a link Supabase emails
  // to it, so this only kicks off that flow — profiles.email is updated separately,
  // once the change is confirmed (see the reconciliation effect below).
  const updateEmail = async (email: string) => {
    if (!session) return { error: 'Not signed in' };
    const trimmed = email.trim();
    if (!trimmed) return { error: 'Email required' };
    const { error } = await supabase.auth.updateUser({ email: trimmed });
    if (error) return { error: friendlyError(error.message) };
    // Show the typed address right away (as unverified — see isEmailVerified
    // below) instead of leaving the old one displayed until the confirmation
    // link is clicked, which could be minutes or days later.
    setUserEmail(trimmed);
    return { error: null };
  };


  const emailReceipt = async (receipt: { txnId: string; amount: number; label: string; dateStr: string; pdfBase64: string }) => {
    if (!session) return { error: 'Not signed in' };
    const { error } = await supabase.functions.invoke('send-receipt-email', { body: receipt });
    if (error) return { error: friendlyError(error.message) };
    return { error: null };
  };

  const updateProfilePhoto = async (localUri: string) => {
    if (!session) return { error: 'Not signed in' };
    try {
      // A phone photo is several MB but only ever shows as a small circle:
      // shrink it to 512px and save as WebP (smaller than JPEG at the same
      // quality). If that fails for any reason, upload the original JPEG.
      let uploadUri = localUri;
      let path = `${session.user.id}/avatar.jpg`;
      let contentType = 'image/jpeg';
      try {
        const original = await ImageManipulator.manipulate(localUri).renderAsync();
        const sized = original.width > AVATAR_MAX_SIDE
          ? await ImageManipulator.manipulate(localUri).resize({ width: AVATAR_MAX_SIDE }).renderAsync()
          : original;
        const saved = await sized.saveAsync({ format: SaveFormat.WEBP, compress: 0.8 });
        uploadUri = saved.uri;
        path = `${session.user.id}/avatar.webp`;
        contentType = 'image/webp';
      } catch (e) {
        console.warn('Avatar compression failed, uploading the original:', e);
      }

      const fileBytes = await new FileSystem.File(uploadUri).arrayBuffer();
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, fileBytes, { contentType, upsert: true });
      if (uploadError) return { error: friendlyError(uploadError.message) };

      const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(path);
      const url = `${publicUrlData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: url })
        .eq('id', session.user.id);
      if (updateError) return { error: friendlyError(updateError.message) };

      setUserAvatarUrl(url);
      return { error: null, url };
    } catch (e) {
      return { error: friendlyError(e instanceof Error ? e.message : 'Could not update your photo. Please try again.') };
    }
  };

  const applyForCoordinator = async (motivation: string) => {
    if (!session) return { error: 'Not signed in' };
    const uid = session.user.id;
    try {
      const { error: insertError } = await supabase.from('coordinator_applications').insert({
        profile_id: uid,
        motivation,
        status: 'pending',
      });
      if (insertError) throw insertError;

      setIsCoordinator(true);
      const { code, isDefault } = await ensureReferralCode(uid, userNameRef.current);
      setMyReferralCode(code);
      setIsReferralCodeDefault(isDefault);
      return { error: null };
    } catch (e) {
      return { error: friendlyError(e instanceof Error ? e.message : 'Something went wrong submitting your application.') };
    }
  };

  // Only updates local state after a confirmed successful write — a donation
  // app must never show "Saved" (or leave a toggle visually flipped) when the
  // change didn't actually persist.
  const setCommitmentAmount = async (amount: number): Promise<{ error: string | null }> => {
    if (!session) return { error: 'Not signed in' };
    // `contributor_id` (not `id`) is the unique column commitments already
    // has one row per — without onConflict, upsert() matches on the
    // primary key instead, tries to INSERT a fresh row every time, and
    // silently fails the contributor_id uniqueness check.
    const { error } = await supabase
      .from('commitments')
      .upsert(
        { contributor_id: session.user.id, monthly_amount: amount },
        { onConflict: 'contributor_id' }
      );
    if (error) {
      console.error('Failed to save monthly commitment:', error.message);
      return { error: friendlyError(error.message) };
    }
    setCommitmentAmountState(amount);
    setHasCommitment(true);
    return { error: null };
  };

  // Real recurring autopay via a Razorpay Subscription — the contributor
  // authorizes a UPI Autopay/card mandate once, and Razorpay charges them
  // automatically every cycle after that. Mirrors makeRazorpayPayment's own
  // create → native checkout → verify shape, but with a subscription_id
  // instead of an order_id, since a mandate is authorized rather than a
  // single payment captured.
  const enableAutopay = async (amount: number): Promise<{ error: string | null }> => {
    if (!session) return { error: 'Not signed in' };
    // Android only — the iPhone app takes no payments; autopay is set up on
    // the website. Checked before any mandate is created server-side.
    if (Platform.OS !== 'android') return { error: 'Autopay is set up on our website.' };
    try {
      const { data: subData, error: subError } = await supabase.functions.invoke('create-razorpay-subscription', {
        body: { amount },
      });
      if (subError || !subData) {
        return { error: subError ? await getEdgeFunctionErrorMessage(subError) : 'Could not create subscription' };
      }

      const checkoutResult = await getRazorpayCheckout().open({
        key: subData.keyId,
        subscription_id: subData.subscriptionId,
        name: 'Kiranam',
        description: 'Monthly Autopay Authorization',
        prefill: {
          name: userName || undefined,
          email: userEmail || undefined,
          contact: phone || undefined,
        },
        theme: { color: '#EC2028' },
      });

      const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-razorpay-subscription', {
        body: {
          razorpay_subscription_id: checkoutResult.razorpay_subscription_id,
          razorpay_payment_id: checkoutResult.razorpay_payment_id,
          razorpay_signature: checkoutResult.razorpay_signature,
        },
      });
      if (verifyError || !verifyData?.record) {
        return { error: verifyError ? await getEdgeFunctionErrorMessage(verifyError) : 'Could not verify autopay' };
      }

      setAutopayEnabledState(true);
      setMandateStatus('authenticated');
      setCommitmentAmountState(amount);
      setHasCommitment(true);
      return { error: null };
    } catch (err) {
      // Razorpay's native SDK rejects the promise (rather than resolving
      // with an error field) on both a user-cancelled checkout and a real
      // payment/authentication failure — getRazorpayCheckoutErrorMessage
      // tells those apart and never surfaces the raw rejection payload.
      return { error: getRazorpayCheckoutErrorMessage(err) };
    }
  };

  const disableAutopay = async (): Promise<{ error: string | null }> => {
    if (!session) return { error: 'Not signed in' };
    const { error } = await supabase.functions.invoke('cancel-razorpay-subscription', { body: {} });
    if (error) {
      const message = await getEdgeFunctionErrorMessage(error);
      console.error('Failed to cancel autopay:', message);
      return { error: message };
    }
    setAutopayEnabledState(false);
    setMandateStatus('cancelled');
    return { error: null };
  };

  // Pausing is heavier than just turning autopay off: it also cancels any
  // live mandate outright (server-side, see set-contribution-paused) and
  // removes the contributor from WhatsApp broadcasts until resumed.
  const setContributionPaused = async (paused: boolean): Promise<{ error: string | null }> => {
    if (!session) return { error: 'Not signed in' };
    const { error } = await supabase.functions.invoke('set-contribution-paused', { body: { paused } });
    if (error) {
      const message = await getEdgeFunctionErrorMessage(error);
      console.error('Failed to update contribution pause state:', message);
      return { error: message };
    }
    setContributionPausedState(paused);
    if (paused) {
      setAutopayEnabledState(false);
      setMandateStatus('cancelled');
    }
    return { error: null };
  };

  const setWhatsappUpdates = async (on: boolean): Promise<{ error: string | null }> => {
    if (!session) return { error: 'Not signed in' };
    const { error } = await supabase.from('profiles').update({ whatsapp_updates_consent: on }).eq('id', session.user.id);
    if (error) return { error: friendlyError(error.message) };
    setWhatsappUpdatesState(on);
    return { error: null };
  };

  const setPushUpdates = async (on: boolean): Promise<{ error: string | null }> => {
    if (!session) return { error: 'Not signed in' };
    const { error } = await supabase.from('profiles').update({ push_updates_consent: on }).eq('id', session.user.id);
    if (error) return { error: friendlyError(error.message) };
    setPushUpdatesState(on);
    return { error: null };
  };

  const setNextDueDate = (date: string) => {
    setNextDueDateState(date);
  };

  // Shared bookkeeping for a contribution row that has already been persisted as
  // 'success' by a real, server-verified Razorpay payment.
  const applySuccessfulPayment = async (
    inserted: { id: string; transaction_ref?: string | null; created_at: string },
    amount: number,
    label: string,
    campaignId?: string
  ): Promise<PaymentRecord> => {
    if (!session) throw new Error('Not signed in');
    const uid = session.user.id;

    const dateStr = formatDate(inserted.created_at);
    const newRecord: PaymentRecord = {
      id: inserted.transaction_ref || inserted.id,
      date: dateStr,
      label,
      amount,
      ok: true,
      failed: false,
    };
    setPayments((prev) => [newRecord, ...prev]);

    if (campaignId) {
      setCampaigns((prev) => prev.map((c) => {
        if (c.id !== campaignId) return c;
        const newRaised = c.raised + amount;
        const newPct = c.goal > 0 ? Math.min(100, Math.round((newRaised / c.goal) * 100)) : 0;
        return { ...c, raised: newRaised, pct: newPct, raisedFmt: newRaised.toLocaleString(getDeviceLocale()) };
      }));
    }

    if (label === 'Monthly Contribution') {
      const next = new Date();
      next.setMonth(next.getMonth() + 1);
      const nextIso = next.toISOString().slice(0, 10);
      const { error: commitmentError } = await supabase.from('commitments').upsert(
        {
          contributor_id: uid,
          monthly_amount: amount,
          // A manual one-off payment never implies autopay is active —
          // real autopay only ever gets flipped on by enableAutopay's
          // verified mandate authorization. Quick Pay is hidden from the
          // UI whenever autopay is genuinely on, so this path shouldn't
          // normally run while it's true anyway, but never assert it here.
          autopay_enabled: false,
          next_due_date: nextIso,
        },
        { onConflict: 'contributor_id' }
      );
      if (commitmentError) console.error('Failed to update commitment after payment:', commitmentError.message);
      setHasCommitment(true);
      setCommitmentAmountState(amount);
      setNextDueDateState(formatDueDateLabel(nextIso));
      setNextDueDateIso(nextIso);
    }

    const receiptLink = `/receipt?id=${encodeURIComponent(newRecord.id)}&amount=${amount}&date=${encodeURIComponent(newRecord.date)}&label=${encodeURIComponent(label)}`;
    // notify() (not a plain insert) so this also fans out as a push
    // notification via the shared send-push-notification Edge Function —
    // every notification in the app goes through the same RPC for that reason.
    type NotifyResult = { id: string; category: 'contribution' | 'campaign' | 'system'; title: string; body: string | null; deep_link: string | null };
    const { data: notifRow } = (await supabase.rpc('notify', {
      p_profile_id: uid,
      p_title: 'Payment Successful',
      p_body: `Your ${formatMoney(amount)} payment for "${label}" was successful.`,
      p_category: label === 'Monthly Contribution' ? 'contribution' : 'campaign',
      p_deep_link: receiptLink,
    }).single()) as { data: NotifyResult | null };
    if (notifRow) {
      setNotifications((prev) => [{
        id: notifRow.id,
        isContribution: notifRow.category === 'contribution',
        isCampaign: notifRow.category === 'campaign',
        isSystem: false,
        title: notifRow.title,
        desc: notifRow.body || '',
        time: 'Just now',
        unread: true,
        cat: notifRow.category,
        deepLink: notifRow.deep_link || null,
      }, ...prev]);
    }

    return newRecord;
  };

  // Guards against paying the same monthly commitment twice in one cycle — e.g. a
  // double-tap on Quick Pay, or the button still showing while a prior payment's
  // response is in flight. next_due_date is pushed a month out the moment a
  // Monthly Contribution payment succeeds, so "still in the future" reliably
  // means this cycle is already paid for.
  const assertNotAlreadyPaidThisCycle = (label: string, allowRepeat?: boolean) => {
    if (label !== 'Monthly Contribution' || allowRepeat) return;
    if (nextDueDateIso && new Date(nextDueDateIso).getTime() > Date.now()) {
      throw new Error(`You've already paid for this cycle. Next due ${formatDueDateLabel(nextDueDateIso)}.`);
    }
  };

  // Action: real Razorpay payment — creates an order server-side, launches native
  // checkout, then verifies the signature server-side before recording the payment.
  // `allowRepeat` bypasses the one-payment-per-cycle guard — only ever set by
  // the "Pay again" flow (Home/Dashboard's "already paid this cycle" warning),
  // which is the contributor deliberately confirming a second contribution.
  const makeRazorpayPayment = async (amount: number, label: string, campaignId?: string, allowRepeat?: boolean): Promise<PaymentRecord> => {
    if (!session) throw new Error('Not signed in');
    assertNotAlreadyPaidThisCycle(label, allowRepeat);
    // Android only — the iOS binary doesn't contain Razorpay (see
    // react-native.config.js); iOS payments happen on the website.
    if (Platform.OS !== 'android') throw new Error('Payments are made on our website.');

    const { data: orderData, error: orderError } = await supabase.functions.invoke('create-razorpay-order', {
      body: { amount, label, campaignId },
    });
    if (orderError || !orderData) throw orderError || new Error('Could not create payment order');

    // Native module — loaded lazily, only inside this payment flow.
    const checkoutResult = await getRazorpayCheckout().open({
      key: orderData.keyId,
      amount: orderData.amount,
      currency: orderData.currency,
      order_id: orderData.orderId,
      name: 'Kiranam',
      description: label,
      prefill: {
        name: userName || undefined,
        email: userEmail || undefined,
        contact: phone || undefined,
      },
      theme: { color: '#EC2028' },
    });

    const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-razorpay-payment', {
      body: {
        razorpay_order_id: checkoutResult.razorpay_order_id,
        razorpay_payment_id: checkoutResult.razorpay_payment_id,
        razorpay_signature: checkoutResult.razorpay_signature,
      },
    });
    if (verifyError || !verifyData?.record) throw verifyError || new Error('Payment verification failed');

    return applySuccessfulPayment(verifyData.record, amount, label, campaignId);
  };

  // Action: a coordinator records a monthly/campaign payment collected offline
  // (cash, UPI outside the app, etc.) for a contributor assigned to them.
  // Mirrors the admin's manual offline payment flow — inserted as is_offline
  // so it's distinguishable from real gateway payments, with collected_by
  // set to the coordinator for accountability (RLS enforces both).
  const recordOfflineContribution = async (
    contributorId: string,
    amount: number,
    campaignId: string | null,
    label: string,
    note?: string
  ): Promise<{ error: string | null }> => {
    if (!session) return { error: 'Not signed in' };
    if (!(amount > 0)) return { error: 'Amount must be greater than zero.' };

    const { error } = await supabase.from('contributions').insert({
      contributor_id: contributorId,
      campaign_id: campaignId,
      amount,
      label,
      status: 'success',
      is_offline: true,
      collected_by: session.user.id,
      note: note?.trim() || null,
    });
    if (error) return { error: friendlyError(error.message) };

    if (campaignId) {
      setCampaigns((prev) => prev.map((c) => {
        if (c.id !== campaignId) return c;
        const newRaised = c.raised + amount;
        const newPct = c.goal > 0 ? Math.min(100, Math.round((newRaised / c.goal) * 100)) : 0;
        return { ...c, raised: newRaised, pct: newPct, raisedFmt: newRaised.toLocaleString(getDeviceLocale()) };
      }));
    }

    return { error: null };
  };

  const fetchContributorNotes = useCallback(async (contributorId: string): Promise<{ notes: ContributorNote[]; error: string | null }> => {
    const { data, error } = await supabase
      .from('contributor_notes')
      .select('id, body, created_at')
      .eq('contributor_id', contributorId)
      .order('created_at', { ascending: false });
    if (error) return { notes: [], error: friendlyError(error.message) };
    return {
      notes: (data || []).map((row) => ({
        id: row.id,
        body: row.body,
        createdAt: formatDate(row.created_at),
      })),
      error: null,
    };
  }, []);

  const addContributorNote = async (contributorId: string, body: string): Promise<{ error: string | null }> => {
    if (!session) return { error: 'Not signed in' };
    const trimmed = body.trim();
    if (!trimmed) return { error: 'Note cannot be empty.' };
    const { error } = await supabase.from('contributor_notes').insert({
      contributor_id: contributorId,
      coordinator_id: session.user.id,
      body: trimmed,
    });
    if (error) return { error: friendlyError(error.message) };
    return { error: null };
  };

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
    supabase.from('notifications').update({ is_read: true }).eq('id', id).then(({ error }) => {
      if (error) console.error('Failed to mark notification as read:', error.message);
    });
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    if (session) {
      supabase.from('notifications').update({ is_read: true }).eq('profile_id', session.user.id).then(({ error }) => {
        if (error) console.error('Failed to mark all notifications as read:', error.message);
      });
    }
  };

  const deleteAllNotifications = async () => {
    if (!session) return;
    // Optimistic clear, reverted below if the delete didn't actually take —
    // otherwise a silent failure (e.g. an RLS policy gap, as happened here
    // once already) leaves the UI showing "deleted" while the rows are
    // still in the database, and they'd resurface on the very next refresh.
    const previous = notifications;
    setNotifications([]);
    const { error } = await supabase.from('notifications').delete().eq('profile_id', session.user.id);
    if (error) {
      console.error('Failed to delete notifications:', error.message);
      setNotifications(previous);
    }
  };

  const addCampaign = (camp: Omit<Campaign, 'id' | 'raisedFmt' | 'goalFmt' | 'pct'>) => {
    supabase.from('campaigns').insert({
      title: camp.title,
      goal: camp.goal,
      raised: camp.raised,
      status: camp.status,
    }).then(({ error }) => {
      if (error) console.error('Failed to add campaign:', error.message);
      else refreshCampaigns();
    });
  };

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshCampaigns(), refreshEvents(), refreshUserData()]);
  }, [refreshCampaigns, refreshEvents, refreshUserData]);

  const isPaidThisCycle = !!nextDueDateIso && new Date(nextDueDateIso).getTime() > now;
  // Not just "does this session have a confirmed email" — it must be *this*
  // email that's confirmed. Otherwise, right after typing in a new unverified
  // address (still != session.user.email until the confirmation link is
  // clicked), it'd incorrectly show as verified because the *old* address
  // is still the confirmed one on the session.
  const isEmailVerified = !!(
    session?.user?.email_confirmed_at &&
    userEmail &&
    session.user.email?.toLowerCase() === userEmail.toLowerCase()
  );

  return (
    <AppContext.Provider value={{
      phone, setPhone,
      userName, setUserName,
      userEmail, setUserEmail,
      isEmailVerified,
      emailReceipt,
      userAvatarUrl,
      isLoggedIn: !!session,
      isCoordinator,
      myReferralCode,
      isReferralCodeDefault,
      hasReferredContributor,
      updateReferralCode,
      signInWithPhone,
      verifyOtpCode,
      signOut,
      deleteAccount,
      saveProfile,
      updateName,
      updateEmail,
      updateProfilePhoto,
      applyForCoordinator,
      profileLoading,
      hasCommitment,
      commitmentAmount, setCommitmentAmount,
      isAutopayEnabled, mandateStatus, enableAutopay, disableAutopay,
      contributionPaused, setContributionPaused,
      whatsappUpdates, setWhatsappUpdates,
      pushUpdates, setPushUpdates,
      nextDueDate, setNextDueDate,
      isPaidThisCycle,
      campaigns,
      payments,
      notifications,
      events,
      coordinatorMembers,
      totalContributed,
      campaignGiving,
      makeRazorpayPayment,
      recordOfflineContribution,
      fetchContributorNotes,
      addContributorNote,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      deleteAllNotifications,
      addCampaign,
      refreshCampaigns,
      refreshEvents,
      refreshUserData,
      refreshAll,
    }}>
      {children}
    </AppContext.Provider>
  );
};
