import { useState } from 'react';
import { View, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { api } from '../src/api';
import { useStore } from '../src/store';
import { useTheme } from '../src/theme';
import { Text, Pressable, Appear } from '../src/ui';

export default function Forgot() {
  const t = useTheme(); const setSession = useStore((s) => s.setSession);
  const [step, setStep] = useState<1 | 2>(1); const [email, setEmail] = useState(''); const [code, setCode] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setErr(''); setBusy(true); try { await fn(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  const send = () => run(async () => { await api('/password/forgot', 'POST', { email }); setStep(2); });
  const reset = () => run(async () => { const r = await api('/password/reset', 'POST', { email, code: code.trim(), password: pw }); setSession(r.token, r.user); });
  const field = (v: string, set: (s: string) => void, ph: string, extra: object = {}) => (
    <TextInput value={v} onChangeText={set} placeholder={ph} placeholderTextColor={t.mute} autoCapitalize="none" {...extra}
      style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 16, padding: 16, color: t.ink, fontSize: 16 }} />);
  const btn = (label: string, on: () => void, off: boolean) => (
    <Pressable onPress={on} disabled={busy || off} style={{ backgroundColor: t.ink, opacity: off ? 0.4 : 1, padding: 18, borderRadius: 18, alignItems: 'center', marginTop: 6 }}>
      {busy ? <ActivityIndicator color={t.bg} /> : <Text style={{ color: t.bg, fontWeight: '700', fontSize: 16 }}>{label}</Text>}</Pressable>);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: 64, gap: 14 }} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()} hitSlop={12}><Feather name="arrow-left" size={24} color={t.ink} /></Pressable>
      <Appear i={0}><Text style={{ color: t.ink, fontSize: 32, fontWeight: '600' }}>{step === 1 ? 'Forgot your password?' : 'Check your email'}</Text>
        <Text style={{ color: t.mute, marginTop: 6, lineHeight: 21 }}>{step === 1 ? 'Enter the email you signed up with and we’ll send you a 6-digit code.' : `If ${email.trim()} has an account, a code is on its way. It works for 15 minutes.`}</Text></Appear>
      {step === 1 ? (<>
        {field(email, setEmail, 'Email', { keyboardType: 'email-address' })}
        {!!err && <Text style={{ color: t.bad, fontWeight: '600' }}>{err}</Text>}
        {btn('Send code', send, !/^\S+@\S+\.\S+$/.test(email.trim()))}</>
      ) : (<>
        {field(code, setCode, '6-digit code', { keyboardType: 'number-pad', maxLength: 6 })}
        {field(pw, setPw, 'New password (6+ characters)', { secureTextEntry: true })}
        {!!err && <Text style={{ color: t.bad, fontWeight: '600' }}>{err}</Text>}
        {btn('Set new password', reset, code.trim().length !== 6 || pw.length < 6)}
        <Pressable onPress={() => { setStep(1); setCode(''); setErr(''); }} style={{ padding: 12, alignItems: 'center' }}><Text style={{ color: t.brand, fontWeight: '600' }}>Send a new code</Text></Pressable></>)}
    </ScrollView>);
}
