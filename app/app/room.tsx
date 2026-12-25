import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../src/avatar';
import { View, Alert } from 'react-native';
import { Text, Pressable } from '../src/ui';
import { router, useLocalSearchParams } from 'expo-router';
import { ZoomIn } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { mediaDevices, RTCPeerConnection, RTCSessionDescription, RTCIceCandidate } from 'react-native-webrtc';
import InCallManager from 'react-native-incall-manager';
import { socket } from '../src/socket';
import { api } from '../src/api';
import { getIce } from '../src/ice';
import { useStore } from '../src/store';
import { kindOf, AVATARS } from '../src/roomThemes';
import { useTheme } from '../src/theme';

type Member = { id: string; name: string; face?: string; userId?: number };

export default function Room() {
  const { id } = useLocalSearchParams<{ id: string }>(); const user = useStore((s) => s.user);
  const [info, setInfo] = useState<{ theme: string; title: string; topic: string } | null>(null);
  const [members, setMembers] = useState<Member[]>([]); const [muted, setMuted] = useState(false); const [err, setErr] = useState(''); const [pi, setPi] = useState(0);
  const local = useRef<any>(null), pcs = useRef(new Map<string, any>()), chains = useRef(new Map<string, Promise<void>>()), ice = useRef<any>({ iceServers: [] });
  const t = useTheme(); const kind = kindOf(info?.theme);

  useEffect(() => {
    let alive = true;
    const mk = (pid: string) => {
      let c = pcs.current.get(pid); if (c) return c;
      c = new RTCPeerConnection(ice.current); pcs.current.set(pid, c);
      local.current.getTracks().forEach((x: any) => c.addTrack(x, local.current));
      c.onicecandidate = (e: any) => e.candidate && socket.emit('rsignal', { to: pid, data: { candidate: e.candidate } });
      return c;
    };
    const offer = async (pid: string) => { const c = mk(pid); const o = await c.createOffer({}); await c.setLocalDescription(o); socket.emit('rsignal', { to: pid, data: { sdp: o } }); };
    const handle = async (pid: string, data: any) => {
      const c = mk(pid);
      if (data.sdp) {
        await c.setRemoteDescription(new RTCSessionDescription(data.sdp));
        if (data.sdp.type === 'offer') { const a = await c.createAnswer(); await c.setLocalDescription(a); socket.emit('rsignal', { to: pid, data: { sdp: a } }); }
      } else if (data.candidate) await c.addIceCandidate(new RTCIceCandidate(data.candidate));
    };
    const onSig = ({ from, data }: any) => { const prev = chains.current.get(from) ?? Promise.resolve(); chains.current.set(from, prev.then(() => handle(from, data)).catch(() => {})); };
    const onJoined = (r: any) => { setInfo(r.room); setMembers([{ id: 'me', name: user?.name ?? 'You', face: user?.face }, ...r.members]); r.members.forEach((m: Member) => offer(m.id).catch(() => {})); };
    const onPeerJoined = (m: Member) => setMembers((ms) => [...ms, m]);
    const onPeerLeft = ({ id: pid }: any) => { pcs.current.get(pid)?.close(); pcs.current.delete(pid); chains.current.delete(pid); setMembers((ms) => ms.filter((m) => m.id !== pid)); };
    const onError = (e: any) => setErr(e.message);

    (async () => {
      try { local.current = await mediaDevices.getUserMedia({ audio: true }); } catch { setErr('Allow microphone access to join a room.'); return; }
      ice.current = await getIce();
      if (!alive) { local.current.getTracks().forEach((x: any) => x.stop()); return; }
      InCallManager.start({ media: 'audio' }); InCallManager.setForceSpeakerphoneOn(true);
      socket.on('room:joined', onJoined); socket.on('room:peer-joined', onPeerJoined); socket.on('room:peer-left', onPeerLeft); socket.on('room:error', onError); socket.on('rsignal', onSig);
      socket.emit('room:join', { id });
    })();
    return () => {
      alive = false; socket.emit('room:leave');
      socket.off('room:joined', onJoined); socket.off('room:peer-joined', onPeerJoined); socket.off('room:peer-left', onPeerLeft); socket.off('room:error', onError); socket.off('rsignal', onSig);
      pcs.current.forEach((c) => c.close()); pcs.current.clear();
      local.current?.getTracks().forEach((x: any) => x.stop()); local.current = null; InCallManager.stop();
    };
  }, [id]);

  const toggleMute = () => { const m = !muted; local.current?.getAudioTracks().forEach((x: any) => (x.enabled = !m)); setMuted(m); };
  const act = async (m: Member, reason?: string) => {
    try { if (reason) await api('/report', 'POST', { userId: m.userId, reason, block: true }); else await api('/block', 'POST', { userId: m.userId }); setErr(`${m.name} was ${reason ? 'reported and ' : ''}blocked.`); }
    catch (e: any) { setErr(e.message); }
  };
  const safety = (m: Member) => Alert.alert(m.name, 'Is there a problem?', [
    { text: 'Report: harassment', onPress: () => act(m, 'Harassment') },
    { text: 'Report: language', onPress: () => act(m, 'Inappropriate language') },
    { text: 'Block', onPress: () => act(m) }]);
  const slots = [0, 1, 2, 3].map((i) => members[i] ?? null);
  const seat = { width: '48%', height: 152, borderRadius: 24, alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingHorizontal: 24, paddingTop: 64, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.bsoft, alignItems: 'center', justifyContent: 'center' }}><Feather name={kind.icon} size={20} color={t.brand} /></View>
        <Text style={{ flex: 1, color: t.ink, fontSize: 22, fontWeight: '700' }}>{info?.title ?? 'Joining…'}</Text>
        <View style={{ flexDirection: 'row', gap: 5 }}>{slots.map((m, i) => <View key={i} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: m ? t.brand : t.soft }} />)}</View>
      </View>
      {!!err && <Text style={{ color: t.bad, fontWeight: '600', marginTop: 14 }}>{err}</Text>}

      <View style={{ backgroundColor: t.card, borderRadius: 24, borderWidth: 1, borderColor: t.line, padding: 22, paddingBottom: 14, marginTop: 24 }}>
        <Text style={{ color: t.ink, fontSize: 20, lineHeight: 29, fontWeight: '600' }}>{kind.prompts[pi % kind.prompts.length]}</Text>
        <Pressable onPress={() => setPi(pi + 1)} accessibilityLabel="New prompt" hitSlop={12} style={{ alignSelf: 'flex-end', marginTop: 10 }}>
          <Feather name="refresh-cw" size={18} color={t.mute} /></Pressable>
      </View>

      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'flex-start', rowGap: 16, marginTop: 24 }}>
        {slots.map((m, i) => m ? (
          <Pressable key={m.id} entering={ZoomIn.springify().damping(14)} onLongPress={() => m.id !== 'me' && safety(m)} style={[seat, { backgroundColor: t.card, borderWidth: 1, borderColor: t.line, gap: 12 }]}>
            {m.id === 'me' && muted && <View style={{ position: 'absolute', top: 14, right: 16 }}><Feather name="mic-off" size={14} color={t.mute} /></View>}
            <Avatar name={m.face ?? m.name} size={68} />
            <Text style={{ color: t.ink, fontWeight: '600', fontSize: 15 }}>{m.id === 'me' ? 'You' : m.name}</Text>
          </Pressable>
        ) : (
          <View key={'e' + i} style={[seat, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.line }]}>
            <Text style={{ color: t.mute, fontSize: 13 }}>Open seat</Text></View>
        ))}
      </View>

      {members.length > 1 && <Text style={{ color: t.mute, fontSize: 12, textAlign: 'center', marginBottom: 14 }}>Press and hold a person to report or block.</Text>}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
        <Pressable onPress={toggleMute} accessibilityLabel={muted ? 'Unmute' : 'Mute'} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: muted ? t.ink : t.card, borderWidth: 1, borderColor: muted ? t.ink : t.line, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name={muted ? 'mic-off' : 'mic'} size={22} color={muted ? t.bg : t.ink} /></Pressable>
        <Pressable onPress={() => router.back()} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 60, paddingHorizontal: 32, borderRadius: 30, backgroundColor: t.ink }}>
          <Feather name="log-out" size={18} color={t.bg} /><Text style={{ color: t.bg, fontWeight: '700' }}>Leave</Text></Pressable>
      </View>
    </View>);
}
