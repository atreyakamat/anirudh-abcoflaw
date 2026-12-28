import { router } from 'expo-router';
import { Newspaper, Plus } from 'lucide-react-native';
import { sentence, when } from '../../lib/format';
import { useGet, useRefresh } from '../../lib/hooks';
import type { Page, Post } from '../../lib/types';
import { Badge, Button, Empty, List, Load, Row, Screen } from '../../ui/core';

export default function Posts() {
  const query = useGet<Page<Post>>('/blogs', { limit: 100 });
  const refresh = useRefresh(query);
  const open = (id: string) => router.push({ pathname: '/staff/post/[id]', params: { id } });
  return (
    <Screen {...refresh}>
      <Button label="Write an article" icon={Plus} onPress={() => open('new')} />
      <Load query={query}>
        {({ items }) => items.length
          ? <List>{items.map((p) => <Row key={p.id} title={p.title} subtitle={when(p.publishedAt ?? p.createdAt)} right={<Badge label={sentence(p.status)} tone={p.status === 'PUBLISHED' ? 'good' : 'neutral'} />} onPress={() => open(p.id)} />)}</List>
          : <Empty icon={Newspaper} title="No articles yet" text="Articles you publish appear on the website and in the client's app." />}
      </Load>
    </Screen>
  );
}
