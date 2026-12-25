import React, { createContext, useContext, useEffect, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Text as RNText, Pressable as RNPressable, StyleSheet, View, TextProps, PressableProps, TextStyle, StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useAnimatedProps, useSharedValue, withSpring, withTiming, withRepeat, withSequence, withDelay, Easing, SharedValue } from 'react-native-reanimated';
import Svg, { Path, Polygon } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useTheme } from './theme';

/* ---------- Typography: maps fontWeight/size to Plus Jakarta Sans (body) and Fraunces (big headings) ---------- */
const BODY = { 400: 'PlusJakartaSans_500Medium', 500: 'PlusJakartaSans_500Medium', 600: 'PlusJakartaSans_600SemiBold', 700: 'PlusJakartaSans_700Bold', 800: 'PlusJakartaSans_800ExtraBold' } as const;
const DISPLAY = 'Fraunces_600SemiBold';
const familyFor = (s: TextStyle) => {
  const w = s.fontWeight === 'bold' ? 700 : Number(s.fontWeight ?? 400), size = s.fontSize ?? 15;
  if (size >= 28 && w >= 600) return DISPLAY;
  return BODY[(w >= 800 ? 800 : w >= 700 ? 700 : w >= 600 ? 600 : 400) as keyof typeof BODY];
};
const Nested = createContext(false);
export function Text({ style, ...p }: TextProps) {
  const nested = useContext(Nested), flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  let fam = flat.fontFamily;
  if (!fam && (!nested || flat.fontWeight || flat.fontSize)) fam = familyFor(flat);
  const { fontWeight, ...rest } = flat; // with a custom font the weight comes from the font file itself
  return <Nested.Provider value><RNText {...p} style={fam ? { ...rest, fontFamily: fam } : flat} /></Nested.Provider>;
}

/* ---------- Pressable with a springy press + light haptic ---------- */
const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);
type PProps = Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children?: React.ReactNode; haptic?: boolean; entering?: any; layout?: any };
export function Pressable({ style, onPress, onPressIn, onPressOut, disabled, haptic = true, children, ...rest }: PProps) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable {...rest} disabled={disabled} style={[style, a]}
      onPressIn={(e) => { if (onPress && !disabled) s.value = withSpring(0.96, { damping: 15, stiffness: 420 }); onPressIn?.(e); }}
      onPressOut={(e) => { s.value = withSpring(1, { damping: 12, stiffness: 300 }); onPressOut?.(e); }}
      onPress={onPress ? (e) => { if (haptic) Haptics.selectionAsync().catch(() => {}); onPress(e); } : undefined}>{children}</AnimatedPressable>);
}

/* ---------- Entrance, bars, loading ---------- */
export const Appear = ({ i = 0, children, style }: { i?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) =>
  <Animated.View entering={FadeInDown.delay(i * 70).duration(480).springify().damping(18)} style={style}>{children}</Animated.View>;

export function Bar({ pct, color, track, h = 8 }: { pct: number; color: string; track: string; h?: number }) {
  const w = useSharedValue(0);
  useEffect(() => { w.value = withTiming(Math.max(0, Math.min(100, pct)), { duration: 800, easing: Easing.out(Easing.cubic) }); }, [pct]);
  const st = useAnimatedStyle(() => ({ width: `${w.value}%` }));
  return <View style={{ height: h, borderRadius: h, backgroundColor: track, overflow: 'hidden' }}><Animated.View style={[{ height: h, borderRadius: h, backgroundColor: color }, st]} /></View>;
}
export function Skeleton({ h = 16, w = '100%', r = 12 }: { h?: number; w?: number | `${number}%`; r?: number }) {
  const t = useTheme(), o = useSharedValue(0.45);
  useEffect(() => { o.value = withRepeat(withSequence(withTiming(1, { duration: 750 }), withTiming(0.45, { duration: 750 })), -1); }, []);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ height: h, width: w, borderRadius: r, backgroundColor: t.soft }, st]} />;
}

/* ---------- Ambient motion ---------- */
export function Breathe({ children, amount = 0.07, ms = 2600, style }: { children?: React.ReactNode; amount?: number; ms?: number; style?: StyleProp<ViewStyle> }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, true); }, []);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 1 + amount * p.value }], opacity: 0.85 + 0.15 * p.value }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}
function Ring({ delay, size, color }: { delay: number; size: number; color: string }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1, false)); }, []);
  const st = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - p.value), transform: [{ scale: 1 + p.value * 1.2 }] }));
  return <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color }, st]} />;
}
export const Rings = ({ size = 96, color = '#ff8f73', count = 3 }: { size?: number; color?: string; count?: number }) => (
  <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{Array.from({ length: count }, (_, i) => <Ring key={i} delay={i * 850} size={size} color={color} />)}</View>);

function WaveBar({ i, active, color }: { i: number; active: boolean; color: string }) {
  const h = useSharedValue(4);
  useEffect(() => {
    const max = active ? 10 + ((i * 37) % 26) : 4 + ((i * 13) % 4), dur = 240 + ((i * 53) % 260);
    h.value = withRepeat(withSequence(withTiming(max, { duration: dur }), withTiming(3, { duration: dur })), -1, true);
  }, [active]);
  const st = useAnimatedStyle(() => ({ height: h.value }));
  return <Animated.View style={[{ width: 4, borderRadius: 2, backgroundColor: color }, st]} />;
}
export const Wave = ({ active, color }: { active: boolean; color: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 40 }}>{Array.from({ length: 26 }, (_, i) => <WaveBar key={i} i={i} active={active} color={color} />)}</View>);

/* ---------- Cp Talks logo (C + play), optionally drawn on ---------- */
const ARC = 146.6, APath = Animated.createAnimatedComponent(Path);
export function Logo({ size = 96, color = '#fff', draw, pop }: { size?: number; color?: string; draw?: SharedValue<number>; pop?: SharedValue<number> }) {
  const ap = useAnimatedProps(() => ({ strokeDashoffset: draw ? ARC * (1 - draw.value) : 0, strokeOpacity: draw && draw.value < 0.01 ? 0 : 1 }));
  const tri = useAnimatedStyle(() => ({ opacity: pop ? pop.value : 1, transform: [{ scale: pop ? 0.4 + 0.6 * pop.value : 1 }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <APath d="M 72.98 69.28 A 30 30 0 1 1 72.98 30.72" stroke={color} strokeWidth={9.5} strokeLinecap="round" fill="none" strokeDasharray={ARC} animatedProps={ap} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, tri]}><Svg width={size} height={size} viewBox="0 0 100 100"><Polygon points="43,38 43,62 64,50" fill={color} /></Svg></Animated.View>
    </View>);
}

/* ---------- Data-display helpers ---------- */
export function CountUp({ to, style, suffix = '' }: { to: number; style?: StyleProp<TextStyle>; suffix?: string }) {
  const [v, setV] = useState(0);
  useEffect(() => { const t0 = Date.now(), id = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / 900); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p >= 1) clearInterval(id); }, 24); return () => clearInterval(id); }, [to]);
  return <Text style={style}>{v.toLocaleString()}{suffix}</Text>;
}
export function Col({ h, color, delay = 0 }: { h: number; color: string; delay?: number }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withDelay(delay, withTiming(h, { duration: 700, easing: Easing.out(Easing.cubic) })); }, [h]);
  const st = useAnimatedStyle(() => ({ height: v.value }));
  return <Animated.View style={[{ width: '100%', borderRadius: 7, backgroundColor: color }, st]} />;
}
// A card with a hairline border and (in dark mode) a faint light-from-above sheen, so it reads as a physical surface.
export function Surface({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.card, borderRadius: 22, borderWidth: 1, borderColor: t.line, overflow: 'hidden' }, style]}>
      {t.isDark && <LinearGradient pointerEvents="none" colors={['#ffffff10', '#ffffff00']} style={StyleSheet.absoluteFill} />}{children}
    </View>);
}
