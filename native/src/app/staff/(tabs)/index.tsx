import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { BellRing, CalendarCheck, Plus } from 'lucide-react-native';
import { turnOnAlerts } from '../../../lib/alerts';
import { shortDate, today } from '../../../lib/format';
import { useGet, useRefresh } from '../../../lib/hooks';
import { read } from '../../../lib/storage';
import type { Appointment, Page, WaitingEnquiries } from '../../../lib/types';
import { useSession } from '../../../state/session';
import { BookingRow } from '../../../ui/booking';
import { EnquiryRow } from '../../../ui/enquiry';
import { Button, Card, Empty, List, Load, Notice, Screen, Section, Text } from '../../../ui/core';
import { useTheme } from '../../../ui/theme';

function AlertsPrompt() {
  const { isDemo } = useSession();
  const [state, setState] = useState<'hidden' | 'ask' | 'refused'>('hidden');
  useEffect(() => {
    if (!isDemo) void read('phoneAlerts').then((on) => setState(on === null ? 'ask' : 'hidden'));
  }, [isDemo]);
  if (state === 'hidden') return null;
  if (state === 'refused') return <Notice tone="warn" text="Alerts are off for this app in your phone's settings. You can turn them on there." />;
  return (
    <Card>
      <Text variant="bold">Get told about new bookings</Text>
      <Text variant="small">Your phone tells you, also when the app is closed. Names never show on the lock screen.</Text>
      <Button label="Turn on alerts" icon={BellRing} tone="quiet" onPress={() => void turnOnAlerts(true).then((on) => setState(on ? 'hidden' : 'refused'))} />
    </Card>
  );
}

export default function Today() {
  const theme = useTheme();
  const { user } = useSession();
  const bookings = useGet<Appointment[]>('/calendar/appointments', { startDate: `${today()}T00:00:00.000Z`, endDate: `${today()}T23:59:59.999Z` });
  // The lawyer answers what the desk has checked; everyone else starts with what has just come in.
  const waitingFor = user?.role === 'LAWYER' ? 'PENDING_LAWYER_CONFIRMATION' : 'PENDING_REVIEW';
  const waiting = useGet<Page<Appointment>>('/appointments', { status: waitingFor, limit: 20, sortBy: 'preferredDate', sortOrder: 'asc' });
  const moved = useGet<Page<Appointment>>('/appointments', { status: 'RESCHEDULED', limit: 20, sortBy: 'preferredDate', sortOrder: 'asc' });
  const enquiries = useGet<WaitingEnquiries>('/enquiries/waiting');
  const refresh = useRefresh(bookings, waiting, moved, enquiries);
  const needsAnswer = [...(waiting.data?.items ?? []), ...(moved.data?.items ?? [])];

  return (
    <Screen inTabs {...refresh}>
      <View>
        <Text variant="title">Hello, {user?.firstName}</Text>
        <Text color={theme.muted}>{shortDate(today())}</Text>
      </View>
      <AlertsPrompt />
      <Section title="Today's consultations">
        <Load query={bookings}>
          {(items) => {
            const active = items.filter((a) => a.status !== 'REJECTED');
            return active.length ? <List>{active.map((a) => <BookingRow key={a.id} booking={a} hideDay />)}</List> : <Empty icon={CalendarCheck} title="Nothing booked today" />;
          }}
        </Load>
      </Section>
      <Section title="Waiting for an answer">
        <Load query={waiting}>
          {() => (needsAnswer.length ? <List>{needsAnswer.map((a) => <BookingRow key={a.id} booking={a} />)}</List> : <Text color={theme.muted}>You are up to date.</Text>)}
        </Load>
      </Section>
      {enquiries.data?.items.length ? <Section title="Enquiries to answer"><List>{enquiries.data.items.map((enquiry) => <EnquiryRow key={enquiry.id} enquiry={enquiry} />)}</List></Section> : null}
      <Button label="Book a consultation" icon={Plus} onPress={() => router.push('/staff/booking/new')} />
    </Screen>
  );
}
