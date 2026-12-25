import { useCallback, useState } from 'react';
import { Avatar } from '../../src/avatar';
import { View, ScrollView, TextInput, Linking } from 'react-native';
import { Text, Pressable } from '../../src/ui';
import { SERVER_URL } from '../../src/config';
import { ensurePermission, syncReminder, cancelReminders } from '../../src/reminders';
import { router, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { api } from '../../src/api';
import { useStore } from '../../src/store';
import { useTheme } from '../../src/theme';

export default function Profile() {
  const t = useTheme(); const { user, logout, reminderHour, setReminderHour, themeMode, setThemeMode } = useStore(); const [remNote, setRemNote] = useState('');
  const signOut = () => { cancelReminders(); logout(); };
  const pickReminder = async (h: number | null) => {
    if (h === null) { setReminderHour(null); await syncReminder(null, false, 0); setRemNote(''); return; }
    if (!(await ensurePermission())) { setRemNote('Allow notifications for Cp Talks in your phone settings to get reminders.'); return; }
    setReminderHour(h); setRemNote(''); await syncReminder(h, false, s.streak);
  };
  const [s, setS] = useState<any>({ calls: 0, seconds: 0, streak: 0, words: 0, best: null });
  const [del, setDel] = useState(false); const [pw, setPw] = useState(''); const [delErr, setDelErr] = useState('');
  const confirmDelete = () => api('/account/delete', 'POST', { password: pw }).then(() => signOut()).catch((e) => setDelErr(e.message));
  const [badges, setBadges] = useState<any[]>([]); const [blocks, setBlocks] = useState<any[]>([]);
  useFocusEffect(useCallback(() => {
    api('/me').then((r) => setS(r.stats)).catch(() => {}); api('/progress').then((r) => setBadges(r.badges)).catch(() => {}); api('/blocks').then((r) => setBlocks(r.blocks)).catch(() => {});
  }, []));
  const unblock = (id: number) => api('/block/' + id, 'DELETE').then(() => setBlocks((b) => b.filter((x) => x.id !== id))).catch(() => {});
  const stat = (v: string | number, l: string) => (
    <View style={{ flex: 1, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 20, padding: 16 }}>
      <Text style={{ color: t.ink, fontSize: 24, fontWeight: '700' }}>{v}</Text><Text style={{ color: t.mute, fontSize: 13 }}>{l}</Text></View>);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 20, paddingTop: 64, paddingBottom: 48, gap: 16 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={user?.face ?? user?.name ?? ''} size={68} />
        <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontSize: 26, fontWeight: '700' }}>{user?.name}</Text>
          <Text style={{ color: t.mute }}>{user?.level}{user?.goals.length ? ' · ' + user.goals.join(', ') : ''}</Text></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>{stat(s.calls, 'Calls')}{stat(Math.round(s.seconds / 60) + 'm', 'Spoken')}{stat(s.streak, 'Streak')}{stat(s.best ?? '–', 'Best')}</View>
      <View style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 20, padding: 16, gap: 12 }}>
        <Text style={{ color: t.ink, fontWeight: '700' }}>Appearance</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {([['dark', 'Dark'], ['light', 'Light'], ['system', 'System']] as const).map(([k, label]) => (
            <Pressable key={k} onPress={() => setThemeMode(k)} style={{ paddingVertical: 9, paddingHorizontal: 18, borderRadius: 99, backgroundColor: themeMode === k ? t.brand : t.bg, borderWidth: 1, borderColor: themeMode === k ? t.brand : t.line }}>
              <Text style={{ color: themeMode === k ? '#fff' : t.ink, fontWeight: '600' }}>{label}</Text></Pressable>))}
        </View>
      </View>
      {s.style?.label && (
        <Pressable onPress={() => router.push('/fingerprint')} style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 20, padding: 16, gap: 2 }}>
          <Text style={{ color: t.mute, fontSize: 13 }}>Speaking style</Text>
          <Text style={{ color: t.ink, fontWeight: '700', fontSize: 18 }}>{s.style.label} · {s.style.avg}% of the talking</Text>
          <Text style={{ color: t.mute, fontSize: 13 }}>We pair you with people who talk about as much as you. Tap for your fluency fingerprint.</Text></Pressable>)}
      <View style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 20, padding: 16, gap: 12 }}>
        <View><Text style={{ color: t.ink, fontWeight: '700' }}>Daily reminder</Text><Text style={{ color: t.mute, fontSize: 13 }}>Skipped on days you’ve already practised.</Text></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([[null, 'Off'], [8, '8 AM'], [12, '12 PM'], [18, '6 PM'], [21, '9 PM']] as [number | null, string][]).map(([h, label]) => (
            <Pressable key={label} onPress={() => pickReminder(h)} style={{ paddingVertical: 9, paddingHorizontal: 16, borderRadius: 99, backgroundColor: reminderHour === h ? t.ink : t.bg, borderWidth: 1, borderColor: reminderHour === h ? t.ink : t.line }}>
              <Text style={{ color: reminderHour === h ? t.bg : t.ink, fontWeight: '600' }}>{label}</Text></Pressable>))}
        </View>
        {!!remNote && <Text style={{ color: t.bad, fontSize: 13 }}>{remNote}</Text>}
      </View>
      <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>Badges</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {badges.map((b) => (<View key={b.id} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, backgroundColor: b.earned ? t.ink : t.card, borderWidth: 1, borderColor: b.earned ? t.ink : t.line, opacity: b.earned ? 1 : 0.55 }}>
          <Text style={{ color: b.earned ? t.bg : t.mute, fontWeight: '600', fontSize: 13 }}>{b.name}</Text></View>))}
      </View>
      {blocks.length > 0 && (<View style={{ gap: 8 }}>
        <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>Blocked people</Text>
        {blocks.map((b) => (<View key={b.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 16, padding: 14 }}>
          <Text style={{ color: t.ink }}>{b.name}</Text><Pressable onPress={() => unblock(b.id)} hitSlop={8}><Text style={{ color: t.brand, fontWeight: '700' }}>Unblock</Text></Pressable></View>))}
      </View>)}
      <Pressable onPress={() => router.push('/settings')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 20, padding: 16 }}>
        <Feather name="settings" size={20} color={t.brand} /><Text style={{ flex: 1, color: t.ink, fontWeight: '700' }}>Settings</Text><Text style={{ color: t.mute, fontSize: 13 }}>Profile, password, help</Text><Feather name="chevron-right" size={18} color={t.mute} /></Pressable>
      <Pressable onPress={signOut} style={{ borderWidth: 1, borderColor: t.line, padding: 16, borderRadius: 16, alignItems: 'center', marginTop: 8 }}>
        <Text style={{ color: t.ink, fontWeight: '700' }}>Log out</Text></Pressable>
      <Pressable onPress={() => Linking.openURL(SERVER_URL + '/privacy')}><Text style={{ color: t.mute, textAlign: 'center' }}>Privacy policy</Text></Pressable>
      {!del ? (
        <Pressable onPress={() => setDel(true)}><Text style={{ color: t.bad, textAlign: 'center', fontWeight: '600' }}>Delete account</Text></Pressable>
      ) : (
        <View style={{ gap: 10, backgroundColor: t.card, borderWidth: 1, borderColor: t.bad, borderRadius: 20, padding: 16 }}>
          <Text style={{ color: t.ink, fontWeight: '700' }}>Delete your account?</Text>
          <Text style={{ color: t.mute }}>This permanently removes your profile, calls, saved words, scores and friends. It can’t be undone.</Text>
          <TextInput value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" placeholder="Confirm your password" placeholderTextColor={t.mute}
            style={{ backgroundColor: t.bg, borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 14, color: t.ink, fontSize: 16 }} />
          {!!delErr && <Text style={{ color: t.bad }}>{delErr}</Text>}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => { setDel(false); setPw(''); setDelErr(''); }} style={{ flex: 1, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: t.line, alignItems: 'center' }}><Text style={{ color: t.ink, fontWeight: '700' }}>Cancel</Text></Pressable>
            <Pressable onPress={confirmDelete} style={{ flex: 1, padding: 14, borderRadius: 14, backgroundColor: t.bad, alignItems: 'center' }}><Text style={{ color: '#fff', fontWeight: '700' }}>Delete forever</Text></Pressable>
          </View>
        </View>)}
    </ScrollView>);
}
