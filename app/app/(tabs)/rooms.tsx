import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { api } from '../../src/api';
import { socket } from '../../src/socket';
import { useTheme, cardShadow } from '../../src/theme';
import { kindOf } from '../../src/roomThemes';
import { Text, Pressable, Appear, Breathe, Skeleton } from '../../src/ui';

type R = { id: string; theme: string; title: string; topic: string; count: number; max: number };
export default function Rooms() {
  const t = useTheme(); const [rooms, setRooms] = useState<R[] | null>(null); const [err, setErr] = useState('');
  useFocusEffect(useCallback(() => { api('/rooms').then((r) => setRooms(r.rooms)).catch((e) => { setErr(e.message); setRooms([]); }); }, []));
  useEffect(() => { const f = (r: R[]) => setRooms(r); socket.on('rooms', f); return () => { socket.off('rooms', f); }; }, []);
  const cards = ['cafe', 'arena', 'campfire', 'studio'].map((k) => {
    const of = (rooms ?? []).filter((r) => r.theme === k); return of.filter((r) => r.count < r.max).sort((a, b) => b.count - a.count)[0] ?? of[0];
  }).filter(Boolean) as R[];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64, paddingBottom: 40, gap: 16 }} showsVerticalScrollIndicator={false}>
      <Appear i={0}><Text style={{ color: t.ink, fontSize: 32, fontWeight: '600' }}>Rooms</Text><Text style={{ color: t.mute, marginTop: 4 }}>Small group chats, up to four people.</Text></Appear>
      {!!err && <Text style={{ color: t.bad, fontWeight: '600' }}>{err}</Text>}
      {rooms === null && [0, 1, 2].map((i) => <View key={i} style={{ backgroundColor: t.card, borderRadius: 24, borderWidth: 1, borderColor: t.line, padding: 20, gap: 14 }}><Skeleton h={48} w={48} r={24} /><Skeleton h={14} w="50%" /></View>)}
      {cards.map((r, i) => { const k = kindOf(r.theme), full = r.count >= r.max; return (
        <Appear key={r.id} i={i + 1}>
          <Pressable disabled={full} onPress={() => router.push({ pathname: '/room', params: { id: r.id } })}
            style={{ backgroundColor: t.card, borderRadius: 26, borderWidth: 1, borderColor: t.line, padding: 20, gap: 16, opacity: full ? 0.6 : 1, ...cardShadow }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.bsoft, alignItems: 'center', justifyContent: 'center' }}><Feather name={k.icon} size={23} color={t.brand} /></View>
              <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontSize: 18, fontWeight: '700' }}>{r.title}</Text><Text style={{ color: t.mute, marginTop: 1 }}>{k.tagline}</Text></View>
              <Feather name="chevron-right" size={20} color={t.mute} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 5 }}>{[0, 1, 2, 3].map((j) => (j < r.count
                ? <Breathe key={j} amount={0.25} ms={1400 + j * 250}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.brand }} /></Breathe>
                : <View key={j} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.soft }} />))}</View>
              <Text style={{ color: t.mute, fontSize: 13 }}>{full ? 'Full' : r.count === 0 ? 'Be the first to join' : `${r.count} of ${r.max} here`}</Text>
            </View>
          </Pressable>
        </Appear>); })}
    </ScrollView>);
}
