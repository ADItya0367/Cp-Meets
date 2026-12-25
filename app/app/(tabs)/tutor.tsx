import { useRef, useState } from 'react';
import { View, TextInput, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Text, Pressable } from '../../src/ui';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { api } from '../../src/api';
import { useStore } from '../../src/store';
import { useTheme } from '../../src/theme';

type Msg = { role: 'user' | 'assistant'; content: string };

export default function Tutor() {
  const t = useTheme(); const user = useStore((s) => s.user);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: `Hi ${user?.name}! I’m Cody. Tell me about your day in two or three sentences, and I’ll help you polish them.` }]);
  const [input, setInput] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [listening, setListening] = useState(false); const [voice, setVoice] = useState(true);
  const list = useRef<FlatList>(null);

  useSpeechRecognitionEvent('result', (e) => { const x = e.results?.[0]?.transcript; if (x) setInput(x); });
  useSpeechRecognitionEvent('end', () => setListening(false));

  const mic = async () => {
    if (listening) { ExpoSpeechRecognitionModule.stop(); return; }
    const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync(); if (!p.granted) { setErr('Allow microphone access to speak to Cody.'); return; }
    setErr(''); setListening(true); ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true });
  };
  const send = async () => {
    const text = input.trim(); if (!text || busy) return;
    if (listening) ExpoSpeechRecognitionModule.stop();
    const next: Msg[] = [...msgs, { role: 'user', content: text }];
    setMsgs(next); setInput(''); setBusy(true); setErr('');
    try {
      const r = await api('/tutor', 'POST', { messages: next });
      setMsgs([...next, { role: 'assistant', content: r.reply }]);
      if (voice) Speech.speak(r.reply, { language: 'en-US' });
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg, paddingTop: 64 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 8 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 18 }}>C</Text></View>
        <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontSize: 18, fontWeight: '700' }}>Cody, your AI tutor</Text><Text style={{ color: t.mute, fontSize: 13 }}>Always online</Text></View>
        <Pressable onPress={() => { setVoice(!voice); Speech.stop(); }} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, backgroundColor: voice ? t.ink : t.card, borderWidth: 1, borderColor: t.line }}>
          <Text style={{ color: voice ? t.bg : t.ink, fontWeight: '600', fontSize: 13 }}>Voice {voice ? 'on' : 'off'}</Text></Pressable>
      </View>
      <FlatList ref={list} data={msgs} keyExtractor={(_, i) => String(i)} onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ padding: 20, gap: 10 }}
        renderItem={({ item }) => { const me = item.role === 'user'; return (
          <View style={{ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '84%', padding: 14, borderRadius: 18, borderBottomRightRadius: me ? 5 : 18, borderBottomLeftRadius: me ? 18 : 5, backgroundColor: me ? t.ink : t.card, borderWidth: me ? 0 : 1, borderColor: t.line }}>
            <Text style={{ color: me ? t.bg : t.ink, fontSize: 16, lineHeight: 23 }}>{item.content}</Text></View>); }}
        ListFooterComponent={busy ? <ActivityIndicator style={{ alignSelf: 'flex-start', margin: 8 }} color={t.mute} /> : undefined} />
      {!!err && <Text style={{ color: t.bad, fontWeight: '600', paddingHorizontal: 20, paddingBottom: 6 }}>{err}</Text>}
      <View style={{ flexDirection: 'row', gap: 8, padding: 12, paddingBottom: 14, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.card }}>
        <TextInput value={input} onChangeText={setInput} onSubmitEditing={send} placeholder={listening ? 'Listening…' : 'Write or say a sentence'} placeholderTextColor={t.mute} returnKeyType="send"
          style={{ flex: 1, backgroundColor: t.bg, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, color: t.ink, fontSize: 16 }} />
        <Pressable onPress={mic} style={{ width: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: listening ? t.bad : t.soft }}>
          <Text style={{ color: listening ? '#fff' : t.ink, fontWeight: '700', fontSize: 12 }}>{listening ? 'Stop' : 'Mic'}</Text></Pressable>
        <Pressable onPress={send} disabled={!input.trim() || busy} style={{ paddingHorizontal: 18, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: t.brand, opacity: input.trim() && !busy ? 1 : 0.4 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>Send</Text></Pressable>
      </View>
    </KeyboardAvoidingView>);
}
