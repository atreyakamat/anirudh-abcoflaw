import { Switch, View } from 'react-native';
import { useGet, useRefresh, useSend } from '../../lib/hooks';
import type { Extras } from '../../lib/types';
import { Card, Load, Notice, Screen, Text } from '../../ui/core';
import { space, useTheme } from '../../ui/theme';

const EXTRAS: { id: keyof Extras; title: string; text: string }[] = [
  { id: 'tasks', title: 'Staff tasks', text: 'Give each other work with a due day, and see what is late.' },
  { id: 'attendance', title: 'Attendance', text: 'Staff check in and out. It keeps the times only, not where anyone is.' },
];

export default function ExtrasPage() {
  const theme = useTheme();
  const extras = useGet<Extras>('/extras');
  const refresh = useRefresh(extras);
  const send = useSend();
  return (
    <Screen {...refresh}>
      <Text color={theme.muted}>Parts you can add when the practice wants them. Switching one off hides it and keeps its records.</Text>
      {send.error ? <Notice text={send.error.message} /> : null}
      <Load query={extras}>
        {(on) => EXTRAS.map(({ id, title, text }) => {
          const saving = send.isPending && send.variables?.path === `/extras/${id}`;
          return (
            <Card key={id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
                <Text variant="bold" style={{ flex: 1 }}>{title}</Text>
                <Switch accessibilityLabel={title} value={saving ? !on[id] : on[id]} disabled={send.isPending} onValueChange={(enabled) => send.mutate({ path: `/extras/${id}`, method: 'PUT', body: { enabled } })} trackColor={{ true: theme.gold, false: theme.border }} thumbColor="#FFFFFF" />
              </View>
              <Text variant="small">{text}</Text>
            </Card>
          );
        })}
      </Load>
    </Screen>
  );
}
