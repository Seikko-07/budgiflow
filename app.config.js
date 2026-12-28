// app.config.js — replaces app.json so env vars are baked into every build
// (including EAS / APK production builds where .env is not available at runtime).
require('dotenv').config();

module.exports = {
  expo: {
    name: 'BudgiFlow',
    slug: 'studentfinance',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.najjiu.budgiflow',
      infoPlist: {
        NSMicrophoneUsageDescription:
          'BudgiFlow uses the microphone so you can speak your questions to the AI assistant.',
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: 'com.najjiu.budgiflow',
      adaptiveIcon: {
        backgroundColor: '#3E5F54',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      permissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.MODIFY_AUDIO_SETTINGS',
      ],
    },
    web: {
      favicon: './assets/favicon.png',
    },
    plugins: [
      'expo-sqlite',
      '@react-native-community/datetimepicker',
      [
        'expo-av',
        {
          microphonePermission:
            'BudgiFlow uses the microphone so you can speak your questions to the AI assistant.',
        },
      ],
    ],
    extra: { eas: { projectId: '39a377df-ceb3-466e-a66c-b428e10592c2' },
      // Baked in at build time — works in both Expo Go and production APK
      deepgramApiKey: process.env.EXPO_PUBLIC_DEEPGRAM_API_KEY ?? '',
    },
  },
};
