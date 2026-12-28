import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { UserPlus, Users } from 'lucide-react-native';
import { request } from '../../../lib/api';
import { fullName } from '../../../lib/format';
import { useRefresh } from '../../../lib/hooks';
import type { Client, Page } from '../../../lib/types';
import { Button, Empty, Field, List, Load, Row, Screen } from '../../../ui/core';

export default function Clients() {
  const [search, setSearch] = useState('');
  const clients = useInfiniteQuery({
    queryKey: ['clients', 'list', search],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => request<Page<Client>>('/clients', { query: { search: search.trim(), page: pageParam, limit: 30, sortBy: 'firstName', sortOrder: 'asc' } }),
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
  });
  const refresh = useRefresh(clients);

  return (
    <Screen inTabs {...refresh}>
      <Field label="Find a client" value={search} onChangeText={setSearch} placeholder="Name, phone or email" autoCorrect={false} />
      <Load query={clients}>
        {({ pages }) => {
          const items = pages.flatMap((page) => page.items);
          if (!items.length) return <Empty icon={Users} title={search ? 'No client matches' : 'No clients yet'} text={search ? 'Check the spelling or try their number.' : 'Clients appear here after their first booking.'} />;
          return <List>{items.map((c) => <Row key={c.id} title={fullName(c)} subtitle={c.phone} onPress={() => router.push({ pathname: '/staff/client/[id]', params: { id: c.id } })} />)}</List>;
        }}
      </Load>
      {clients.hasNextPage ? <Button label="Show more" tone="quiet" busy={clients.isFetchingNextPage} onPress={() => void clients.fetchNextPage()} /> : null}
      <Button label="Add a client" icon={UserPlus} onPress={() => router.push('/staff/client/edit')} />
    </Screen>
  );
}
