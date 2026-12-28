// ---------------------------------------------------------------------------
// DASHBOARD SCREEN – the home screen.
// Leads with what is safe to spend today, then where the money went.
// Recalculates every time the screen comes into focus.
// ---------------------------------------------------------------------------
import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import dayjs from 'dayjs';
import { useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabParamList } from '../navigation/AppNavigator';
import TransactionRow from '../components/TransactionRow';
import { getTransactions, getUserProfile } from '../database/db';
import { money } from '../logic/format';
import { buildFinancialSummary } from '../logic/safeToSpend';
import { colors, fonts, shared, spacing } from '../styles/theme';
import { FinancialSummary, Transaction } from '../types';

type Props = BottomTabScreenProps<TabParamList, 'Dashboard'>;

interface HomeData {
  summary: FinancialSummary;
  transactions: Transaction[];
  name: string;
}

function spendingByCategory(transactions: Transaction[]) {
  const totals = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const name = t.category ?? 'Other';
    totals.set(name, (totals.get(name) ?? 0) + t.amount);
  }
  return [...totals].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
}

export default function DashboardScreen({ navigation }: Props) {
  const { top } = useSafeAreaInsets();
  const [data, setData] = useState<HomeData | null>(null);

  useFocusEffect(
    useCallback(() => {
      Promise.all([buildFinancialSummary(), getTransactions(), getUserProfile()]).then(
        ([summary, transactions, profile]) =>
          setData({ summary, transactions, name: profile.username })
      );
    }, [])
  );

  if (!data) return <View style={shared.screen} />;

  const { summary, transactions, name } = data;
  const isEmpty = transactions.length === 0;
  const categories = spendingByCategory(transactions);
  const today = dayjs().format('YYYY-MM-DD');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: top + spacing.lg }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.greeting}>{name ? `Hi ${name}` : 'Hello'}</Text>

      <Text style={styles.heroLabel}>You can spend today</Text>
      <Text style={styles.heroValue} adjustsFontSizeToFit numberOfLines={1}>
        {money(summary.safeToSpend)}
      </Text>
      {isEmpty ? (
        <Text style={styles.heroNote}>Add the money you have now to see your daily limit.</Text>
      ) : summary.isOverspending ? (
        <Text style={[styles.heroNote, { color: colors.danger }]}>
          {summary.balance < 0
            ? `You have spent ${money(-summary.balance)} more than you received.`
            : 'You have spent everything you received.'}
        </Text>
      ) : summary.daysRemaining > 0 ? (
        <Text style={styles.heroNote}>
          {money(summary.balance)} left for {summary.daysRemaining}{' '}
          {summary.daysRemaining === 1 ? 'day' : 'days'}
        </Text>
      ) : (
        <TouchableOpacity onPress={() => navigation.navigate('Settings')} hitSlop={8}>
          <Text style={[styles.heroNote, styles.link]}>Set your next allowance date</Text>
        </TouchableOpacity>
      )}

      <View style={styles.actions}>
        <Action label="Add expense" main={!isEmpty} onPress={() => navigation.navigate('AddTransaction', { type: 'expense' })} />
        <Action label="Add income" main={isEmpty} onPress={() => navigation.navigate('AddTransaction', { type: 'income' })} />
      </View>

      {categories.length > 0 && (
        <View style={shared.card}>
          <View style={styles.between}>
            <Text style={styles.sectionTitle}>Spending</Text>
            <Text style={styles.sectionTotal}>{money(summary.totalExpenses)}</Text>
          </View>
          {categories.slice(0, 4).map(({ name: category, total }) => (
            <View key={category} style={styles.category}>
              <View style={styles.between}>
                <Text style={styles.rowTitle}>{category}</Text>
                <Text style={styles.rowAmount}>{money(total)}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(total / summary.totalExpenses) * 100}%` }]} />
              </View>
            </View>
          ))}
        </View>
      )}

      {!isEmpty && (
        <View>
          <View style={styles.between}>
            <Text style={styles.sectionTitle}>Recent</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Transactions')} hitSlop={12}>
              <Text style={styles.link}>See all</Text>
            </TouchableOpacity>
          </View>
          {transactions.slice(0, 3).map((t) => (
            <TransactionRow key={t.id} transaction={t} detail={t.date === today ? 'today' : dayjs(t.date).format('D MMM')} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function Action({ label, main, onPress }: { label: string; main: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.action, { backgroundColor: main ? colors.primary : colors.accentLight }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={[styles.actionText, { color: main ? colors.onPrimary : colors.primary }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  greeting: { fontSize: 16, color: colors.textSecondary },
  heroLabel: { fontSize: 16, color: colors.text, marginTop: spacing.xl },
  heroValue: { fontFamily: fonts.heading, fontSize: 60, lineHeight: 70, letterSpacing: -2, color: colors.primary },
  heroNote: { fontSize: 16, lineHeight: 22, color: colors.textSecondary },
  actions: { flexDirection: 'row', gap: spacing.sm + 4, marginTop: spacing.lg, marginBottom: spacing.xl + 8 },
  action: { flex: 1, minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 16, fontWeight: '600' },
  sectionTitle: { fontFamily: fonts.heading, fontSize: 20, color: colors.text },
  sectionTotal: { fontFamily: fonts.medium, fontSize: 18, color: colors.text },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  category: { marginTop: spacing.md + 2 },
  rowTitle: { fontSize: 16, color: colors.text },
  rowAmount: { fontSize: 15, color: colors.textSecondary },
  track: { marginTop: 8, height: 4, borderRadius: 2, backgroundColor: colors.accentLight },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.primary },
  link: { fontSize: 15, fontWeight: '600', color: colors.primary },
});
