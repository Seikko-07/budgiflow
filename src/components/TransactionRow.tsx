// One line in a list of transactions, used on Home and History.
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { money } from '../logic/format';
import { categoryLook } from '../styles/categories';
import { colors, fonts, spacing } from '../styles/theme';
import { Transaction } from '../types';

interface Props {
  transaction: Transaction;
  detail?: string;
  onDelete?: () => void;
}

export default function TransactionRow({ transaction: t, detail, onDelete }: Props) {
  const look = categoryLook(t.category, t.type);
  const title = t.note ?? look.name;
  // Say the category only when the title doesn't already.
  const note = [t.note ? look.name : null, detail].filter(Boolean).join(', ');
  return (
    <View style={styles.row}>
      <Feather name={look.icon} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
      <Text style={[styles.amount, t.type === 'income' && { color: colors.primary }]}>
        {t.type === 'income' ? '+' : ''}{money(t.amount)}
      </Text>
      {onDelete && (
        <TouchableOpacity onPress={onDelete} hitSlop={12} accessibilityLabel={`Delete ${title}`}>
          <Feather name="x" size={18} color={colors.muted} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md - 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { fontSize: 16, color: colors.text },
  note: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  amount: { fontFamily: fonts.medium, fontSize: 17, color: colors.text },
});
