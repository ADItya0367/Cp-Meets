import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Text, Pressable } from '../src/ui';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { api } from '../src/api';
import { useTheme } from '../src/theme';

type Card = { id: number; word: string; sentence: string | null; cloze: boolean; context: string };

export default function Review() {
  const t = useTheme(); const [queue, setQueue] = useState<Card[]>([]); const [total, setTotal] = useState(0); const [done, setDone] = useState(0);
  const [shown, setShown] = useState(false); const [loaded, setLoaded] = useState(false); const [err, setErr] = useState('');
  useFocusEffect(useCallback(() => {
    api('/review').then((r) => { setQueue(r.cards); setTotal(r.cards.length); setDone(0); setShown(false); setLoaded(true); }).catch((e) => { setErr(e.message); setLoaded(true); });
  }, []));
  const card = queue[0];
  const grade = async (g: 'again' | 'good' | 'easy') => {
    if (!card) return;
    try { await api('/review', 'POST', { id: card.id, grade: g }); } catch (e: any) { setErr(e.message); return; }
    setShown(false); setQueue((q) => (g === 'again' ? [...q.slice(1), q[0]] : q.slice(1))); if (g !== 'again') setDone((d) => d + 1);
  };
  const serif = { fontSize: 26, lineHeight: 37, fontWeight: '600', color: t.ink, textAlign: 'center' } as const;
  const word = (w: string) => <Text style={{ color: t.brand, fontWeight: '800' }}>{w}</Text>;
  const sentence = (c: Card) => { const parts = (c.sentence ?? '').split('_____'); return parts.map((p, i) => <Text key={i}>{p}{i < parts.length - 1 ? (shown ? word(c.word) : '_____') : null}</Text>); };
  const btn = (label: string, g: 'again' | 'good' | 'easy', bg: string, fg: string, border?: string) => (
    <Pressable key={g} onPress={() => grade(g)} style={{ flex: 1, backgroundColor: bg, borderWidth: border ? 1 : 0, borderColor: border, padding: 18, borderRadius: 18, alignItems: 'center' }}><Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{label}</Text></Pressable>);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, paddingTop: 64, gap: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="x" size={24} color={t.ink} /></Pressable>
        <View style={{ flex: 1, height: 6, borderRadius: 6, backgroundColor: t.soft, overflow: 'hidden' }}><View style={{ width: `${total ? (done / total) * 100 : 100}%`, height: 6, backgroundColor: t.brand }} /></View>
        <Text style={{ color: t.mute, fontSize: 13 }}>{card ? `${Math.min(done + 1, total)} of ${total}` : ''}</Text>
      </View>
      {!!err && <Text style={{ color: t.bad, fontWeight: '600' }}>{err}</Text>}
      {!card ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          <Feather name={loaded && total ? 'check-circle' : 'smile'} size={48} color={t.ok} />
          <Text style={{ color: t.ink, fontSize: 28, fontWeight: '700' }}>{loaded ? 'All caught up' : 'Loading…'}</Text>
          <Text style={{ color: t.mute, textAlign: 'center' }}>{total ? `You reviewed ${done} word${done === 1 ? '' : 's'}. Come back tomorrow for more.` : 'No words are due. Save new words during calls and they’ll appear here.'}</Text>
          <Pressable onPress={() => router.back()} style={{ backgroundColor: t.ink, paddingVertical: 16, paddingHorizontal: 40, borderRadius: 18, marginTop: 16 }}><Text style={{ color: t.bg, fontWeight: '700' }}>Done</Text></Pressable>
        </View>
      ) : (<>
        <View style={{ flex: 1, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 28, padding: 28, justifyContent: 'center', gap: 16 }}>
          <Text style={{ color: t.mute, textAlign: 'center', fontSize: 13 }}>{card.cloze ? 'Fill in the blank' : 'Do you remember this word?'}</Text>
          {card.cloze ? <Text style={serif}>{sentence(card)}</Text> : (<>
            <Text style={{ ...serif, fontSize: 36 }}>{card.word}</Text>
            {shown && !!card.context && <Text style={{ color: t.mute, textAlign: 'center', fontSize: 16 }}>“{card.context}”</Text>}</>)}
          {shown && <Pressable onPress={() => Speech.speak(card.word, { language: 'en-US' })} style={{ alignSelf: 'center', flexDirection: 'row', gap: 8, alignItems: 'center', padding: 8 }}>
            <Feather name="volume-2" size={18} color={t.brand} /><Text style={{ color: t.brand, fontWeight: '600' }}>{card.word}</Text></Pressable>}
        </View>
        {!shown ? (
          <Pressable onPress={() => setShown(true)} style={{ backgroundColor: t.ink, padding: 18, borderRadius: 18, alignItems: 'center', marginBottom: 12 }}><Text style={{ color: t.bg, fontWeight: '700', fontSize: 16 }}>Show answer</Text></Pressable>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>{btn('Again', 'again', t.card, t.ink, t.line)}{btn('Good', 'good', t.ink, t.bg)}{btn('Easy', 'easy', t.bsoft, t.brand)}</View>)}
      </>)}
    </View>);
}
