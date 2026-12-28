// ---------------------------------------------------------------------------
// TRANSACTIONS SCREEN – chronological list (newest first) of all records.
// Each row shows amount, type, category and date, and can be deleted.
// ---------------------------------------------------------------------------
import React, { useCallback, useState } from 'react';
import {
  Alert,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import dayjs from 'dayjs';
import { useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';

import { TabParamList } from '../navigation/AppNavigator';
import { deleteTransaction, getTransactions } from '../database/db';
import TransactionRow from '../components/TransactionRow';
import { Transaction } from '../types';
import { colors, spacing } from '../styles/theme';

type Props = BottomTabScreenProps<TabParamList, 'Transactions'>;

function byDay(items: Transaction[]) {
  const today = dayjs().format('YYYY-MM-DD');
  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
  const days: { title: string; data: Transaction[] }[] = [];
  let date = '';
  for (const item of items) {
    if (item.date !== date) {
      date = item.date;
      const title =
        date === today ? 'Today' : date === yesterday ? 'Yesterday' : dayjs(date).format('D MMMM');
      days.push({ title, data: [] });
    }
    days[days.length - 1].data.push(item);
  }
  return days;
}

export default function TransactionsScreen(_props: Props) {
  const [items, setItems] = useState<Transaction[]>([]);

  const load = useCallback(() => {
    getTransactions().then(setItems);
  }, []);
  useFocusEffect(load);

  function confirmDelete(id: number) {
    Alert.alert('Delete transaction', 'Are you sure you want to delete this?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTransaction(id);
          load();
        },
      },
    ]);
  }

  return (
    <View style={styles.screen}>
      <SectionList
        sections={byDay(items)}
        keyExtractor={(item) => String(item.id)}
        renderSectionHeader={({ section }) => <Text style={styles.day}>{section.title}</Text>}
        renderItem={({ item }) => (
          <TransactionRow transaction={item} onDelete={() => confirmDelete(item.id)} />
        )}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Feather name="inbox" size={32} color={colors.primary} />
            </View>
            <Text style={styles.emptyText}>
              Nothing here yet.{'\n'}Add your allowance or first expense in the Add tab.
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: spacing.xl,
  },
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.lg },
  day: { fontSize: 14, color: colors.textSecondary, marginTop: spacing.lg, marginBottom: spacing.xs },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 100,
    paddingHorizontal: spacing.xl,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '500',
  },
});
