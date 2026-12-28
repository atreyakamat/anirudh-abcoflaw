import { useEffect } from 'react';
import { router } from 'expo-router';
import { CalendarPlus } from 'lucide-react-native';
import { scheduleClientReminders } from '../../../lib/alerts';
import { isOpen } from '../../../lib/flow';
import { useGet, useRefresh } from '../../../lib/hooks';
import type { Appointment } from '../../../lib/types';
import { useSession } from '../../../state/session';
import { BookingRow } from '../../../ui/booking';
import { Button, Empty, List, Load, Screen, Section, Text } from '../../../ui/core';

export default function ClientHome() {
  const { user, isDemo } = useSession();
  const query = useGet<{ appointments: Appointment[] }>('/portal/appointments');
  const refresh = useRefresh(query);
  const appointments = query.data?.appointments;

  useEffect(() => {
    if (appointments && !isDemo) void scheduleClientReminders(appointments);
  }, [appointments, isDemo]);

  return (
    <Screen inTabs {...refresh}>
      <Text variant="title">Hello, {user?.firstName}</Text>
      <Button label="Book a consultation" icon={CalendarPlus} onPress={() => router.push('/client/book')} />
      <Load query={query}>
        {({ appointments: all }) => {
          const next = all.filter((a) => isOpen(a.status)).sort((a, b) => a.preferredDate.localeCompare(b.preferredDate));
          const past = all.filter((a) => !isOpen(a.status));
          if (!all.length) return <Empty icon={CalendarPlus} title="No consultations yet" text="Book one and the office will confirm the time." />;
          return (
            <>
              {next.length ? <Section title="Coming up"><List>{next.map((a) => <BookingRow key={a.id} booking={a} forClient />)}</List></Section> : null}
              {past.length ? <Section title="Earlier"><List>{past.map((a) => <BookingRow key={a.id} booking={a} forClient />)}</List></Section> : null}
            </>
          );
        }}
      </Load>
    </Screen>
  );
}
