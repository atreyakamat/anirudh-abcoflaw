import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { BriefcaseBusiness, Ellipsis, MessagesSquare, Sun, Users } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { request } from '../../../lib/api';
import type { WaitingEnquiries } from '../../../lib/types';
import { AlertsButton, SearchButton, useTabOptions } from '../../../ui/tabs';

export default function StaffTabs() {
  const options = useTabOptions();
  const unread = useQuery({ queryKey: ['notifications', 'unread'], queryFn: () => request<number>('/notifications/unread-count'), refetchInterval: 60_000 });
  const enquiries = useQuery({ queryKey: ['enquiries', 'waiting'], queryFn: () => request<WaitingEnquiries>('/enquiries/waiting'), refetchInterval: 60_000 });
  const headerRight = () => <View style={{ flexDirection: 'row' }}><SearchButton /><AlertsButton unread={unread.data ?? 0} /></View>;
  return (
    <Tabs screenOptions={{ ...options, headerRight }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: ({ color }) => <Sun size={23} color={color as string} /> }} />
      <Tabs.Screen name="enquiries" options={{ title: 'Enquiries', tabBarBadge: enquiries.data?.fresh || undefined, tabBarIcon: ({ color }) => <MessagesSquare size={23} color={color as string} /> }} />
      <Tabs.Screen name="bookings" options={{ title: 'Bookings', tabBarIcon: ({ color }) => <BriefcaseBusiness size={23} color={color as string} /> }} />
      <Tabs.Screen name="clients" options={{ title: 'Clients', tabBarIcon: ({ color }) => <Users size={23} color={color as string} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color }) => <Ellipsis size={23} color={color as string} /> }} />
      {/* Opened from the bell, so that five tabs are enough. */}
      <Tabs.Screen name="alerts" options={{ title: 'Alerts', href: null }} />
    </Tabs>
  );
}
