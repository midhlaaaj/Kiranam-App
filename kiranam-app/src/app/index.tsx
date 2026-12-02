import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, StatusBar, ActivityIndicator, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { HcfMark } from '@/components/HcfMark';
import { supabase } from '@/lib/supabase';
import { extractReferralCodeFromText, stashPendingReferralCode } from '@/utils/referral';
import { resolveEntryRoute } from '@/utils/coordinatorRouting';

const CLIPBOARD_CHECKED_KEY = 'kiranam.referralClipboardChecked';

// ANDROID ONLY. The app has no install-referrer integration, so a coordinator's
// invite reaches a fresh Android install through the clipboard: kiranam.online
// copies the invite link when the person taps "Get it on Google Play", and this
// reads it back exactly once per install. Never runs on iPhone (App Store
// review treats a silent clipboard read as suspicious); iPhone users type the
// code, which the website shows them.
async function checkClipboardForReferralCode() {
  if (Platform.OS !== 'android') return;
  const alreadyChecked = await AsyncStorage.getItem(CLIPBOARD_CHECKED_KEY);
  if (alreadyChecked) return;
  await AsyncStorage.setItem(CLIPBOARD_CHECKED_KEY, '1');
  try {
    const hasString = await Clipboard.hasStringAsync();
    if (!hasString) return;
    const code = extractReferralCodeFromText(await Clipboard.getStringAsync());
    if (code) await stashPendingReferralCode(code);
  } catch {
    // Best effort only; the person can still type the code at sign-up.
  }
}

export default function SplashScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [checkingSession, setCheckingSession] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // If a session is already saved on-device, skip the "Get Started" splash
  // entirely and land the user straight in — same destination logic as
  // otp.tsx's post-verify routing (full_name presence, then coordinator
  // approval status), since a returning user never goes through otp.tsx.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          // A fresh install is exactly when a pending invite needs picking up.
          await checkClipboardForReferralCode();
          if (!cancelled) setCheckingSession(false);
          return;
        }

        const uid = session.user.id;
        const dest = await resolveEntryRoute(uid);
        if (cancelled) return;
        router.replace(dest);
      } catch {
        // Offline or a Supabase error: don't strand the user on a spinner,
        // and don't guess a destination — offer a retry instead.
        if (!cancelled) {
          setLoadError(true);
          setCheckingSession(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // Deliberately mount-once — re-running on every `router` identity change
    // would re-check the session and could re-navigate mid-flow. expo-router's
    // router reference is stable across renders anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const handleRetry = () => {
    setLoadError(false);
    setCheckingSession(true);
    setAttempt((n) => n + 1);
  };

  const tagline = "Empowering lives, inspiring smiles";
  const getStarted = "Get Started";

  return (
    <View style={[styles.container, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]}>
      {/* Android's status bar has its own opaque background by default,
          unlike iOS (always transparent-over-content) — without this it
          shows a visible seam against the full-bleed gradient below. */}
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Deep dual-tone gradient background */}
      <LinearGradient
        colors={['#FF3B3B', '#EC2028', '#7A0D12', '#3D0709']}
        locations={[0, 0.32, 0.68, 1]}
        start={{ x: 0.33, y: 0.03 }}
        end={{ x: 0.67, y: 0.97 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Soft radial-style highlight, upper-left */}
      <LinearGradient
        colors={['rgba(255,140,140,0.5)', 'rgba(255,140,140,0)']}
        start={{ x: 0.3, y: -0.1 }}
        end={{ x: 0.75, y: 0.7 }}
        style={[StyleSheet.absoluteFill, styles.highlight]}
      />

      <View style={styles.content}>
        <HcfMark size={104} />
        <Text style={styles.brand}>Karunya Kiranam</Text>
        <View style={styles.divider} />
        <Text style={styles.tagline}>{tagline}</Text>
      </View>

      <View style={styles.bottomContainer}>
        {checkingSession ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : loadError ? (
          <>
            <Text style={styles.errorText}>Couldn&apos;t load your account. Check your connection and try again.</Text>
            <Button title="Try again" onPress={handleRetry} />
          </>
        ) : (
          <Button
            title={getStarted}
            onPress={() => router.push('/login')}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#3D0709',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  highlight: {
    height: '65%',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  brand: {
    marginTop: 28,
    fontFamily: 'Inter-ExtraBold',
    fontWeight: '800',
    fontSize: 34,
    color: '#FFFFFF',
    letterSpacing: -0.6,
    marginBottom: 12,
    textAlign: 'center',
  },
  divider: {
    width: 36,
    height: 3,
    backgroundColor: '#EC2028',
    borderRadius: 2,
    marginBottom: 16,
  },
  tagline: {
    fontFamily: 'Inter',
    fontSize: 16,
    lineHeight: 26,
    color: 'rgba(255,255,255,0.62)',
    textAlign: 'center',
    maxWidth: 280,
  },
  bottomContainer: {
    width: '100%',
  },
  errorText: {
    fontFamily: 'Inter',
    fontSize: 13.5,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginBottom: 16,
  },
});
