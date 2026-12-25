import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { socket } from './socket';
import { useStore } from './store';
import { Text, Breathe } from './ui';

// Shows "Reconnecting…" if the live connection has been down for more than 1.5 s (so a normal start-up doesn't flash it).
export default function ConnectionBanner() {
  const token = useStore((s) => s.token), top = useSafeAreaInsets().top;
  const [up, setUp] = useState(socket.connected), [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setUp(true), off = () => setUp(false);
    socket.on('connect', on); socket.on('disconnect', off); socket.on('connect_error', off);
    return () => { socket.off('connect', on); socket.off('disconnect', off); socket.off('connect_error', off); };
  }, []);
  useEffect(() => { if (up) { setShow(false); return; } const id = setTimeout(() => setShow(true), 1500); return () => clearTimeout(id); }, [up]);
  if (!token || !show) return null;
  return (
    <Animated.View entering={FadeInUp.duration(250)} exiting={FadeOutUp.duration(200)} pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: top + 6, paddingBottom: 8, backgroundColor: '#f59e0b', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 50 }}>
      <Breathe amount={0.4} ms={700}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#0c0c0f' }} /></Breathe>
      <Text style={{ color: '#0c0c0f', fontWeight: '700', fontSize: 13 }}>Reconnecting…</Text>
    </Animated.View>);
}
