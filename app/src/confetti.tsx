import React, { useEffect, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withDelay, withTiming, Easing } from 'react-native-reanimated';

type P = { x: number; r: number; d: number; w: number; c: string };
function Piece({ x, r, d, w, c }: P) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withDelay(d, withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) })); }, []);
  const st = useAnimatedStyle(() => ({ opacity: v.value < 0.7 ? 1 : Math.max(0, 1 - (v.value - 0.7) * 3.4), transform: [{ translateX: x * v.value }, { translateY: -190 * v.value + 600 * v.value * v.value }, { rotate: `${r * v.value}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', top: 170, width: w, height: w * 1.7, borderRadius: 2, backgroundColor: c }, st]} />;
}
export function Confetti({ colors }: { colors: string[] }) {
  const parts = useMemo<P[]>(() => Array.from({ length: 34 }, (_, i) => ({ x: (Math.random() - 0.5) * 340, r: (Math.random() - 0.5) * 760, d: Math.random() * 260, w: 6 + Math.random() * 5, c: colors[i % colors.length] })), []);
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}>{parts.map((p, i) => <Piece key={i} {...p} />)}</View>;
}
