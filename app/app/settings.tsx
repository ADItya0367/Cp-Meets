import { useEffect, useState } from 'react';
import { View, ScrollView, TextInput, Linking } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { api } from '../src/api';
import { SERVER_URL } from '../src/config';
import { useStore } from '../src/store';
import { useTheme, LEVELS, GOALS, LANGS, LANG_NAMES, cardShadow } from '../src/theme';
import { Avatar } from '../src/avatar';
import { Text, Pressable, Appear } from '../src/ui';

export default function Settings() {
  const t = useTheme(); const { user, token, setSession } = useStore();
  const [name, setName] = useState(user?.name ?? ''); const [level, setLevel] = useState(user?.level ?? 'Intermediate'); const [goals, setGoals] = useState<string[]>(user?.goals ?? []);
  const first = (user?.name ?? 'me').split(' ')[0].replace(/[^A-Za-z0-9]/g, '') || 'me';
  const roll = () => Array.from({ length: 11 }, () => `${first}-${Math.random().toString(36).slice(2, 6)}`);
  const [face, setFace] = useState(user?.face ?? user?.name ?? ''); const [cands, setCands] = useState<string[]>(() => [user?.face ?? user?.name ?? '', ...roll()]); const [lang, setLang] = useState(user?.lang ?? 'English');
  const [pNote, setPNote] = useState(''); const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [wNote, setWNote] = useState(''); const [contact, setContact] = useState<string | null>(null);
  useEffect(() => { api('/config').then((r) => setContact(r.contactEmail)).catch(() => {}); }, []);
  const saveProfile = async () => { setPNote(''); try { const r = await api('/me', 'PATCH', { name, level, goals, face: face === user?.name ? '' : face, lang }); setSession(token!, r.user); setPNote('Saved'); } catch (e: any) { setPNote(e.message); } };
  const savePw = async () => { setWNote(''); try { const r = await api('/password/change', 'POST', { current: cur, password: nw }); setSession(r.token, r.user); setCur(''); setNw(''); setWNote('Password changed. Other devices were signed out.'); } catch (e: any) { setWNote(e.message); } };
  const card = { backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 24, padding: 18, gap: 12, ...cardShadow } as const;
  const input = (v: string, set: (s: string) => void, ph: string, extra: object = {}) => (
    <TextInput value={v} onChangeText={set} placeholder={ph} placeholderTextColor={t.mute} autoCapitalize="none" {...extra} style={{ backgroundColor: t.bg, borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 14, color: t.ink, fontSize: 16 }} />);
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable key={label} onPress={press} style={{ paddingVertical: 9, paddingHorizontal: 16, borderRadius: 99, backgroundColor: on ? t.ink : t.bg, borderWidth: 1, borderColor: on ? t.ink : t.line }}><Text style={{ color: on ? t.bg : t.ink, fontWeight: '600' }}>{label}</Text></Pressable>);
  const row = (icon: any, label: string, on: () => void) => (
    <Pressable onPress={on} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}><Feather name={icon} size={20} color={t.brand} /><Text style={{ flex: 1, color: t.ink, fontWeight: '600' }}>{label}</Text><Feather name="chevron-right" size={18} color={t.mute} /></Pressable>);
  const btn = (label: string, on: () => void) => <Pressable onPress={on} style={{ backgroundColor: t.ink, padding: 15, borderRadius: 14, alignItems: 'center' }}><Text style={{ color: t.bg, fontWeight: '700' }}>{label}</Text></Pressable>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64, paddingBottom: 48, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="arrow-left" size={24} color={t.ink} /></Pressable>
      <Text style={{ color: t.ink, fontSize: 32, fontWeight: '600' }}>Settings</Text>
      <Appear i={0} style={card}>
        <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>Your profile</Text>
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 4 }}>
          <Avatar name={face} size={96} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
            {cands.map((c) => (<Pressable key={c} onPress={() => setFace(c)} style={{ padding: 3, borderRadius: 32, borderWidth: 2, borderColor: face === c ? t.brand : 'transparent' }}><Avatar name={c} size={52} /></Pressable>))}</View>
          <Pressable onPress={() => setCands([face, ...roll()])} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 99, borderWidth: 1, borderColor: t.line }}><Feather name="shuffle" size={14} color={t.ink} /><Text style={{ color: t.ink, fontWeight: '600' }}>Show more faces</Text></Pressable>
        </View>
        {input(name, setName, 'Your name', { autoCapitalize: 'words' })}
        <Text style={{ color: t.mute, fontSize: 13 }}>English level (used to match you)</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{LEVELS.map((l) => chip(l, level === l, () => setLevel(l)))}</View>
        <Text style={{ color: t.mute, fontSize: 13 }}>Preparing for</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{GOALS.map((g) => chip(g, goals.includes(g), () => setGoals(goals.includes(g) ? goals.filter((x) => x !== g) : [...goals, g])))}</View>
        <Text style={{ color: t.mute, fontSize: 13 }}>Explain corrections in my language</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{LANGS.map((l) => chip(LANG_NAMES[l], lang === l, () => setLang(l)))}</View>
        {!!pNote && <Text style={{ color: pNote === 'Saved' ? t.ok : t.bad, fontWeight: '600' }}>{pNote}</Text>}
        {btn('Save profile', saveProfile)}
      </Appear>
      <Appear i={1} style={card}>
        <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>Change password</Text>
        {input(cur, setCur, 'Current password', { secureTextEntry: true })}{input(nw, setNw, 'New password (6+ characters)', { secureTextEntry: true })}
        {!!wNote && <Text style={{ color: wNote.startsWith('Password changed') ? t.ok : t.bad, fontWeight: '600' }}>{wNote}</Text>}
        {btn('Change password', savePw)}
      </Appear>
      <Appear i={2} style={card}>
        <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>Help and about</Text>
        {contact ? row('mail', 'Contact support', () => Linking.openURL(`mailto:${contact}?subject=Cp%20Talks%20support`)) : <Text style={{ color: t.mute }}>Support email isn’t set up yet.</Text>}
        {row('shield', 'Privacy policy', () => Linking.openURL(SERVER_URL + '/privacy'))}
        {row('file-text', 'Terms of use', () => Linking.openURL(SERVER_URL + '/terms'))}
        <Text style={{ color: t.mute, fontSize: 13, marginTop: 4 }}>Cp Talks · version {Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </Appear>
    </ScrollView>);
}
