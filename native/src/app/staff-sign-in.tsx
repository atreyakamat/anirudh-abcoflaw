import { useState } from 'react';
import { useSession } from '../state/session';
import { Button, Field, Notice, Screen, Text } from '../ui/core';
import { useTheme } from '../ui/theme';

export default function StaffSignIn() {
  const theme = useTheme();
  const { signInStaff } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await signInStaff(username, password);
    } catch (problem) {
      setError((problem as Error).message === 'Invalid credentials' ? 'That username or password is not right' : (problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Button label="Sign in" busy={busy} disabled={username.trim().length < 2 || password.length < 4} onPress={() => void submit()} />}>
      <Text variant="title">Staff sign-in</Text>
      <Text color={theme.muted}>Use the same account as the office website.</Text>
      {error ? <Notice text={error} /> : null}
      <Field label="Username or email" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" returnKeyType="go" onSubmitEditing={() => void submit()} />
    </Screen>
  );
}
