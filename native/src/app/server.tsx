import { useState } from 'react';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { displayServer, parseServer } from '../lib/server';
import { useSession } from '../state/session';
import { Button, Field, Screen, Text } from '../ui/core';
import { useTheme } from '../ui/theme';

export default function Server() {
  const theme = useTheme();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { server, chooseServer } = useSession();
  const [address, setAddress] = useState(server ? displayServer(server) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const connect = async () => {
    const parsed = parseServer(address);
    if ('error' in parsed) return setError(parsed.error);
    setBusy(true);
    setError('');
    try {
      await chooseServer(parsed.url);
      if (next === '/client-sign-in' || next === '/staff-sign-in') router.replace(next as Href);
      else router.back();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Button label="Connect" busy={busy} onPress={() => void connect()} />}>
      <Text variant="title">Where is your practice?</Text>
      <Text color={theme.muted}>Enter the web address the office gave you. You only do this once.</Text>
      <Field
        label="Practice address" value={address} onChangeText={setAddress} error={error} placeholder="crm.example.com" autoCapitalize="none" autoCorrect={false}
        keyboardType="url" inputMode="url" returnKeyType="go" onSubmitEditing={() => void connect()} autoFocus
      />
    </Screen>
  );
}
