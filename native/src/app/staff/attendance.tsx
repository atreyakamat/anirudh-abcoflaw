import { useState } from 'react';
import { View } from 'react-native';
import { CalendarClock, ChevronLeft, ChevronRight, LogIn, LogOut } from 'lucide-react-native';
import { can } from '../../lib/flow';
import { dayOf, friendlyDate, fullName, monthTitle, officeClock, officeMoment, shiftMonth, today, worked } from '../../lib/format';
import { useGet, useRefresh, useSend } from '../../lib/hooks';
import type { AttendanceDay } from '../../lib/types';
import { useSession } from '../../state/session';
import { Button, Card, Empty, Field, List, Load, Notice, Row, Screen, Section, Text } from '../../ui/core';
import { space, useTheme } from '../../ui/theme';

const typed = (iso: string) => new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(11, 16);
const clockTime = (text: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text);

function Correct({ row, close }: { row: AttendanceDay; close: () => void }) {
  const send = useSend();
  const [inAt, setIn] = useState(typed(row.inAt));
  const [outAt, setOut] = useState(row.outAt ? typed(row.outAt) : '');
  const [reason, setReason] = useState('');
  const ok = clockTime(inAt) && (!outAt || clockTime(outAt)) && reason.trim().length > 2;
  const save = () =>
    send.mutate(
      { path: `/attendance/${row.id}`, method: 'PUT', body: { inAt: officeMoment(row.day, inAt), outAt: outAt ? officeMoment(row.day, outAt) : null, reason: reason.trim() } },
      { onSuccess: close },
    );
  return (
    <Card>
      <Text variant="bold">{fullName(row.user)}, {friendlyDate(row.day)}</Text>
      {send.error ? <Notice text={send.error.message} /> : null}
      <Field label="Started at" value={inAt} onChangeText={setIn} keyboardType="numbers-and-punctuation" maxLength={5} hint="24-hour time, like 09:30" />
      <Field label="Finished at" value={outAt} onChangeText={setOut} keyboardType="numbers-and-punctuation" maxLength={5} hint="Leave empty if they are still working" />
      <Field label="Why it is changed" value={reason} onChangeText={setReason} maxLength={300} />
      <Button label="Save the change" disabled={!ok} busy={send.isPending} onPress={save} />
      <Button label="Cancel" tone="link" onPress={close} />
    </Card>
  );
}

export default function Attendance() {
  const theme = useTheme();
  const { user } = useSession();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [fixing, setFixing] = useState<string | null>(null);
  const now = useGet<{ day: AttendanceDay | null }>('/attendance/today');
  const rows = useGet<AttendanceDay[]>('/attendance', { month });
  const refresh = useRefresh(now, rows);
  const send = useSend();
  const everyone = can(user?.role, 'attendanceOfAll');
  return (
    <Screen {...refresh}>
      {send.error ? <Notice text={send.error.message} /> : null}
      <Load query={now}>
        {({ day }) => (
          <Card>
            <Text variant="bold">{!day ? 'You have not checked in today' : day.outAt ? `You worked ${worked(day.inAt, day.outAt)} today` : `You checked in at ${officeClock(day.inAt)}`}</Text>
            {!day ? <Button label="Check in" icon={LogIn} busy={send.isPending} onPress={() => send.mutate({ path: '/attendance/check-in' })} /> : null}
            {day && !day.outAt ? <Button label="Check out" icon={LogOut} busy={send.isPending} onPress={() => send.mutate({ path: '/attendance/check-out' })} /> : null}
            <Text variant="small" color={theme.muted}>Only the time is kept, never where you are.</Text>
          </Card>
        )}
      </Load>
      <Section title={everyone ? "Everyone's days" : 'Your days'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button label="Earlier" icon={ChevronLeft} tone="link" onPress={() => setMonth(shiftMonth(month, -1))} />
          <Text variant="bold">{monthTitle(month)}</Text>
          <Button label="Later" icon={ChevronRight} tone="link" disabled={month >= today().slice(0, 7)} onPress={() => setMonth(shiftMonth(month, 1))} />
        </View>
        <Load query={rows}>
          {(items) => {
            const row = items.find((item) => item.id === fixing);
            if (row) return <Correct key={row.id} row={row} close={() => setFixing(null)} />;
            return items.length ? (
              <List>
                {items.map((item) => (
                  <Row
                    key={item.id} title={everyone ? `${fullName(item.user)}, ${friendlyDate(dayOf(item.day))}` : friendlyDate(dayOf(item.day))}
                    subtitle={`${officeClock(item.inAt)} to ${item.outAt ? `${officeClock(item.outAt)}, ${worked(item.inAt, item.outAt)}` : 'no check-out'}`}
                    note={item.correction ? `Changed: ${item.correction}` : undefined} onPress={everyone ? () => setFixing(item.id) : undefined}
                  />
                ))}
              </List>
            ) : <Empty icon={CalendarClock} title="Nothing recorded this month" />;
          }}
        </Load>
      </Section>
    </Screen>
  );
}
