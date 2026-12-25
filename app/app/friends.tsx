import { useCallback, useState } from 'react';
import { Avatar } from '../src/avatar';
import { View, ScrollView, TextInput } from 'react-native';
import { Text, Pressable } from '../src/ui';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { api } from '../src/api';
import { useTheme } from '../src/theme';

type F = { id: number; name: string; face?: string; level: string; online: boolean };
export default function Friends() {
  const t = useTheme(); const [friends, setFriends] = useState<F[]>([]); const [reqs, setReqs] = useState<{ id: number; name: string }[]>([]);
  const [email, setEmail] = useState(''); const [note, setNote] = useState('');
  const load = useCallback(() => { api('/friends').then((r) => { setFriends(r.friends); setReqs(r.requests); }).catch((e) => setNote(e.message)); }, []);
  useFocusEffect(load);
  const act = (path: string, method: string, body?: object) => api(path, method, body).then(load).catch((e) => setNote(e.message));
  const add = async () => { if (!email.trim()) return; await act('/friends/request', 'POST', { email }); setEmail(''); setNote('If that account exists, a request was sent.'); };
  const card = { backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 } as const;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="arrow-left" size={24} color={t.ink} /></Pressable>
      <Text style={{ color: t.ink, fontSize: 30, fontWeight: '700' }}>Friends</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={email} onChangeText={setEmail} placeholder="Add by email" placeholderTextColor={t.mute} autoCapitalize="none" keyboardType="email-address"
          style={{ flex: 1, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 16, paddingHorizontal: 16, color: t.ink, fontSize: 16 }} />
        <Pressable onPress={add} style={{ backgroundColor: t.ink, borderRadius: 16, paddingHorizontal: 20, justifyContent: 'center' }}><Text style={{ color: t.bg, fontWeight: '700' }}>Add</Text></Pressable>
      </View>
      {!!note && <Text style={{ color: t.mute }}>{note}</Text>}
      {reqs.length > 0 && <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16, marginTop: 8 }}>Requests</Text>}
      {reqs.map((r) => (<View key={r.id} style={card}>
        <Text style={{ flex: 1, color: t.ink, fontWeight: '600', fontSize: 16 }}>{r.name}</Text>
        <Pressable onPress={() => act('/friends/decline', 'POST', { userId: r.id })}><Text style={{ color: t.mute, fontWeight: '600' }}>Decline</Text></Pressable>
        <Pressable onPress={() => act('/friends/accept', 'POST', { userId: r.id })} style={{ backgroundColor: t.brand, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 16 }}><Text style={{ color: '#fff', fontWeight: '700' }}>Accept</Text></Pressable>
      </View>))}
      <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16, marginTop: 8 }}>Your friends</Text>
      {friends.length === 0 && <Text style={{ color: t.mute }}>No friends yet. After a good call, tap “Add friend” on the summary.</Text>}
      {friends.map((f) => (<View key={f.id} style={card}>
        <View style={{ width: 44, height: 44 }}><Avatar name={f.face ?? f.name} size={44} />
          <View style={{ position: 'absolute', right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: f.online ? t.ok : t.mute, borderWidth: 2, borderColor: t.card }} /></View>
        <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontWeight: '600', fontSize: 16 }}>{f.name}</Text><Text style={{ color: t.mute, fontSize: 13 }}>{f.online ? 'Online' : 'Offline'} · {f.level}</Text></View>
        <Pressable onPress={() => act('/friends/' + f.id, 'DELETE')} hitSlop={8}><Feather name="user-x" size={18} color={t.mute} /></Pressable>
        <Pressable disabled={!f.online} onPress={() => router.push({ pathname: '/call', params: { friend: String(f.id) } })} style={{ backgroundColor: t.ink, opacity: f.online ? 1 : 0.3, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 18 }}><Text style={{ color: t.bg, fontWeight: '700' }}>Call</Text></Pressable>
      </View>))}
    </ScrollView>);
}
