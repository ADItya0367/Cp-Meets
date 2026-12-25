import { useCallback, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { Text, Pressable } from '../src/ui';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { api } from '../src/api';
import { useTheme } from '../src/theme';

type W = { calls: number; words: number; wpm: number; fillers100: number; sentence: number; variety: number; mistakes100: number; response: number | null };
const ROWS: { key: keyof W; label: string; unit: string; better: 'up' | 'down' }[] = [
  { key: 'wpm', label: 'Speaking pace', unit: 'words/min', better: 'up' },
  { key: 'fillers100', label: 'Filler words', unit: 'per 100 words', better: 'down' },
  { key: 'response', label: 'Response time', unit: 'seconds to answer', better: 'down' },
  { key: 'sentence', label: 'Sentence length', unit: 'words', better: 'up' },
  { key: 'variety', label: 'Vocabulary variety', unit: '% different words', better: 'up' },
  { key: 'mistakes100', label: 'Mistakes', unit: 'per 100 words', better: 'down' },
];
const STYLE_TEXT: Record<string, string> = { Driver: 'You usually do most of the talking.', Listener: 'You usually let your partner talk more.', Balanced: 'You share the talking evenly.' };

export default function Fingerprint() {
  const t = useTheme(); const [d, setD] = useState<{ recent: W | null; baseline: W | null; insights: string[]; style: { avg: number | null; label: string | null } } | null>(null); const [err, setErr] = useState('');
  useFocusEffect(useCallback(() => { api('/fingerprint').then(setD).catch((e) => setErr(e.message)); }, []));
  const card = { backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 24, padding: 20 } as const;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64, gap: 14 }}>
      <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="arrow-left" size={24} color={t.ink} /></Pressable>
      <Text style={{ color: t.ink, fontSize: 30, fontWeight: '700' }}>Fluency fingerprint</Text>
      <Text style={{ color: t.mute }}>Real numbers from your calls: your first week against the last 7 days.</Text>
      {!!err && <Text style={{ color: t.bad }}>{err}</Text>}
      {d && (<>
        <View style={[card, { gap: 6 }]}>
          {d.insights.map((x, i) => <Text key={i} style={{ color: t.ink, fontSize: 16, lineHeight: 24, fontWeight: i === 0 ? '600' : '400' }}>{d.baseline && d.recent ? '↗  ' : ''}{x}</Text>)}
        </View>
        {d.recent && (
          <View style={[card, { gap: 16 }]}>
            <View style={{ flexDirection: 'row' }}><Text style={{ flex: 1.6, color: t.mute, fontSize: 13 }}> </Text><Text style={{ flex: 1, color: t.mute, fontSize: 13, textAlign: 'right' }}>{d.baseline ? 'Then' : ''}</Text><Text style={{ flex: 1, color: t.mute, fontSize: 13, textAlign: 'right' }}>Now</Text></View>
            {ROWS.filter((r) => d.recent![r.key] != null).map((r) => { const now = d.recent![r.key] as number, then = d.baseline ? (d.baseline[r.key] as number) : null;
              const good = then === null || now === then ? null : (r.better === 'up' ? now > then : now < then);
              return (<View key={r.key} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1.6 }}><Text style={{ color: t.ink, fontWeight: '600' }}>{r.label}</Text><Text style={{ color: t.mute, fontSize: 12 }}>{r.unit}</Text></View>
                <Text style={{ flex: 1, color: t.mute, textAlign: 'right', fontSize: 16 }}>{then ?? ''}</Text>
                <Text style={{ flex: 1, textAlign: 'right', fontSize: 18, fontWeight: '700', color: good === null ? t.ink : good ? t.ok : t.bad }}>{now}</Text></View>); })}
            <Text style={{ color: t.mute, fontSize: 12 }}>Measured from your captions, so calls without captions don’t count.</Text>
          </View>)}
        {d.style.label && (
          <View style={[card, { gap: 4 }]}>
            <Text style={{ color: t.mute, fontSize: 13 }}>Speaking style</Text>
            <Text style={{ color: t.ink, fontSize: 22, fontWeight: '700' }}>{d.style.label} · {d.style.avg}% of the talking</Text>
            <Text style={{ color: t.mute }}>{STYLE_TEXT[d.style.label]} We match you with people who talk about as much as you, so nobody gets talked over.</Text>
          </View>)}
      </>)}
    </ScrollView>);
}
