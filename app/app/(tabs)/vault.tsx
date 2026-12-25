import { useCallback, useState } from 'react';
import { View, FlatList } from 'react-native';
import { Text, Pressable } from '../../src/ui';
import { router, useFocusEffect } from 'expo-router';
import { api } from '../../src/api';
import { useTheme } from '../../src/theme';

type W = { id: number; word: string; context: string };
export default function Vault() {
  const t = useTheme(); const [words, setWords] = useState<W[]>([]); const [loaded, setLoaded] = useState(false); const [due, setDue] = useState(0);
  const load = useCallback(() => { api('/words').then((r) => { setWords(r.words); setLoaded(true); }).catch(() => setLoaded(true)); api('/review').then((r) => setDue(r.due)).catch(() => {}); }, []);
  useFocusEffect(load);
  const remove = async (id: number) => { setWords((w) => w.filter((x) => x.id !== id)); try { await api('/words/' + id, 'DELETE'); } catch { load(); } };
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: 64 }}>
      <Text style={{ color: t.ink, fontSize: 30, fontWeight: '700', paddingHorizontal: 20 }}>Word vault</Text>
      <Text style={{ color: t.mute, paddingHorizontal: 20, marginTop: 4, marginBottom: 12 }}>{words.length} saved from your conversations</Text>
      {due > 0 && (
        <Pressable onPress={() => router.push('/review')} style={{ marginHorizontal: 20, marginBottom: 8, backgroundColor: t.ink, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: t.bg, fontWeight: '700', fontSize: 16 }}>Review {due} word{due === 1 ? '' : 's'}</Text><Text style={{ color: t.bg, opacity: 0.7 }}>Start ›</Text></Pressable>)}
      <FlatList data={words} keyExtractor={(w) => String(w.id)} contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 10 }}
        ListEmptyComponent={loaded ? <Text style={{ color: t.mute, textAlign: 'center', marginTop: 60 }}>No words yet. During a call, tap any caption word to save it here.</Text> : undefined}
        renderItem={({ item }) => (
          <View style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 20, padding: 16, flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.ink, fontSize: 18, fontWeight: '700' }}>{item.word}</Text>
              {!!item.context && <Text style={{ color: t.mute, marginTop: 4 }}>“{item.context}”</Text>}</View>
            <Pressable onPress={() => remove(item.id)} hitSlop={10}><Text style={{ color: t.mute, fontWeight: '600' }}>Remove</Text></Pressable>
          </View>)} />
    </View>);
}
