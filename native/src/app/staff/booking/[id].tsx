import { useState } from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock, IndianRupee, Mail, MessageCircle, Phone } from 'lucide-react-native';
import { actionsFor, can, isOpen, STATUS, type FlowAction } from '../../../lib/flow';
import { clientMessage, clock, friendlyDate, fullName, longDate, matter, METHODS, rupees, sentence, shortRef, whatsAppLink, when } from '../../../lib/format';
import { useGet, useRefresh, useSend } from '../../../lib/hooks';
import type { Appointment } from '../../../lib/types';
import { useSession } from '../../../state/session';
import { useAsk } from '../../../ui/ask';
import { StatusBadge } from '../../../ui/booking';
import { Button, Card, Field, List, Load, Notice, Row, Screen, Section, Text } from '../../../ui/core';
import { Documents } from '../../../ui/documents';
import { space, useTheme } from '../../../ui/theme';

function Notes({ booking }: { booking: Appointment }) {
  const theme = useTheme();
  const send = useSend();
  const [note, setNote] = useState('');
  const add = () => send.mutate({ path: `/appointments/${booking.id}/notes`, body: { content: note.trim() } }, { onSuccess: () => setNote('') });
  return (
    <Section title="Private notes">
      {booking.notes?.map((n) => (
        <Card key={n.id}>
          <Text>{n.content}</Text>
          <Text variant="small" color={theme.muted}>{fullName(n.user)}, {when(n.createdAt)}</Text>
        </Card>
      ))}
      {send.error ? <Notice text={send.error.message} /> : null}
      <Field label="Add a note" hint="Clients never see notes." value={note} onChangeText={setNote} multiline />
      <Button label="Save note" tone="quiet" busy={send.isPending} disabled={!note.trim()} onPress={add} />
    </Section>
  );
}

export default function BookingDetail() {
  const theme = useTheme();
  const ask = useAsk();
  const { user } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGet<Appointment>(`/appointments/${id}`);
  const refresh = useRefresh(query);
  const send = useSend();
  const booking = query.data;

  const act = async (action: FlowAction) => {
    let reason: string | undefined;
    if (action.asks) {
      const answer = await ask({ title: `${action.label} this consultation?`, text: `${fullName(booking?.client)}, ${friendlyDate(booking!.preferredDate)} at ${clock(booking!.preferredTime)}`, confirm: `${action.label} consultation`, danger: true, reason: 'Reason (optional)' });
      if (!answer) return;
      reason = answer.reason || undefined;
    }
    send.mutate({ path: `/appointments/${id}/status`, method: 'PUT', body: { status: action.status, reason } });
  };

  const actions = booking ? actionsFor(booking.status) : [];
  const main = actions.filter((a) => a.tone === 'primary');
  const other = actions.filter((a) => a.tone !== 'primary');
  const pending = (action: FlowAction) => send.isPending && (send.variables?.body as { status?: string } | undefined)?.status === action.status;
  const button = (action: FlowAction) => <Button key={action.status} label={action.asks ? `${action.label} consultation` : action.label} tone={action.tone} busy={pending(action)} disabled={send.isPending} onPress={() => void act(action)} />;

  return (
    <Screen {...refresh} footer={main.length ? main.map(button) : undefined}>
      <Load query={query}>
        {(a) => {
          const { area, mode, text } = matter(a.description);
          const chat = a.client ? whatsAppLink(a.client.phone, clientMessage(a)) : null;
          return (
            <>
              {send.error ? <Notice text={send.error.message} /> : null}
              <View style={{ gap: space.sm }}>
                <StatusBadge status={a.status} />
                <Text variant="title">{fullName(a.client)}</Text>
                <Text variant="bold">{longDate(a.preferredDate)} at {clock(a.preferredTime)}</Text>
                {a.originalDate && a.status === 'RESCHEDULED' ? <Text variant="small" color={theme.muted}>Was {longDate(a.originalDate)} at {clock(a.originalTime ?? '')}</Text> : null}
              </View>

              <Card>
                {area ? <Text variant="label" color={theme.gold}>{area}</Text> : null}
                <Text>{text}</Text>
                <Text variant="small" color={theme.muted}>{[mode, `Reference ${shortRef(a.referenceNumber)}`].filter(Boolean).join('. ')}</Text>
              </Card>

              {a.client ? (
                <View style={{ gap: space.sm }}>
                  <View style={{ flexDirection: 'row', gap: space.sm }}>
                    <Button label="Call" icon={Phone} tone="quiet" style={{ flex: 1 }} onPress={() => void Linking.openURL(`tel:${a.client!.phone}`)} />
                    <Button label="Email" icon={Mail} tone="quiet" style={{ flex: 1 }} onPress={() => void Linking.openURL(`mailto:${a.client!.email}`)} />
                  </View>
                  {chat ? <Button label="Write on WhatsApp" icon={MessageCircle} tone="quiet" onPress={() => void Linking.openURL(chat)} /> : null}
                  <Button label="Open the client's record" tone="link" onPress={() => router.push({ pathname: '/staff/client/[id]', params: { id: a.client!.id } })} />
                </View>
              ) : null}

              {isOpen(a.status) ? <Button label="Move to a new time" icon={CalendarClock} tone="quiet" onPress={() => router.push({ pathname: '/staff/booking/move', params: { id: a.id } })} /> : null}
              {other.map(button)}

              <Section title="Documents">
                <Documents documents={a.documents ?? []} upload={{ path: '/documents/upload', query: { clientId: a.client?.id, appointmentId: a.id } }} canDelete={can(user?.role, 'deleteDocuments')} />
              </Section>

              <Section title="Payments">
                {a.payments?.length ? (
                  <List>{a.payments.map((p) => <Row key={p.id} title={rupees(p.amount)} subtitle={`${sentence(p.status)}, ${METHODS[p.method]}`} note={p.referenceNumber ?? undefined} />)}</List>
                ) : <Text color={theme.muted}>Nothing recorded.</Text>}
                {can(user?.role, 'recordPayments') ? <Button label="Record a payment" icon={IndianRupee} tone="quiet" onPress={() => router.push({ pathname: '/staff/payment/new', params: { appointmentId: a.id } })} /> : null}
              </Section>

              {can(user?.role, 'notes') ? <Notes booking={a} /> : null}

              <Section title="History">
                <List>
                  {(a.history ?? []).map((h) => (
                    <Row key={h.id} bold={false} title={h.previousStatus === h.newStatus ? 'Details changed' : STATUS[h.newStatus].label} subtitle={`${when(h.createdAt)}${h.changedByClient ? ', by the client' : ''}`} note={h.reason ?? undefined} />
                  ))}
                </List>
              </Section>
            </>
          );
        }}
      </Load>
    </Screen>
  );
}
