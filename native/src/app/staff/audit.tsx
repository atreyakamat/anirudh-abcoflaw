import { Activity } from 'lucide-react-native';
import { fullName, sentence, when } from '../../lib/format';
import { useGet, useRefresh } from '../../lib/hooks';
import type { AuditEntry, Page } from '../../lib/types';
import { Empty, List, Load, Row, Screen, Text } from '../../ui/core';
import { useTheme } from '../../ui/theme';

const VERBS: Record<string, string> = { CREATE: 'Added', UPDATE: 'Changed', DELETE: 'Deleted', SOFT_DELETE: 'Deleted', STATUS_CHANGE: 'Moved on', PASSWORD_CHANGE: 'Set a password', LOGIN: 'Signed in' };

export default function Audit() {
  const theme = useTheme();
  const query = useGet<Page<AuditEntry>>('/audit-logs', { limit: 100 });
  const refresh = useRefresh(query);
  return (
    <Screen {...refresh}>
      <Text color={theme.muted}>Who changed what. It never holds case details.</Text>
      <Load query={query}>
        {({ items }) => items.length ? (
          <List>
            {items.map((entry) => (
              <Row key={entry.id} bold={false} title={entry.action === 'LOGIN' ? 'Signed in' : `${VERBS[entry.action] ?? sentence(entry.action)}: ${sentence(entry.entity).toLowerCase()}`} subtitle={`${entry.user ? fullName(entry.user) : 'The system'}, ${when(entry.createdAt)}`} />
            ))}
          </List>
        ) : <Empty icon={Activity} title="Nothing recorded yet" />}
      </Load>
    </Screen>
  );
}
