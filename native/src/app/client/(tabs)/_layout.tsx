import { Tabs } from 'expo-router';
import { CircleUserRound, FileText, House } from 'lucide-react-native';
import { useTabOptions } from '../../../ui/tabs';

export default function ClientTabs() {
  return (
    <Tabs screenOptions={useTabOptions()}>
      <Tabs.Screen name="index" options={{ title: 'Consultations', tabBarIcon: ({ color }) => <House size={23} color={color as string} /> }} />
      <Tabs.Screen name="documents" options={{ title: 'Documents', tabBarIcon: ({ color }) => <FileText size={23} color={color as string} /> }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: ({ color }) => <CircleUserRound size={23} color={color as string} /> }} />
    </Tabs>
  );
}
