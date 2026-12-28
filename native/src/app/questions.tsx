import { CircleQuestionMark } from 'lucide-react-native';
import { useGet } from '../lib/hooks';
import type { Faq } from '../lib/types';
import { Card, Empty, Load, Screen, Text } from '../ui/core';

export default function Questions() {
  const query = useGet<Faq[]>('/faqs');
  return (
    <Screen>
      <Load query={query}>
        {(items) => items.length ? items.map((f) => <Card key={f.id}><Text variant="bold">{f.question}</Text><Text>{f.answer}</Text></Card>) : <Empty icon={CircleQuestionMark} title="Nothing here yet" />}
      </Load>
    </Screen>
  );
}
