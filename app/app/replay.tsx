import { useEffect, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { Text, Pressable, Skeleton } from '../src/ui';
import { lastCall } from '../src/lastCall';
import { Confetti } from '../src/confetti';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme } from '../src/theme';
import { api } from '../src/api';
import type { Moment } from '../src/coach';

type Review = { source: string; corrections: { type: string; before: string; after: string; why: string }[]; highlight: string; saved: number };

export default function Replay() {
  const t = useTheme(); const p = useLocalSearchParams<{ secs: string; score: string; spoke: string; issues: string; saved: string; peer: string; moments: string; peerUid: string; quest: string; questTotal: string }>(); const [sent, setSent] = useState(false);
  const celebrate = (p.score ? +p.score : 0) >= 80 || (+p.questTotal > 0 && +p.quest === +p.questTotal);
  useEffect(() => { if (celebrate) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }, []);
  const [rev, setRev] = useState<Review | 'loading' | null>(lastCall.utterances.length ? 'loading' : null);
  useEffect(() => { if (rev !== 'loading') return; api('/review-call', 'POST', { utterances: lastCall.utterances }).then(setRev).catch(() => setRev(null)); }, []);
  const moments: Moment[] = JSON.parse(p.moments || '[]'); const spoke = +p.spoke, issues = +p.issues, saved = +p.saved, score = p.score ? +p.score : null;
  const mm = (s: number) => `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`;
  const card = { backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 22, padding: 18 } as const;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 20, paddingTop: 64, gap: 14 }}>
      {celebrate && <Confetti colors={[t.brand, t.brand2, t.ok, t.ink]} />}
      <Text style={{ color: t.ink, fontSize: 32, fontWeight: '700' }}>{spoke ? 'Nice work' : 'That was quiet'}</Text>
      <Text style={{ color: t.mute }}>{spoke ? `You spoke ${spoke} time${spoke > 1 ? 's' : ''} in ${Math.max(1, Math.round(+p.secs / 60))} min with ${p.peer}.` : 'You didn’t say anything this time. Next call, just say hello.'}</Text>
      <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: 16 }]}>
        <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 7, borderColor: score ? t.brand : t.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: t.ink, fontSize: 26, fontWeight: '700' }}>{score ?? '–'}</Text></View>
        <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>Clarity score</Text>
          <Text style={{ color: t.mute, marginTop: 2 }}>{score ? (issues ? `${issues} thing${issues > 1 ? 's' : ''} to polish.` : 'No mistakes spotted. Excellent.') : 'Speak to get a score.'}</Text></View>
      </View>
      {rev === 'loading' && (
        <View style={[card, { gap: 12 }]}><Text style={{ color: t.ink, fontWeight: '700' }}>Your coach is reviewing the call…</Text><Skeleton h={14} w="85%" /><Skeleton h={14} w="60%" /><Skeleton h={14} w="75%" /></View>)}
      {rev && rev !== 'loading' && rev.corrections.length > 0 && (<>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>Coach’s review</Text>
          <View style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 99, backgroundColor: t.bsoft }}><Text style={{ color: t.brand, fontSize: 12, fontWeight: '700' }}>{rev.source === 'ai' ? 'AI coach' : 'Basic coach'}</Text></View></View>
        <View style={[card, { gap: 16 }]}>{rev.corrections.map((c, i) => (
          <View key={i} style={{ gap: 2 }}>
            <Text style={{ color: t.mute, fontSize: 13 }}>{c.type}</Text>
            <Text style={{ color: t.bad, textDecorationLine: 'line-through' }}>{c.before}</Text>
            <Text style={{ color: t.ok, fontWeight: '700' }}>→ {c.after}</Text>
            {!!c.why && <Text style={{ color: t.mute, fontSize: 13, marginTop: 2 }}>{c.why}</Text>}</View>))}</View>
      </>)}
      {rev !== 'loading' && !(rev && rev.corrections.length > 0) && (<>
      <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16, marginTop: 6 }}>Moments worth replaying</Text>
        <View style={[card, { gap: 14 }]}>
          {moments.length === 0 && <Text style={{ color: t.mute }}>{spoke ? 'No corrections needed. Keep it up.' : 'Moments from your speech will show here.'}</Text>}
          {moments.map((m, i) => (<View key={i}>
            <Text style={{ color: t.mute, fontSize: 13 }}>{mm(m.at)} · {m.type}</Text>
            <Text style={{ color: t.bad, textDecorationLine: 'line-through', marginTop: 2 }}>{m.before}</Text>
            <Text style={{ color: t.ok, fontWeight: '700' }}>→ {m.after}</Text></View>))}
        </View>
      </>)}
      {rev && rev !== 'loading' && !!rev.highlight && (
        <View style={[card, { backgroundColor: t.bsoft, borderColor: t.brand + '55' }]}><Text style={{ color: t.brand, fontSize: 12, fontWeight: '700' }}>YOU SAID THIS WELL</Text><Text style={{ color: t.ink, fontSize: 17, marginTop: 4 }}>“{rev.highlight}”</Text></View>)}
      {issues > 0 && <Text style={{ color: t.mute, fontSize: 13 }}>{issues} mistake{issues > 1 ? 's' : ''} saved to your Fix-it loop, so you can practise them later.</Text>}
      {+p.questTotal > 0 && (<View style={card}><Text style={{ color: t.ink, fontWeight: '700' }}>Word Quest: {p.quest} of {p.questTotal} words used</Text><Text style={{ color: t.mute, fontSize: 13 }}>{+p.quest > 0 ? `+${5 * +p.quest} XP, and they count as reviewed` : 'Try them in your next call: using a word in real speech is the best way to remember it'}</Text></View>)}
      <View style={card}><Text style={{ color: t.ink, fontWeight: '700' }}>{saved} {saved === 1 ? 'word' : 'words'} saved</Text><Text style={{ color: t.mute, fontSize: 13 }}>Added to your word vault</Text></View>
      {+p.peerUid > 0 && (
        <Pressable disabled={sent} onPress={() => { setSent(true); api('/friends/request', 'POST', { userId: +p.peerUid }).catch(() => setSent(false)); }}
          style={[card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
          <Text style={{ color: t.ink, fontWeight: '700' }}>{sent ? 'Friend request sent' : `Add ${p.peer} as a friend`}</Text>
          <Text style={{ color: t.brand, fontWeight: '700' }}>{sent ? '✓' : 'Add'}</Text></Pressable>)}
      <Pressable onPress={() => router.replace('/(tabs)')} style={{ backgroundColor: t.ink, padding: 18, borderRadius: 18, alignItems: 'center', marginTop: 8 }}>
        <Text style={{ color: t.bg, fontWeight: '700', fontSize: 16 }}>Done</Text></Pressable>
    </ScrollView>);
}
