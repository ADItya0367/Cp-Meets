import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { useFonts, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { socket } from '../src/socket';
import { useStore } from '../src/store';
import AnimatedSplash from '../src/splash';
import { useTheme } from '../src/theme';
import ConnectionBanner from '../src/ConnectionBanner';
import Grain from '../src/grain';

SplashScreen.preventAutoHideAsync().catch(() => {});
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

export default function Root() {
  const token = useStore((s) => s.token); const th = useTheme();
  const [hydrated, setHydrated] = useState(useStore.persist.hasHydrated());
  const [splashDone, setSplashDone] = useState(false);
  const [fontsLoaded] = useFonts({ PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold, Fraunces_600SemiBold });

  useEffect(() => useStore.persist.onFinishHydration(() => setHydrated(true)), []);
  useEffect(() => { if (fontsLoaded) SplashScreen.hideAsync().catch(() => {}); }, [fontsLoaded]); // our animated splash takes over seamlessly (both are plain black)
  useEffect(() => {
    if (!hydrated) return;
    socket.disconnect();
    if (token) socket.connect();
    router.replace(token ? '/(tabs)' : '/auth');
  }, [hydrated, token]);
  useEffect(() => {
    if (!token) return;
    const onInvited = ({ from }: { from: { userId: number; name: string } }) => Alert.alert(`${from.name} is calling`, 'Start a conversation?', [
      { text: 'Decline', style: 'cancel', onPress: () => socket.emit('invite:decline', { userId: from.userId }) },
      { text: 'Accept', onPress: () => router.push({ pathname: '/call', params: { accept: String(from.userId) } }) }]);
    socket.on('invited', onInvited); return () => { socket.off('invited', onInvited); };
  }, [token]);

  if (!fontsLoaded) return null; // native splash is still on screen
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <StatusBar style={th.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="call" options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="room" options={{ animation: 'fade_from_bottom' }} />
        <Stack.Screen name="replay" options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
      </Stack>
      <Grain />
      <ConnectionBanner />
      {!splashDone && <AnimatedSplash ready={hydrated} onDone={() => setSplashDone(true)} />}
    </View>);
}
