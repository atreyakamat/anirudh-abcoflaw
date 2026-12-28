import { useState } from 'react';
import { useGet, useSend } from '../../lib/hooks';
import type { Setting } from '../../lib/types';
import { Button, Choices, Field, Load, Notice, Screen, Section } from '../../ui/core';

const clockTime = (text: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text);

function Form({ settings }: { settings: Setting[] }) {
  const get = (key: string, fallback: string) => String(settings.find((s) => s.key === key)?.value ?? fallback);
  const [form, setForm] = useState({
    office_hours_start: get('office_hours_start', '10:00'),
    office_hours_end: get('office_hours_end', '17:00'),
    slot_interval: get('slot_interval', '30'),
    sunday_closed: get('sunday_closed', 'true'),
    reminder_before_hours: get('reminder_before_hours', '24'),
  });
  const [saved, setSaved] = useState(false);
  const send = useSend();
  const set = (key: keyof typeof form) => (value: string) => {
    setSaved(false);
    setForm((old) => ({ ...old, [key]: value }));
  };
  const hoursOk = clockTime(form.office_hours_start) && clockTime(form.office_hours_end) && form.office_hours_start < form.office_hours_end;

  const save = async () => {
    const typed: Record<string, unknown> = { ...form, slot_interval: Number(form.slot_interval), sunday_closed: form.sunday_closed === 'true', reminder_before_hours: Number(form.reminder_before_hours) };
    for (const key of Object.keys(form) as (keyof typeof form)[]) {
      const known = settings.find((s) => s.key === key);
      if (known && String(known.value) === form[key]) continue;
      // Everything here except the reminder time decides what clients can pick, so the booking form has to read it.
      await send.mutateAsync({ path: `/settings/${key}`, method: 'PUT', body: { value: typed[key], ...(known ? {} : { category: 'appointment', isPublic: key !== 'reminder_before_hours' }) } });
    }
    setSaved(true);
  };

  return (
    <Screen
      footer={
        <>
          {send.error ? <Notice text={send.error.message} /> : null}
          {saved ? <Notice tone="good" text="Saved. New bookings use these hours." /> : null}
          <Button label="Save" disabled={!hoursOk} busy={send.isPending} onPress={() => void save().catch(() => {})} />
        </>
      }
    >
      <Section title="Office hours">
        <Field label="Opens at" value={form.office_hours_start} onChangeText={set('office_hours_start')} keyboardType="numbers-and-punctuation" maxLength={5} hint="24-hour time, like 10:00" error={clockTime(form.office_hours_start) ? undefined : 'Write the time like 10:00'} />
        <Field label="Closes at" value={form.office_hours_end} onChangeText={set('office_hours_end')} keyboardType="numbers-and-punctuation" maxLength={5} error={hoursOk ? undefined : 'Write a time after opening, like 17:00'} />
        <Choices label="Sundays" value={form.sunday_closed} onChange={set('sunday_closed')} options={[{ value: 'true', label: 'Closed' }, { value: 'false', label: 'Open' }]} />
      </Section>
      <Section title="Bookings">
        <Choices label="Time between bookings" value={form.slot_interval} onChange={set('slot_interval')} options={['15', '30', '45', '60'].map((value) => ({ value, label: `${value} min` }))} />
        <Choices label="Remind clients" value={form.reminder_before_hours} onChange={set('reminder_before_hours')} options={[{ value: '4', label: '4 hours before' }, { value: '24', label: 'A day before' }, { value: '48', label: '2 days before' }]} />
      </Section>
    </Screen>
  );
}

export default function Office() {
  const query = useGet<Setting[]>('/settings/all');
  return query.data ? <Form settings={query.data} /> : <Screen><Load query={query}>{() => null}</Load></Screen>;
}
