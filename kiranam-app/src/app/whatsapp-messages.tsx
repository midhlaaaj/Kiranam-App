import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Switch, Alert, AppState, Linking, Platform } from 'react-native';
import { WhatsappMessagesAndroid } from '@/components/messages/WhatsappMessagesAndroid';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/context/AppContext';
import { friendlyError } from '@/utils/errors';

// Android keeps the screen exactly as it shipped (one WhatsApp switch).
export default function WhatsappMessagesRoute() {
  return Platform.OS === 'ios' ? <WhatsappMessagesIos /> : <WhatsappMessagesAndroid />;
}

// iPhone (App Store Guidelines 4.5.4 / 5.1.1): what we send on WhatsApp and as
// app notifications, with two switches for campaign and event updates and
// one-tap opt-out. Linked from the sign-up screen (signed out: information
// only) and from Profile → Messages. Keep it in step with the Privacy Policy
// and with what the admin panel actually sends.
function WhatsappMessagesIos() {
  const router = useRouter();
  const { isLoggedIn, whatsappUpdates, setWhatsappUpdates, pushUpdates, setPushUpdates } = useApp();
  const [busyWhatsapp, setBusyWhatsapp] = useState(false);
  const [busyPush, setBusyPush] = useState(false);
  const [pushPermissionDenied, setPushPermissionDenied] = useState(false);

  const checkPermission = useCallback(async () => {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      setPushPermissionDenied(status === 'denied');
    } catch {
      setPushPermissionDenied(false);
    }
  }, []);

  // Re-check when coming back from the phone's Settings.
  useEffect(() => {
    const first = setTimeout(checkPermission, 0);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkPermission();
    });
    return () => {
      clearTimeout(first);
      sub.remove();
    };
  }, [checkPermission]);

  // One tap either way — no "are you sure?" when turning updates off.
  const toggleWhatsapp = async (on: boolean) => {
    setBusyWhatsapp(true);
    const { error } = await setWhatsappUpdates(on);
    setBusyWhatsapp(false);
    if (error) Alert.alert('Could not update', friendlyError(error));
  };

  const togglePush = async (on: boolean) => {
    setBusyPush(true);
    const { error } = await setPushUpdates(on);
    setBusyPush(false);
    if (error) Alert.alert('Could not update', friendlyError(error));
    else if (on) checkPermission();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <ArrowLeft size={20} color="#0C0C0D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Messages</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.highlight}>
          <Text style={styles.highlightText}>
            Every WhatsApp message you get from us is about Kiranam and Health Care Foundation. We never send
            advertising or promotions for anyone else.
          </Text>
        </View>

        <Section title="Who sends them">
          Only Kiranam, run by Health Care Foundation, Kozhikode, from our official WhatsApp Business number.
        </Section>

        <Section title="Always sent">
          {'•'} Login codes, so you can sign in.{'\n'}
          {'•'} Receipts for the payments you make.{'\n'}
          {'•'} Reminders about your monthly contribution: a few days before it is due, and on the due date.
        </Section>

        <Section title="Only if you turn them on">
          {'•'} Updates about Kiranam campaigns you can support.{'\n'}
          {'•'} Invitations and news about Kiranam events.{'\n'}
          You choose separately whether these come on WhatsApp and as app notifications.
        </Section>

        <Section title="What we never send">
          {'•'} Advertising or promotions for other companies, products or services.{'\n'}
          {'•'} Messages on behalf of anyone else.{'\n'}
          We never sell or share your phone number for anyone else&apos;s marketing.
        </Section>

        {isLoggedIn && (
          <>
            <Text style={styles.groupTitle}>Campaign &amp; event updates</Text>
            <Text style={styles.groupSubtitle}>
              Get notifications about new campaigns, events and news from Health Care Foundation. You can turn this off
              anytime.
            </Text>
            <View style={styles.settingCard}>
              <View style={styles.settingRow}>
                <View style={styles.settingText}>
                  <Text style={styles.settingTitle}>WhatsApp</Text>
                  <Text style={styles.settingSubtitle}>{whatsappUpdates ? 'On' : 'Off'}</Text>
                </View>
                <Switch
                  value={whatsappUpdates}
                  onValueChange={toggleWhatsapp}
                  disabled={busyWhatsapp}
                  trackColor={{ true: '#EC2028', false: '#D8D5D0' }}
                  thumbColor="#FFFFFF"
                  accessibilityLabel="Campaign and event updates on WhatsApp"
                />
              </View>
              <View style={[styles.settingRow, styles.settingRowBorder]}>
                <View style={styles.settingText}>
                  <Text style={styles.settingTitle}>App notifications</Text>
                  <Text style={styles.settingSubtitle}>{pushUpdates ? 'On' : 'Off'}</Text>
                </View>
                <Switch
                  value={pushUpdates}
                  onValueChange={togglePush}
                  disabled={busyPush}
                  trackColor={{ true: '#EC2028', false: '#D8D5D0' }}
                  thumbColor="#FFFFFF"
                  accessibilityLabel="Campaign and event updates as app notifications"
                />
              </View>
              {pushUpdates && pushPermissionDenied && (
                <View style={styles.permissionNote}>
                  <Text style={styles.permissionNoteText}>
                    Notifications are turned off for Karunya Kiranam in your phone&apos;s settings, so these won&apos;t
                    appear until you allow them.
                  </Text>
                  <TouchableOpacity onPress={() => Linking.openSettings()} accessibilityRole="button" hitSlop={8}>
                    <Text style={styles.permissionNoteLink}>Open Settings</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </>
        )}

        <Section title="Your choices">
          You can turn campaign and event updates on or off at any time on this page (Profile → Messages), separately
          for WhatsApp and app notifications. Login codes, receipts and payment reminders continue while you have an
          account, because they are part of how the app works. Deleting your account (Profile → Delete Account) stops
          all messages.
        </Section>

        <Section title="Questions">
          Email support@kiranam.online, or write to Health Care Foundation, P.O. Kattippara, Poonoor, Kozhikode, Kerala
          673573, India.
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionBody}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF0F1',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    marginBottom: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9F8F6',
  },
  headerTitle: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 20,
    color: '#0C0C0D',
    letterSpacing: -0.4,
  },
  placeholder: {
    width: 40,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  highlight: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 22,
    borderLeftWidth: 3,
    borderLeftColor: '#EC2028',
  },
  highlightText: {
    fontFamily: 'Inter-SemiBold',
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 21,
    color: '#0C0C0D',
  },
  section: {
    marginBottom: 22,
  },
  groupTitle: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 15,
    color: '#0C0C0D',
    marginBottom: 4,
  },
  groupSubtitle: {
    fontFamily: 'Inter',
    fontSize: 13,
    lineHeight: 18,
    color: '#7A756E',
    marginBottom: 10,
  },
  settingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  settingRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E2DD',
  },
  permissionNote: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E2DD',
    paddingVertical: 12,
    gap: 6,
  },
  permissionNoteText: {
    fontFamily: 'Inter',
    fontSize: 13,
    lineHeight: 18,
    color: '#4A4642',
  },
  permissionNoteLink: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 13,
    color: '#EC2028',
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 15,
    color: '#0C0C0D',
    marginBottom: 3,
  },
  settingSubtitle: {
    fontFamily: 'Inter',
    fontSize: 13,
    lineHeight: 18,
    color: '#7A756E',
  },
  sectionTitle: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 15,
    color: '#0C0C0D',
    marginBottom: 6,
  },
  sectionBody: {
    fontFamily: 'Inter',
    fontSize: 14,
    lineHeight: 21,
    color: '#4A4642',
  },
});
