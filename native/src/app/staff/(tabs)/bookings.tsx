import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { BriefcaseBusiness, CalendarDays, Plus } from 'lucide-react-native';
import { request } from '../../../lib/api';
import { STATUS } from '../../../lib/flow';
import { today } from '../../../lib/format';
import { useRefresh } from '../../../lib/hooks';
import type { Appointment, AppointmentStatus, Page } from '../../../lib/types';
import { BookingRow } from '../../../ui/booking';
import { Button, Chip, Empty, Field, List, Load, Screen } from '../../../ui/core';
import { space } from '../../../ui/theme';

type Filter = 'NEXT' | AppointmentStatus;
const FILTERS: Filter[] = ['NEXT', 'PENDING_REVIEW', 'PENDING_LAWYER_CONFIRMATION', 'RESCHEDULED', 'CONFIRMED', 'UPCOMING', 'COMPLETED', 'CANCELLED', 'REJECTED', 'ARCHIVED'];

export default function Bookings() {
  const [filter, setFilter] = useState<Filter>('NEXT');
  const [search, setSearch] = useState('');
  const query = filter === 'NEXT' && !search ? { startDate: `${today()}T00:00:00.000Z` } : { status: filter === 'NEXT' ? undefined : filter };
  const bookings = useInfiniteQuery({
    queryKey: ['appointments', 'list', filter, search],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => request<Page<Appointment>>('/appointments', { query: { ...query, search: search.trim(), page: pageParam, limit: 25, sortBy: 'preferredDate', sortOrder: filter === 'NEXT' ? 'asc' : 'desc' } }),
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
  });
  const refresh = useRefresh(bookings);

  return (
    <Screen inTabs {...refresh}>
      <Field label="Find a consultation" value={search} onChangeText={setSearch} placeholder="Client name or reference" autoCorrect={false} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.md }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.md }}>
        {FILTERS.map((value) => <Chip key={value} label={value === 'NEXT' ? 'From today' : STATUS[value].label} selected={filter === value} onPress={() => setFilter(value)} />)}
      </ScrollView>
      <Load query={bookings}>
        {({ pages }) => {
          const items = pages.flatMap((page) => page.items);
          return items.length ? <List>{items.map((a) => <BookingRow key={a.id} booking={a} />)}</List> : <Empty icon={BriefcaseBusiness} title="No consultations here" text="Try another filter or a different name." />;
        }}
      </Load>
      {bookings.hasNextPage ? <Button label="Show more" tone="quiet" busy={bookings.isFetchingNextPage} onPress={() => void bookings.fetchNextPage()} /> : null}
      <Button label="Open the calendar" tone="quiet" icon={CalendarDays} onPress={() => router.push('/staff/calendar')} />
      <Button label="Book a consultation" icon={Plus} onPress={() => router.push('/staff/booking/new')} />
    </Screen>
  );
}
