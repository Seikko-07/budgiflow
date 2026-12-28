// ---------------------------------------------------------------------------
// CEDDY – the assistant's mascot: a small robot with a cedi coin on its antenna.
// Drawn with plain views, so it stays sharp at any size and needs no image file.
// ---------------------------------------------------------------------------
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../styles/theme';

interface Props {
  size: number;
  /** Bob gently and wave the antenna. Leave off for the small picture beside a message. */
  lively?: boolean;
  /** Look from side to side while an answer is on its way. */
  thinking?: boolean;
  /** Where the eyes point, from -1 (left) to 1 (right). */
  gaze?: number;
  mood?: 'smile' | 'joy' | 'sad';
  /** Sand-coloured, for standing on a green background. */
  onGreen?: boolean;
}

export default function Ceddy({ size, lively = false, thinking = false, gaze = 0, mood = 'smile', onGreen = false }: Props) {
  const u = size / 100; // the drawing below is laid out on a 100 x 100 grid
  const blink = useRef(new Animated.Value(1)).current;
  const float = useRef(new Animated.Value(0)).current;
  const look = useRef(new Animated.Value(0)).current;
  const [still, setStill] = useState(true);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill);
  }, []);

  useEffect(() => {
    if (still || !(lively || thinking)) return;
    const move = (value: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(value, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loops = [
      Animated.loop(
        Animated.sequence([Animated.delay(2800), move(blink, 0.1, 90), move(blink, 1, 130)])
      ),
    ];
    if (lively) loops.push(Animated.loop(Animated.sequence([move(float, 1, 1700), move(float, 0, 1700)])));
    if (thinking) {
      loops.push(Animated.loop(Animated.sequence([move(look, 1, 450), move(look, -1, 900), move(look, 0, 450)])));
    }
    loops.forEach((loop) => loop.start());
    return () => {
      loops.forEach((loop) => loop.stop());
      blink.setValue(1);
      float.setValue(0);
      look.setValue(0);
    };
  }, [still, lively, thinking, blink, float, look]);

  useEffect(() => {
    if (thinking) return;
    const glance = Animated.timing(look, { toValue: gaze, duration: still ? 0 : 160, useNativeDriver: true });
    glance.start();
    return () => glance.stop();
  }, [gaze, thinking, still, look]);

  const head = onGreen ? colors.accent : colors.primary;
  const trim = onGreen ? colors.onPrimaryMuted : colors.accent;
  const mouth = mood === 'joy' ? { width: 24 * u, height: 12 * u } : { width: 17 * u, height: mood === 'sad' ? 5 * u : 8.5 * u };
  const curve = { [mood === 'sad' ? 'borderTopLeftRadius' : 'borderBottomLeftRadius']: 12 * u, [mood === 'sad' ? 'borderTopRightRadius' : 'borderBottomRightRadius']: 12 * u };

  const eye = {
    width: 9 * u,
    height: 14 * u,
    borderRadius: 5 * u,
    backgroundColor: colors.primary,
    transform: [{ scaleY: blink }],
  };
  const ear = { position: 'absolute' as const, top: 54 * u, width: 9 * u, height: 20 * u, borderRadius: 5 * u, backgroundColor: trim };

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -5 * u] }) }],
      }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {/* Antenna, with a cedi coin on top */}
      <Animated.View
        style={[
          styles.centre,
          {
            height: 36 * u,
            transformOrigin: 'bottom',
            transform: [{ rotate: float.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '5deg'] }) }],
          },
        ]}
      >
        <View style={{ position: 'absolute', top: 20 * u, width: 4 * u, height: 16 * u, backgroundColor: head }} />
        <View style={[styles.centre, { width: 26 * u, height: 26 * u, borderRadius: 13 * u, backgroundColor: onGreen ? colors.accentLight : colors.accent }]}>
          <Text allowFontScaling={false} style={{ fontFamily: fonts.heading, fontSize: 18 * u, lineHeight: 24 * u, color: colors.primary }}>
            ₵
          </Text>
        </View>
      </Animated.View>

      <View style={[ear, { left: 1 * u }]} />
      <View style={[ear, { right: 1 * u }]} />

      {/* Head */}
      <View
        style={[
          styles.centre,
          { position: 'absolute', top: 33 * u, left: 7 * u, width: 86 * u, height: 64 * u, borderRadius: 27 * u, backgroundColor: head },
        ]}
      >
        {/* Face */}
        <View style={[styles.centre, { width: 68 * u, height: 45 * u, borderRadius: 19 * u, backgroundColor: colors.accentLight }]}>
          <Animated.View
            style={{ alignItems: 'center', transform: [{ translateX: look.interpolate({ inputRange: [-1, 1], outputRange: [-7 * u, 7 * u] }) }] }}
          >
            <View style={{ flexDirection: 'row', gap: 19 * u }}>
              <Animated.View style={eye} />
              <Animated.View style={eye} />
            </View>
            <View
              style={[{ marginTop: (mood === 'sad' ? 6 : 3) * u, backgroundColor: colors.primary }, mouth, curve]}
            />
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', justifyContent: 'center' },
});
