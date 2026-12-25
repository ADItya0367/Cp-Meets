import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text, Pressable } from '../src/ui';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { api } from '../src/api';
import { useTheme } from '../src/theme';

export default function Twister() {
  const t = useTheme(); const heardRef = useRef('');
  const [phrase, setPhrase] = useState(''); const [best, setBest] = useState<number | null>(null);
  const [heard, setHeard] = useState(''); const [listening, setListening] = useState(false); const [res, setRes] = useState<{ score: number; xp: number } | null>(null); const [err, setErr] = useState('');
  useFocusEffect(useCallback(() => { api('/challenge').then((r) => { setPhrase(r.phrase); setBest(r.best); }).catch((e) => setErr(e.message)); }, []));

  useSpeechRecognitionEvent('result', (e) => { const x = e.results?.[0]?.transcript; if (x) { heardRef.current = x; setHeard(x); } });
  useSpeechRecognitionEvent('end', async () => {
    setListening(false);
    if (!heardRef.current) return;
    try { const r = await api('/challenge', 'POST', { transcript: heardRef.current }); setRes({ score: r.score, xp: r.xp }); setBest(r.best); } catch (e: any) { setErr(e.message); }
  });

  const go = async () => {
    if (listening) { ExpoSpeechRecognitionModule.stop(); return; }
    const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync(); if (!p.granted) { setErr('Allow microphone access to try the twister.'); return; }
    setErr(''); heardRef.current = ''; setHeard(''); setRes(null); setListening(true); ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true });
  };
  const verdict = (s: number) => (s >= 90 ? 'Flawless!' : s >= 70 ? 'Great job' : s >= 40 ? 'Getting there' : 'Try again, slower');
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, paddingTop: 64, gap: 16 }}>
      <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="arrow-left" size={24} color={t.ink} /></Pressable>
      <Text style={{ color: t.ink, fontSize: 30, fontWeight: '700' }}>Daily twister</Text>
      <Text style={{ color: t.mute }}>Say it clearly. Words you get right score points, up to +15 XP.{best !== null ? ` Today’s best: ${best}%.` : ''}</Text>
      <View style={{ backgroundColor: t.card, borderRadius: 24, borderWidth: 1, borderColor: t.line, padding: 24 }}>
        <Text style={{ color: t.ink, fontSize: 24, lineHeight: 34, fontWeight: '600' }}>“{phrase}”</Text></View>
      {(listening || heard) && <View style={{ padding: 4 }}><Text style={{ color: t.mute, fontSize: 13 }}>We heard</Text><Text style={{ color: t.ink, fontSize: 17, marginTop: 4 }}>{heard || '…'}</Text></View>}
      {res && (<View style={{ backgroundColor: t.bsoft, borderRadius: 24, padding: 20, alignItems: 'center', gap: 4 }}>
        <Text style={{ color: t.brand, fontSize: 48, fontWeight: '800' }}>{res.score}%</Text><Text style={{ color: t.ink, fontWeight: '700', fontSize: 18 }}>{verdict(res.score)}</Text><Text style={{ color: t.mute }}>Best today counts: +{res.xp} XP</Text></View>)}
      {!!err && <Text style={{ color: t.bad, fontWeight: '600' }}>{err}</Text>}
      <View style={{ flex: 1 }} />
      <Pressable onPress={go} style={{ backgroundColor: listening ? t.bad : t.ink, padding: 18, borderRadius: 20, alignItems: 'center', marginBottom: 16 }}>
        <Text style={{ color: listening ? '#fff' : t.bg, fontWeight: '700', fontSize: 16 }}>{listening ? 'Stop' : res ? 'Try again' : 'Tap and say it'}</Text></Pressable>
    </View>);
}
