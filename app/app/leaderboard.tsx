import { useCallback, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { Text, Pressable } from '../src/ui';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { api } from '../src/api';
import { Avatar } from '../src/avatar';
import { useTheme } from '../src/theme';

type E = { rank: number; id: number; name: string; face?: string; xp: number; me: boolean };
export default function Leaderboard() {
  const t = useTheme(); const [scope, setScope] = useState<'all' | 'friends'>('all'); const [data, setData] = useState<{ entries: E[]; you: E } | null>(null); const [err, setErr] = useState('');
  useFocusEffect(useCallback(() => { setErr(''); api('/leaderboard?scope=' + scope).then(setData).catch((e) => setErr(e.message)); }, [scope]));
  const medal = (r: number) => (r === 1 ? '#d4a017' : r === 2 ? '#9aa0a6' : r === 3 ? '#b87333' : t.mute);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64, gap: 12 }}>
      <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="arrow-left" size={24} color={t.ink} /></Pressable>
      <Text style={{ color: t.ink, fontSize: 30, fontWeight: '700' }}>This week</Text>
      <Text style={{ color: t.mute }}>XP from the last 7 days.</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['all', 'friends'] as const).map((s) => (<Pressable key={s} onPress={() => setScope(s)} style={{ paddingVertical: 10, paddingHorizontal: 18, borderRadius: 99, backgroundColor: scope === s ? t.ink : t.card, borderWidth: 1, borderColor: scope === s ? t.ink : t.line }}>
          <Text style={{ color: scope === s ? t.bg : t.ink, fontWeight: '600' }}>{s === 'all' ? 'Everyone' : 'Friends'}</Text></Pressable>))}
      </View>
      {!!err && <Text style={{ color: t.bad }}>{err}</Text>}
      {data?.entries.map((e) => (
        <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, backgroundColor: e.me ? t.bsoft : t.card, borderWidth: 1, borderColor: e.me ? t.brand : t.line }}>
          <Text style={{ width: 28, textAlign: 'center', fontWeight: '800', fontSize: 16, color: medal(e.rank) }}>{e.rank}</Text>
          <Avatar name={e.face ?? e.name} size={36} /><Text style={{ flex: 1, color: t.ink, fontWeight: '600', fontSize: 16 }}>{e.me ? 'You' : e.name}</Text>
          <Text style={{ color: t.ink, fontWeight: '700' }}>{e.xp} XP</Text>
        </View>))}
      {data && data.entries.length === 0 && <Text style={{ color: t.mute }}>No activity yet this week. Be the first!</Text>}
      {data && data.you && !data.entries.some((e) => e.me) && <Text style={{ color: t.mute, textAlign: 'center', marginTop: 8 }}>Your rank: #{data.you.rank} · {data.you.xp} XP</Text>}
    </ScrollView>);
}
