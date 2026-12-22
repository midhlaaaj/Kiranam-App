import { useTabBarPadding } from '@/components/AnimatedTabBar';
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, StatusBar, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp, PaymentRecord } from '@/context/AppContext';
import { Bell, ChevronRight, ShieldCheck } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatMoney } from '@/utils/format';
import { openContributePage } from '@/utils/webPayments';

// iPhone takes no payments in the app. Defined here, not imported, so the
// value is fixed at build time and the Android-only payment branches below
// are left out of the iOS bundle (see utils/webPayments.ts).
const PAYMENTS_ON_WEBSITE = process.env.EXPO_OS === 'ios';

export default function HistoryScreen() {
  const tabBarPadding = useTabBarPadding();
  const router = useRouter();
  const { payments, notifications, refreshUserData } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshUserData();
    setRefreshing(false);
  }, [refreshUserData]);

  const unreadNotificationsCount = notifications.filter(n => n.unread).length;

  const handleRowPress = (item: PaymentRecord) => {
    if (item.ok) {
      router.push({
        pathname: '/receipt',
        params: {
          id: item.id,
          amount: item.amount,
          date: item.date,
          label: item.label
        }
      });
      return;
    }
    if (PAYMENTS_ON_WEBSITE) {
      // iPhone takes no payments in the app; retrying happens on the website.
      Alert.alert(
        'Payment failed',
        `Your ${formatMoney(item.amount)} payment for "${item.label}" on ${item.date} didn't go through — usually a bank decline or network issue.`,
        item.label === 'Monthly Contribution'
          ? [
              { text: 'Dismiss', style: 'cancel' },
              { text: 'Contribute on our website', onPress: openContributePage },
            ]
          : [{ text: 'OK' }]
      );
      return;
    }
    Alert.alert(
      'Payment failed',
      `Your ${formatMoney(item.amount)} payment for "${item.label}" on ${item.date} didn't go through — usually a bank decline or network issue.`,
      [
        { text: 'Dismiss', style: 'cancel' },
        {
          text: 'Try again',
          onPress: () => router.push({
            pathname: '/secure-payment',
            params: { amount: item.amount, label: item.label }
          })
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Payment History</Text>
        <TouchableOpacity 
          style={styles.bellButton} accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => router.push('/notifications')}
          activeOpacity={0.7}
        >
          <Bell size={20} color="#0C0C0D" />
          {unreadNotificationsCount > 0 && (
            <View style={styles.bellBadge} />
          )}
        </TouchableOpacity>
      </View>

      <FlatList
        data={payments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: tabBarPadding }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#EC2028" colors={['#EC2028']} />}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => handleRowPress(item)}
          >
            <View style={styles.paymentRow}>
              <View style={styles.paymentLeft}>
                <View style={[styles.statusIconBg, item.ok ? styles.successIconBg : styles.failedIconBg]}>
                  {item.ok ? (
                    <ShieldCheck size={16} color="#22A559" />
                  ) : (
                    <Text style={styles.failedTextSymbol}>✕</Text>
                  )}
                </View>
                <View style={styles.paymentDetails}>
                  <Text style={styles.paymentLabel} numberOfLines={1}>{item.label}</Text>
                  <Text style={[styles.paymentDate, !item.ok && styles.failedDateText]}>
                    {item.ok ? item.date : `${item.date} · Failed`}
                  </Text>
                </View>
              </View>
              <View style={styles.paymentRight}>
                <Text style={[styles.paymentAmount, !item.ok && styles.failedAmountText]}>{formatMoney(item.amount)}</Text>
                <ChevronRight size={16} color="#D8D5D0" />
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBg}>
              <Text style={styles.emptyCurrencyIcon}>₹</Text>
            </View>
            <Text style={styles.emptyTitle}>No contributions yet</Text>
            <Text style={styles.emptySubtitle}>
              Your first payment will show up here once you make one.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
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
    marginBottom: 16,
  },
  headerTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 24,
    color: '#0C0C0D',
    letterSpacing: -0.6,
  },
  bellButton: {
    position: 'relative',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F9F8F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EC2028',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 20,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1EEEA',
  },
  paymentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  statusIconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  successIconBg: {
    backgroundColor: '#EAF7EF',
  },
  failedIconBg: {
    backgroundColor: '#FDECEC',
  },
  failedTextSymbol: {
    color: '#EC2028',
    fontFamily: 'Inter-ExtraBold',
    fontSize: 14,
  },
  paymentDetails: {
    flex: 1,
  },
  paymentLabel: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: '#0C0C0D',
    marginBottom: 3,
  },
  paymentDate: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#B0ADA8',
  },
  failedDateText: {
    color: '#EC2028',
    fontFamily: 'Inter-SemiBold',
  },
  paymentRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  paymentAmount: {
    fontFamily: 'Inter-Bold',
    fontSize: 15,
    color: '#0C0C0D',
  },
  failedAmountText: {
    color: '#C7C3BD',
    textDecorationLine: 'line-through',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 100,
    paddingHorizontal: 20,
  },
  emptyIconBg: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F9F8F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  emptyCurrencyIcon: {
    fontFamily: 'Inter',
    fontSize: 28,
    fontWeight: '400',
    color: '#C7C3BD',
  },
  emptyTitle: {
    fontFamily: 'Inter-Bold',
    fontSize: 17,
    color: '#0C0C0D',
    letterSpacing: -0.2,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: '#7A756E',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 220,
  },
});
