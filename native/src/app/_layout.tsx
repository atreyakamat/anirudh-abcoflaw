import '../lib/alerts';
import { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EBGaramond_600SemiBold } from '@expo-google-fonts/eb-garamond';
import { Lato_400Regular, Lato_700Bold } from '@expo-google-fonts/lato';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LockKeyhole } from 'lucide-react-native';
import { ApiError } from '../lib/api';
import { SessionProvider, useSession } from '../state/session';
import { AskProvider } from '../ui/ask';
import { Button, Text } from '../ui/core';
import { fonts, space, useTheme } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

const queries = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
    },
  },
});

function Locked() {
  const theme = useTheme();
  const { unlock, signOut } = useSession();
  useEffect(() => void unlock(), [unlock]);
  return (
    <View style={{ flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.lg }}>
      <LockKeyhole size={40} color={theme.gold} />
      <Text variant="title">Locked</Text>
      <Text color={theme.muted} style={{ textAlign: 'center' }}>Case details stay hidden until you unlock the app.</Text>
      <Button label="Unlock" onPress={() => void unlock()} style={{ alignSelf: 'stretch' }} />
      <Button label="Sign out" tone="link" onPress={() => void signOut()} />
    </View>
  );
}

function Navigation() {
  const theme = useTheme();
  const { ready, user, locked } = useSession();
  const [fontsLoaded, fontError] = useFonts({ EBGaramond_600SemiBold, Lato_400Regular, Lato_700Bold });
  const show = ready && (fontsLoaded || fontError);

  useEffect(() => {
    if (show) void SplashScreen.hideAsync();
  }, [show]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = Notifications.addNotificationResponseReceivedListener(({ notification }) => {
      const url = notification.request.content.data?.url;
      if (url === '/staff/alerts' || url === '/client') router.push(url);
    });
    return () => open.remove();
  }, []);

  if (!show) return null;
  // Rendered in place of the app, not over it, so nothing private is mounted while locked.
  if (locked) return <Locked />;

  const staff = Boolean(user && user.role !== 'CLIENT');
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.header },
          headerTintColor: theme.onHeader,
          headerTitleStyle: { fontFamily: fonts.title, fontSize: 21 },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Protected guard={!user}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="server" options={{ title: 'Practice address' }} />
          <Stack.Screen name="staff-sign-in" options={{ title: 'Staff sign-in' }} />
          <Stack.Screen name="client-sign-in" options={{ title: 'Client sign-in' }} />
        </Stack.Protected>
        <Stack.Protected guard={staff}>
          <Stack.Screen name="staff/(tabs)" options={{ headerShown: false, title: 'Home' }} />
          <Stack.Screen name="staff/booking/[id]" options={{ title: 'Consultation' }} />
          <Stack.Screen name="staff/booking/new" options={{ title: 'New consultation' }} />
          <Stack.Screen name="staff/booking/move" options={{ title: 'New time' }} />
          <Stack.Screen name="staff/client/[id]" options={{ title: 'Client' }} />
          <Stack.Screen name="staff/client/edit" options={{ title: 'Client details' }} />
          <Stack.Screen name="staff/calendar" options={{ title: 'Calendar' }} />
          <Stack.Screen name="staff/search" options={{ title: 'Search' }} />
          <Stack.Screen name="staff/payments" options={{ title: 'Payments' }} />
          <Stack.Screen name="staff/payment/new" options={{ title: 'Record a payment' }} />
          <Stack.Screen name="staff/documents" options={{ title: 'Documents' }} />
          <Stack.Screen name="staff/insights" options={{ title: 'Insights' }} />
          <Stack.Screen name="staff/posts" options={{ title: 'Articles' }} />
          <Stack.Screen name="staff/post/[id]" options={{ title: 'Article' }} />
          <Stack.Screen name="staff/faqs" options={{ title: 'Questions and answers' }} />
          <Stack.Screen name="staff/faq/[id]" options={{ title: 'Question' }} />
          <Stack.Screen name="staff/team" options={{ title: 'Staff accounts' }} />
          <Stack.Screen name="staff/team/[id]" options={{ title: 'Staff account' }} />
          <Stack.Screen name="staff/automations" options={{ title: 'Automations' }} />
          <Stack.Screen name="staff/enquiry/new" options={{ title: 'New enquiry' }} />
          <Stack.Screen name="staff/enquiry/[id]" options={{ title: 'Enquiry' }} />
          <Stack.Screen name="staff/tasks" options={{ title: 'Tasks' }} />
          <Stack.Screen name="staff/task/[id]" options={{ title: 'Task' }} />
          <Stack.Screen name="staff/attendance" options={{ title: 'Attendance' }} />
          <Stack.Screen name="staff/extras" options={{ title: 'Extras' }} />
          <Stack.Screen name="staff/audit" options={{ title: 'Activity log' }} />
          <Stack.Screen name="staff/office" options={{ title: 'Office settings' }} />
        </Stack.Protected>
        <Stack.Protected guard={user?.role === 'CLIENT'}>
          <Stack.Screen name="client/(tabs)" options={{ headerShown: false, title: 'Home' }} />
          <Stack.Screen name="client/consultation/[id]" options={{ title: 'Consultation' }} />
          <Stack.Screen name="client/move" options={{ title: 'Ask for a new time' }} />
          <Stack.Screen name="client/book" options={{ title: 'Book a consultation' }} />
        </Stack.Protected>
        <Stack.Screen name="article/[slug]" options={{ title: 'Article' }} />
        <Stack.Screen name="questions" options={{ title: 'Common questions' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const listener = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => listener.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queries}>
        <SessionProvider>
          <AskProvider>
            <Navigation />
          </AskProvider>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
