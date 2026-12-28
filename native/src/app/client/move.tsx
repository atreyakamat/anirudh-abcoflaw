import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { clock, shortDate } from '../../lib/format';
import { useSend } from '../../lib/hooks';
import { Button, Field, Notice, Screen } from '../../ui/core';
import { WhenPicker, type When } from '../../ui/when';

export default function MoveConsultation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [slot, setSlot] = useState<When>({ day: '', time: '' });
  const [reason, setReason] = useState('');
  const send = useSend();
  const save = () =>
    send.mutate(
      { path: '/portal/appointments/reschedule', body: { appointmentId: id, preferredDate: slot.day, preferredTime: slot.time, reason: reason.trim() || undefined } },
      { onSuccess: () => router.back() },
    );
  return (
    <Screen footer={<>{send.error ? <Notice text={send.error.message} /> : null}<Button label={slot.time ? `Ask for ${shortDate(slot.day)}, ${clock(slot.time)}` : 'Pick a day and time'} disabled={!slot.time} busy={send.isPending} onPress={save} /></>}>
      <WhenPicker value={slot} onChange={setSlot} />
      <Field label="Reason (optional)" value={reason} onChangeText={setReason} maxLength={300} />
    </Screen>
  );
}
