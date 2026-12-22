import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Platform,
  StatusBar,
  LayoutAnimation,
  UIManager,
  Keyboard,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useApp } from '@/context/AppContext';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { CountryCodePicker } from '@/components/CountryCodePicker';
import { COUNTRIES, getCountryByIso2 } from '@/utils/countries';
import { toE164, validatePhoneNumber } from '@/utils/validators';
import { friendlyError } from '@/utils/errors';
import { resolveEntryRoute } from '@/utils/coordinatorRouting';
import { ArrowLeft, Pencil, Check, X, ChevronDown } from 'lucide-react-native';

// Longest dial codes first, so e.g. "971" matches before "97" would.
const SORTED_DIAL_CODES = [...COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length);

function countryFromE164(phoneE164: string) {
  const digits = phoneE164.replace('+', '');
  const match = SORTED_DIAL_CODES.find((c) => digits.startsWith(c.dialCode));
  return match || getCountryByIso2('IN')!;
}

const OTP_LENGTH = 6;

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function OtpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const role = params.role === 'coordinator' ? 'coordinator' : 'contributor';
  const { phone, setPhone, signInWithPhone, verifyOtpCode } = useApp();
  // One input owns the whole code; the six boxes only display it.
  const [code, setCode] = useState('');
  const [codeFocused, setCodeFocused] = useState(false);
  const otp = Array.from({ length: OTP_LENGTH }, (_, i) => code[i] ?? '');
  const [resendSeconds, setResendSeconds] = useState(30);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [draftCountry, setDraftCountry] = useState(() => countryFromE164(phone));
  const [draftPhone, setDraftPhone] = useState(() => phone.replace('+' + draftCountry.dialCode, ''));
  const [pickerVisible, setPickerVisible] = useState(false);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const codeInputRef = useRef<TextInput>(null);

  // Countdown timer for resending OTP
  useEffect(() => {
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // The code is typed, pasted or autofilled into a single transparent
  // TextInput laid over the six boxes. Six separate inputs that move focus
  // and hand digits to each other from onChangeText fight the native field
  // on iOS: typed digits repeat, and an autofilled code briefly shows in
  // full inside the first box before being spread. With one field there is
  // nothing to spread; native editing (typing, backspace, paste, the iOS
  // QuickType code) just works and the boxes mirror `code`.
  const handleCodeChange = (text: string) => {
    const clean = text.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    setCode(clean);
    setError('');
    if (clean.length === OTP_LENGTH) Keyboard.dismiss();
  };

  const handleResend = async (phoneE164?: string) => {
    setCode('');
    setError('');
    // Countdown only resets on a *confirmed* send — otherwise a rejected
    // resend (e.g. blocked by the server-side OTP rate limit) would silently
    // look like it worked, with no way to tell the user actually got nothing.
    const { error: resendError } = await signInWithPhone(phoneE164 || phone);
    if (resendError) {
      setError(friendlyError(resendError));
      return;
    }
    setResendSeconds(30);
    codeInputRef.current?.focus();
  };

  const animateLayout = () => {
    LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
  };

  const handleStartEditPhone = () => {
    animateLayout();
    const c = countryFromE164(phone);
    setDraftCountry(c);
    setDraftPhone(phone.replace('+' + c.dialCode, ''));
    setError('');
    setIsEditingPhone(true);
  };

  const handleCancelEditPhone = () => {
    animateLayout();
    setError('');
    setIsEditingPhone(false);
  };

  const handleSavePhone = () => {
    const phoneErr = validatePhoneNumber(draftPhone, draftCountry.iso2 as any);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    animateLayout();
    const phoneE164 = toE164(draftCountry.dialCode, draftPhone, draftCountry.iso2 as any);
    setPhone(phoneE164);
    setIsEditingPhone(false);
    handleResend(phoneE164);
  };

  const isOtpFilled = code.length === OTP_LENGTH;

  const handleVerify = async () => {
    if (!isOtpFilled) return;
    setVerifying(true);
    try {
      const { error: verifyError } = await verifyOtpCode(phone, code);
      if (verifyError) {
        setError(friendlyError(verifyError));
        return;
      }

      // Existing accounts (e.g. re-login, or admin-registered contributors
      // claiming their login) already have a full_name set by a previous
      // registration — skip "Tell us about yourself" and go straight in.
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) {
        setError('Something went wrong. Please try again.');
        return;
      }
      const dest = await resolveEntryRoute(uid);

      // `replace` alone only swaps the current (otp) entry — splash and the
      // mobile-number screen pushed before it stay underneath, so hardware
      // back from home would land a signed-in user back on the phone-entry
      // screen. dismissAll() first collapses the stack to its root before
      // replace() swaps that root entry, leaving nothing to go back to. It
      // can throw when the stack is already a single entry, which is fine —
      // there is nothing to collapse then.
      try {
        router.dismissAll();
      } catch {
        // Single-entry stack.
      }
      // A brand-new account has no role yet: carry the one picked on the
      // login screen forward to registration.
      if (typeof dest === 'object' && 'pathname' in dest && dest.pathname === '/register') {
        router.replace({ pathname: '/register', params: { ...(dest.params as object), ...(!(dest.params as any)?.claim ? { role } : {}) } });
        return;
      }
      router.replace(dest);
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : 'Something went wrong. Please try again.'));
    } finally {
      setVerifying(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAwareScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" bottomOffset={20}>
        {/* Back navigation */}
        <TouchableOpacity style={styles.backButton} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }} accessibilityRole="button" accessibilityLabel="Back">
          <ArrowLeft size={20} color="#0C0C0D" />
        </TouchableOpacity>

        {/* Welcome and description */}
        <Text style={styles.title}>Enter the code sent to</Text>

        {isEditingPhone ? (
          <>
            <View style={styles.phoneEditPill}>
              <TouchableOpacity
                style={styles.phonePillPrefixButton}
                onPress={() => setPickerVisible(true)}
                activeOpacity={0.7}
              >
                <Text style={styles.phonePillPrefix}>{draftCountry.flag} +{draftCountry.dialCode}</Text>
                <ChevronDown size={12} color="#7A756E" />
              </TouchableOpacity>
              <TextInput
                style={styles.phoneEditInput}
                placeholder="Phone number"
                placeholderTextColor="#B0ADA8"
                keyboardType="number-pad"
                textContentType="telephoneNumber"
                autoComplete="tel"
                maxLength={15}
                value={draftPhone}
                autoFocus
                onChangeText={(text) => {
                  setError('');
                  setDraftPhone(text.replace(/[^0-9]/g, ''));
                }}
              />
              <TouchableOpacity style={styles.cancelPhoneButton} onPress={handleCancelEditPhone} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancel editing number">
                <X size={17} color="#7A756E" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmPhoneButton} onPress={handleSavePhone} activeOpacity={0.8} hitSlop={6} accessibilityRole="button" accessibilityLabel="Save number">
                <Check size={16} color="#FFFFFF" strokeWidth={2.5} />
              </TouchableOpacity>
            </View>
            {!!error && <Text style={styles.errorText}>{error}</Text>}
          </>
        ) : (
          <TouchableOpacity style={styles.phoneViewPill} onPress={handleStartEditPhone} activeOpacity={0.7}>
            <Text style={styles.phonePillText}>{phone || 'Add number'}</Text>
            <View style={styles.editIconBg}>
              <Pencil size={12} color="#7A756E" />
            </View>
          </TouchableOpacity>
        )}

        <CountryCodePicker
          visible={pickerVisible}
          selectedIso2={draftCountry.iso2}
          onSelect={(c) => {
            setDraftCountry(c);
            setError('');
          }}
          onClose={() => setPickerVisible(false)}
        />

        {/* Validity matches Supabase Auth → Phone → "SMS OTP Expiry" (600s). */}
        <Text style={styles.subtitle}>A 6-digit code was sent via WhatsApp. It&apos;s valid for 10 minutes.</Text>

        {/* 6 code boxes: plain views showing `code`; the transparent
            input on top receives the taps, keyboard, paste and autofill. */}
        <View style={styles.otpContainer}>
          {otp.map((digit, i) => (
            <View
              key={i}
              style={[
                styles.otpInput,
                digit ? styles.otpInputFilled : null,
                codeFocused && !digit && i === code.length ? styles.otpInputActive : null,
              ]}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              <Text style={styles.otpDigit}>{digit}</Text>
            </View>
          ))}
          <TextInput
            ref={codeInputRef}
            style={styles.otpHiddenInput}
            value={code}
            onChangeText={handleCodeChange}
            onFocus={() => setCodeFocused(true)}
            onBlur={() => setCodeFocused(false)}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete={Platform.OS === 'ios' ? 'one-time-code' : 'sms-otp'}
            maxLength={OTP_LENGTH}
            caretHidden
            selectionColor="transparent"
            autoCorrect={false}
            spellCheck={false}
            accessibilityLabel="6-digit verification code"
            accessibilityHint="Enter the code sent to you on WhatsApp"
          />
        </View>

        {/* Resend Action */}
        {resendSeconds === 0 ? (
          <TouchableOpacity onPress={() => handleResend()} activeOpacity={0.7}>
            <Text style={styles.resendLink}>Resend code</Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.resendTimer}>
            Resend code in {formatTime(resendSeconds)}
          </Text>
        )}

        {!!error && <Text style={styles.errorText}>{error}</Text>}

        {/* Verify CTA */}
        <View style={styles.verifyButtonContainer}>
          <Button
            title="Verify"
            onPress={handleVerify}
            disabled={!isOtpFilled}
            loading={verifying}
          />
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF0F1',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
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
    lineHeight: 33,
    marginBottom: 12,
  },
  phoneViewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 10,
    backgroundColor: '#F9F8F6',
    borderRadius: 22,
    paddingLeft: 16,
    paddingRight: 8,
    height: 44,
    marginBottom: 16,
  },
  phonePillText: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 15.5,
    color: '#0C0C0D',
    letterSpacing: -0.2,
  },
  editIconBg: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneEditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9F8F6',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#EC2028',
    paddingLeft: 16,
    paddingRight: 6,
    height: 48,
    gap: 8,
    marginBottom: 16,
  },
  phonePillPrefixButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  phonePillPrefix: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 15,
    color: '#0C0C0D',
  },
  phoneEditInput: {
    flex: 1,
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 15,
    color: '#0C0C0D',
    padding: 0,
    height: '100%',
  },
  cancelPhoneButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmPhoneButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EC2028',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#7A756E',
    marginBottom: 32,
  },
  otpContainer: {
    position: 'relative',
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 24,
  },
  otpInput: {
    width: 47,
    height: 58,
    backgroundColor: '#F9F8F6',
    borderBottomWidth: 3,
    borderBottomColor: '#E4E1DC',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpDigit: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 23,
    color: '#0C0C0D',
  },
  otpInputFilled: {
    borderBottomColor: '#EC2028',
  },
  otpInputActive: {
    borderBottomColor: '#B0ADA8',
  },
  // Covers the boxes so a tap anywhere on them focuses it (and long-press
  // offers Paste). Text, caret and selection are transparent; not opacity 0,
  // since iOS skips hit-testing views that are (almost) fully transparent.
  otpHiddenInput: {
    ...StyleSheet.absoluteFill,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: 1,
    padding: 0,
  },
  resendLink: {
    fontFamily: 'Inter-Bold',
    fontSize: 14,
    fontWeight: '700',
    color: '#EC2028',
    marginBottom: 32,
  },
  resendTimer: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#B0ADA8',
    marginBottom: 32,
  },
  errorText: {
    fontFamily: 'Inter',
    fontSize: 12.5,
    color: '#BA1A1A',
    marginTop: -16,
    marginBottom: 20,
  },
  verifyButtonContainer: {
    marginTop: 'auto',
    width: '100%',
  },
});
