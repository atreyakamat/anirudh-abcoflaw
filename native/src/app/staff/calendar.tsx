import { useState } from 'react';
import { router } from 'expo-router';
import { CalendarDays, Plus } from 'lucide-react-native';
import { dayOf, longDate, shiftMonth, today } from '../../lib/format';
import { useGet, useRefresh } from '../../lib/hooks';
import type { Appointment } from '../../lib/types';
import { BookingRow } from '../../ui/booking';
import { Button, Empty, List, Load, Screen, Section } from '../../ui/core';
import { Month } from '../../ui/when';

export default function Calendar() {
  const [day, setDay] = useState(today());
  const [month, setMonth] = useState(today().slice(0, 7));
  const query = useGet<Appointment[]>('/calendar/appointments', { startDate: `${month}-01T00:00:00.000Z`, endDate: `${shiftMonth(month, 1)}-01T00:00:00.000Z` });
  const refresh = useRefresh(query);
  const items = (query.data ?? []).filter((a) => a.status !== 'REJECTED');
  const marks: Record<string, number> = {};
  for (const a of items) marks[dayOf(a.preferredDate)] = (marks[dayOf(a.preferredDate)] ?? 0) + 1;
  const change = (next: string) => {
    setMonth(next);
    setDay(next === today().slice(0, 7) ? today() : `${next}-01`);
  };

  return (
    <Screen {...refresh}>
      <Month month={month} onMonth={change} selected={day} onSelect={setDay} marks={marks} />
      <Section title={longDate(day)}>
        <Load query={query}>
          {() => {
            const list = items.filter((a) => dayOf(a.preferredDate) === day).sort((a, b) => a.preferredTime.localeCompare(b.preferredTime));
            return list.length ? <List>{list.map((a) => <BookingRow key={a.id} booking={a} hideDay />)}</List> : <Empty icon={CalendarDays} title="Nothing on this day" />;
          }}
        </Load>
      </Section>
      <Button label="Book a consultation" icon={Plus} onPress={() => router.push('/staff/booking/new')} />
    </Screen>
  );
}
