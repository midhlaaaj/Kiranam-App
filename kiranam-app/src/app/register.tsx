import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Toast } from '@/components/Toast';
import { validateRequired, validateReferralCode } from '@/utils/validators';
import { friendlyError } from '@/utils/errors';
import { peekPendingReferralCode } from '@/utils/referral';
import { resolveApprovedCoordinatorRoute } from '@/utils/coordinatorRouting';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, Check } from 'lucide-react-native';

// iPhone takes no payments in the app. Defined here, not imported, so the
// value is fixed at build time and the Android-only payment branches below
// are left out of the iOS bundle (see utils/webPayments.ts).
const PAYMENTS_ON_WEBSITE = process.env.EXPO_OS === 'ios';

// iPhone shows two consent boxes (App Store Guideline 5.1.1: promotional
// messages can't be a condition of using the app). Android keeps the notice
// it shipped with: continuing agrees to Terms, Privacy and WhatsApp messages,
// and updates can be switched off later in Profile → Messages.
const CONSENT_CHECKBOXES = Platform.OS === 'ios';

export default function RegisterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string; claim?: string }>();
  const role = params.role === 'coordinator' ? 'coordinator' : 'contributor';
  // An admin already created this account (name, role, KK number, payment
  // history) — they're confirming details and accepting the terms, not
  // creating anything new.
  const claiming = params.claim === '1';
  const { phone, saveProfile } = useApp();
  const [name, setName] = useState('');
  const [showReferralField, setShowReferralField] = useState(false);
  const [refCode, setRefCode] = useState('');
  // Two boxes, both unticked: the required one covers Terms, Privacy Policy and
  // the transactional WhatsApp messages (login codes, receipts, reminders); the
  // optional one opts in to campaign/event updates on WhatsApp and as push
  // notifications. Both can be changed later in Profile → Messages.
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [updatesOptIn, setUpdatesOptIn] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; refCode?: string; terms?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Claiming an admin-created account: start from the name the admin entered.
  useEffect(() => {
    if (!claiming) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from('profiles').select('full_name').eq('id', user.id).single();
      if (data?.full_name) setName((current) => current || data.full_name);
    })();
  }, [claiming]);

  // A code captured from a /join link gets
  // redeemed automatically at signup regardless of this field — this just
  // surfaces it so the person can see it was picked up rather than
  // wondering whether they still need to type one in.
  useEffect(() => {
    if (role !== 'contributor') return;
    peekPendingReferralCode().then((code) => {
      if (code) {
        setRefCode(code);
        setShowReferralField(true);
      }
    });
  }, [role]);

  const handleCreateAccount = async () => {
    const nameError = validateRequired(name, 'Full Name');
    const refCodeError = showReferralField ? validateReferralCode(refCode) : null;
    const termsError = !CONSENT_CHECKBOXES || termsAccepted ? null : 'Please tick the box to agree before continuing.';
    if (nameError || refCodeError || termsError) {
      setErrors({ name: nameError || undefined, refCode: refCodeError || undefined, terms: termsError || undefined });
      return;
    }
    setSubmitting(true);
    // Always save as 'contributor' here, even when the person picked
    // "coordinator" — that only reflects their *intent* to apply. The real
    // 'coordinator' role is granted by an admin approving the application
    // (kiranam-admin's coordinators/actions.ts), not at signup. Setting it
    // here early let people get full coordinator-tab access — or get stuck
    // in a half-registered state with no reviewable application — just by
    // abandoning the next screen before actually applying.
    // `phone` is already known and OTP-verified from the login step — no
    // need to ask for it again here.
    // A claimed account keeps the role the admin gave it — saving 'contributor'
    // here would silently demote an admin-registered coordinator.
    const { error } = await saveProfile({
      fullName: name,
      phone,
      role: claiming && role === 'coordinator' ? 'coordinator' : 'contributor',
      whatsappConsent: true,
      ...(CONSENT_CHECKBOXES
        ? // iPhone: whatever the optional box says — never defaulted on.
          { whatsappUpdatesConsent: updatesOptIn, pushUpdatesConsent: updatesOptIn }
        : // Android (as shipped): updates on; a claimed account keeps its choice.
          { whatsappUpdatesConsent: claiming ? undefined : true }),
      referralCode: claiming ? undefined : refCode,
    });
    setSubmitting(false);
    if (error) {
      // Network/server failures (and raw backend errors like a Postgres
      // constraint violation) aren't about anything the person typed, so
      // they don't belong pinned to the Full Name field — that previously
      // left messages like `TypeError: Network request failed`, or worse
      // `duplicate key value violates unique constraint "profiles_phone_key"`,
      // sitting under an unrelated input. Route those to a proper banner
      // with a human-readable message instead; keep genuinely field-shaped
      // errors inline.
      // (Errors arrive already friendly from AppContext; friendlyError is a
      // no-op on those and a safety net for anything that isn't.)
      setToastMessage(friendlyError(error));
      return;
    }

    if (claiming) {
      // Same destination as any returning login: coordinators go through
      // their welcome/dashboard, contributors to Home — or the amount
      // picker only if the admin didn't set a monthly amount for them.
      const { data: { user } } = await supabase.auth.getUser();
      if (role === 'coordinator' && user) {
        router.replace(await resolveApprovedCoordinatorRoute(user.id));
        return;
      }
      const { data: commitment } = user
        ? await supabase.from('commitments').select('id').eq('contributor_id', user.id).maybeSingle()
        : { data: null };
      // iPhone: the monthly amount is set on the website, never in the app.
      router.replace(
        commitment || PAYMENTS_ON_WEBSITE ? '/(tabs)/home' : { pathname: '/choose-amount', params: { onboarding: '1' } },
      );
      return;
    }

    if (role === 'coordinator') {
      // No amount picker yet — a coordinator applicant isn't a coordinator
      // until an admin approves them, so asking for a monthly commitment
      // now would be premature. That happens once, right after approval —
      // see otp.tsx/index.tsx's post-login routing.
      // `replace`, not `push` — register must not remain in the back
      // stack, same reasoning as otp.tsx not remaining in it: once past
      // this step, back must not return the person to an earlier part of
      // signup they've already completed.
      router.replace('/coordinator-application');
    } else if (PAYMENTS_ON_WEBSITE) {
      // iPhone: no amount step — the app takes no payments; Home links to the
      // website where the monthly amount is chosen.
      router.replace('/(tabs)/home');
    } else {
      // New contributors land on the amount picker first, not Home directly —
      // otherwise most people never set up a monthly commitment at all.
      router.replace({ pathname: '/choose-amount', params: { onboarding: '1' } });
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAwareScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" bottomOffset={20}>
        {/* Back button */}
        <TouchableOpacity style={styles.backButton} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }} accessibilityRole="button" accessibilityLabel="Back">
          <ArrowLeft size={20} color="#0C0C0D" />
        </TouchableOpacity>

        {/* Title */}
        <Text style={styles.title}>{claiming ? 'Confirm your details' : 'Tell us about yourself'}</Text>
        <Text style={styles.subtitle}>
          {claiming
            ? 'Your Kiranam account is ready. Check your name and accept the terms to continue — your contributions are already here.'
            : 'A few details to set up your account.'}
        </Text>

        {/* Name Field */}
        <Input
          variant="underline"
          label="Full Name"
          value={name}
          onChangeText={(text) => {
            setName(text);
            setErrors((prev) => ({ ...prev, name: undefined }));
          }}
          placeholder="Enter your full name"
          error={errors.name}
        />

        {/* Referral Code — collapsed by default, contributors only */}
        {role === 'contributor' && !claiming && (
          showReferralField ? (
            <Input
              variant="underline"
              label="Referral Code"
              value={refCode}
              onChangeText={(text) => {
                setRefCode(text);
                setErrors((prev) => ({ ...prev, refCode: undefined }));
              }}
              placeholder="Enter referral code"
              autoCapitalize="characters"
              error={errors.refCode}
            />
          ) : (
            <TouchableOpacity onPress={() => setShowReferralField(true)} activeOpacity={0.7} style={styles.referralToggle}>
              <Text style={styles.referralToggleText}>Have a referral code?</Text>
            </TouchableOpacity>
          )
        )}

        {/* Consent — iPhone only */}
        {CONSENT_CHECKBOXES && (
        <View style={styles.consentGroup}>
          <View style={styles.checkboxRow}>
            <TouchableOpacity
              style={styles.checkboxHit}
              onPress={() => {
                setTermsAccepted((v) => !v);
                setErrors((prev) => ({ ...prev, terms: undefined }));
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: termsAccepted }}
              accessibilityLabel="I agree to the Terms and Conditions and Privacy Policy, and to receiving login codes, receipts and payment reminders on WhatsApp. Required."
            >
              <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
                {termsAccepted ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
            </TouchableOpacity>
            <Text style={styles.checkboxLabel}>
              I agree to the{' '}
              <Text style={styles.checkboxLink} onPress={() => router.push('/terms')} accessibilityRole="link">
                Terms &amp; Conditions
              </Text>{' '}
              and{' '}
              <Text style={styles.checkboxLink} onPress={() => router.push('/privacy-policy')} accessibilityRole="link">
                Privacy Policy
              </Text>
              , and to receiving login codes, receipts and payment reminders on WhatsApp.
            </Text>
          </View>
          {errors.terms ? <Text style={styles.consentError}>{errors.terms}</Text> : null}

          <View style={styles.checkboxRow}>
            <TouchableOpacity
              style={styles.checkboxHit}
              onPress={() => setUpdatesOptIn((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: updatesOptIn }}
              accessibilityLabel="Send me updates about campaigns and events on WhatsApp and as app notifications. Optional."
            >
              <View style={[styles.checkbox, updatesOptIn && styles.checkboxChecked]}>
                {updatesOptIn ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
            </TouchableOpacity>
            <Text style={styles.checkboxLabel}>
              Optional: send me updates about campaigns and events on WhatsApp and as app notifications. You can change
              this anytime in Profile.{' '}
              <Text style={styles.checkboxLink} onPress={() => router.push('/whatsapp-messages')} accessibilityRole="link">
                What we send
              </Text>
            </Text>
          </View>
        </View>
        )}

        {/* Continue CTA */}
        <View style={styles.buttonContainer}>
          <Button
            title={claiming ? 'Continue' : 'Create Account'}
            onPress={handleCreateAccount}
            loading={submitting}
            disabled={CONSENT_CHECKBOXES && !termsAccepted}
          />
          {!CONSENT_CHECKBOXES && (
            <Text style={styles.noticeText}>
              By continuing, you agree to our{' '}
              <Text style={styles.noticeLink} onPress={() => router.push('/terms')} accessibilityRole="link">
                Terms &amp; Conditions
              </Text>
              ,{' '}
              <Text style={styles.noticeLink} onPress={() => router.push('/privacy-policy')} accessibilityRole="link">
                Privacy Policy
              </Text>{' '}
              and{' '}
              <Text style={styles.noticeLink} onPress={() => router.push('/whatsapp-messages')} accessibilityRole="link">
                WhatsApp messages
              </Text>
              .
            </Text>
          )}
        </View>
      </KeyboardAwareScrollView>
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  noticeText: {
    fontFamily: 'Inter',
    fontSize: 12,
    lineHeight: 18,
    color: '#7A756E',
    textAlign: 'center',
    marginTop: 14,
  },
  noticeLink: {
    fontFamily: 'Inter-SemiBold',
    fontWeight: '600',
    color: '#0C0C0D',
    textDecorationLine: 'underline',
  },
  container: {
    flex: 1,
    backgroundColor: '#EEF0F1',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 24,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9F8F6',
    marginBottom: 24,
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 25,
    color: '#0C0C0D',
    letterSpacing: -0.6,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#7A756E',
    marginBottom: 28,
  },
  referralToggle: {
    marginBottom: 20,
  },
  referralToggleText: {
    fontFamily: 'Inter-Bold',
    fontSize: 13.5,
    fontWeight: '700',
    color: '#EC2028',
  },
  consentGroup: {
    marginTop: 4,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 2,
    marginBottom: 10,
  },
  // 44×44 tap target around the 20px box.
  checkboxHit: {
    width: 44,
    height: 44,
    marginLeft: -12,
    marginTop: -12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#B5B0A9',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#EC2028',
    borderColor: '#EC2028',
  },
  checkboxLabel: {
    flex: 1,
    fontFamily: 'Inter',
    fontSize: 13,
    lineHeight: 19,
    color: '#4A4642',
  },
  checkboxLink: {
    fontWeight: '700',
    color: '#EC2028',
    textDecorationLine: 'underline',
  },
  consentError: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#BA1A1A',
    marginTop: -6,
    marginBottom: 10,
    marginLeft: 32,
  },
  buttonContainer: {
    marginTop: 'auto',
    width: '100%',
  },
});
