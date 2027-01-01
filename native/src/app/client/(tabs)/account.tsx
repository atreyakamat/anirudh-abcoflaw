import { View } from 'react-native';
import { router } from 'expo-router';
import { CircleQuestionMark, Newspaper } from 'lucide-react-native';
import { fullName } from '../../../lib/format';
import { useGet } from '../../../lib/hooks';
import type { Page, Person, Post } from '../../../lib/types';
import { AccountSettings } from '../../../ui/account';
import { List, Load, Row, Screen, Section, Text } from '../../../ui/core';
import { useTheme } from '../../../ui/theme';

export default function ClientAccount() {
  const theme = useTheme();
  const me = useGet<{ client: Person }>('/portal/me');
  const posts = useGet<Page<Post>>('/blogs/published', { limit: 10 });
  return (
    <Screen inTabs>
      <Load query={me}>
        {({ client }) => (
          <View>
            <Text variant="title">{fullName(client)}</Text>
            <Text color={theme.muted}>{client.phone}</Text>
            <Text color={theme.muted}>{client.email}</Text>
            <Text variant="small" color={theme.muted}>To change these, ask the office.</Text>
          </View>
        )}
      </Load>
      <List>{[<Row key="q" title="Common questions" icon={CircleQuestionMark} onPress={() => router.push('/questions')} />]}</List>
      {posts.data?.items.length ? (
        <Section title="Articles">
          <List>{posts.data.items.map((p) => <Row key={p.id} title={p.title} note={p.excerpt ?? undefined} icon={Newspaper} onPress={() => router.push({ pathname: '/article/[slug]', params: { slug: p.slug } })} />)}</List>
        </Section>
      ) : null}
      <AccountSettings />
    </Screen>
  );
}
