import { useEffect, useState } from 'react';
import { Linking, Platform, Switch, View } from 'react-native';
import { LogOut } from 'lucide-react-native';
import { turnOffAlerts, turnOnAlerts } from '../lib/alerts';
import { displayServer, PRACTICE, privacyPage } from '../lib/server';
import { read } from '../lib/storage';
import { useSession } from '../state/session';
import { useAsk } from './ask';
import { Button, Card, Notice, Text } from './core';
import { space, useTheme } from './theme';

function Toggle({ label, text, value, onChange }: { label: string; text: string; value: boolean; onChange: (on: boolean) => void }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 }}>
      <View style={{ flex: 1 }}>
        <Text variant="bold">{label}</Text>
        <Text variant="small" color={theme.muted}>{text}</Text>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: theme.gold, false: theme.border }} thumbColor="#FFFFFF" />
    </View>
  );
}

const CHECKING = Platform.OS === 'ios' ? 'New bookings and changes, whenever your iPhone lets the app check' : 'New bookings and changes, within about 15 minutes';

/** Phone settings and sign-out, the same for staff and clients. */
export function AccountSettings() {
  const theme = useTheme();
  const ask = useAsk();
  const { user, isDemo, server, lockOn, setLock, signOut } = useSession();
  const [alertsOn, setAlertsOn] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [problem, setProblem] = useState('');
  const isStaff = user?.role !== 'CLIENT';
  const staffAlerts = pushOn ? 'New bookings and changes, right away' : CHECKING;
  const practice = server || PRACTICE;

  const showAlerts = async () => {
    const [on, push] = await Promise.all([read<boolean>('phoneAlerts'), read<boolean>('pushOn')]);
    setAlertsOn(Boolean(on));
    setPushOn(Boolean(push));
  };
  useEffect(() => void showAlerts(), []);

  const changeAlerts = async (on: boolean) => {
    setProblem('');
    if (!on) await turnOffAlerts();
    const allowed = on && (await turnOnAlerts(isStaff));
    await showAlerts();
    if (on && !allowed) setProblem("Alerts are off for this app in your phone's settings. Turn them on there first.");
  };
  const changeLock = async (on: boolean) => {
    setProblem('');
    if ((await setLock(on)) !== on) setProblem('Set up a screen lock or fingerprint on this phone first, then try again.');
  };
  const leave = async () => {
    if (await ask({ title: isDemo ? 'Leave the demo?' : 'Sign out?', text: isDemo ? 'What you changed in the demo is forgotten.' : undefined, confirm: isDemo ? 'Leave the demo' : 'Sign out' })) await signOut();
  };

  return (
    <>
      {problem ? <Notice tone="warn" text={problem} /> : null}
      {!isDemo && Platform.OS !== 'web' ? (
        <Card>
          <Toggle label="Phone alerts" text={isStaff ? staffAlerts : 'A day before and two hours before a consultation'} value={alertsOn} onChange={(on) => void changeAlerts(on)} />
          <Toggle label="Lock the app" text="Ask for your fingerprint, face or screen lock after a minute away" value={lockOn} onChange={(on) => void changeLock(on)} />
        </Card>
      ) : null}
      <Text variant="small" color={theme.muted}>
        {isDemo ? 'This is the demo. Nothing here is real.' : `Signed in as ${user?.firstName} ${user?.lastName} at ${displayServer(server)}`}
      </Text>
      {practice ? <Button label="Privacy policy" tone="link" onPress={() => void Linking.openURL(privacyPage(practice))} /> : null}
      <Button label={isDemo ? 'Leave the demo' : 'Sign out'} icon={LogOut} tone="quiet" onPress={() => void leave()} />
    </>
  );
}
