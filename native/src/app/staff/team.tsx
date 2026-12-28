import { router } from 'expo-router';
import { UserPlus } from 'lucide-react-native';
import { fullName, sentence } from '../../lib/format';
import { useGet, useRefresh } from '../../lib/hooks';
import type { Page, StaffMember } from '../../lib/types';
import { Badge, Button, List, Load, Row, Screen } from '../../ui/core';

export default function Team() {
  const query = useGet<Page<StaffMember>>('/users', { limit: 100 });
  const refresh = useRefresh(query);
  const open = (id: string) => router.push({ pathname: '/staff/team/[id]', params: { id } });
  return (
    <Screen {...refresh}>
      <Button label="Add a staff account" icon={UserPlus} onPress={() => open('new')} />
      <Load query={query}>
        {({ items }) => <List>{items.map((u) => <Row key={u.id} title={fullName(u)} subtitle={`${sentence(u.role)}, ${u.username}`} right={u.isActive ? undefined : <Badge label="Switched off" tone="bad" />} onPress={() => open(u.id)} />)}</List>}
      </Load>
    </Screen>
  );
}
