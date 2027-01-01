import { useState } from 'react';
import { router } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { MessagesSquare, Plus } from 'lucide-react-native';
import { request } from '../../../lib/api';
import { ENQUIRY_STATUS } from '../../../lib/flow';
import { useRefresh } from '../../../lib/hooks';
import type { Enquiry, EnquiryStatus, Page } from '../../../lib/types';
import { Button, Choices, Empty, Field, List, Load, Screen } from '../../../ui/core';
import { EnquiryRow } from '../../../ui/enquiry';

type Filter = '' | EnquiryStatus;
const FILTERS: { value: Filter; label: string }[] = [{ value: '', label: 'All' }, ...(Object.keys(ENQUIRY_STATUS) as EnquiryStatus[]).map((value) => ({ value, label: ENQUIRY_STATUS[value].label }))];

export default function Enquiries() {
  const [status, setStatus] = useState<Filter>('');
  const [search, setSearch] = useState('');
  const text = search.trim();
  const enquiries = useInfiniteQuery({
    queryKey: ['enquiries', 'list', status, text],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => request<Page<Enquiry>>('/enquiries', { query: { status: status || undefined, search: text || undefined, page: pageParam, limit: 30 } }),
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
  });
  const refresh = useRefresh(enquiries);
  return (
    <Screen inTabs {...refresh}>
      <Button label="Add an enquiry" icon={Plus} onPress={() => router.push('/staff/enquiry/new')} />
      <Field label="Search enquiries" value={search} onChangeText={setSearch} placeholder="Name, phone, email or words" autoCorrect={false} />
      <Choices<Filter> value={status} onChange={setStatus} options={FILTERS} />
      <Load query={enquiries}>
        {({ pages }) => {
          const items = pages.flatMap((page) => page.items);
          return items.length ? <List>{items.map((enquiry) => <EnquiryRow key={enquiry.id} enquiry={enquiry} />)}</List> : <Empty icon={MessagesSquare} title="No enquiries here" text={status || text ? undefined : 'Messages from the website arrive here. Add calls and walk-ins yourself.'} />;
        }}
      </Load>
      {enquiries.hasNextPage ? <Button label="Show more" tone="quiet" busy={enquiries.isFetchingNextPage} onPress={() => void enquiries.fetchNextPage()} /> : null}
    </Screen>
  );
}
