import { useCallback, useState } from 'react';
import { View, TextInput } from 'react-native';
import { Text, Pressable } from '../src/ui';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { api } from '../src/api';
import { useTheme } from '../src/theme';

type Card = { id: number; type: string; before: string };
type Result = { score: number; passed: boolean; correct: string; why?: string };

export default function FixIt() {
  const t = useTheme(); const [queue, setQueue] = useState<Card[]>([]); const [total, setTotal] = useState(0); const [done, setDone] = useState(0);
  const [answer, setAnswer] = useState(''); const [res, setRes] = useState<Result | null>(null); const [loaded, setLoaded] = useState(false); const [err, setErr] = useState(''); const [listening, setListening] = useState(false);
  useFocusEffect(useCallback(() => {
    api('/fixit').then((r) => { setQueue(r.cards); setTotal(r.cards.length); setDone(0); setRes(null); setAnswer(''); setLoaded(true); }).catch((e) => { setErr(e.message); setLoaded(true); });
  }, []));
  useSpeechRecognitionEvent('result', (e) => { const x = e.results?.[0]?.transcript; if (x) setAnswer(x); });
  useSpeechRecognitionEvent('end', () => setListening(false));
  const card = queue[0];

  const mic = async () => {
    if (listening) { ExpoSpeechRecognitionModule.stop(); return; }
    const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync(); if (!p.granted) { setErr('Allow microphone access to speak your answer.'); return; }
    setErr(''); setListening(true); ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true });
  };
  const check = async () => {
    if (!card || !answer.trim()) return;
    if (listening) ExpoSpeechRecognitionModule.stop();
    try { setRes(await api('/fixit', 'POST', { id: card.id, answer })); } catch (e: any) { setErr(e.message); }
  };
  const next = () => { if (!res) return; setQueue((q) => (res.passed ? q.slice(1) : [...q.slice(1), q[0]])); if (res.passed) setDone((d) => d + 1); setAnswer(''); setRes(null); };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, paddingTop: 64, gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="x" size={24} color={t.ink} /></Pressable>
        <View style={{ flex: 1, height: 6, borderRadius: 6, backgroundColor: t.soft, overflow: 'hidden' }}><View style={{ width: `${total ? (done / total) * 100 : 100}%`, height: 6, backgroundColor: t.brand }} /></View>
        <Text style={{ color: t.mute, fontSize: 13 }}>{card ? `${Math.min(done + 1, total)} of ${total}` : ''}</Text>
      </View>
      {!!err && <Text style={{ color: t.bad, fontWeight: '600' }}>{err}</Text>}
      {!card ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          <Feather name="check-circle" size={48} color={t.ok} />
          <Text style={{ color: t.ink, fontSize: 28, fontWeight: '700' }}>{loaded ? 'All fixed for now' : 'Loading…'}</Text>
          <Text style={{ color: t.mute, textAlign: 'center' }}>{total ? `You fixed ${done} of your own mistake${done === 1 ? '' : 's'}.` : 'Nothing to fix. Mistakes from your calls will show up here.'}</Text>
          <Pressable onPress={() => router.back()} style={{ backgroundColor: t.ink, paddingVertical: 16, paddingHorizontal: 40, borderRadius: 18, marginTop: 16 }}><Text style={{ color: t.bg, fontWeight: '700' }}>Done</Text></Pressable>
        </View>
      ) : (<>
        <View style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 28, padding: 26, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: t.mute, fontSize: 13 }}>You said</Text>
            <Text style={{ color: t.brand, fontSize: 13, fontWeight: '700' }}>{card.type}</Text></View>
          <Text style={{ color: t.bad, fontSize: 24, lineHeight: 34, fontWeight: '600', textDecorationLine: 'line-through' }}>{card.before}</Text>
          <Text style={{ color: t.mute }}>Say or type it the right way.</Text>
        </View>
        {!res ? (<>
          <TextInput value={answer} onChangeText={setAnswer} placeholder={listening ? 'Listening…' : 'The corrected sentence'} placeholderTextColor={t.mute} multiline autoCapitalize="sentences"
            style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 18, padding: 16, color: t.ink, fontSize: 18, minHeight: 80, textAlignVertical: 'top' }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={mic} style={{ width: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: listening ? t.bad : t.soft }}><Feather name={listening ? 'square' : 'mic'} size={22} color={listening ? '#fff' : t.ink} /></Pressable>
            <Pressable onPress={check} disabled={!answer.trim()} style={{ flex: 1, backgroundColor: t.ink, opacity: answer.trim() ? 1 : 0.35, padding: 18, borderRadius: 18, alignItems: 'center' }}><Text style={{ color: t.bg, fontWeight: '700', fontSize: 16 }}>Check</Text></Pressable>
          </View></>
        ) : (
          <View style={{ gap: 14 }}>
            <View style={{ backgroundColor: res.passed ? t.ok + '22' : t.bad + '22', borderRadius: 22, padding: 20, gap: 6 }}>
              <Text style={{ color: res.passed ? t.ok : t.bad, fontWeight: '800', fontSize: 18 }}>{res.passed ? 'Fixed! +3 XP' : 'Not quite'}</Text>
              <Text style={{ color: t.ink, fontSize: 18, lineHeight: 26 }}>{res.correct}</Text>
              {!!res.why && <Text style={{ color: t.mute }}>{res.why}</Text>}
              {!res.passed && <Text style={{ color: t.mute }}>This one will come back in a few minutes.</Text>}
            </View>
            <Pressable onPress={next} style={{ backgroundColor: t.ink, padding: 18, borderRadius: 18, alignItems: 'center' }}><Text style={{ color: t.bg, fontWeight: '700', fontSize: 16 }}>Next</Text></Pressable>
          </View>)}
      </>)}
    </View>);
}
