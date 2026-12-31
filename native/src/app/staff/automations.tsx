import { Switch, View } from 'react-native';
import { sentence, when } from '../../lib/format';
import type { Tone } from '../../lib/flow';
import { useGet, useRefresh, useSend } from '../../lib/hooks';
import type { AutomationSwitch, OutboxEvent, Page } from '../../lib/types';
import { useSession } from '../../state/session';
import { Badge, Button, Card, Load, Notice, Screen, Section, Text } from '../../ui/core';
import { space, useTheme } from '../../ui/theme';

const STATE: Record<OutboxEvent['status'], { label: string; tone: Tone }> = {
  PENDING: { label: 'Waiting', tone: 'info' },
  PROCESSING: { label: 'Sending', tone: 'info' },
  RETRY_PENDING: { label: 'Will try again', tone: 'warn' },
  COMPLETED: { label: 'Delivered', tone: 'good' },
  DEAD_LETTER: { label: 'Not delivered', tone: 'bad' },
};

function record({ sentCount, failedCount, lastSentAt }: AutomationSwitch) {
  if (sentCount + failedCount === 0) return 'Nothing sent yet';
  return `${sentCount} sent${lastSentAt ? `, last ${when(lastSentAt)}` : ''}${failedCount ? `, ${failedCount} not delivered` : ''}`;
}

export default function Automations() {
  const theme = useTheme();
  const { user } = useSession();
  const switches = useGet<AutomationSwitch[]>('/automations/switches');
  // Only a practice that also runs n8n has anything here, and only the admin may see it.
  const events = useGet<Page<OutboxEvent>>('/automations/outbox', { limit: 30 }, user?.role === 'ADMIN');
  const refresh = useRefresh(switches, ...(user?.role === 'ADMIN' ? [events] : []));
  const send = useSend();
  const handed = events.data?.items ?? [];
  return (
    <Screen {...refresh}>
      <Text color={theme.muted}>What happens by itself. Turn off anything the practice would rather do by hand.</Text>
      {send.error ? <Notice text={send.error.message} /> : null}
      <Load query={switches}>
        {(items) => items.map((item) => {
          const path = `/automations/switches/${item.id}`;
          const saving = send.isPending && send.variables?.path === path;
          return (
            <Card key={item.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
                <Text variant="bold" style={{ flex: 1 }}>{item.title}</Text>
                <Switch accessibilityLabel={item.title} value={saving ? !item.enabled : item.enabled} disabled={send.isPending} onValueChange={(enabled) => send.mutate({ path, method: 'PUT', body: { enabled } })} trackColor={{ true: theme.gold, false: theme.border }} thumbColor="#FFFFFF" />
              </View>
              <Text variant="small">{item.description}</Text>
              {item.missing ? <Notice tone="warn" text={`${item.missing}.`} /> : null}
              <Text variant="small" color={theme.muted}>{record(item)}</Text>
            </Card>
          );
        })}
      </Load>
      {handed.length ? (
        <Section title="Handed to n8n">
          {handed.map((event) => (
            <Card key={event.id}>
              <Badge {...STATE[event.status]} />
              <Text variant="bold">{sentence(event.eventType.replace('.', ' '))}</Text>
              <Text variant="small" color={theme.muted}>{when(event.createdAt)}, {event.attemptCount} {event.attemptCount === 1 ? 'try' : 'tries'}</Text>
              {event.lastError ? <Text variant="small" color={theme.muted}>{event.lastError}</Text> : null}
              {event.status === 'DEAD_LETTER' || event.status === 'RETRY_PENDING' ? <Button label="Try again now" tone="quiet" busy={send.isPending && send.variables?.path.includes(event.id)} onPress={() => send.mutate({ path: `/automations/outbox/${event.id}/retry` })} /> : null}
            </Card>
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
