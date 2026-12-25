import { useState } from 'react';
import { router } from 'expo-router';
import { View, TextInput, ScrollView, ActivityIndicator, Linking } from 'react-native';
import { Appear, Logo, Pressable, Text } from '../src/ui';
import { Feather } from '@expo/vector-icons';
import { SERVER_URL } from '../src/config';
import { api } from '../src/api';
import { useStore } from '../src/store';
import { useTheme, LEVELS, GOALS } from '../src/theme';

export default function Auth() {
  const t = useTheme(); const setSession = useStore((s) => s.setSession);
  const [signup, setSignup] = useState(true);
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [level, setLevel] = useState('Intermediate'); const [goals, setGoals] = useState<string[]>([]);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [adult, setAdult] = useState(false);

  const submit = async () => {
    if (signup && !adult) { setErr('Please confirm you are 18 or older.'); return; }
    setErr(''); setBusy(true);
    try {
      const r = await api(signup ? '/signup' : '/login', 'POST', signup ? { name, email, password, level, goals, adult: true, terms: true } : { email, password });
      setSession(r.token, r.user);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const input = (v: string, set: (s: string) => void, ph: string, extra: object = {}) => (
    <TextInput value={v} onChangeText={set} placeholder={ph} placeholderTextColor={t.mute} autoCapitalize="none" {...extra}
      style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 16, padding: 16, color: t.ink, fontSize: 16 }} />);
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable key={label} onPress={press} style={{ paddingVertical: 10, paddingHorizontal: 16, borderRadius: 99, backgroundColor: on ? t.ink : t.card, borderWidth: 1, borderColor: on ? t.ink : t.line }}>
      <Text style={{ color: on ? t.bg : t.ink, fontWeight: '600' }}>{label}</Text></Pressable>);
  const h = (s: string) => <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16, marginTop: 10 }}>{s}</Text>;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 72, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Appear i={0}><View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}><Logo size={46} /></View></Appear>
      <Text style={{ color: t.ink, fontSize: 34, fontWeight: '600', letterSpacing: -0.5 }}>{signup ? 'Create your account' : 'Welcome back'}</Text>
      <Text style={{ color: t.mute, marginBottom: 8 }}>{signup ? 'So we can match you with the right people.' : 'Log in to keep talking.'}</Text>
      {signup && input(name, setName, 'Your name', { autoCapitalize: 'words' })}
      {input(email, setEmail, 'Email', { keyboardType: 'email-address' })}
      {input(password, setPassword, 'Password (6+ characters)', { secureTextEntry: true })}
      {signup && (<>
        {h('Your English level')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{LEVELS.map((l) => chip(l, level === l, () => setLevel(l)))}</View>
        {h('What are you preparing for?')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {GOALS.map((g) => chip(g, goals.includes(g), () => setGoals(goals.includes(g) ? goals.filter((x) => x !== g) : [...goals, g])))}</View></>)}
      {signup && (
        <Pressable onPress={() => setAdult(!adult)} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 6 }}>
          <Feather name={adult ? 'check-square' : 'square'} size={22} color={adult ? t.brand : t.mute} />
          <Text style={{ flex: 1, color: t.ink, lineHeight: 21 }}>I am 18 or older and agree to the{' '}
            <Text style={{ color: t.brand, fontWeight: '600' }} onPress={() => Linking.openURL(SERVER_URL + '/terms')}>Terms</Text> and{' '}
            <Text style={{ color: t.brand, fontWeight: '600' }} onPress={() => Linking.openURL(SERVER_URL + '/privacy')}>Privacy Policy</Text>.</Text>
        </Pressable>)}
      {!!err && <Text style={{ color: t.bad, fontWeight: '600' }}>{err}</Text>}
      <Pressable onPress={submit} disabled={busy} style={{ marginTop: 16, backgroundColor: t.ink, padding: 18, borderRadius: 18, alignItems: 'center' }}>
        {busy ? <ActivityIndicator color={t.bg} /> : <Text style={{ color: t.bg, fontWeight: '700', fontSize: 16 }}>{signup ? 'Create account' : 'Log in'}</Text>}</Pressable>
      {!signup && <Pressable onPress={() => router.push('/forgot')} style={{ alignSelf: 'center', padding: 8 }}><Text style={{ color: t.mute, fontWeight: '600' }}>Forgot password?</Text></Pressable>}
      <Pressable onPress={() => { setSignup(!signup); setErr(''); }} style={{ padding: 12, alignItems: 'center' }}>
        <Text style={{ color: t.brand, fontWeight: '600' }}>{signup ? 'I already have an account' : 'Create a new account'}</Text></Pressable>
    </ScrollView>);
}
