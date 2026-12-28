// ---------------------------------------------------------------------------
// SETTINGS SCREEN – set the next income date and monthly allowance.
// These feed the Safe-to-Spend calculation. Also offers "Clear all data".
// ---------------------------------------------------------------------------
import React, { useCallback, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';

import { TabParamList } from '../navigation/AppNavigator';
import { clearAllData, getSettings, saveSettings, getUserProfile, saveUserProfile } from '../database/db';
import { resetAssistant } from '../services/aiService';
import { colors, fonts, shared, spacing } from '../styles/theme';

type Props = BottomTabScreenProps<TabParamList, 'Settings'>;

const SOURCES = [
  { label: 'Parents', value: 'Parents' },
  { label: 'Part-Time Job', value: 'Part-Time Job' },
  { label: 'Scholarship', value: 'Scholarship' },
  { label: 'Savings', value: 'Savings' },
  { label: 'Other', value: 'Other' },
];

const FREQUENCIES = [
  { label: 'Daily', value: 'Daily' },
  { label: 'Weekly', value: 'Weekly' },
  { label: 'Monthly', value: 'Monthly' },
];

const STYLES = [
  { label: 'Frugal', value: 'Frugal' },
  { label: 'Moderate', value: 'Moderate' },
  { label: 'Spendthrift', value: 'Spendthrift' },
];

export default function SettingsScreen({ navigation }: Props) {
  const [incomeDate, setIncomeDate] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Profile fields
  const [username, setUsername] = useState('');
  const [source, setSource] = useState('');
  const [frequency, setFrequency] = useState('');
  const [spendingStyle, setSpendingStyle] = useState('');
  const [spendingDescription, setSpendingDescription] = useState('');
  const [passcode, setPasscode] = useState('');

  useFocusEffect(
    useCallback(() => {
      getSettings().then((s) => {
        setIncomeDate(s.nextIncomeDate ?? '');
        setMonthlyIncome(s.monthlyIncome ? String(s.monthlyIncome) : '');
      });
      getUserProfile().then((p) => {
        setUsername(p.username);
        setSource(p.allowanceSource);
        setFrequency(p.allowanceFrequency);
        setSpendingStyle(p.spendingStyle);
        setSpendingDescription(p.spendingDescription);
        setPasscode(p.passcode);
      });
    }, [])
  );

  const onChangeDate = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }

    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setIncomeDate(dayjs(selectedDate).format('YYYY-MM-DD'));
    }
  };

  async function handleSave() {
    if (!dayjs(incomeDate, 'YYYY-MM-DD', true).isValid()) {
      Alert.alert('Invalid date', 'Please select a valid date.');
      return;
    }
    const income = Number(monthlyIncome);
    if (Number.isNaN(income) || income < 0) {
      Alert.alert('Invalid amount', 'Your allowance must be a number (0 or more).');
      return;
    }
    if (!username.trim()) {
      Alert.alert('Required Info', 'Username cannot be empty.');
      return;
    }

    await saveSettings({ nextIncomeDate: incomeDate, monthlyIncome: income });
    await saveUserProfile({
      username: username.trim(),
      passcode,
      allowanceSource: source,
      allowanceFrequency: frequency,
      spendingStyle,
      spendingDescription,
      isOnboarded: true,
    });

    Alert.alert('Saved', 'Your settings and budget profile have been updated.');
    navigation.navigate('Dashboard');
  }

  function handleClear() {
    Alert.alert(
      'Clear all data',
      'This permanently deletes ALL transactions, settings, and profile details. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            await clearAllData();
            resetAssistant();
            setIncomeDate('');
            setMonthlyIncome('');
            setUsername('');
            setSource('');
            setFrequency('');
            setSpendingStyle('');
            setSpendingDescription('');
            setPasscode('');
            Alert.alert('Done', 'All data has been cleared.');
            navigation.reset({
              index: 0,
              routes: [{ name: 'Onboarding' as any }],
            });
          },
        },
      ]
    );
  }

  function handleSignOut() {
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' as any }],
    });
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={shared.screen}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile Details Card */}
        <View style={shared.card}>
          <Text style={styles.cardHeaderTitle}>Your profile</Text>

          <Text style={shared.label}>Name</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              value={username}
              onChangeText={setUsername}
              placeholder="Your name"
              placeholderTextColor={colors.muted}
            />
          </View>

          <Text style={shared.label}>Passcode</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              value={passcode}
              onChangeText={setPasscode}
              placeholder="e.g. 1234"
              maxLength={4}
              keyboardType="numeric"
              secureTextEntry
              placeholderTextColor={colors.muted}
            />
          </View>

          <Text style={shared.label}>Allowance source</Text>
          <View style={styles.chipRow}>
            {SOURCES.map((item) => {
              const isSelected = source === item.value;
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setSource(item.value)}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={shared.label}>How often you get it</Text>
          <View style={styles.chipRow}>
            {FREQUENCIES.map((item) => {
              const isSelected = frequency === item.value;
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setFrequency(item.value)}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={shared.label}>Spending style</Text>
          <View style={styles.chipRow}>
            {STYLES.map((item) => {
              const isSelected = spendingStyle === item.value;
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setSpendingStyle(item.value)}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={shared.label}>Spending habits</Text>
          <TextInput
            style={styles.textArea}
            value={spendingDescription}
            onChangeText={setSpendingDescription}
            multiline
            numberOfLines={3}
            placeholder="Describe your spending habits..."
            placeholderTextColor={colors.muted}
          />
        </View>

        {/* Your allowance Card */}
        <View style={shared.card}>
          <Text style={styles.cardHeaderTitle}>Your allowance</Text>

          <Text style={shared.label}>Next allowance date</Text>
          <TouchableOpacity
            style={styles.inputRow}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.7}
          >
            <Text style={[
              styles.dateValueText,
              !incomeDate && { color: colors.muted }
            ]}>
              {incomeDate ? dayjs(incomeDate).format('D MMMM YYYY') : 'Select date...'}
            </Text>
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={incomeDate ? dayjs(incomeDate).toDate() : new Date()}
              mode="date"
              display="default"
              onChange={onChangeDate}
            />
          )}

          <Text style={shared.hint}>
            Your money is spread until this day. It moves on by itself when you add your allowance.
          </Text>

          <Text style={shared.label}>Allowance amount</Text>
          <View style={styles.inputRow}>
            <Text style={[styles.inputIcon, { color: colors.textSecondary, fontWeight: '600' }]}>GH₵</Text>
            <TextInput
              style={styles.textInput}
              value={monthlyIncome}
              onChangeText={setMonthlyIncome}
              keyboardType="numeric"
              placeholder="e.g. 400"
              placeholderTextColor={colors.muted}
            />
          </View>
        </View>

        <TouchableOpacity style={shared.button} onPress={handleSave} activeOpacity={0.8}>
          <Text style={shared.buttonText}>Save changes</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={handleSignOut}
          activeOpacity={0.7}
        >
          <Text style={styles.signOutText}>Lock app</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.clearBtn}
          onPress={handleClear}
          activeOpacity={0.7}
        >
          <Text style={styles.clearText}>Clear all data</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBg,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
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
  clearBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 16, color: colors.textSecondary },
  cardHeaderTitle: {
    fontSize: 20,
    fontFamily: fonts.heading,
    color: colors.text,
    marginBottom: spacing.xs,
    letterSpacing: -0.2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: spacing.xs,
  },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: colors.inputBg,
  },
  chipActive: {
    backgroundColor: colors.primary,
  },
  chipText: {
    fontSize: 15,
    color: colors.text,
  },
  chipTextActive: {
    color: colors.onPrimary,
  },
  textArea: {
    marginTop: spacing.sm,
    backgroundColor: colors.inputBg,
    borderRadius: 16,
    padding: spacing.md - 2,
    fontSize: 14,
    color: colors.text,
    height: 80,
    textAlignVertical: 'top',
  },
  signOutBtn: { minHeight: 48, marginTop: spacing.md, alignItems: 'center', justifyContent: 'center' },
  signOutText: { fontSize: 16, fontWeight: '600', color: colors.primary },
});
