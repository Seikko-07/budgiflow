// BudgiFlow design system: two colours, a soft green and a warm sand. Every
// other value is a tint of one of them. Clay appears only in warnings and errors.
import { StyleSheet } from 'react-native';

export const colors = {
  primary: '#3E5F54',        // Soft green: hero, main actions, icons, bars
  onPrimary: '#FFFFFF',
  onPrimaryMuted: '#CFDBD5', // Secondary text on green
  accent: '#E5D8BD',         // Warm sand: second actions, highlights
  accentLight: '#F6F2E9',    // Pale sand: fields, icon tiles, tracks
  danger: '#96513F',
  dangerLight: '#F6E9E3',
  background: '#FFFFFF',
  card: '#FFFFFF',
  text: '#26332E',
  textSecondary: '#626D67',
  muted: '#7F8983',
  border: '#EFEBE2',
  inputBg: '#F6F2E9',
};

// Familjen Grotesk includes the cedi sign (₵). Loaded in App.tsx.
export const fonts = {
  heading: 'FamiljenGrotesk_700Bold',
  medium: 'FamiljenGrotesk_600SemiBold',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const shared = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  // A plain section: spacing, not boxes, separates one group from the next.
  card: {
    marginBottom: spacing.xl,
  },
  title: {
    fontSize: 28,
    fontFamily: fonts.heading,
    color: colors.text,
    letterSpacing: -0.8,
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs + 2,
    marginTop: spacing.sm + 4,
  },
  input: {
    backgroundColor: colors.inputBg,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 2,
    fontSize: 16,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 27,
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  hint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: spacing.xs + 2,
    lineHeight: 17,
  },
});
