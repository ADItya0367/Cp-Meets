import { Tabs } from 'expo-router';
import TabBar from '../../src/TabBar';
import { TabIcon, TabName } from '../../src/icons';

export default function TabsLayout() {
  const icon = (n: TabName) => ({ color, focused }: any) => <TabIcon name={n} color={color} focused={focused} />;
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Talk', tabBarIcon: icon('talk') }} />
      <Tabs.Screen name="rooms" options={{ title: 'Rooms', tabBarIcon: icon('rooms') }} />
      <Tabs.Screen name="tutor" options={{ title: 'Cody', tabBarIcon: icon('tutor') }} />
      <Tabs.Screen name="vault" options={{ title: 'Vault', tabBarIcon: icon('vault') }} />
      <Tabs.Screen name="profile" options={{ title: 'Me', tabBarIcon: icon('me') }} />
    </Tabs>);
}
