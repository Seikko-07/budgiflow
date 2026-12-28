// ---------------------------------------------------------------------------
// VOICE SCREEN – full-screen, hands-free conversation with the assistant.
// The woven bars rise with the student's voice, so they can see they are heard.
// ---------------------------------------------------------------------------
import React, { useEffect, useRef } from 'react';
import { Animated, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ask, useVoiceConversation, VoicePhase } from '../hooks/useVoiceConversation';
import { ASSISTANT_NAME } from '../assistant';
import { colors, fonts, spacing } from '../styles/theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  onAsk: Ask;
}

const TITLE: Record<VoicePhase, string> = {
  idle: 'Ready when you are',
  listening: `${ASSISTANT_NAME} is listening`,
  transcribing: 'Got it',
  thinking: `${ASSISTANT_NAME} is checking your budget`,
  speaking: `${ASSISTANT_NAME} says`,
};

const BUTTON: Record<VoicePhase, { label: string; icon: keyof typeof Feather.glyphMap }> = {
  idle: { label: 'Tap to talk', icon: 'mic' },
  listening: { label: "Tap when you're done", icon: 'check' },
  transcribing: { label: 'One moment', icon: 'more-horizontal' },
  thinking: { label: 'One moment', icon: 'more-horizontal' },
  speaking: { label: 'Tap to interrupt', icon: 'square' },
};

const BAR_HEIGHTS = [0.35, 0.6, 0.45, 0.8, 0.55, 1, 0.7, 1, 0.55, 0.8, 0.45, 0.6, 0.35];

export default function VoiceScreen({ visible, onClose, onAsk }: Props) {
  const insets = useSafeAreaInsets();
  const { phase, heard, reply, notice, level, start, end, press } = useVoiceConversation(onAsk);
  const wave = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) start();
    else end();
  }, [visible, start, end]);

  useEffect(() => {
    if (phase !== 'speaking' && phase !== 'thinking') return;
    const peak = phase === 'speaking' ? 1 : 0.25;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wave, { toValue: peak, duration: 420, useNativeDriver: true }),
        Animated.timing(wave, { toValue: peak * 0.3, duration: 420, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      wave.setValue(0);
    };
  }, [phase, wave]);

  const loudness = phase === 'listening' ? level : wave;
  const busy = phase === 'transcribing' || phase === 'thinking';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible && <StatusBar style="light" />}
      <View style={[styles.screen, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
        <TouchableOpacity style={styles.close} onPress={onClose} accessibilityLabel="End conversation">
          <Feather name="x" size={24} color={colors.onPrimary} />
        </TouchableOpacity>

        <Text style={styles.title}>{TITLE[phase]}</Text>

        <View style={styles.bars}>
          {BAR_HEIGHTS.map((height, i) => (
            <Animated.View
              key={i}
              style={[
                styles.bar,
                { backgroundColor: colors.accent },
                {
                  transform: [
                    { scaleY: loudness.interpolate({ inputRange: [0, 1], outputRange: [0.08, height] }) },
                  ],
                },
              ]}
            />
          ))}
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.words} showsVerticalScrollIndicator={false}>
          {notice ? (
            <Text style={styles.notice}>{notice}</Text>
          ) : heard ? (
            <>
              <Text style={styles.heard}>“{heard}”</Text>
              <Text style={styles.reply}>{reply}</Text>
            </>
          ) : (
            <Text style={styles.heard}>Try “How much can I spend today?” or “Am I spending too much on food?”</Text>
          )}
        </ScrollView>

        <TouchableOpacity
          style={[styles.button, busy && { opacity: 0.45 }]}
          onPress={press}
          disabled={busy}
          activeOpacity={0.85}
          accessibilityLabel={BUTTON[phase].label}
        >
          <Feather name={BUTTON[phase].icon} size={32} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.buttonLabel}>{BUTTON[phase].label}</Text>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.primary, paddingHorizontal: spacing.lg },
  close: { alignSelf: 'flex-end', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.heading, fontSize: 32, letterSpacing: -0.6, color: colors.onPrimary, marginTop: spacing.sm },
  bars: { flexDirection: 'row', height: 170, gap: 12, marginVertical: spacing.lg },
  bar: { flex: 1, height: '100%', borderRadius: 8 },
  words: { paddingBottom: spacing.lg, gap: spacing.md },
  heard: { fontSize: 17, lineHeight: 25, color: colors.onPrimaryMuted },
  reply: { fontSize: 20, lineHeight: 29, fontWeight: '500', color: colors.onPrimary },
  notice: { fontSize: 17, lineHeight: 25, fontWeight: '600', color: colors.accent },
  button: {
    alignSelf: 'center',
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  buttonLabel: { textAlign: 'center', marginTop: spacing.sm + 4, fontSize: 15, fontWeight: '600', color: colors.onPrimary },
});
