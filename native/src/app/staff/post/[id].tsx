import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { can } from '../../../lib/flow';
import { useGet, useSend } from '../../../lib/hooks';
import type { Post } from '../../../lib/types';
import { useSession } from '../../../state/session';
import { useAsk } from '../../../ui/ask';
import { Button, Field, Load, Notice, Screen, Text } from '../../../ui/core';
import { useTheme } from '../../../ui/theme';

function Editor({ post }: { post?: Post }) {
  const theme = useTheme();
  const ask = useAsk();
  const { user } = useSession();
  const send = useSend();
  const [form, setForm] = useState({ title: post?.title ?? '', excerpt: post?.excerpt ?? '', content: post?.content ?? '' });
  const set = (key: keyof typeof form) => (value: string) => setForm((old) => ({ ...old, [key]: value }));
  const ready = form.title.trim().length >= 5 && form.content.trim().length > 0;
  const live = post?.status === 'PUBLISHED';

  const save = async (status: Post['status']) => {
    if (status === 'PUBLISHED' && !live && !(await ask({ title: 'Publish this article?', text: 'Anyone can read it on the website straight away.', confirm: 'Publish' }))) return;
    // The server gives a changed title a new web address, so send the title only when it really changed.
    const title = form.title.trim() === post?.title ? undefined : form.title.trim();
    const body = { title, excerpt: form.excerpt.trim(), content: form.content.trim(), status: post?.status === status ? undefined : status };
    send.mutate({ path: post ? `/blogs/${post.id}` : '/blogs', method: post ? 'PUT' : 'POST', body }, { onSuccess: () => router.back() });
  };
  const remove = async () => {
    if (await ask({ title: 'Delete this article?', confirm: 'Delete the article', danger: true })) send.mutate({ path: `/blogs/${post!.id}`, method: 'DELETE' }, { onSuccess: () => router.back() });
  };

  return (
    <Screen
      footer={
        <>
          {send.error ? <Notice text={send.error.message} /> : null}
          <Button label={live ? 'Save changes' : 'Publish'} disabled={!ready} busy={send.isPending} onPress={() => void save('PUBLISHED')} />
          <Button label={live ? 'Take off the website' : 'Save as draft'} tone="quiet" disabled={!ready || send.isPending} onPress={() => void save('DRAFT')} />
        </>
      }
    >
      <Field label="Title" value={form.title} onChangeText={set('title')} />
      <Field label="Short summary" value={form.excerpt} onChangeText={set('excerpt')} multiline maxLength={300} style={{ minHeight: 80 }} />
      <Field label="Article" value={form.content} onChangeText={set('content')} multiline style={{ minHeight: 280 }} />
      <Text variant="small" color={theme.muted}>Start a line with ## for a heading, or with - for a list.</Text>
      {post && can(user?.role, 'deletePosts') ? <Button label="Delete this article" tone="danger" onPress={() => void remove()} /> : null}
    </Screen>
  );
}

export default function EditPost() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const query = useGet<Post>(`/blogs/${id}`, undefined, !isNew);
  if (isNew) return <Editor />;
  return query.data ? <Editor post={query.data} /> : <Screen><Load query={query}>{() => null}</Load></Screen>;
}
