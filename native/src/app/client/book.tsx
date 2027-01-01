import { useState } from 'react';
import { router } from 'expo-router';
import { clock, describeMatter, longDate, shortRef } from '../../lib/format';
import { useSend } from '../../lib/hooks';
import { MODES, PRACTICE_AREAS } from '../../lib/practice';
import type { Appointment } from '../../lib/types';
import { useSession } from '../../state/session';
import { Button, Choices, Field, Notice, Screen, Section, Text } from '../../ui/core';
import { useTheme } from '../../ui/theme';
import { WhenPicker, type When } from '../../ui/when';

export default function Book() {
  const theme = useTheme();
  const { user } = useSession();
  const [area, setArea] = useState('');
  const [mode, setMode] = useState('IN_PERSON');
  const [text, setText] = useState('');
  const [slot, setSlot] = useState<When>({ day: '', time: '' });
  const send = useSend<Appointment>();
  const missing = !area ? 'Choose a practice area' : text.trim().length < 10 ? 'Say briefly what it is about' : !slot.time ? 'Pick a day and time' : '';

  const save = () =>
    send.mutate({
      path: '/portal/appointments',
      body: { description: describeMatter(area, mode, text), preferredDate: slot.day, preferredTime: slot.time },
    });

  if (send.data) {
    return (
      <Screen footer={<Button label="Done" onPress={() => router.back()} />}>
        <Text variant="title">Request sent</Text>
        <Text>{longDate(slot.day)} at {clock(slot.time)}</Text>
        <Text color={theme.muted}>The office checks this time and confirms it. Your reference is {shortRef(send.data.referenceNumber)}.</Text>
      </Screen>
    );
  }

  return (
    <Screen footer={<>{send.error ? <Notice text={send.error.message} /> : null}<Button label={missing || 'Send the request'} disabled={Boolean(missing)} busy={send.isPending} onPress={save} /></>}>
      <Text color={theme.muted}>Booking for {user?.firstName} {user?.lastName}</Text>
      <Section title="Matter">
        <Choices label="Practice area" value={area} onChange={setArea} options={PRACTICE_AREAS.map((value) => ({ value, label: value }))} />
        <Choices label="How you want to meet" value={mode} onChange={setMode} options={MODES} />
        <Field label="What it is about" value={text} onChangeText={setText} multiline maxLength={2000} hint="A sentence or two is enough. Share private details at the consultation." />
      </Section>
      <Section title="When"><WhenPicker value={slot} onChange={setSlot} /></Section>
    </Screen>
  );
}
