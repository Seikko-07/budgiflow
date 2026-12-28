// ---------------------------------------------------------------------------
// ONBOARDING SCREEN – setup username, passcode, allowance, and spending habits
// Clean, minimalist theme reflecting the premium exercise app onboarding UI.
// ---------------------------------------------------------------------------
import React, { useRef, useState } from 'react';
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
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';

import { RootStackParamList } from '../navigation/AppNavigator';
import { addTransaction, saveSettings, saveUserProfile } from '../database/db';
import { nextAllowanceDate } from '../logic/allowance';
import { ASSISTANT_NAME } from '../assistant';
import { colors, fonts, shared, spacing } from '../styles/theme';
import { CURRENCY } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

type Step = 1 | 2 | 3 | 4;

const SOURCES = [
  { label: 'Parents', value: 'Parents', icon: 'home' as const },
  { label: 'Part-Time Job', value: 'Part-Time Job', icon: 'briefcase' as const },
  { label: 'Scholarship', value: 'Scholarship', icon: 'award' as const },
  { label: 'Savings', value: 'Savings', icon: 'database' as const },
  { label: 'Other', value: 'Other', icon: 'grid' as const },
];

const FREQUENCIES = [
  { label: 'Daily', value: 'Daily' },
  { label: 'Weekly', value: 'Weekly' },
  { label: 'Monthly', value: 'Monthly' },
];

const STYLES = [
  { label: 'Frugal', sub: 'Very careful with money, highly savings-focused', value: 'Frugal' },
  { label: 'Moderate', sub: 'Balanced spending, spends on needs and some wants', value: 'Moderate' },
  { label: 'Spendthrift', sub: 'Spends freely, sometimes struggles to stay within limits', value: 'Spendthrift' },
];

export default function OnboardingScreen({ navigation }: Props) {
  const [step, setStep] = useState<Step>(1);

  // Step 1: Account credentials
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');

  // Step 2: Allowance options
  const [source, setSource] = useState('');
  const [frequency, setFrequency] = useState('');
  const [amount, setAmount] = useState('');
  const [incomeDate, setIncomeDate] = useState(dayjs().add(30, 'day').format('YYYY-MM-DD'));
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Step 3: Habits
  const [spendingStyle, setSpendingStyle] = useState('');
  const [spendingDescription, setSpendingDescription] = useState('');

  const saving = useRef(false);

  // ── Handlers ───────────────────────────────────────────────────────────────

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

  const handleContinue = () => {
    if (step === 1) {
      if (!username.trim()) {
        Alert.alert('Required Info', 'Please enter your name.');
        return;
      }
      if (passcode.length !== 4 || !/^\d+$/.test(passcode)) {
        Alert.alert('Invalid Passcode', 'Passcode must be a 4-digit number.');
        return;
      }
      if (passcode !== confirmPasscode) {
        Alert.alert('Mismatch', 'Passcodes do not match.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!source) {
        Alert.alert('Required Info', 'Please select the source of your allowance.');
        return;
      }
      if (!frequency) {
        Alert.alert('Required Info', 'Please select your allowance frequency.');
        return;
      }
      const val = Number(amount);
      if (!amount || Number.isNaN(val) || val <= 0) {
        Alert.alert('Invalid Amount', `Please enter a valid allowance amount in ${CURRENCY}.`);
        return;
      }
      if (!dayjs(incomeDate).isValid()) {
        Alert.alert('Invalid Date', 'Please select a valid date for your next allowance.');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      if (!spendingStyle) {
        Alert.alert('Required Info', 'Please select your spending style.');
        return;
      }
      setStep(4);
    } else if (step === 4) {
      handleFinish();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((step - 1) as Step);
    }
  };

  const handleFinish = async () => {
    // A second tap must not record the money twice.
    if (saving.current) return;
    saving.current = true;
    try {
      // 1. Save user profile questionnaire
      await saveUserProfile({
        username: username.trim(),
        passcode,
        allowanceSource: source,
        allowanceFrequency: frequency,
        spendingStyle,
        spendingDescription: spendingDescription.trim(),
        isOnboarded: true,
      });

      // 2. Save settings for Safe-to-Spend calculation
      await saveSettings({
        nextIncomeDate: incomeDate,
        monthlyIncome: Number(amount),
      });

      // 3. Count it as the first income, so Home shows a daily amount straight away
      await addTransaction({
        type: 'income',
        amount: Number(amount),
        category: 'Income',
        note: 'Allowance',
        date: dayjs().format('YYYY-MM-DD'),
      });

      navigation.replace('Main');
    } catch (e) {
      saving.current = false;
      console.warn('Error saving onboarding data:', e);
      Alert.alert('Error', 'Could not save profile details. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Step Indicator */}
        <View style={styles.indicatorContainer}>
          {[1, 2, 3, 4].map((s) => (
            <View
              key={s}
              style={[
                styles.indicatorBar,
                step === s
                  ? styles.indicatorBarActive
                  : step > s
                  ? styles.indicatorBarDone
                  : styles.indicatorBarInactive,
              ]}
            />
          ))}
        </View>

        {/* Step 1: Account setup */}
        {step === 1 && (
          <View style={styles.stepWrapper}>
            <Text style={styles.title}>Let's create your account</Text>
            <Text style={styles.subtitle}>Pick a name and a passcode. Your records are saved on this phone.</Text>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Your name</Text>
              <TextInput
                style={styles.textInput}
                value={username}
                onChangeText={setUsername}
                placeholder="e.g. Najji"
                placeholderTextColor={colors.muted}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>4-digit passcode</Text>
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

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Confirm passcode</Text>
              <TextInput
                style={styles.textInput}
                value={confirmPasscode}
                onChangeText={setConfirmPasscode}
                placeholder="Re-enter passcode"
                maxLength={4}
                keyboardType="numeric"
                secureTextEntry
                placeholderTextColor={colors.muted}
              />
            </View>
          </View>
        )}

        {/* Step 2: Allowance parameters */}
        {step === 2 && (
          <View style={styles.stepWrapper}>
            <Text style={styles.title}>Your allowance</Text>
            <Text style={styles.subtitle}>We use this to work out what you can safely spend each day.</Text>

            <Text style={styles.sectionLabel}>Where does it come from?</Text>
            <View style={styles.verticalList}>
              {SOURCES.map((item) => {
                const isSelected = source === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[styles.rowOptionCard, isSelected && styles.rowOptionCardSelected]}
                    onPress={() => setSource(item.value)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.rowOptionLeft}>
                      <Feather 
                        name={item.icon} 
                        size={18} 
                        color={isSelected ? colors.primary : colors.textSecondary} 
                        style={{ marginRight: 12 }} 
                      />
                      <Text style={[styles.rowOptionText, isSelected && styles.rowOptionTextSelected]}>
                        {item.label}
                      </Text>
                    </View>
                    {isSelected && (
                      <View style={styles.checkBadge}>
                        <Feather name="check" size={10} color="#FFFFFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>How often?</Text>
            <View style={styles.chipRow}>
              {FREQUENCIES.map((item) => {
                const isSelected = frequency === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[styles.chipCard, isSelected && styles.chipCardSelected]}
                    onPress={() => {
                      setFrequency(item.value);
                      setIncomeDate(nextAllowanceDate(null, item.value));
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipCardText, isSelected && styles.chipCardTextSelected]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>How much? ({CURRENCY})</Text>
            <View style={styles.card}>
              <TextInput
                style={styles.textInput}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="e.g. 500"
                placeholderTextColor={colors.muted}
              />
            </View>
            <Text style={shared.hint}>
              This is added as your first income. If you have already spent some, enter what you have left.
            </Text>

            <Text style={styles.sectionLabel}>Next allowance date</Text>
            <TouchableOpacity
              style={styles.dateCard}
              onPress={() => setShowDatePicker(true)}
              activeOpacity={0.8}
            >
              <Feather name="calendar" size={18} color={colors.textSecondary} style={{ marginRight: 10 }} />
              <Text style={styles.dateCardText}>
                {dayjs(incomeDate).format('DD MMMM YYYY')}
              </Text>
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker
                value={dayjs(incomeDate).toDate()}
                mode="date"
                display="default"
                onChange={onChangeDate}
              />
            )}
          </View>
        )}

        {/* Step 3: Spending Style */}
        {step === 3 && (
          <View style={styles.stepWrapper}>
            <Text style={styles.title}>How do you spend?</Text>
            <Text style={styles.subtitle}>This helps {ASSISTANT_NAME}, your budgeting assistant, understand your habits.</Text>

            <View style={styles.verticalList}>
              {STYLES.map((item) => {
                const isSelected = spendingStyle === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[styles.styleCard, isSelected && styles.styleCardSelected]}
                    onPress={() => setSpendingStyle(item.value)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.styleCardHeader}>
                      <Text style={[styles.styleCardLabel, isSelected && styles.styleCardLabelSelected]}>
                        {item.label}
                      </Text>
                      {isSelected && (
                        <View style={styles.checkBadge}>
                          <Feather name="check" size={10} color="#FFFFFF" />
                        </View>
                      )}
                    </View>
                    <Text style={styles.styleCardDesc}>{item.sub}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>Describe your spending habits (optional)</Text>
            <View style={[styles.card, { paddingVertical: spacing.xs }]}>
              <TextInput
                style={styles.textArea}
                value={spendingDescription}
                onChangeText={setSpendingDescription}
                multiline
                numberOfLines={3}
                placeholder="e.g. I spend my allowance mostly on data packages, hostel meals, and bus transport on weekends."
                placeholderTextColor={colors.muted}
              />
            </View>
          </View>
        )}

        {/* Step 4: Summary Review (matches middle screen in screenshot) */}
        {step === 4 && (
          <View style={styles.stepWrapper}>
            <Text style={styles.title}>Check your details</Text>
            <Text style={styles.subtitle}>You can change any of this later in Settings.</Text>

            <View style={styles.summaryList}>
              <View style={styles.summaryRow}>
                <Feather name="user" size={18} color={colors.textSecondary} style={styles.summaryIcon} />
                <Text style={styles.summaryText}>{username}</Text>
              </View>

              <View style={styles.summaryRow}>
                <Feather name="home" size={18} color={colors.textSecondary} style={styles.summaryIcon} />
                <Text style={styles.summaryText}>Allowance from: {source}</Text>
              </View>

              <View style={styles.summaryRow}>
                <Feather name="credit-card" size={18} color={colors.textSecondary} style={styles.summaryIcon} />
                <Text style={styles.summaryText}>{CURRENCY} {Number(amount).toFixed(2)} / {frequency}</Text>
              </View>

              <View style={styles.summaryRow}>
                <Feather name="calendar" size={18} color={colors.textSecondary} style={styles.summaryIcon} />
                <Text style={styles.summaryText}>Next date: {dayjs(incomeDate).format('MMM DD, YYYY')}</Text>
              </View>

              <View style={styles.summaryRow}>
                <Feather name="check" size={18} color={colors.textSecondary} style={styles.summaryIcon} />
                <Text style={styles.summaryText}>Spending style: {spendingStyle}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Navigation Action Buttons Row (Capsule buttons) */}
        <View style={styles.navRow}>
          {step > 1 && (
            <TouchableOpacity style={styles.backCircle} onPress={handleBack} activeOpacity={0.7}>
              <Feather name="chevron-left" size={24} color={colors.primary} />
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.continueButton} onPress={handleContinue} activeOpacity={0.9}>
            <Text style={styles.continueButtonText}>
              {step === 4 ? 'Finish' : 'Continue'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: Platform.OS === 'ios' ? 70 : 50,
    paddingBottom: 40,
  },
  indicatorContainer: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  indicatorBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  indicatorBarActive: {
    backgroundColor: colors.primary,
  },
  indicatorBarDone: {
    backgroundColor: colors.primary,
  },
  indicatorBarInactive: {
    backgroundColor: colors.accent,
  },
  stepWrapper: {
    flex: 1,
  },
  title: {
    fontSize: 28,
    fontFamily: fonts.heading,
    color: colors.primary,
    letterSpacing: -0.8,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  sectionLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  fieldLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  card: {
    backgroundColor: colors.accentLight,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    marginBottom: spacing.md,
  },
  textInput: {
    fontSize: 15,
    color: colors.primary,
    paddingVertical: 4,
  },
  textArea: {
    fontSize: 15,
    color: colors.primary,
    height: 80,
    textAlignVertical: 'top',
    paddingVertical: spacing.xs,
  },
  verticalList: {
    gap: spacing.sm + 2,
    marginBottom: spacing.md,
  },
  rowOptionCard: {
    backgroundColor: colors.accentLight,
    borderRadius: 20,
    paddingHorizontal: spacing.md + 4,
    paddingVertical: spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowOptionCardSelected: {
    backgroundColor: colors.accent,
  },
  rowOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  rowOptionTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  checkBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  chipCard: {
    flex: 1,
    backgroundColor: colors.accentLight,
    borderRadius: 18,
    paddingVertical: spacing.md - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCardSelected: {
    backgroundColor: colors.accent,
  },
  chipCardText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipCardTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  dateCard: {
    backgroundColor: colors.accentLight,
    borderRadius: 20,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  dateCardText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '600',
  },
  styleCard: {
    backgroundColor: colors.accentLight,
    borderRadius: 24,
    padding: spacing.md + 4,
  },
  styleCardSelected: {
    backgroundColor: colors.accent,
  },
  styleCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  styleCardLabel: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  styleCardLabelSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  styleCardDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  summaryList: {
    backgroundColor: colors.accentLight,
    borderRadius: 24,
    padding: spacing.lg,
    gap: spacing.md + 2,
    marginBottom: spacing.xl,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryIcon: {
    marginRight: 16,
  },
  summaryText: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xl,
    gap: 12,
  },
  backCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueButton: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary, // Solid black continue button matching screenshot
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
});
