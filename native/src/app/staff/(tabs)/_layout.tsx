import { Tabs } from 'expo-router';
import { Bell, BriefcaseBusiness, Ellipsis, Sun, Users } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { request } from '../../../lib/api';
import { SearchButton, useTabOptions } from '../../../ui/tabs';

export default function StaffTabs() {
  const options = useTabOptions();
  const unread = useQuery({ queryKey: ['notifications', 'unread'], queryFn: () => request<number>('/notifications/unread-count'), refetchInterval: 60_000 });
  return (
    <Tabs screenOptions={{ ...options, headerRight: () => <SearchButton /> }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: ({ color }) => <Sun size={23} color={color as string} /> }} />
      <Tabs.Screen name="bookings" options={{ title: 'Bookings', tabBarIcon: ({ color }) => <BriefcaseBusiness size={23} color={color as string} /> }} />
      <Tabs.Screen name="clients" options={{ title: 'Clients', tabBarIcon: ({ color }) => <Users size={23} color={color as string} /> }} />
      <Tabs.Screen name="alerts" options={{ title: 'Alerts', tabBarBadge: unread.data || undefined, tabBarIcon: ({ color }) => <Bell size={23} color={color as string} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color }) => <Ellipsis size={23} color={color as string} /> }} />
    </Tabs>
  );
}
