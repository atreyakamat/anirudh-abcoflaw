import { useState } from 'react';
import { request } from '../lib/api';
import { useSession } from '../state/session';
import { Button, Field, Notice, Screen, Text } from '../ui/core';
import { useTheme } from '../ui/theme';

export default function ClientSignIn() {
  const theme = useTheme();
  const { signInClient } = useSession();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<{ message: string; devOtp?: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const sendCode = () => run(async () => setSent(await request('/portal/send-otp', { method: 'POST', body: { phone } })));
  const verify = () => run(() => signInClient(phone, code));

  return (
    <Screen
      footer={
        sent ? (
          <>
            <Button label="Sign in" busy={busy} disabled={code.length !== 6} onPress={() => void verify()} />
            <Button label="Use another number" tone="link" onPress={() => { setSent(null); setCode(''); setError(''); }} />
          </>
        ) : <Button label="Send me a code" busy={busy} disabled={phone.replace(/\D/g, '').length < 10} onPress={() => void sendCode()} />
      }
    >
      <Text variant="title">Client sign-in</Text>
      <Text color={theme.muted}>{sent ? 'Enter the six-digit code we sent you.' : 'Use the phone number you gave the office. We send a code to it.'}</Text>
      {error ? <Notice text={error} /> : null}
      {sent?.devOtp ? <Notice tone="info" text={`Test server: no message is sent. Use the code ${sent.devOtp}.`} /> : null}
      {sent ? (
        <Field label="Code" value={code} onChangeText={(text) => setCode(text.replace(/\D/g, ''))} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} autoFocus />
      ) : (
        <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="98765 43210" />
      )}
    </Screen>
  );
}
