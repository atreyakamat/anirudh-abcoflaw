/** The practice works on Goa time. India has no daylight saving, so the offset is fixed. */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A calendar day at the office, as the midnight-UTC value the booking forms store in `preferredDate`.
 * Using the server's own clock would show yesterday's list until 5:30 every morning.
 */
export function officeDay(offsetDays = 0, now = new Date()): Date {
  const local = new Date(now.getTime() + IST_OFFSET_MS + offsetDays * DAY_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
}

/** The moment a consultation starts, or null when the stored time is not a clock time. */
export function consultationStart(preferredDate: Date, preferredTime: string): Date | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(preferredTime);
  if (!match) return null;
  const day = preferredDate.toISOString().slice(0, 10);
  return new Date(Date.parse(`${day}T${match[1].padStart(2, '0')}:${match[2]}:00Z`) - IST_OFFSET_MS);
}

export function formatOfficeDate(date: Date): string {
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function formatOfficeTime(time: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!match) return time;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
}
