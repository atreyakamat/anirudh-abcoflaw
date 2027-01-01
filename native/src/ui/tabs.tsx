import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { Search } from 'lucide-react-native';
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
