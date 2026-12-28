import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock } from 'lucide-react-native';
import { isOpen } from '../../../lib/flow';
import { clock, longDate, matter, shortRef } from '../../../lib/format';
import { useGet, useRefresh, useSend } from '../../../lib/hooks';
import type { Appointment, AppointmentStatus, Doc } from '../../../lib/types';
import { useAsk } from '../../../ui/ask';
import { StatusBadge } from '../../../ui/booking';
import { Button, Card, Load, Notice, Screen, Section, Text } from '../../../ui/core';
import { Documents } from '../../../ui/documents';
import { space, useTheme } from '../../../ui/theme';

const NEXT: Partial<Record<AppointmentStatus, string>> = {
  PENDING_REVIEW: 'The office is checking this time and will confirm it.',
  PENDING_LAWYER_CONFIRMATION: 'The office is checking this time and will confirm it.',
  RESCHEDULED: 'The office is checking the new time and will confirm it.',
  REJECTED: 'The office could not take this consultation. You can book another time.',
};

export default function Consultation() {
  const theme = useTheme();
  const ask = useAsk();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGet<{ appointments: Appointment[] }>('/portal/appointments');
  const files = useGet<{ documents: Doc[] }>('/portal/documents');
  const refresh = useRefresh(query, files);
  const send = useSend();

  const cancel = async () => {
    const answer = await ask({ title: 'Cancel this consultation?', text: 'The office is told straight away.', confirm: 'Cancel the consultation', danger: true, reason: 'Reason (optional)' });
    if (answer) send.mutate({ path: '/portal/appointments/cancel', body: { appointmentId: id, reason: answer.reason || undefined } });
  };

  return (
    <Screen {...refresh}>
      <Load query={query}>
        {({ appointments }) => {
          const a = appointments.find((item) => item.id === id);
          if (!a) return <Notice text="This consultation is no longer here." />;
          const { area, mode, text } = matter(a.description);
          return (
            <>
              {send.error ? <Notice text={send.error.message} /> : null}
              <View style={{ gap: space.sm }}>
                <StatusBadge status={a.status} forClient />
                <Text variant="title">{longDate(a.preferredDate)}</Text>
                <Text variant="bold">{clock(a.preferredTime)}</Text>
                {NEXT[a.status] ? <Text color={theme.muted}>{NEXT[a.status]}</Text> : null}
              </View>
              <Card>
                {area ? <Text variant="label" color={theme.gold}>{area}</Text> : null}
                <Text>{text}</Text>
                <Text variant="small" color={theme.muted}>{[mode, `Reference ${shortRef(a.referenceNumber)}`].filter(Boolean).join('. ')}</Text>
              </Card>
              {isOpen(a.status) ? (
                <>
                  <Button label="Ask for a new time" icon={CalendarClock} tone="quiet" onPress={() => router.push({ pathname: '/client/move', params: { id: a.id } })} />
                  <Button label="Cancel this consultation" tone="danger" busy={send.isPending} onPress={() => void cancel()} />
                </>
              ) : null}
              <Section title="Files for this consultation">
                <Load query={files}>{({ documents }) => <Documents documents={documents.filter((d) => d.appointmentId === a.id)} upload={isOpen(a.status) ? { path: '/portal/documents/upload', query: { appointmentId: a.id } } : undefined} />}</Load>
              </Section>
            </>
          );
        }}
      </Load>
    </Screen>
  );
}
