import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Scale } from 'lucide-react-native';
import { displayServer } from '../lib/server';
import type { Role } from '../lib/types';
import { useSession } from '../state/session';
import { Button, Card, Notice, Text } from '../ui/core';
import { space, useTheme } from '../ui/theme';

const DEMO: { role: Role; label: string }[] = [
  { role: 'LAWYER', label: 'Lawyer' },
  { role: 'RECEPTIONIST', label: 'Receptionist' },
  { role: 'ADMIN', label: 'Admin' },
  { role: 'CLIENT', label: 'Client' },
];

export default function Welcome() {
  const theme = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { server, notice, startDemo } = useSession();
  const [showDemo, setShowDemo] = useState(false);
  const start = (path: '/client-sign-in' | '/staff-sign-in') => router.push(server ? path : { pathname: '/server', params: { next: path } });

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={{ backgroundColor: theme.header, padding: space.lg, paddingTop: top + space.xl * 2, paddingBottom: space.xl, gap: space.sm }}>
        <Scale size={44} color={theme.headerGold} strokeWidth={1.6} />
        <Text variant="title" color={theme.onHeader} style={{ fontSize: 36, lineHeight: 50 }}>AB & Co. Legal</Text>
        <Text color={theme.onHeader}>Consultations, documents and updates in one place.</Text>
      </View>
      <View style={{ padding: space.lg, paddingBottom: space.lg + bottom, gap: space.md }}>
        {notice ? <Notice tone="warn" text={notice} /> : null}
        <Button label="I am a client" onPress={() => start('/client-sign-in')} />
        <Button label="I work at the practice" tone="quiet" onPress={() => start('/staff-sign-in')} />
        {showDemo ? (
          <Card>
            <Text variant="bold">Look around as</Text>
            <Text variant="small" color={theme.muted}>Everything in the demo is made up and stays on this phone.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {DEMO.map(({ role, label }) => <Button key={role} label={label} tone="quiet" onPress={() => void startDemo(role)} style={{ flexGrow: 1, minWidth: '45%' }} />)}
            </View>
          </Card>
        ) : <Button label="Try the demo" tone="link" onPress={() => setShowDemo(true)} />}
        {server ? <Button label={`Connected to ${displayServer(server)}`} tone="link" onPress={() => router.push('/server')} /> : null}
      </View>
    </ScrollView>
  );
}
