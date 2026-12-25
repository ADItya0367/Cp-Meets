import { useCallback, useState } from 'react';
import { View, ScrollView, TextInput } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { api } from '../src/api';
import { useTheme, GOAL_TYPES, cardShadow } from '../src/theme';
import { Text, Pressable, Appear, Bar } from '../src/ui';

type Task = { id: string; title: string; route: string; goal: number; progress: number; done: boolean };
type Plan = { goal: { type: string; date: string | null; minutes: number } | null; daysLeft: number | null; note: string; tasks: Task[]; focus: { title: string; detail: string; route: string }; done: number; total: number };

export default function PlanScreen() {
  const t = useTheme(); const [plan, setPlan] = useState<Plan | null>(null); const [edit, setEdit] = useState(false); const [err, setErr] = useState('');
  const [type, setType] = useState(GOAL_TYPES[0]); const [date, setDate] = useState(''); const [mins, setMins] = useState(15);
  const load = useCallback(() => { api('/plan').then((p) => { setPlan(p); if (p.goal) { setType(p.goal.type); setDate(p.goal.date ?? ''); setMins(p.goal.minutes); } else setEdit(true); }).catch((e) => setErr(e.message)); }, []);
  useFocusEffect(load);
  const save = async () => { setErr(''); try { await api('/goal', 'POST', { type, date: date.trim() || null, minutes: mins }); setEdit(false); load(); } catch (e: any) { setErr(e.message); } };
  const clear = async () => { await api('/goal', 'DELETE').catch(() => {}); setEdit(true); load(); };
  const go = (route: string) => router.push((route === '/(tabs)' ? '/call' : route) as any);
  const card = { backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 24, padding: 18, ...cardShadow } as const;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64, paddingBottom: 48, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="arrow-left" size={24} color={t.ink} /></Pressable>
      <Text style={{ color: t.ink, fontSize: 32, fontWeight: '600' }}>Your plan</Text>
      {!!err && <Text style={{ color: t.bad, fontWeight: '600' }}>{err}</Text>}
      {plan && !edit && (<>
        <Appear i={0}>
          <LinearGradient colors={['#8a3418', '#2a1510', '#0c0c0f']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 24, gap: 6 }}>
            <Text style={{ color: '#ffffffb3', fontSize: 13 }}>{plan.goal?.type ?? 'No goal yet'}</Text>
            {plan.daysLeft !== null ? (<View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><Text style={{ color: '#fff', fontSize: 56, fontWeight: '600', lineHeight: 62 }}>{plan.daysLeft}</Text><Text style={{ color: '#ffffffb3', fontSize: 18 }}>day{plan.daysLeft === 1 ? '' : 's'} to go</Text></View>) : null}
            <Text style={{ color: '#ffffffcc', lineHeight: 21 }}>{plan.note}</Text>
            <Pressable onPress={() => setEdit(true)} style={{ alignSelf: 'flex-start', marginTop: 10, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 99, backgroundColor: '#ffffff22' }}><Text style={{ color: '#fff', fontWeight: '600' }}>Change goal</Text></Pressable>
          </LinearGradient>
        </Appear>
        <Appear i={1} style={[card, { gap: 12 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>Today</Text><Text style={{ color: t.mute }}>{plan.done} of {plan.total} done</Text></View>
          <Bar pct={(plan.done / plan.total) * 100} color={t.ok} track={t.soft} h={10} />
          {plan.tasks.map((k) => (
            <Pressable key={k.id} onPress={() => go(k.route)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: k.done ? t.ok : 'transparent', borderWidth: k.done ? 0 : 1.5, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>{k.done && <Feather name="check" size={15} color="#fff" />}</View>
              <Text style={{ flex: 1, color: k.done ? t.mute : t.ink, fontWeight: '600', textDecorationLine: k.done ? 'line-through' : 'none' }}>{k.title}</Text>
              <Text style={{ color: t.mute, fontSize: 13 }}>{k.progress}/{k.goal}</Text></Pressable>))}
        </Appear>
        <Appear i={2}>
          <Pressable onPress={() => go(plan.focus.route)} style={[card, { backgroundColor: t.bsoft, borderColor: t.brand + '55', gap: 6 }]}>
            <Text style={{ color: t.brand, fontSize: 13, fontWeight: '700' }}>TODAY’S FOCUS</Text>
            <Text style={{ color: t.ink, fontSize: 20, fontWeight: '700' }}>{plan.focus.title}</Text>
            <Text style={{ color: t.mute, lineHeight: 21 }}>{plan.focus.detail}</Text>
            <Text style={{ color: t.brand, fontWeight: '700', marginTop: 6 }}>Start ›</Text>
          </Pressable>
        </Appear>
        <Text style={{ color: t.mute, fontSize: 12, textAlign: 'center' }}>Chosen from your own calls: pace, filler words, sentence length and mistakes.</Text>
      </>)}
      {edit && (
        <Appear i={0} style={[card, { gap: 14 }]}>
          <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>What are you working towards?</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{GOAL_TYPES.map((g) => (
            <Pressable key={g} onPress={() => setType(g)} style={{ paddingVertical: 10, paddingHorizontal: 16, borderRadius: 99, backgroundColor: type === g ? t.ink : t.bg, borderWidth: 1, borderColor: type === g ? t.ink : t.line }}><Text style={{ color: type === g ? t.bg : t.ink, fontWeight: '600' }}>{g}</Text></Pressable>))}</View>
          <Text style={{ color: t.ink, fontWeight: '700' }}>Your date (optional)</Text>
          <TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor={t.mute} keyboardType="numbers-and-punctuation" autoCapitalize="none"
            style={{ backgroundColor: t.bg, borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 14, color: t.ink, fontSize: 16 }} />
          <Text style={{ color: t.ink, fontWeight: '700' }}>Practice per day</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable onPress={() => setMins(Math.max(5, mins - 5))} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}><Feather name="minus" size={20} color={t.ink} /></Pressable>
            <Text style={{ color: t.ink, fontSize: 24, fontWeight: '700', minWidth: 90, textAlign: 'center' }}>{mins} min</Text>
            <Pressable onPress={() => setMins(Math.min(60, mins + 5))} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}><Feather name="plus" size={20} color={t.ink} /></Pressable>
          </View>
          <Pressable onPress={save} style={{ backgroundColor: t.ink, padding: 16, borderRadius: 16, alignItems: 'center' }}><Text style={{ color: t.bg, fontWeight: '700', fontSize: 16 }}>Save goal</Text></Pressable>
          {plan?.goal && <Pressable onPress={clear}><Text style={{ color: t.bad, textAlign: 'center', fontWeight: '600' }}>Remove goal</Text></Pressable>}
        </Appear>)}
    </ScrollView>);
}
