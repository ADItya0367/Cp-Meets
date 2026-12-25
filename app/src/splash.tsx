import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, withDelay, Easing, runOnJS } from 'react-native-reanimated';
import { Text, Logo } from './ui';

// Black screen (same as the native splash) -> the C is drawn, the play button pops in, the name rises, then it all fades away.
export default function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const draw = useSharedValue(0), pop = useSharedValue(0), word = useSharedValue(0), out = useSharedValue(1);
  useEffect(() => {
    if (!ready) return;
    draw.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) });
    pop.value = withDelay(600, withSpring(1, { damping: 9, stiffness: 150 }));
    word.value = withDelay(1000, withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) }));
    out.value = withDelay(2200, withTiming(0, { duration: 450 }, (fin) => { if (fin) runOnJS(onDone)(); }));
  }, [ready]);
  const root = useAnimatedStyle(() => ({ opacity: out.value, transform: [{ scale: 1 + (1 - out.value) * 0.06 }] }));
  const name = useAnimatedStyle(() => ({ opacity: word.value, transform: [{ translateY: 14 * (1 - word.value) }] }));
  return (
    <Animated.View pointerEvents="auto" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }, root]}>
      <Logo size={132} draw={draw} pop={pop} />
      <Animated.View style={[{ alignItems: 'center', marginTop: 28 }, name]}>
        <Text style={{ color: '#fff', fontSize: 44, fontWeight: '600', letterSpacing: -0.5 }}>Cp Talks</Text>
        <Text style={{ color: '#8c8a94', fontSize: 15, marginTop: 6, letterSpacing: 0.4 }}>Speak. Connect. Improve.</Text>
      </Animated.View>
      <View style={{ position: 'absolute', bottom: 48 }}><Text style={{ color: '#4a4c55', fontSize: 12, letterSpacing: 1.2 }}>CODEPECT</Text></View>
    </Animated.View>);
}
