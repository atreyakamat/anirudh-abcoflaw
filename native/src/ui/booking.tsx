import { router } from 'expo-router';
import { STATUS } from '../lib/flow';
import { clock, friendlyDate, fullName, matter } from '../lib/format';
import type { Appointment, AppointmentStatus } from '../lib/types';
import { Badge, Row } from './core';

export const StatusBadge = ({ status, forClient }: { status: AppointmentStatus; forClient?: boolean }) => (
  <Badge label={forClient ? STATUS[status].clientLabel : STATUS[status].label} tone={STATUS[status].tone} />
);

export function BookingRow({ booking, hideDay, hideName, forClient }: { booking: Appointment; hideDay?: boolean; hideName?: boolean; forClient?: boolean }) {
  const { area, text } = matter(booking.description);
  const time = clock(booking.preferredTime);
  const timeText = hideDay ? time : `${friendlyDate(booking.preferredDate)}, ${time}`;
  return (
      <Row
        title={forClient || hideName ? timeText : fullName(booking.client)}
        subtitle={forClient || hideName ? undefined : timeText}
        note={area ?? text}
        right={<StatusBadge status={booking.status} forClient={forClient} />}
        onPress={() => router.push(forClient ? { pathname: '/client/consultation/[id]', params: { id: booking.id } } : { pathname: '/staff/booking/[id]', params: { id: booking.id } })}
      />
  );
}
