import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, Search } from 'lucide-react-native';
import { Text } from './core';
import { fonts, useTheme } from './theme';

export function useTabOptions() {
  const theme = useTheme();
  return {
    headerStyle: { backgroundColor: theme.header },
    headerTintColor: theme.onHeader,
    headerTitleStyle: { fontFamily: fonts.title, fontSize: 24 },
    tabBarActiveTintColor: theme.gold,
    tabBarInactiveTintColor: theme.muted,
    tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
    tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.border },
    sceneStyle: { backgroundColor: theme.background },
  };
}

export function SearchButton() {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={() => router.push('/staff/search')} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Search size={22} color={theme.onHeader} />
    </Pressable>
  );
}

export function AlertsButton({ unread }: { unread: number }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={unread ? `Alerts, ${unread} unread` : 'Alerts'} onPress={() => router.push('/staff/alerts')} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Bell size={22} color={theme.onHeader} />
      {unread ? (
        <View style={{ position: 'absolute', top: 4, right: 4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.danger }}>
          <Text variant="label" color="#FFFFFF" style={{ fontSize: 11, lineHeight: 15 }}>{unread > 99 ? '99+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
