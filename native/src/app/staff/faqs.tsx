import { router } from 'expo-router';
import { CircleQuestionMark, Plus } from 'lucide-react-native';
import { useGet, useRefresh } from '../../lib/hooks';
import type { Faq } from '../../lib/types';
import { Badge, Button, Empty, List, Load, Row, Screen } from '../../ui/core';

export default function Faqs() {
  const query = useGet<Faq[]>('/faqs/all');
  const refresh = useRefresh(query);
  const open = (id: string) => router.push({ pathname: '/staff/faq/[id]', params: { id } });
  return (
    <Screen {...refresh}>
      <Button label="Add a question" icon={Plus} onPress={() => open('new')} />
      <Load query={query}>
        {(items) => items.length
          ? <List>{items.map((f) => <Row key={f.id} title={f.question} note={f.answer} right={f.isVisible ? undefined : <Badge label="Hidden" tone="neutral" />} onPress={() => open(f.id)} />)}</List>
          : <Empty icon={CircleQuestionMark} title="No questions yet" />}
      </Load>
    </Screen>
  );
}
