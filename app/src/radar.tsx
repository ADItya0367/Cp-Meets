import React, { useEffect } from 'react';
import { Avatar } from './avatar';
import { View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withDelay, Easing } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { Text, Breathe, Rings } from './ui';
import { useTheme } from './theme';
import { AVATARS } from './roomThemes';

const SIZE = 320, C = SIZE / 2;
const pos = (angle: number, r: number) => ({ left: C + r * Math.cos((angle * Math.PI) / 180), top: C + r * Math.sin((angle * Math.PI) / 180) });

// "People online" as an abstract radar: each glowing dot is someone online right now; friends who are online get their initial.
export function Radar({ online, friends }: { online: number; friends: { id: number; name: string; face?: string }[] }) {
  const t = useTheme(), spin = useSharedValue(0);
  useEffect(() => { spin.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.linear }), -1, false); }, []);
  const sweep = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const blips = Array.from({ length: Math.min(9, Math.max(2, online)) }, (_, i) => ({ ...pos((i * 137.5) % 360, 55 + ((i * 53) % 100)), ms: 1200 + ((i * 331) % 1400) }));
  const fr = friends.slice(0, 4).map((f, i) => ({ f, ...pos([-62, 18, 112, 198][i], 128) }));
  return (
    <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
      {[154, 118, 82].map((r, i) => <View key={r} style={{ position: 'absolute', width: r * 2, height: r * 2, borderRadius: r, borderWidth: 1, borderColor: t.line, opacity: 1 - i * 0.18 }} />)}
      <Animated.View style={[{ position: 'absolute', width: SIZE, height: SIZE }, sweep]} pointerEvents="none">
        <View style={{ position: 'absolute', left: C, top: C - 1, width: C - 6, height: 2, borderRadius: 1, backgroundColor: t.brand, opacity: 0.55 }} />
        <View style={{ position: 'absolute', left: C + 40, top: C - 14, width: 70, height: 28, borderRadius: 14, backgroundColor: t.brand, opacity: 0.08 }} />
      </Animated.View>
      {blips.map((b, i) => (
        <Breathe key={i} amount={0.9} ms={b.ms} style={{ position: 'absolute', left: b.left - 5, top: b.top - 5 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.brand2, shadowColor: t.brand2, shadowOpacity: 0.9, shadowRadius: 8, elevation: 4 }} /></Breathe>))}
      {fr.map(({ f, left, top }, i) => (
        <Breathe key={f.id} amount={0.1} ms={1800 + i * 300} style={{ position: 'absolute', left: left - 22, top: top - 22 }}>
          <Avatar name={f.face ?? f.name} size={48} ring={t.bg} /></Breathe>))}
      <View style={{ width: 92, height: 92, alignItems: 'center', justifyContent: 'center' }}>
        <Rings size={80} color={t.brand} count={2} />
        <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: t.card, borderWidth: 1, borderColor: t.brand + '88', alignItems: 'center', justifyContent: 'center', shadowColor: t.brand, shadowOpacity: 0.6, shadowRadius: 20, elevation: 6 }}>
          <Feather name="search" size={28} color={t.ink} /></View>
      </View>
    </View>);
}
