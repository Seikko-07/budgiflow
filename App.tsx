// ---------------------------------------------------------------------------
// APP ROOT
// ---------------------------------------------------------------------------
// 1. Creates the SQLite tables on first launch (initDatabase).
// 2. Wraps everything in the navigation container + our screen stack.
// ---------------------------------------------------------------------------
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';

import { FamiljenGrotesk_600SemiBold } from '@expo-google-fonts/familjen-grotesk/600SemiBold';
import { FamiljenGrotesk_700Bold } from '@expo-google-fonts/familjen-grotesk/700Bold';
import { useFonts } from 'expo-font';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

import AppNavigator from './src/navigation/AppNavigator';
import { initDatabase } from './src/database/db';
import { colors } from './src/styles/theme';

// Enable strict date parsing like dayjs('2026-06-08', 'YYYY-MM-DD', true).
// This plugin must be registered once, before any screen parses dates.
dayjs.extend(customParseFormat);

export default function App() {
  // `ready` flips to true once the database tables are created.
  const [ready, setReady] = useState(false);
  // If the fonts fail to load the app still opens, with the phone's own font.
  const [fontsLoaded, fontError] = useFonts({ FamiljenGrotesk_600SemiBold, FamiljenGrotesk_700Bold });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Run once when the app starts.
    initDatabase()
      .then(() => setReady(true))
      .catch((e) => setError(String(e)));
  }, []);

  // Show a small loader (or error) until the database is ready.
  if (!ready || !(fontsLoaded || fontError)) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>
          {error ? `Database error: ${error}` : 'Setting things up…'}
        </Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <AppNavigator />
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: colors.muted,
    textAlign: 'center',
  },
});
