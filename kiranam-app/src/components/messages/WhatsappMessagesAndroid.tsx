import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Switch, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/context/AppContext';
import { friendlyError } from '@/utils/errors';

// ANDROID: the Messages screen exactly as it shipped in the last build (one
// WhatsApp switch). iPhone uses the two-switch screen in app/whatsapp-messages.tsx.
//
// What people agree to on WhatsApp. Linked from the sign-up notice (signed out:
// information only) and from Profile → Messages (signed in: also holds the
// switch for campaign and event updates). Keep it in step with the Privacy
// Policy and with what the admin panel actually sends.
export function WhatsappMessagesAndroid() {
  const router = useRouter();
  const { isLoggedIn, whatsappUpdates, setWhatsappUpdates } = useApp();
  const [busy, setBusy] = useState(false);

  const save = async (on: boolean) => {
    setBusy(true);
    const { error } = await setWhatsappUpdates(on);
    setBusy(false);
    if (error) Alert.alert('Could not update', friendlyError(error));
  };

  // Turning updates on needs no confirmation; turning them off does.
  const handleToggle = (on: boolean) => {
    if (on) {
      save(true);
      return;
    }
    Alert.alert(
      'Turn off campaign and event updates?',
      "You won't get WhatsApp messages about Kiranam campaigns and events. Login codes, payment receipts and payment reminders will still be sent. You can turn updates back on here anytime.",
      [
        { text: 'Keep them on', style: 'cancel' },
        { text: 'Turn off', style: 'destructive', onPress: () => save(false) },
      ]
    );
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
        <Text style={styles.headerTitle}>WhatsApp messages</Text>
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

        <Section title="What we send">
          {'•'} Login codes, so you can sign in.{'\n'}
          {'•'} Receipts for the payments you make.{'\n'}
          {'•'} Reminders about your monthly contribution: a few days before it is due, and on the due date.{'\n'}
          {'•'} Reminders and updates about Kiranam campaigns you can support.{'\n'}
          {'•'} Reminders and invitations for Kiranam events.
        </Section>

        <Section title="What we never send">
          {'•'} Advertising or promotions for other companies, products or services.{'\n'}
          {'•'} Messages on behalf of anyone else.{'\n'}
          We never sell or share your phone number for anyone else&apos;s marketing.
        </Section>

        {isLoggedIn && (
          <View style={styles.settingCard}>
            <View style={styles.settingText}>
              <Text style={styles.settingTitle}>Campaign and event updates</Text>
              <Text style={styles.settingSubtitle}>
                {whatsappUpdates ? 'On. You get news about Kiranam campaigns and events.' : 'Off. You only get login codes, receipts and payment reminders.'}
              </Text>
            </View>
            <Switch
              value={whatsappUpdates}
              onValueChange={handleToggle}
              disabled={busy}
              trackColor={{ true: '#EC2028', false: '#D8D5D0' }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Campaign and event updates"
            />
          </View>
        )}

        <Section title="Your choices">
          You can turn off campaign and event updates at any time with the switch on this page (Profile → Messages →
          WhatsApp news and events). Login codes, receipts and
          payment reminders continue while you have an account, because they are part of how the app works. Deleting
          your account (Profile → Delete Account) stops all messages.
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
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 22,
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
