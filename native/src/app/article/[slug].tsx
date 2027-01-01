import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useGet } from '../../lib/hooks';
import type { Post } from '../../lib/types';
import { Load, Screen, Text } from '../../ui/core';
import { space } from '../../ui/theme';

/** Articles use a small part of Markdown: headings, lists and bold. */
function Body({ content }: { content: string }) {
  return (
    <View style={{ gap: space.sm }}>
      {content.split('\n').map((line, index) => {
        const plain = line.replace(/\*\*|__|`/g, '').trim();
        if (!plain) return null;
        if (plain.startsWith('#')) return <Text key={index} variant="heading" style={{ marginTop: space.sm }}>{plain.replace(/^#+\s*/, '')}</Text>;
        if (/^[-*]\s/.test(plain)) return <Text key={index} style={{ paddingLeft: space.md }}>{'\u2022'} {plain.slice(2)}</Text>;
        return <Text key={index}>{plain}</Text>;
      })}
    </View>
  );
}

export default function Article() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const query = useGet<Post>(`/blogs/slug/${slug}`);
  return (
    <Screen>
      <Load query={query}>{(post) => <><Text variant="title">{post.title}</Text><Body content={post.content ?? ''} /></>}</Load>
    </Screen>
  );
}
