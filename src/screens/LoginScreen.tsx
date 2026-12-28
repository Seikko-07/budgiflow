// ---------------------------------------------------------------------------
// LOGIN SCREEN – passcode page. Ceddy peeks over the keypad, follows each digit
// with its eyes, and reacts to a right or wrong passcode.
// ---------------------------------------------------------------------------
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Ceddy from '../components/Ceddy';
import { RootStackParamList } from '../navigation/AppNavigator';
import { getUserProfile, verifyPasscode } from '../database/db';
import { colors, fonts, spacing } from '../styles/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}

export default function LoginScreen({ navigation }: Props) {
  const [passcode, setPasscode] = useState('');
  const [username, setUsername] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  // Smaller phones get a smaller keypad, so nothing is cut off.
  const keySize = Math.min(72, Math.round(height * 0.085));
  const ceddySize = Math.min(190, height * 0.22);
  const keyStyle = { width: keySize, height: keySize, borderRadius: keySize / 2 };

  const shakeAnim = useRef(new Animated.Value(0)).current;

  // Load the username for a personalized greeting
  useEffect(() => {
    getUserProfile().then((profile) => {
      if (profile.username) {
        setUsername(profile.username);
      }
    });
  }, []);

  const triggerShake = () => {
    // Vibrate device briefly to notify user of error
    Vibration.vibrate(100);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 15, duration: 75, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -15, duration: 75, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 15, duration: 75, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -15, duration: 75, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 75, useNativeDriver: true }),
    ]).start();
  };

  const handleKeyPress = async (num: string) => {
    if (passcode.length >= 4) return;
    setErrorMsg('');
    const newPasscode = passcode + num;
    setPasscode(newPasscode);

    if (newPasscode.length === 4) {
      const isValid = await verifyPasscode(newPasscode);
      if (isValid) {
        // Success: Replace history and enter the main app
        setUnlocked(true);
        setTimeout(() => {
          navigation.replace('Main');
        }, 500);
      } else {
        // Failure: shake, show error message, and reset
        setTimeout(() => {
          triggerShake();
          setErrorMsg('Wrong passcode. Try again.');
          setPasscode('');
        }, 200);
      }
    }
  };

  const handleDelete = () => {
    if (passcode.length > 0) {
      setPasscode(passcode.slice(0, -1));
      setErrorMsg('');
    }
  };

  const renderKey = (val: string) => (
    <TouchableOpacity
      key={val}
      style={[styles.key, keyStyle]}
      onPress={() => handleKeyPress(val)}
      activeOpacity={0.5}
    >
      <Text style={styles.keyText} maxFontSizeMultiplier={1.2}>{val}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={[styles.top, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.greetingBox}>
          <Text style={styles.greeting} numberOfLines={2} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
            {username ? `${greeting()},\n${username}` : greeting()}
          </Text>
        </View>
        <Animated.View style={[styles.ceddy, { marginBottom: 28 - ceddySize * 0.17, transform: [{ translateX: shakeAnim }] }]}>
          <Ceddy
            size={ceddySize}
            onGreen
            lively
            gaze={passcode.length === 0 || unlocked ? 0 : (passcode.length - 2.5) / 1.5}
            mood={unlocked ? 'joy' : errorMsg ? 'sad' : 'smile'}
          />
        </Animated.View>
      </View>

      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Text style={[styles.prompt, errorMsg ? styles.promptError : null]} accessibilityLiveRegion="polite">
          {errorMsg || 'Enter your passcode'}
        </Text>
        <Animated.View style={[styles.dots, { transform: [{ translateX: shakeAnim }] }]}>
          {[0, 1, 2, 3].map((index) => (
            <View
              key={index}
              style={[styles.dot, passcode.length > index && styles.dotFilled, errorMsg ? styles.dotError : null]}
            />
          ))}
        </Animated.View>

      {/* Numeric Keypad */}
      <View style={styles.keypad}>
        <View style={styles.keypadRow}>
          {['1', '2', '3'].map(renderKey)}
        </View>
        <View style={styles.keypadRow}>
          {['4', '5', '6'].map(renderKey)}
        </View>
        <View style={styles.keypadRow}>
          {['7', '8', '9'].map(renderKey)}
        </View>
        <View style={styles.keypadRow}>
          {/* Empty spacer for alignment */}
          <View style={keyStyle} />
          {renderKey('0')}
          <TouchableOpacity
            style={[styles.key, keyStyle, { backgroundColor: 'transparent' }]}
            onPress={handleDelete}
            accessibilityLabel="Delete"
            activeOpacity={0.5}
          >
            <Feather name="delete" size={24} color={colors.primary} />
          </TouchableOpacity>
        </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primary },
  top: { flex: 1, overflow: 'hidden' },
  greetingBox: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg },
  greeting: { fontFamily: fonts.heading, fontSize: 38, lineHeight: 43, letterSpacing: -1, color: colors.onPrimary },
  // The sheet below covers Ceddy's chin, so it looks like it is peeking over.
  ceddy: { alignSelf: 'center' },
  sheet: {
    marginTop: -28,
    paddingTop: spacing.lg,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: colors.background,
  },
  prompt: { textAlign: 'center', fontSize: 16, color: colors.textSecondary },
  promptError: { color: colors.danger, fontWeight: '600' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md, marginTop: spacing.md, marginBottom: spacing.lg },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.accent },
  dotFilled: { backgroundColor: colors.primary, transform: [{ scale: 1.25 }] },
  dotError: { backgroundColor: colors.danger },
  keypad: { gap: spacing.sm + 4 },
  keypadRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.lg },
  key: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentLight },
  keyText: { fontSize: 28, fontFamily: fonts.medium, color: colors.primary },
});
