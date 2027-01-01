import { useState } from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarPlus, Mail, MessageCircle, Phone, UserRound } from 'lucide-react-native';
import { ENQUIRY_SOURCE, ENQUIRY_STATUS } from '../../../lib/flow';
import { dayOf, friendlyDate, fullName, today, whatsAppLink, when } from '../../../lib/format';
import { useGet, useRefresh, useSend } from '../../../lib/hooks';
import { isEmail, isPhone } from '../../../lib/practice';
import type { EnquiryRecord, TeamMember } from '../../../lib/types';
import { Badge, Button, Card, Choices, Field, List, Load, Notice, Row, Screen, Section, Text } from '../../../ui/core';
import { space, useTheme } from '../../../ui/theme';

const FOLLOW_UPS = [1, 3, 7];

function Details({ enquiry }: { enquiry: EnquiryRecord }) {
  const theme = useTheme();
  const team = useGet<TeamMember[]>('/enquiries/team');
  const send = useSend<EnquiryRecord>();
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const path = `/enquiries/${enquiry.id}`;
  const change = (body: Record<string, unknown>) => send.mutate({ path, method: 'PUT', body });
  const open = enquiry.status === 'NEW' || enquiry.status === 'CONTACTED';
  const chat = enquiry.phone ? whatsAppLink(enquiry.phone, `Hello ${enquiry.name.split(' ')[0]}, this is AB & Co. Legal about your enquiry.`) : null;
  const incomplete = !enquiry.client && !(enquiry.phone && enquiry.email);
  const followUp = enquiry.followUpOn ? dayOf(enquiry.followUpOn) : '';
  const days = [...new Set([...(followUp ? [followUp] : []), ...FOLLOW_UPS.map((offset) => today(offset))])].sort((a, b) => a.localeCompare(b));

  // A consultation belongs to a client record, so the enquiry gets one on the way to the booking form.
  const book = async () => {
    const { client } = enquiry.client ? enquiry : await send.mutateAsync({ path: `${path}/client` });
    if (client) router.push({ pathname: '/staff/booking/new', params: { clientId: client.id, enquiryId: enquiry.id, about: enquiry.message } });
  };

  return (
    <>
      {send.error ? <Notice text={send.error.message} /> : null}
      <View style={{ gap: space.sm }}>
        <Badge {...ENQUIRY_STATUS[enquiry.status]} />
        <Text variant="title">{enquiry.name}</Text>
        <Text variant="small" color={theme.muted}>{ENQUIRY_SOURCE[enquiry.source]}, {when(enquiry.createdAt)}</Text>
      </View>
      <Card><Text selectable>{enquiry.message}</Text></Card>

      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {enquiry.phone ? <Button label="Call" icon={Phone} tone="quiet" style={{ flex: 1 }} onPress={() => void Linking.openURL(`tel:${enquiry.phone}`)} /> : null}
          {enquiry.email ? <Button label="Email" icon={Mail} tone="quiet" style={{ flex: 1 }} onPress={() => void Linking.openURL(`mailto:${enquiry.email}`)} /> : null}
        </View>
        {chat ? <Button label="Write on WhatsApp" icon={MessageCircle} tone="quiet" onPress={() => void Linking.openURL(chat)} /> : null}
      </View>

      {open ? (
        <Section title="Next step">
          {incomplete ? (
            <Card>
              <Text variant="small">A booking needs both a phone number and an email address.</Text>
              {enquiry.phone ? null : <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />}
              {enquiry.email ? null : <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />}
              <Button
                label="Save" tone="quiet" busy={send.isPending} disabled={!(enquiry.phone || isPhone(phone)) || !(enquiry.email || isEmail(email))}
                onPress={() => change({ ...(enquiry.phone ? {} : { phone: phone.trim() }), ...(enquiry.email ? {} : { email: email.trim().toLowerCase() }) })}
              />
            </Card>
          ) : <Button label="Book a consultation" icon={CalendarPlus} busy={send.isPending} onPress={() => void book().catch(() => {})} />}
          <Choices label="Follow up" value={followUp} onChange={(day) => change({ followUpOn: day === followUp ? null : day })} options={days.map((day) => ({ value: day, label: friendlyDate(day) }))} />
          {team.data && team.data.length > 1 ? (
            <Choices label="Who looks after it" value={enquiry.assignedTo?.id ?? ''} onChange={(id) => change({ assignedToId: id === enquiry.assignedTo?.id ? null : id })} options={team.data.map((person) => ({ value: person.id, label: fullName(person) }))} />
          ) : null}
        </Section>
      ) : null}

      {enquiry.client ? <Button label="Open the client's record" icon={UserRound} tone="link" onPress={() => router.push({ pathname: '/staff/client/[id]', params: { id: enquiry.client!.id } })} /> : null}

      <Section title="What was done">
        {enquiry.activity.length ? <List>{enquiry.activity.map((a) => <Row key={a.id} bold={false} title={a.text} subtitle={[a.user ? fullName(a.user) : '', when(a.createdAt)].filter(Boolean).join(', ')} />)}</List> : <Text color={theme.muted}>Nothing yet.</Text>}
        <Field label="Write what you did" value={note} onChangeText={setNote} multiline maxLength={2000} placeholder="Called, will send the papers on Monday" />
        <Button label="Add" tone="quiet" disabled={!note.trim()} busy={send.isPending} onPress={() => send.mutate({ path: `${path}/activity`, body: { text: note.trim() } }, { onSuccess: () => setNote('') })} />
      </Section>

      {open ? <Button label="Close this enquiry" tone="link" disabled={send.isPending} onPress={() => change({ status: 'CLOSED', followUpOn: null })} /> : <Button label="Open it again" tone="link" disabled={send.isPending} onPress={() => change({ status: 'CONTACTED' })} />}
    </>
  );
}

export default function EnquiryPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGet<EnquiryRecord>(`/enquiries/${id}`);
  const refresh = useRefresh(query);
  return <Screen {...refresh}><Load query={query}>{(enquiry) => <Details enquiry={enquiry} />}</Load></Screen>;
}
