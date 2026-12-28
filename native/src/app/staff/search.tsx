import { useDeferredValue, useState } from 'react';
import { router } from 'expo-router';
import { BriefcaseBusiness, IndianRupee, Newspaper, Search as SearchIcon, User } from 'lucide-react-native';
import { can } from '../../lib/flow';
import { useGet } from '../../lib/hooks';
import type { SearchHit } from '../../lib/types';
import { useSession } from '../../state/session';
import { Empty, Field, List, Load, Row, Screen, Text } from '../../ui/core';
import { useTheme } from '../../ui/theme';

const ICONS = { client: User, appointment: BriefcaseBusiness, blog: Newspaper, payment: IndianRupee };

function open({ type, id }: SearchHit) {
  if (type === 'client') router.push({ pathname: '/staff/client/[id]', params: { id } });
  else if (type === 'appointment') router.push({ pathname: '/staff/booking/[id]', params: { id } });
  else if (type === 'blog') router.push({ pathname: '/staff/post/[id]', params: { id } });
  else router.push('/staff/payments');
}

export default function Search() {
  const theme = useTheme();
  const { user } = useSession();
  const [text, setText] = useState('');
  const q = useDeferredValue(text.trim());
  const query = useGet<SearchHit[]>('/search', { q }, q.length > 1);

  return (
    <Screen>
      <Field label="Search" value={text} onChangeText={setText} placeholder="Client, reference or matter" autoFocus autoCorrect={false} />
      {q.length < 2 ? <Text color={theme.muted}>Type at least two letters.</Text> : (
        <Load query={query}>
          {(all) => {
            const hits = all.filter((hit) => hit.type !== 'blog' || can(user?.role, 'posts'));
            return hits.length
              ? <List>{hits.map((hit) => <Row key={`${hit.type}${hit.id}`} icon={ICONS[hit.type]} title={hit.title} subtitle={hit.subtitle} onPress={() => open(hit)} />)}</List>
              : <Empty icon={SearchIcon} title="Nothing found" text="Try a first name, a phone number or the reference." />;
          }}
        </Load>
      )}
    </Screen>
  );
}
