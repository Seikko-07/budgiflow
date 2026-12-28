import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../styles/theme';

export default function Logo({ size }: { size: number }) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.28 }]}>
      <Text style={[styles.sign, { fontSize: size * 0.6, lineHeight: size * 0.78 }]}>₵</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  sign: { fontFamily: fonts.heading, color: colors.primary },
});
