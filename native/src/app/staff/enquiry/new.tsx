import { useState } from 'react';
import { router } from 'expo-router';
import { ENQUIRY_SOURCE } from '../../../lib/flow';
import { useSend } from '../../../lib/hooks';
import { isEmail, isPhone } from '../../../lib/practice';
import type { Enquiry, EnquirySource } from '../../../lib/types';
import { Button, Choices, Field, Notice, Screen } from '../../../ui/core';

const SOURCES = (Object.keys(ENQUIRY_SOURCE) as EnquirySource[]).filter((source) => source !== 'WEBSITE').map((value) => ({ value, label: ENQUIRY_SOURCE[value] }));

export default function NewEnquiry() {
  const [source, setSource] = useState<EnquirySource>('PHONE');
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });
  const send = useSend<Enquiry>();
  const set = (key: keyof typeof form) => (value: string) => setForm((old) => ({ ...old, [key]: value }));
  const phoneOk = !form.phone || isPhone(form.phone);
  const emailOk = !form.email || isEmail(form.email);
  const missing = !form.name.trim() ? 'Write the name' : !form.phone && !form.email ? 'Add a phone or email' : !phoneOk || !emailOk ? 'Check the phone and email' : !form.message.trim() ? 'Write what they need' : '';

  const save = () =>
    send.mutate(
      { path: '/enquiries', body: { source, name: form.name.trim(), phone: form.phone.trim() || undefined, email: form.email.trim().toLowerCase() || undefined, message: form.message.trim() } },
      { onSuccess: ({ id }) => router.replace({ pathname: '/staff/enquiry/[id]', params: { id } }) },
    );

  return (
    <Screen footer={<>{send.error ? <Notice text={send.error.message} /> : null}<Button label={missing || 'Save the enquiry'} disabled={Boolean(missing)} busy={send.isPending} onPress={save} /></>}>
      <Choices<EnquirySource> label="How they reached you" value={source} onChange={setSource} options={SOURCES} />
      <Field label="Name" value={form.name} onChangeText={set('name')} maxLength={120} />
      <Field label="Phone" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={phoneOk ? undefined : 'Enter a full phone number'} />
      <Field label="Email (optional)" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={emailOk ? undefined : 'Enter a full email address'} />
      <Field label="What they need" value={form.message} onChangeText={set('message')} multiline maxLength={4000} />
    </Screen>
  );
}
