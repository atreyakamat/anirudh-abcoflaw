import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { clock, dayOf, longDate } from '../../../lib/format';
import { useGet, useSend } from '../../../lib/hooks';
import type { Appointment } from '../../../lib/types';
import { Button, Load, Notice, Screen, Text } from '../../../ui/core';
import { WhenPicker, type When } from '../../../ui/when';

export default function Move() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGet<Appointment>(`/appointments/${id}`);
  const send = useSend();
  const [choice, setChoice] = useState<When | null>(null);
  const value = choice ?? (query.data ? { day: dayOf(query.data.preferredDate), time: '' } : { day: '', time: '' });

  return (
    <Screen
      footer={
        <>
          {send.error ? <Notice text={send.error.message} /> : null}
          <Button
            label={value.time ? `Move to ${longDate(value.day)}, ${clock(value.time)}` : 'Pick a day and time'} disabled={!value.time} busy={send.isPending}
            onPress={() => send.mutate({ path: `/appointments/${id}`, method: 'PUT', body: { preferredDate: value.day, preferredTime: value.time } }, { onSuccess: () => router.back() })}
          />
        </>
      }
    >
      <Load query={query}>
        {(a) => (
          <>
            <Text>Now booked for {longDate(a.preferredDate)} at {clock(a.preferredTime)}.</Text>
            <WhenPicker staff exceptId={a.id} value={value} onChange={setChoice} />
          </>
        )}
      </Load>
    </Screen>
  );
}
