import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { request } from '../lib/api';
import { clock, dayOf, isSunday, longDate, monthCells, monthTitle, shiftMonth, slotsBetween, startsAt, today } from '../lib/format';
import type { Appointment, Setting } from '../lib/types';
import { Chip, Loading, Text } from './core';
import { radius, space, useTheme } from './theme';

interface MonthProps {
  month: string;
  onMonth: (month: string) => void;
  selected: string;
  onSelect: (day: string) => void;
  /** Number of consultations on a day, shown as a dot. */
  marks?: Record<string, number>;
  isBlocked?: (day: string) => boolean;
}

export function Month({ month, onMonth, selected, onSelect, marks = {}, isBlocked }: MonthProps) {
  const theme = useTheme();
  const arrow = (label: string, by: number, Icon: typeof ChevronLeft) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onMonth(shiftMonth(month, by))} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={22} color={theme.text} />
    </Pressable>
  );
  return (
    <View style={{ backgroundColor: theme.card, borderRadius: radius, borderWidth: 1, borderColor: theme.border, padding: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {arrow('Previous month', -1, ChevronLeft)}
        <Text variant="heading">{monthTitle(month)}</Text>
        {arrow('Next month', 1, ChevronRight)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((name) => (
          <Text key={name} variant="small" color={theme.muted} style={{ width: `${100 / 7}%`, textAlign: 'center' }}>{name}</Text>
        ))}
        {monthCells(month).map((day, index) => {
          if (!day) return <View key={`pad${index}`} style={{ width: `${100 / 7}%` }} />;
          const blocked = isBlocked?.(day) ?? false;
          const chosen = day === selected;
          const count = marks[day] ?? 0;
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${longDate(day)}${count ? `, ${count} booked` : ''}`}
              accessibilityState={{ selected: chosen, disabled: blocked }}
              disabled={blocked}
              onPress={() => onSelect(day)}
              style={{ width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: chosen ? theme.primary : 'transparent', borderWidth: day === today() && !chosen ? 1 : 0, borderColor: theme.gold }}>
                <Text variant={chosen || day === today() ? 'bold' : 'body'} color={chosen ? theme.onPrimary : blocked ? theme.border : theme.text}>{Number(day.slice(8))}</Text>
                {count ? <View style={{ position: 'absolute', bottom: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: chosen ? theme.onPrimary : theme.gold }} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export interface When {
  day: string;
  time: string;
}

/** Office hours and slot length come from the practice's own settings, with the website's hours as the fallback. */
export function useOffice() {
  const { data, isPending } = useQuery({ queryKey: ['settings', 'public'], queryFn: () => request<Setting[]>('/settings'), staleTime: 5 * 60_000 });
  const get = (key: string) => data?.find((setting) => setting.key === key)?.value;
  const time = (key: string, fallback: string) => (/^\d{2}:\d{2}$/.test(String(get(key))) ? String(get(key)) : fallback);
  return {
    isPending,
    slots: slotsBetween(time('office_hours_start', '10:00'), time('office_hours_end', '17:00'), Number(get('slot_interval')) || 30),
    closedSundays: get('sunday_closed') !== false,
  };
}

/** Day and time in one go. Staff also see which times are already taken; the public API never tells clients that. */
export function WhenPicker({ value, onChange, staff, exceptId }: { value: When; onChange: (value: When) => void; staff?: boolean; exceptId?: string }) {
  const theme = useTheme();
  const office = useOffice();
  const [month, setMonth] = useState((value.day || today()).slice(0, 7));
  const taken = useQuery({
    queryKey: ['calendar', value.day, 'taken'],
    enabled: Boolean(staff && value.day),
    queryFn: () => request<Appointment[]>('/calendar/appointments', { query: { startDate: `${value.day}T00:00:00.000Z`, endDate: `${value.day}T23:59:59.999Z` } }),
  });
  const busy = new Set(
    taken.data?.filter((a) => a.id !== exceptId && a.status !== 'REJECTED' && dayOf(a.preferredDate) === value.day).map((a) => a.preferredTime),
  );

  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label">Day</Text>
      <Month
        month={month}
        onMonth={setMonth}
        selected={value.day}
        onSelect={(day) => onChange({ day, time: '' })}
        isBlocked={(day) => day < today() || (office.closedSundays && isSunday(day))}
      />
      {value.day ? (
        <>
          <Text variant="label">Time on {longDate(value.day)}</Text>
          {office.isPending || taken.isLoading ? <Loading /> : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {office.slots.map((time) => {
                const past = (startsAt(value.day, time)?.getTime() ?? 0) < Date.now();
                return <Chip key={time} label={clock(time)} selected={time === value.time} disabled={past || busy.has(time)} onPress={() => onChange({ day: value.day, time })} />;
              })}
            </View>
          )}
          <Text variant="small" color={theme.muted}>{staff ? 'Crossed-out times are taken or have passed.' : 'The office confirms the time after you ask for it.'}</Text>
        </>
      ) : null}
    </View>
  );
}
