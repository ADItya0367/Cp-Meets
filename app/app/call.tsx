import React, { useEffect, useRef, useState } from 'react';
import { Avatar } from '../src/avatar';
import { View, ScrollView } from 'react-native';
import { Pressable, Rings, Text, Wave } from '../src/ui';
import { Radar } from '../src/radar';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { mediaDevices, RTCPeerConnection, RTCSessionDescription, RTCIceCandidate } from 'react-native-webrtc';
import InCallManager from 'react-native-incall-manager';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { socket } from '../src/socket';
import { api } from '../src/api';
import { getIce } from '../src/ice';
import { lastCall } from '../src/lastCall';
import * as Haptics from 'expo-haptics';
import { useStore } from '../src/store';
import { coach, wc, clarityScore, fillerCount, Moment } from '../src/coach';

type Phase = 'search' | 'live' | 'ended';
type Line = { who: 'me' | 'peer'; text: string; final: boolean };

export default function Call() {
  const mood = useStore((s) => s.mood);
  const { friend, accept } = useLocalSearchParams<{ friend?: string; accept?: string }>(); const [notice, setNotice] = useState('');
  const [phase, setPhase] = useState<Phase>('search');
  const [peer, setPeer] = useState<{ name: string; face?: string; level: string } | null>(null);
  const [secs, setSecs] = useState(0); const [muted, setMuted] = useState(false);
  const [tip, setTip] = useState(''); const [bal, setBal] = useState({ you: 0, peer: 0 });
  const moments = useRef<Moment[]>([]), issues = useRef(0), youW = useRef(0), peerW = useRef(0), spoke = useRef(0), savedN = useRef(0), tipT = useRef<any>(null), fillers = useRef(0), vocab = useRef(new Set<string>());
  const [reporting, setReporting] = useState(false); const [reportMsg, setReportMsg] = useState(''); const peerUid = useRef(0), peerFace = useRef('');
  const [speaking, setSpeaking] = useState<'me' | 'peer' | null>(null); const spT = useRef<any>(null);
  const markSpeaking = (w: 'me' | 'peer') => { setSpeaking(w); clearTimeout(spT.current); spT.current = setTimeout(() => setSpeaking(null), 1400); };
  const [quest, setQuest] = useState<{ id: number; word: string }[]>([]); const [usedQ, setUsedQ] = useState<string[]>([]);
  const usedRef = useRef<string[]>([]), questN = useRef(0), peerFinalAt = useRef(0), reacts = useRef<number[]>([]);
  useEffect(() => { lastCall.utterances = []; api('/quest').then((r) => { setQuest(r.words); questN.current = r.words.length; }).catch(() => {}); }, []);
  const [onlineN, setOnlineN] = useState(0); const [onlineFriends, setOnlineFriends] = useState<{ id: number; name: string; face?: string }[]>([]);
  useEffect(() => {
    const f = (n: number) => setOnlineN(n); socket.on('online', f);
    api('/friends').then((r) => setOnlineFriends(r.friends.filter((x: any) => x.online))).catch(() => {});
    return () => { socket.off('online', f); };
  }, []);
  const [lines, setLines] = useState<Line[]>([]); const [saved, setSaved] = useState<Record<string, boolean>>({}); const [note, setNote] = useState('');
  const pc = useRef<any>(null), local = useRef<any>(null), chain = useRef<Promise<void>>(Promise.resolve());
  const inbox = useRef<any[]>([]), peerId = useRef(''), peerName = useRef(''), secsRef = useRef(0), counted = useRef(false);
  const liveRef = useRef(false), mutedRef = useRef(false), scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const upsert = (who: Line['who'], text: string, final: boolean) => setLines((prev) => {
    const last = prev[prev.length - 1];
    const next = last && last.who === who && !last.final ? [...prev.slice(0, -1), { who, text, final }] : [...prev, { who, text, final }];
    return next.slice(-8);
  });

  const mine = (text: string) => {
    youW.current += wc(text); spoke.current++; lastCall.utterances.push(text); fillers.current += fillerCount(text);
    text.toLowerCase().split(/\s+/).forEach((w) => { const k = w.replace(/[^a-z'’-]/g, ''); if (k) vocab.current.add(k); });
    setBal({ you: youW.current, peer: peerW.current });
    const toks = text.toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z'’-]/g, ''));
    quest.forEach((q) => {
      if (!usedRef.current.includes(q.word) && toks.some((k) => k === q.word || (k.startsWith(q.word) && k.length <= q.word.length + 3))) {
        usedRef.current = [...usedRef.current, q.word]; setUsedQ(usedRef.current); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    });
    const r = coach(text, secsRef.current);
    if (r.moment) { moments.current.push(r.moment); issues.current++; }
    if (r.tip) { setTip(r.tip); clearTimeout(tipT.current); tipT.current = setTimeout(() => setTip(''), 7000); }
  };
  const goReplay = () => router.replace({ pathname: '/replay', params: {
    secs: String(secsRef.current), spoke: String(spoke.current), issues: String(issues.current), saved: String(savedN.current), peer: peerName.current,
    score: String(clarityScore(spoke.current, issues.current, youW.current) ?? ''), peerUid: String(peerUid.current), quest: String(usedRef.current.length), questTotal: String(questN.current), moments: JSON.stringify(moments.current.slice(0, 3)) } });

  const startRec = async () => {
    try {
      const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync(); if (!p.granted) return;
      ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true, continuous: true });
    } catch {}
  };
  useSpeechRecognitionEvent('result', (e) => {
    const text = e.results?.[0]?.transcript; if (!text) return;
    if (peerFinalAt.current) { const d = Date.now() - peerFinalAt.current; if (d > 150 && d < 20000) reacts.current.push(d); peerFinalAt.current = 0; } // how fast I started answering
    upsert('me', text, e.isFinal); markSpeaking('me'); socket.emit('caption', { to: peerId.current, text, final: e.isFinal });
    if (e.isFinal) mine(text);
  });
  useSpeechRecognitionEvent('end', () => { if (liveRef.current && !mutedRef.current) startRec(); });

  const medianReact = () => { const r = [...reacts.current].sort((a, b) => a - b); return r.length >= 2 ? r[Math.floor(r.length / 2)] : undefined; };
  const finish = () => {
    liveRef.current = false;
    try { ExpoSpeechRecognitionModule.stop(); } catch {}
    if (!counted.current && secsRef.current > 5) { counted.current = true; api('/calls', 'POST', { peer: peerName.current, peerFace: peerFace.current, seconds: secsRef.current, score: clarityScore(spoke.current, issues.current, youW.current),
      metrics: { words: youW.current, fillers: fillers.current, sentences: spoke.current, uniq: vocab.current.size, react: medianReact(), share: youW.current > 0 && peerW.current > 0 ? Math.round((youW.current / (youW.current + peerW.current)) * 100) : undefined },
      moments: moments.current, used: usedRef.current }).catch(() => {}); }
    pc.current?.close(); pc.current = null;
    local.current?.getTracks().forEach((x: any) => x.stop()); local.current = null;
    InCallManager.stop();
  };

  useEffect(() => {
    const handle = async (data: any) => {
      const c = pc.current; if (!c) { inbox.current.push(data); return; }
      if (data.sdp) {
        await c.setRemoteDescription(new RTCSessionDescription(data.sdp));
        if (data.sdp.type === 'offer') { const ans = await c.createAnswer(); await c.setLocalDescription(ans); socket.emit('signal', { to: peerId.current, data: { sdp: ans } }); }
      } else if (data.candidate) await c.addIceCandidate(new RTCIceCandidate(data.candidate));
    };
    const enqueue = (data: any) => { chain.current = chain.current.then(() => handle(data)).catch(() => {}); };
    const onSignal = ({ data }: any) => enqueue(data);
    const onMatched = async (m: any) => {
      peerId.current = m.peerId; peerName.current = m.peer.name; peerUid.current = m.peer.userId; peerFace.current = m.peer.face ?? m.peer.name; setPeer(m.peer);
      local.current = await mediaDevices.getUserMedia({ audio: true });
      const c: any = new RTCPeerConnection(await getIce());
      pc.current = c;
      local.current.getTracks().forEach((x: any) => c.addTrack(x, local.current));
      c.onicecandidate = (e: any) => e.candidate && socket.emit('signal', { to: m.peerId, data: { candidate: e.candidate } });
      c.oniceconnectionstatechange = () => { if (['connected', 'completed'].includes(c.iceConnectionState)) setPhase('live'); };
      InCallManager.start({ media: 'audio' }); InCallManager.setForceSpeakerphoneOn(false);
      if (m.initiator) { const o = await c.createOffer({}); await c.setLocalDescription(o); socket.emit('signal', { to: m.peerId, data: { sdp: o } }); }
      inbox.current.splice(0).forEach(enqueue);
    };
    const onCaption = ({ text, final }: any) => { upsert('peer', text, final); markSpeaking('peer'); if (final) { peerFinalAt.current = Date.now(); peerW.current += wc(text); setBal({ you: youW.current, peer: peerW.current }); } };
    const onLeft = () => { finish(); if (secsRef.current > 5) goReplay(); else setPhase('ended'); };
    const onDeclined = () => { setNotice('They can’t talk right now.'); setPhase('ended'); };
    const onUnavailable = () => { setNotice('That call is no longer available.'); setPhase('ended'); };
    socket.on('matched', onMatched); socket.on('signal', onSignal); socket.on('caption', onCaption); socket.on('peer-left', onLeft); socket.on('invite:declined', onDeclined); socket.on('invite:unavailable', onUnavailable);
    if (friend) socket.emit('invite', { userId: +friend }); else if (accept) socket.emit('invite:accept', { userId: +accept }); else socket.emit('find', { mood });
    return () => { socket.emit('invite:cancel'); socket.emit('leave'); socket.off('invite:declined', onDeclined); socket.off('invite:unavailable', onUnavailable); socket.off('matched', onMatched); socket.off('signal', onSignal); socket.off('caption', onCaption); socket.off('peer-left', onLeft); finish(); };
  }, []);

  useEffect(() => {
    liveRef.current = phase === 'live';
    if (phase !== 'live') return;
    startRec();
    const i = setInterval(() => setSecs((s) => { secsRef.current = s + 1; return s + 1; }), 1000);
    return () => clearInterval(i);
  }, [phase]);

  const [speaker, setSpeaker] = useState(false);
  const toggleSpeaker = () => { const n = !speaker; InCallManager.setForceSpeakerphoneOn(n); setSpeaker(n); };
  const toggleMute = () => {
    const m = !muted; mutedRef.current = m; setMuted(m);
    local.current?.getAudioTracks().forEach((x: any) => (x.enabled = !m));
    if (m) { try { ExpoSpeechRecognitionModule.stop(); } catch {} } else startRec();
  };
  const save = async (raw: string, ctx: string) => {
    const word = raw.toLowerCase().replace(/[^a-z'’-]/g, ''); if (word.length < 2 || saved[word]) return;
    setSaved((s) => ({ ...s, [word]: true })); savedN.current++;
    try { await api('/words', 'POST', { word, context: ctx }); setNote(`Saved “${word}”`); } catch { setNote('Could not save that word'); }
    setTimeout(() => setNote(''), 1600);
  };

  const total = bal.you + bal.peer, yp = total ? Math.round((bal.you / total) * 100) : 50;
  const sendReport = async (reason: string) => {
    try { await api('/report', 'POST', { userId: peerUid.current, reason, block: true, context: lines.slice(-3).map((l) => l.text).join(' | ') }); }
    catch (e: any) { setReportMsg(e.message); return; }
    setReporting(false); finish(); router.back();
  };
  const mmss = `${String((secs / 60) | 0).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  const btn = (bg: string, color: string, label: string, on: () => void) => (
    <Pressable onPress={on} style={{ backgroundColor: bg, paddingVertical: 16, paddingHorizontal: 28, borderRadius: 99 }}><Text style={{ color, fontWeight: '700' }}>{label}</Text></Pressable>);

  return (
    <View style={{ flex: 1, backgroundColor: '#0c0c0f', padding: 20, paddingTop: 64 }}>
      {phase === 'search' || (phase === 'ended' && !peer) ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          {phase === 'search' && <View style={{ marginBottom: 18 }}><Radar online={onlineN} friends={onlineFriends} /></View>}
          <Text style={{ color: '#f2efe9', fontSize: 22, fontWeight: '700', textAlign: 'center' }}>{phase === 'ended' ? notice : friend ? 'Calling…' : accept ? 'Connecting…' : 'Finding your match…'}</Text>
          {phase === 'search' && <Text style={{ color: '#8c8a94' }}>{friend ? 'Waiting for them to answer' : accept ? 'Setting up your call' : `Matching for a ${mood.toLowerCase()} chat`}</Text>}</View>
      ) : (<>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48 }}>
            {speaking === 'peer' && <Rings size={48} color="#c9803a" count={2} />}
            <Avatar name={peer?.face ?? peer?.name ?? ''} size={48} /></View>
          <View style={{ flex: 1 }}><Text style={{ color: '#f2efe9', fontSize: 18, fontWeight: '700' }}>{peer?.name}</Text><Text style={{ color: '#8c8a94' }}>{peer?.level}</Text></View>
          <Text style={{ color: '#ff8f73', fontSize: 18 }}>{phase === 'live' ? mmss : 'Ended'}</Text>
          <Pressable onPress={() => setReporting(true)} hitSlop={12} accessibilityLabel="Report"><Feather name="flag" size={18} color="#8c8a94" /></Pressable>
        </View>
        {phase === 'live' && quest.length > 0 && (
          <View style={{ marginTop: 14 }}>
            <Text style={{ color: '#8c8a94', fontSize: 12, marginBottom: 6 }}>Word Quest · use these in your conversation (+5 XP each)</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{quest.map((q) => { const used = usedQ.includes(q.word); return (
              <View key={q.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, backgroundColor: used ? '#ff8f73' : '#1d1d24' }}>
                {used && <Feather name="check" size={14} color="#0c0c0f" />}<Text style={{ color: used ? '#0c0c0f' : '#f2efe9', fontWeight: '700' }}>{q.word}</Text></View>); })}</View>
          </View>)}
        {phase === 'live' && <View style={{ marginTop: 8 }}><Wave active={speaking !== null} color={speaking === 'me' ? '#f2efe9' : '#ff8f73'} /></View>}
        <View style={{ marginTop: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ color: '#8c8a94', fontSize: 12 }}>You {yp}%</Text><Text style={{ color: '#8c8a94', fontSize: 12 }}>Talk balance</Text><Text style={{ color: '#8c8a94', fontSize: 12 }}>{peer?.name} {100 - yp}%</Text></View>
          <View style={{ height: 8, borderRadius: 8, backgroundColor: '#26262e', overflow: 'hidden' }}><View style={{ width: `${yp}%`, height: 8, backgroundColor: '#ff8f73' }} /></View>
        </View>
        <View style={{ flex: 1, backgroundColor: '#15151a', borderRadius: 22, borderWidth: 1, borderColor: '#26262e', marginTop: 20, padding: 16 }}>
          <Text style={{ color: '#8c8a94', fontSize: 12, marginBottom: 8 }}>Live captions · tap a word to save it</Text>
          <ScrollView ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
            {lines.length === 0 && <Text style={{ color: '#8c8a94' }}>{phase === 'live' ? 'Say hello. Captions appear as you talk.' : 'No captions from this call.'}</Text>}
            {lines.map((l, i) => (
              <Text key={i} style={{ color: l.who === 'me' ? '#f2efe9' : '#b9bcff', fontSize: 17, lineHeight: 26, marginBottom: 10, opacity: l.final ? 1 : 0.75 }}>
                <Text style={{ color: '#8c8a94', fontSize: 12 }}>{l.who === 'me' ? 'You  ' : peer?.name + '  '}</Text>
                {l.text.split(' ').map((w, j) => {
                  const k = w.toLowerCase().replace(/[^a-z'’-]/g, '');
                  return <Text key={j} onPress={() => save(w, l.text)} style={saved[k] ? { backgroundColor: '#2a2d63' } : undefined}>{w} </Text>;
                })}
              </Text>))}
          </ScrollView>
          {!!note && <Text style={{ color: '#4fc79a', fontWeight: '600', marginTop: 6 }}>{note}</Text>}
        </View>
      </>)}
      {!!tip && phase === 'live' && (<View style={{ backgroundColor: '#1f1a12', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#3a2d18', marginTop: 12 }}>
        <Text style={{ color: '#e0a15e' }}><Text style={{ fontWeight: '700' }}>Silent coach  </Text>{tip}</Text></View>)}
      <View style={{ flexDirection: 'row', gap: 14, marginVertical: 24, justifyContent: 'center' }}>
        {phase === 'live' && btn(speaker ? '#f2efe9' : '#1d1d24', speaker ? '#0c0c0f' : '#f2efe9', speaker ? 'Speaker on' : 'Speaker', toggleSpeaker)}
        {phase === 'live' && btn(muted ? '#f2efe9' : '#1d1d24', muted ? '#0c0c0f' : '#f2efe9', muted ? 'Unmute' : 'Mute', toggleMute)}
        {phase === 'ended' && btn('#f2efe9', '#0c0c0f', 'Next person', () => router.replace('/call'))}
        {btn(phase === 'ended' ? '#1d1d24' : '#c9454a', '#fff', phase === 'ended' ? 'Home' : phase === 'search' ? 'Cancel' : 'End', () => { const live = phase === 'live' && secsRef.current > 5; finish(); if (live) goReplay(); else router.back(); })}
      </View>
      {reporting && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#15151a', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32, gap: 10, borderWidth: 1, borderColor: '#26262e' }}>
          <Text style={{ color: '#f2efe9', fontSize: 18, fontWeight: '700' }}>Report {peer?.name}</Text>
          <Text style={{ color: '#8c8a94' }}>Choose what happened. We’ll block them for you and our team will review the report.</Text>
          {['Harassment', 'Inappropriate language', 'Spam', 'Underage', 'Other'].map((r) => (
            <Pressable key={r} onPress={() => sendReport(r)} style={{ backgroundColor: '#1d1d24', padding: 14, borderRadius: 14 }}><Text style={{ color: '#f2efe9', fontWeight: '600' }}>{r}</Text></Pressable>))}
          {!!reportMsg && <Text style={{ color: '#e0646a' }}>{reportMsg}</Text>}
          <Pressable onPress={() => setReporting(false)} style={{ padding: 12, alignItems: 'center' }}><Text style={{ color: '#8c8a94', fontWeight: '600' }}>Cancel</Text></Pressable>
        </View>)}
    </View>);
}
