import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { socket } from '../../src/socket';
import { api } from '../../src/api';
import { syncReminder } from '../../src/reminders';
import { useStore } from '../../src/store';
import { useTheme, MOODS } from '../../src/theme';
import { Avatar, AvatarStack } from '../../src/avatar';
import { Flame } from '../../src/icons';
import { Text, Pressable, Appear, Skeleton, CountUp, Col, Surface } from '../../src/ui';

type Friend = { id: number; name: string; face?: string; online: boolean };
type Act = { weekXp: number; week: { day: string; minutes: number }[]; items: any[] };
const when = (day: string) => new Date(day + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const caps = { fontSize: 12, letterSpacing: 1.3, fontWeight: '700' } as const;

export default function Home() {
  const t = useTheme(); const { user, mood, setMood } = useStore();
  const [online, setOnline] = useState(0); const [streak, setStreak] = useState(0); const [prog, setProg] = useState<any>(null); const [plan, setPlan] = useState<any>(null);
  const [act, setAct] = useState<Act | null>(null); const [friends, setFriends] = useState<Friend[]>([]);
  useEffect(() => { const f = (n: number) => setOnline(n); socket.on('online', f); return () => { socket.off('online', f); }; }, []);
  useFocusEffect(useCallback(() => {
    api('/progress').then(setProg).catch(() => {});
    api('/activity').then(setAct).catch(() => {});
    api('/friends').then((r) => setFriends([...r.friends].sort((a: Friend, b: Friend) => Number(b.online) - Number(a.online)))).catch(() => {});
    Promise.all([api('/me'), api('/plan')]).then(([m, p]) => { setStreak(m.stats.streak); setPlan(p); syncReminder(useStore.getState().reminderHour, p.tasks[0].progress > 0 || p.done > 0, m.stats.streak); }).catch(() => {});
  }, []));

  const hr = new Date().getHours(), greet = hr < 5 ? 'Still up' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const dateLine = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase();
  const totalMin = act ? act.week.reduce((a, d) => a + d.minutes, 0) : 0, maxMin = act ? Math.max(10, ...act.week.map((d) => d.minutes)) : 10;
  const onlineFriends = friends.filter((f) => f.online), faces = onlineFriends.length ? onlineFriends.slice(0, 3).map((f) => f.face ?? f.name) : ['Maya', 'Rohan', 'Priya'];
  const tiles = [
    { icon: 'users', title: 'Friends', sub: onlineFriends.length ? `${onlineFriends.length} online` : 'Add people', to: '/friends' },
    { icon: 'award', title: 'Ranking', sub: 'This week', to: '/leaderboard' },
    { icon: 'target', title: 'Twister', sub: 'Daily · +15 XP', to: '/twister' },
    { icon: 'flag', title: 'Your plan', sub: plan?.goal ? (plan.daysLeft !== null ? `${plan.daysLeft} days left` : plan.goal.type) : 'Set a goal', to: '/plan' },
  ] as const;
  const row = (icon: any, title: string, sub: string, to: string, first: boolean) => (
    <Pressable key={title} onPress={() => router.push(to as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderTopWidth: first ? 0 : 1, borderTopColor: t.line }}>
      <Feather name={icon} size={20} color={t.brand} />
      <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontWeight: '700' }}>{title}</Text><Text style={{ color: t.mute, fontSize: 13, marginTop: 1 }}>{sub}</Text></View><Feather name="chevron-right" size={18} color={t.mute} /></Pressable>);
  const todayRows: React.ReactNode[] = [];
  if (prog?.fixes > 0) todayRows.push(row('tool', `Fix ${prog.fixes} of your own mistake${prog.fixes === 1 ? '' : 's'}`, 'Taken from your real calls', '/fixit', todayRows.length === 0));
  if (prog?.due > 0) todayRows.push(row('layers', `${prog.due} word${prog.due === 1 ? '' : 's'} ready to review`, 'Two minutes keeps them in memory', '/review', todayRows.length === 0));
  if (plan) todayRows.push(row('flag', plan.goal ? (plan.daysLeft !== null ? `${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'} to ${plan.goal.type}` : plan.goal.type) : 'Set a goal', plan.goal ? `Today’s plan: ${plan.done} of ${plan.total} done` : 'A daily plan built from your own numbers', '/plan', todayRows.length === 0));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 22, paddingTop: 62, paddingBottom: 44, gap: 26 }} showsVerticalScrollIndicator={false}>
      <Appear i={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ ...caps, color: t.mute }}>{dateLine}</Text>
          <Text style={{ color: t.ink, fontSize: 31, fontWeight: '600', lineHeight: 38, marginTop: 2 }}>{greet}, {user?.name.split(' ')[0]}.</Text></View>
        {streak > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 7, paddingHorizontal: 11, borderRadius: 99, backgroundColor: t.bsoft }}><Flame size={16} color={t.brand} /><Text style={{ color: t.brand, fontWeight: '800' }}>{streak}</Text></View>}
        <Pressable onPress={() => router.push('/(tabs)/profile')}><Avatar name={user?.face ?? user?.name ?? ''} size={46} /></Pressable>
      </Appear>

      <Appear i={1}>
        <Surface style={{ padding: 20, gap: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ ...caps, color: t.mute }}>THIS WEEK</Text>{prog && <Text style={{ color: t.mute, fontSize: 12 }}>Level {prog.level} · {act ? act.weekXp : 0} XP</Text>}</View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <CountUp to={totalMin} style={{ color: t.ink, fontSize: 58, fontWeight: '600', lineHeight: 64 }} /><Text style={{ color: t.mute, fontSize: 16 }}>min spoken</Text></View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 86 }}>
            {(act?.week ?? Array.from({ length: 7 }, (_, i) => ({ day: String(i), minutes: 0 }))).map((d, i) => (
              <View key={d.day} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 7 }}>
                <Col h={Math.max(6, (d.minutes / maxMin) * 60)} color={i === 6 ? t.brand : t.soft} delay={i * 60} />
                <Text style={{ color: i === 6 ? t.ink : t.mute, fontSize: 11, fontWeight: i === 6 ? '800' : '600' }}>{act ? new Date(d.day + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'narrow' }) : ' '}</Text></View>))}
          </View>
        </Surface>
      </Appear>

      <Appear i={2} style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 22 }}>
          {MOODS.map((m) => { const on = mood === m.key; return (
            <Pressable key={m.key} onPress={() => setMood(m.key)} style={{ gap: 7 }}>
              <Text style={{ color: on ? t.ink : t.mute, fontWeight: '700', fontSize: 15 }}>{m.key}</Text><View style={{ height: 2.5, borderRadius: 2, backgroundColor: on ? t.brand : 'transparent' }} /></Pressable>); })}
        </View>
        <Pressable onPress={() => router.push('/call')} style={{ backgroundColor: t.brand, borderRadius: 24, paddingVertical: 20, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ gap: 3 }}><Text style={{ color: '#fff', fontWeight: '800', fontSize: 20 }}>Talk to someone</Text><Text style={{ color: '#ffffffcc', fontSize: 13 }}>{online.toLocaleString()} online now</Text></View>
          <AvatarStack names={faces} size={38} ring={t.brand} /></Pressable>
      </Appear>

      <Appear i={3}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 22 }} style={{ marginHorizontal: -22 }} contentInset={{ left: 22 }}>
          <View style={{ width: 10 }} />
          {tiles.map((x) => (
            <Pressable key={x.title} onPress={() => router.push(x.to)} style={{ width: 148 }}>
              <Surface style={{ padding: 16, gap: 22 }}><Feather name={x.icon} size={20} color={t.brand} /><View><Text style={{ color: t.ink, fontWeight: '700', fontSize: 17 }}>{x.title}</Text><Text style={{ color: t.mute, fontSize: 13, marginTop: 2 }}>{x.sub}</Text></View></Surface></Pressable>))}
        </ScrollView>
      </Appear>

      {friends.length > 0 && (
        <Appear i={4} style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ ...caps, color: t.mute }}>FRIENDS</Text><Pressable onPress={() => router.push('/friends')}><Text style={{ color: t.brand, fontWeight: '700', fontSize: 13 }}>See all</Text></Pressable></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 18 }}>
            {friends.slice(0, 10).map((f) => (
              <Pressable key={f.id} onPress={() => router.push(f.online ? { pathname: '/call', params: { friend: String(f.id) } } : '/friends')} style={{ alignItems: 'center', gap: 7, opacity: f.online ? 1 : 0.5 }}>
                <View><Avatar name={f.face ?? f.name} size={60} /><View style={{ position: 'absolute', right: 0, bottom: 0, width: 16, height: 16, borderRadius: 8, backgroundColor: f.online ? t.ok : t.mute, borderWidth: 3, borderColor: t.bg }} /></View>
                <Text style={{ color: t.ink, fontSize: 12, fontWeight: '600' }}>{f.name.length > 8 ? f.name.slice(0, 7) + '…' : f.name}</Text></Pressable>))}
          </ScrollView>
        </Appear>)}

      <Appear i={5} style={{ gap: 12 }}>
        <Text style={{ ...caps, color: t.mute }}>TODAY</Text>
        {prog === null ? <Surface style={{ padding: 18, gap: 14 }}><Skeleton h={16} w="60%" /><Skeleton h={16} w="75%" /><Skeleton h={16} w="50%" /></Surface> : (<>
          {todayRows.length > 0 && <Surface>{todayRows}</Surface>}
          <Surface style={{ padding: 18, gap: 15 }}>
            {prog.missions.map((m: any) => (
              <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: m.done ? t.ok : 'transparent', borderWidth: m.done ? 0 : 1.5, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>{m.done && <Feather name="check" size={14} color="#0c0c0f" />}</View>
                <Text style={{ flex: 1, color: m.done ? t.mute : t.ink, textDecorationLine: m.done ? 'line-through' : 'none' }}>{m.title}</Text>
                <Text style={{ color: t.mute, fontSize: 13 }}>{m.progress}/{m.goal}</Text></View>))}
          </Surface></>)}
      </Appear>

      <Appear i={6} style={{ gap: 12 }}>
        <Text style={{ ...caps, color: t.mute }}>RECENT CALLS</Text>
        <Surface>
          {act === null ? <View style={{ padding: 18, gap: 12 }}><Skeleton h={16} /><Skeleton h={16} w="80%" /></View>
            : act.items.length === 0 ? <Text style={{ color: t.mute, padding: 18, lineHeight: 21 }}>Your first call will show up here, with the XP it earned.</Text>
            : act.items.slice(0, 6).map((c, i) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: t.line }}>
                <Avatar name={c.face ?? c.peer} size={44} />
                <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontWeight: '700' }}>{c.peer}</Text><Text style={{ color: t.mute, fontSize: 12, marginTop: 1 }}>{when(c.day)} · {Math.max(1, Math.round(c.seconds / 60))} min{c.score ? ` · clarity ${c.score}` : ''}</Text></View>
                <Text style={{ color: t.ok, fontWeight: '800' }}>+{c.xp} XP</Text></View>))}
        </Surface>
      </Appear>
    </ScrollView>);
}
