// ---------------------------------------------------------------------------
// ADD TRANSACTION SCREEN – unified tab to record expenses or income.
// Uses a custom slider segment control and a grid-based category selector.
// ---------------------------------------------------------------------------
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import dayjs from 'dayjs';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';

import { TabParamList } from '../navigation/AppNavigator';
import { CATEGORIES } from '../styles/categories';
import { addTransaction, getSettings, getUserProfile, saveSettings } from '../database/db';
import { isAllowanceDue, nextAllowanceDate } from '../logic/allowance';
import { CURRENCY } from '../types';
import { colors, fonts, shared, spacing } from '../styles/theme';

type Props = BottomTabScreenProps<TabParamList, 'AddTransaction'>;

export default function AddTransactionScreen({ route, navigation }: Props) {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [picking, setPicking] = useState<'date' | 'nextDate' | null>(null);

  // Income only: an allowance also moves the date the money has to last until.
  const [isAllowance, setIsAllowance] = useState(false);
  const [nextDate, setNextDate] = useState('');

  const suggestAllowance = useCallback(async () => {
    const [{ nextIncomeDate }, { allowanceFrequency }] = await Promise.all([getSettings(), getUserProfile()]);
    setIsAllowance(isAllowanceDue(nextIncomeDate, allowanceFrequency));
    setNextDate(nextAllowanceDate(nextIncomeDate, allowanceFrequency));
  }, []);

  useFocusEffect(
    useCallback(() => {
      suggestAllowance();
    }, [suggestAllowance])
  );

  // Sync route params when screen is loaded or navigated to
  useEffect(() => {
    const params = route.params as { type?: 'expense' | 'income' } | undefined;
    if (params?.type) {
      setType(params.type);
      // Clear navigation params so subsequent tab presses use default state
      navigation.setParams({ type: undefined } as any);
    }
  }, [route.params]);

  const onChangeDate = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setPicking(null);
      return;
    }

    if (Platform.OS !== 'ios') setPicking(null);
    if (selectedDate) {
      const chosen = dayjs(selectedDate).format('YYYY-MM-DD');
      if (picking === 'nextDate') setNextDate(chosen);
      else setDate(chosen);
    }
  };

  async function handleSave() {
    const value = Number(amount);
    if (!amount.trim()) {
      Alert.alert('Missing Amount', 'Please enter a transaction amount.');
      return;
    }
    if (Number.isNaN(value) || value <= 0) {
      Alert.alert('Invalid Amount', 'Amount must be a number greater than 0.');
      return;
    }
    if (!dayjs(date, 'YYYY-MM-DD', true).isValid()) {
      Alert.alert('Invalid Date', 'Please use the format YYYY-MM-DD.');
      return;
    }

    await addTransaction({
      type,
      amount: value,
      category: type === 'expense' ? category : 'Income',
      note: note.trim() || null,
      date,
    });

    if (type === 'income' && isAllowance) {
      await saveSettings({ nextIncomeDate: nextDate, monthlyIncome: value });
    }

    // Reset form fields
    setAmount('');
    setNote('');
    setDate(dayjs().format('YYYY-MM-DD'));
    
    navigation.navigate('Dashboard');
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView 
        style={styles.container} 
        keyboardShouldPersistTaps="handled" 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: spacing.xl }}
      >
        {/* Sliding Segment Control */}
        <View style={styles.segmentContainer}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              type === 'expense' && styles.segmentBtnActive,
            ]}
            onPress={() => setType('expense')}
            activeOpacity={0.9}
          >
            <Text
              style={[
                styles.segmentText,
                type === 'expense' && styles.segmentTextActive,
              ]}
            >
              Expense
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              type === 'income' && styles.segmentBtnActive,
            ]}
            onPress={() => setType('income')}
            activeOpacity={0.9}
          >
            <Text
              style={[
                styles.segmentText,
                type === 'income' && styles.segmentTextActive,
              ]}
            >
              Income
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.amountRow}>
          <Text style={styles.currency}>{CURRENCY}</Text>
          <TextInput
            style={styles.amountInput}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Amount"
            maxFontSizeMultiplier={1}
          />
        </View>

        {type === 'expense' && (
          <View style={styles.categories}>
            {CATEGORIES.map((cat) => {
              const isSelected = category === cat.name;
              return (
                <TouchableOpacity
                  key={cat.name}
                  style={[styles.category, isSelected && { backgroundColor: colors.primary }]}
                  onPress={() => setCategory(cat.name)}
                  activeOpacity={0.7}
                >
                  <Feather name={cat.icon} size={17} color={isSelected ? colors.onPrimary : colors.primary} />
                  <Text style={[styles.categoryText, isSelected && { color: colors.onPrimary }]}>{cat.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {type === 'income' && (
          <View style={shared.card}>
            <Text style={styles.question}>Is this your allowance?</Text>
            <View style={styles.answers}>
              {[true, false].map((answer) => {
                const isSelected = isAllowance === answer;
                return (
                  <TouchableOpacity
                    key={String(answer)}
                    style={[styles.category, styles.answer, isSelected && { backgroundColor: colors.primary }]}
                    onPress={() => setIsAllowance(answer)}
                    activeOpacity={0.7}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                  >
                    <Text style={[styles.categoryText, isSelected && { color: colors.onPrimary }]}>
                      {answer ? 'Yes' : 'No, extra money'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {isAllowance && (
              <>
                <Text style={shared.label}>Next allowance date</Text>
                <TouchableOpacity style={styles.inputRow} onPress={() => setPicking('nextDate')} activeOpacity={0.7}>
                  <Text style={styles.dateValueText}>{nextDate ? dayjs(nextDate).format('D MMMM YYYY') : ''}</Text>
                </TouchableOpacity>
                <Text style={shared.hint}>Your money will be spread until this day.</Text>
              </>
            )}
          </View>
        )}

        {/* Details Card */}
        <View style={shared.card}>
          <Text style={shared.label}>
            {type === 'expense' ? 'Note (optional)' : 'Where from (optional)'}
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              value={note}
              onChangeText={setNote}
              placeholder={type === 'expense' ? "e.g. Campus cafe" : "e.g. Parent allowance"}
              placeholderTextColor={colors.muted}
            />
          </View>

          <Text style={shared.label}>Date</Text>
          <TouchableOpacity 
            style={styles.inputRow} 
            onPress={() => setPicking('date')}
            activeOpacity={0.7}
          >
            <Text style={[
              styles.dateValueText,
              !date && { color: colors.muted }
            ]}>
              {date ? dayjs(date).format('D MMMM YYYY') : 'Select date...'}
            </Text>
          </TouchableOpacity>

          {picking && (
            <DateTimePicker
              key={picking}
              value={dayjs(picking === 'nextDate' ? nextDate : date).toDate()}
              minimumDate={picking === 'nextDate' ? dayjs().add(1, 'day').toDate() : undefined}
              mode="date"
              display="default"
              onChange={onChangeDate}
            />
          )}
        </View>

        {/* Save Button */}
        <TouchableOpacity style={shared.button} onPress={handleSave} activeOpacity={0.8}>
          <Text style={shared.buttonText}>Save {type}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: colors.accentLight,
    borderRadius: 26,
    padding: 4,
    marginBottom: spacing.md,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 22,
  },
  segmentBtnActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.onPrimary,
    fontWeight: '600',
  },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: spacing.lg },
  currency: { fontFamily: fonts.heading, fontSize: 32, color: colors.textSecondary },
  amountInput: { flex: 1, minWidth: 0, fontFamily: fonts.heading, fontSize: 60, letterSpacing: -2, color: colors.primary, paddingVertical: 0 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  category: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: 22,
    backgroundColor: colors.accentLight,
  },
  categoryText: { fontSize: 15, color: colors.text },
  question: { fontFamily: fonts.heading, fontSize: 20, color: colors.text, marginBottom: spacing.sm + 4 },
  answers: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  answer: { flex: 1, justifyContent: 'center' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBg,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  inputIcon: {
    marginRight: spacing.sm + 2,
  },
  textInput: {
    flex: 1,
    paddingVertical: spacing.md - 2,
    fontSize: 16,
    color: colors.text,
  },
  dateValueText: {
    flex: 1,
    paddingVertical: spacing.md,
    fontSize: 15,
    color: colors.text,
  },
});
