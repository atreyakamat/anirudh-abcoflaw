import { Workflow as WorkflowIcon } from 'lucide-react-native';
import { sentence, when } from '../../lib/format';
import type { Tone } from '../../lib/flow';
import { useGet, useRefresh, useSend } from '../../lib/hooks';
import type { OutboxEvent, Page } from '../../lib/types';
import { Badge, Button, Card, Empty, Load, Notice, Screen, Text } from '../../ui/core';
import { useTheme } from '../../ui/theme';

const STATE: Record<OutboxEvent['status'], { label: string; tone: Tone }> = {
  PENDING: { label: 'Waiting', tone: 'info' },
  PROCESSING: { label: 'Sending', tone: 'info' },
  RETRY_PENDING: { label: 'Will try again', tone: 'warn' },
  COMPLETED: { label: 'Delivered', tone: 'good' },
  DEAD_LETTER: { label: 'Not delivered', tone: 'bad' },
};

export default function Automations() {
  const theme = useTheme();
  const events = useGet<Page<OutboxEvent>>('/automations/outbox', { limit: 30 });
  const refresh = useRefresh(events);
  const send = useSend();
  return (
    <Screen {...refresh}>
      <Text color={theme.muted}>Every new booking is handed to n8n, which runs the practice's own workflows. This is what was handed over.</Text>
      {send.error ? <Notice text={send.error.message} /> : null}
      <Load query={events}>
        {({ items }) => items.length ? items.map((event) => (
          <Card key={event.id}>
            <Badge {...STATE[event.status]} />
            <Text variant="bold">{sentence(event.eventType.replace('.', ' '))}</Text>
            <Text variant="small" color={theme.muted}>{when(event.createdAt)}, {event.attemptCount} {event.attemptCount === 1 ? 'try' : 'tries'}</Text>
            {event.lastError ? <Text variant="small" color={theme.muted}>{event.lastError}</Text> : null}
            {event.status === 'DEAD_LETTER' || event.status === 'RETRY_PENDING' ? <Button label="Try again now" tone="quiet" busy={send.isPending && send.variables?.path.includes(event.id)} onPress={() => send.mutate({ path: `/automations/outbox/${event.id}/retry` })} /> : null}
          </Card>
        )) : <Empty icon={WorkflowIcon} title="Nothing handed over yet" />}
      </Load>
    </Screen>
  );
}
