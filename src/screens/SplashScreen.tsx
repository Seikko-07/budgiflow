// ---------------------------------------------------------------------------
// SPLASH SCREEN – app name shown briefly, then auto-navigates to the Dashboard.
// ---------------------------------------------------------------------------
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { RootStackParamList } from '../navigation/AppNavigator';
import Logo from '../components/Logo';
import { colors, fonts } from '../styles/theme';
import { getUserProfile } from '../database/db';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export default function SplashScreen({ navigation }: Props) {
  useEffect(() => {
    let active = true;
    
    const checkUser = async () => {
      try {
        const profile = await getUserProfile();
        if (active) {
          if (profile.isOnboarded) {
            navigation.replace('Login');
          } else {
            navigation.replace('Onboarding');
          }
        }
      } catch (e) {
        console.warn('Error fetching user profile:', e);
        if (active) {
          navigation.replace('Onboarding');
        }
      }
    };

    const timer = setTimeout(checkUser, 1800);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [navigation]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <Logo size={88} />
      <Text style={styles.title}>BudgiFlow</Text>
      <Text style={styles.subtitle}>Spend smart. Stretch your allowance.</Text>
      <ActivityIndicator size="small" color={colors.accent} style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 34,
    color: colors.onPrimary,
    marginTop: 24,
    fontFamily: fonts.heading,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: colors.onPrimaryMuted,
    marginTop: 8,
  },
  loader: {
    marginTop: 40,
  },
});
