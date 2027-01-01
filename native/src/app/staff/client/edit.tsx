import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useGet, useSend } from '../../../lib/hooks';
import { isEmail, isPhone } from '../../../lib/practice';
import type { Client } from '../../../lib/types';
import { Button, Field, Load, Notice, Screen } from '../../../ui/core';

const BLANK = { firstName: '', lastName: '', phone: '', email: '', notes: '' };

function Form({ id, start }: { id?: string; start: typeof BLANK }) {
  const [form, setForm] = useState(start);
  const send = useSend<Client>();
  const set = (key: keyof typeof BLANK) => (value: string) => setForm((old) => ({ ...old, [key]: value }));
  const ready = form.firstName.trim() && form.lastName.trim() && isPhone(form.phone) && isEmail(form.email);
  const save = () =>
    send.mutate(
      { path: id ? `/clients/${id}` : '/clients', method: id ? 'PUT' : 'POST', body: { firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone.trim(), email: form.email.trim().toLowerCase(), notes: form.notes.trim() } },
      { onSuccess: (client) => (id ? router.back() : router.replace({ pathname: '/staff/client/[id]', params: { id: client.id } })) },
    );

  return (
    <Screen footer={<>{send.error ? <Notice text={send.error.message} /> : null}<Button label={id ? 'Save changes' : 'Add the client'} disabled={!ready} busy={send.isPending} onPress={save} /></>}>
      <Field label="First name" value={form.firstName} onChangeText={set('firstName')} />
      <Field label="Last name" value={form.lastName} onChangeText={set('lastName')} />
      <Field label="Phone" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" hint="The client signs in with this number." error={form.phone && !isPhone(form.phone) ? 'Enter a full phone number' : undefined} />
      <Field label="Email" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={form.email && !isEmail(form.email) ? 'Enter a full email address' : undefined} />
      <Field label="Office note (optional)" value={form.notes} onChangeText={set('notes')} multiline hint="Only staff see this." />
    </Screen>
  );
}

export default function EditClient() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const query = useGet<Client>(`/clients/${id}`, undefined, Boolean(id));
  if (!id) return <Form start={BLANK} />;
  if (!query.data) return <Screen><Load query={query}>{() => null}</Load></Screen>;
  const { firstName, lastName, phone, email, notes } = query.data;
  return <Form id={id} start={{ firstName, lastName, phone, email, notes: notes ?? '' }} />;
}
