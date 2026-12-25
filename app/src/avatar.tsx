import React, { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { avatarSvg } from './avatarSvg';

export function Avatar({ name, size = 44, ring }: { name: string; size?: number; ring?: string }) {
  const inner = ring ? size - 6 : size;
  const xml = useMemo(() => avatarSvg(name || '?', inner), [name, inner]);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: ring ?? 'transparent' }}>
      <View style={{ width: inner, height: inner, borderRadius: inner / 2, overflow: 'hidden' }}><SvgXml xml={xml} width={inner} height={inner} /></View>
    </View>);
}
export function AvatarStack({ names, size = 34, ring = '#0c0c0f' }: { names: string[]; size?: number; ring?: string }) {
  return <View style={{ flexDirection: 'row' }}>{names.map((n, i) => <View key={n + i} style={{ marginLeft: i ? -size * 0.32 : 0 }}><Avatar name={n} size={size} ring={ring} /></View>)}</View>;
}
