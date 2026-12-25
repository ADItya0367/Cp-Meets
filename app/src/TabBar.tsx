import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Text, Pressable } from './ui';
import { useTheme } from './theme';

type Props = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

function Icon({ focused, children }: { focused: boolean; children: React.ReactNode }) {
  const t = useTheme(), p = useSharedValue(focused ? 1 : 0);
  useEffect(() => { p.value = withSpring(focused ? 1 : 0, { damping: 13, stiffness: 230 }); }, [focused]);
  const pill = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scaleX: 0.45 + 0.55 * p.value }] }));
  const ico = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * p.value }, { scale: 1 + 0.14 * p.value }] }));
  return (
    <View style={{ width: 58, height: 32, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: 58, height: 32, borderRadius: 16, backgroundColor: t.bsoft }, pill]} />
      <Animated.View style={ico}>{children}</Animated.View>
    </View>);
}

export default function TabBar({ state, descriptors, emitter, navigateToTab, insets }: Props) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.line, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 8), paddingHorizontal: 6 }}>
      {state.routes.map((route, i) => {
        const focused = state.index === i, { options } = descriptors[route.key], color = focused ? t.brand : t.mute;
        const press = () => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable key={route.key} onPress={press} accessibilityRole="button" accessibilityLabel={options.title} accessibilityState={focused ? { selected: true } : {}} style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: 2 }}>
            <Icon focused={focused}>{options.tabBarIcon?.({ focused, color, size: 22 })}</Icon>
            <Text style={{ color, fontSize: 11, fontWeight: focused ? '700' : '600' }}>{options.title}</Text>
          </Pressable>);
      })}
    </View>);
}
