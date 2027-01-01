import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { CircleQuestionMark, Newspaper } from 'lucide-react-native';
import { fullName } from '../../../lib/format';
import { useGet, useSend } from '../../../lib/hooks';
import type { Page, Person, Post } from '../../../lib/types';
import { AccountSettings } from '../../../ui/account';
import { useAsk } from '../../../ui/ask';
import { Button, List, Load, Notice, Row, Screen, Section, Text } from '../../../ui/core';
import { useTheme } from '../../../ui/theme';

function DeleteAccount() {
  const ask = useAsk();
  const send = useSend();
  const [asked, setAsked] = useState(false);
  const start = async () => {
    const yes = await ask({
      title: 'Delete your account?', confirm: 'Ask the office to delete it', danger: true,
      text: 'The office gets your request and deletes your details and files. It tells you about anything the law makes it keep.',
    });
    if (yes) send.mutate({ path: '/portal/delete-account' }, { onSuccess: () => setAsked(true) });
  };
  if (asked) return <Notice tone="info" text="The office has your request and will contact you about it." />;
  return (
    <>
      {send.error ? <Notice text={send.error.message} /> : null}
      <Button label="Delete my account" tone="link" busy={send.isPending} onPress={() => void start()} />
    </>
  );
}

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
      <DeleteAccount />
    </Screen>
  );
}
