import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { describeMatter, fullName } from '../../../lib/format';
import { useGet, useSend } from '../../../lib/hooks';
import { isEmail, isPhone, MODES, PRACTICE_AREAS } from '../../../lib/practice';
import type { Appointment, Client, ClientRecord, Page } from '../../../lib/types';
import { Button, Card, Choices, Field, List, Notice, Row, Screen, Section, Text } from '../../../ui/core';
import { space, useTheme } from '../../../ui/theme';
import { WhenPicker, type When } from '../../../ui/when';

export default function NewBooking() {
  const theme = useTheme();
  const { clientId, enquiryId, about } = useLocalSearchParams<{ clientId?: string; enquiryId?: string; about?: string }>();
  const preset = useGet<ClientRecord>(`/clients/${clientId}`, undefined, Boolean(clientId));
  const [chosen, setChosen] = useState<Client | null>(null);
  const client = chosen ?? preset.data ?? null;
  const [isNew, setIsNew] = useState(false);
  const [search, setSearch] = useState('');
  const matches = useGet<Page<Client>>('/clients', { search: search.trim(), limit: 5 }, search.trim().length > 1 && !client);
  const [person, setPerson] = useState({ firstName: '', lastName: '', phone: '', email: '' });
  const [area, setArea] = useState('');
  const [mode, setMode] = useState('IN_PERSON');
  const [text, setText] = useState((about ?? '').slice(0, 2000));
  const [slot, setSlot] = useState<When>({ day: '', time: '' });
  const send = useSend<Appointment>();

  const set = (key: keyof typeof person) => (value: string) => setPerson((old) => ({ ...old, [key]: value }));
  const personOk = person.firstName.trim() && person.lastName.trim() && isPhone(person.phone) && isEmail(person.email);
  const missing = !client && !(isNew && personOk) ? 'Choose or add the client' : text.trim().length < 10 ? 'Describe the matter in a sentence' : !slot.time ? 'Pick a day and time' : '';

  const finish = useSend();

  const save = () => {
    const who = client ? { clientId: client.id } : { firstName: person.firstName.trim(), lastName: person.lastName.trim(), phone: person.phone.trim(), email: person.email.trim().toLowerCase() };
    send.mutate(
      { path: '/appointments/office', body: { ...who, description: describeMatter(area, mode, text), preferredDate: slot.day, preferredTime: slot.time } },
      {
        onSuccess: ({ id }) => {
          // The consultation is booked either way; the enquiry can also be marked by hand.
          if (enquiryId) finish.mutate({ path: `/enquiries/${enquiryId}`, method: 'PUT', body: { status: 'BOOKED', followUpOn: null } });
          router.replace({ pathname: '/staff/booking/[id]', params: { id } });
        },
      },
    );
  };

  return (
    <Screen
      footer={
        <>
          {send.error ? <Notice text={send.error.message} /> : null}
          <Button label={missing || 'Book the consultation'} disabled={Boolean(missing)} busy={send.isPending} onPress={save} />
        </>
      }
    >
      <Section title="Client">
        {client ? (
          <Card>
            <Text variant="bold">{fullName(client)}</Text>
            <Text variant="small" color={theme.muted}>{client.phone}</Text>
            {clientId ? null : <Button label="Choose someone else" tone="link" onPress={() => setChosen(null)} style={{ alignSelf: 'flex-start' }} />}
          </Card>
        ) : isNew ? (
          <View style={{ gap: space.md }}>
            <Field label="First name" value={person.firstName} onChangeText={set('firstName')} />
            <Field label="Last name" value={person.lastName} onChangeText={set('lastName')} />
            <Field label="Phone" value={person.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={person.phone && !isPhone(person.phone) ? 'Enter a full phone number' : undefined} />
            <Field label="Email" value={person.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={person.email && !isEmail(person.email) ? 'Enter a full email address' : undefined} />
            <Button label="Find an existing client" tone="link" onPress={() => setIsNew(false)} />
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            <Field label="Find a client" value={search} onChangeText={setSearch} placeholder="Name, phone or email" autoCorrect={false} />
            {matches.data?.items.length ? <List>{matches.data.items.map((c) => <Row key={c.id} title={fullName(c)} subtitle={c.phone} onPress={() => setChosen(c)} />)}</List> : null}
            {matches.data && !matches.data.items.length ? <Text color={theme.muted}>Nobody matches.</Text> : null}
            <Button label="Add a new client" tone="quiet" onPress={() => setIsNew(true)} />
          </View>
        )}
      </Section>
      <Section title="Matter">
        <Choices label="Practice area (optional)" value={area} onChange={(value) => setArea(value === area ? '' : value)} options={PRACTICE_AREAS.map((value) => ({ value, label: value }))} />
        <Choices label="How you meet" value={mode} onChange={setMode} options={MODES} />
        <Field label="What it is about" value={text} onChangeText={setText} multiline maxLength={2000} />
      </Section>
      <Section title="When"><WhenPicker staff value={slot} onChange={setSlot} /></Section>
    </Screen>
  );
}
