import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Mail, MessageCircle, Pencil, Phone, Plus } from 'lucide-react-native';
import { can } from '../../../lib/flow';
import { fullName, METHODS, rupees, sentence, whatsAppLink, when } from '../../../lib/format';
import { useGet, useRefresh } from '../../../lib/hooks';
import type { ClientRecord } from '../../../lib/types';
import { useSession } from '../../../state/session';
import { BookingRow } from '../../../ui/booking';
import { Button, Card, List, Load, Row, Screen, Section, Text } from '../../../ui/core';
import { Documents } from '../../../ui/documents';
import { space, useTheme } from '../../../ui/theme';

export default function ClientDetail() {
  const theme = useTheme();
  const { user } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGet<ClientRecord>(`/clients/${id}`);
  const refresh = useRefresh(query);

  return (
    <Screen {...refresh} footer={query.data ? <Button label="Book a consultation" icon={Plus} onPress={() => router.push({ pathname: '/staff/booking/new', params: { clientId: id } })} /> : undefined}>
      <Load query={query}>
        {(c) => {
          const chat = whatsAppLink(c.phone);
          return (
            <>
              <View>
                <Text variant="title">{fullName(c)}</Text>
                <Text color={theme.muted}>{c.phone}</Text>
                <Text color={theme.muted}>{c.email}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button label="Call" icon={Phone} tone="quiet" style={{ flex: 1 }} onPress={() => void Linking.openURL(`tel:${c.phone}`)} />
                <Button label="Email" icon={Mail} tone="quiet" style={{ flex: 1 }} onPress={() => void Linking.openURL(`mailto:${c.email}`)} />
              </View>
              {chat ? <Button label="WhatsApp" icon={MessageCircle} tone="quiet" onPress={() => void Linking.openURL(chat)} /> : null}
              {c.notes ? <Card><Text variant="label">Office note</Text><Text>{c.notes}</Text></Card> : null}
              <Button label="Edit details" icon={Pencil} tone="link" onPress={() => router.push({ pathname: '/staff/client/edit', params: { id } })} />
              <Section title="Consultations">
                {c.appointments.length ? <List>{c.appointments.map((a) => <BookingRow key={a.id} booking={a} hideName />)}</List> : <Text color={theme.muted}>None yet.</Text>}
              </Section>
              <Section title="Documents"><Documents documents={c.documents} upload={{ path: '/documents/upload', query: { clientId: c.id } }} canDelete={can(user?.role, 'deleteDocuments')} /></Section>
              <Section title="Payments">
                {c.payments.length ? <List>{c.payments.map((p) => <Row key={p.id} title={rupees(p.amount)} subtitle={`${sentence(p.status)}, ${METHODS[p.method]}`} note={when(p.paidAt ?? p.createdAt)} />)}</List> : <Text color={theme.muted}>Nothing recorded.</Text>}
              </Section>
            </>
          );
        }}
      </Load>
    </Screen>
  );
}
