import type { Appointment, PaymentMethod } from './types';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const IST_MS = 5.5 * 60 * 60 * 1000;

/** Today at the office as YYYY-MM-DD, wherever the phone is. */
export function today(offsetDays = 0, now = Date.now()): string {
  return new Date(now + IST_MS + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/** Consultation days are stored as midnight UTC, so the calendar day is the first ten characters. */
export const dayOf = (iso: string) => iso.slice(0, 10);

const parts = (day: string) => new Date(`${dayOf(day)}T00:00:00Z`);

export function shortDate(day: string): string {
  const d = parts(day);
  return `${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function longDate(day: string): string {
  const d = parts(day);
  return `${shortDate(day)} ${d.getUTCFullYear()}`;
}

export function friendlyDate(day: string, now = Date.now()): string {
  const value = dayOf(day);
  if (value === today(0, now)) return 'Today';
  if (value === today(1, now)) return 'Tomorrow';
  if (value === today(-1, now)) return 'Yesterday';
  // The year only helps when the date is far away.
  return Math.abs(Date.parse(value) - now) < 200 * 86_400_000 ? shortDate(day) : longDate(day);
}

export function monthTitle(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return `${FULL_MONTHS[m - 1]} ${year}`;
}

export function clock(time: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return time;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** The moment a consultation starts, or null if its stored time is not a clock time. */
export function startsAt(preferredDate: string, preferredTime: string): Date | null {
  if (!/^\d{1,2}:\d{2}$/.test(preferredTime)) return null;
  const ms = Date.parse(`${dayOf(preferredDate)}T${preferredTime.padStart(5, '0')}:00Z`) - IST_MS;
  return Number.isNaN(ms) ? null : new Date(ms);
}

export function when(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  const local = new Date(Date.parse(iso) + IST_MS).toISOString();
  return `${friendlyDate(local, now)}, ${clock(local.slice(11, 16))}`;
}

/** The office's clock time of a moment, like 9:42 AM. */
export const officeClock = (iso: string) => clock(new Date(Date.parse(iso) + IST_MS).toISOString().slice(11, 16));

/** The moment of an office clock time on a day. */
export const officeMoment = (day: string, time: string) => startsAt(day, time)?.toISOString() ?? null;

export function worked(inAt: string, outAt: string): string {
  const minutes = Math.round((Date.parse(outAt) - Date.parse(inAt)) / 60_000);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function rupees(amount: string | number): string {
  const value = Number(amount) || 0;
  const [whole, paise] = Math.abs(value).toFixed(2).split('.');
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${value < 0 ? '-' : ''}₹${head ? `${head},` : ''}${whole.slice(-3)}${paise === '00' ? '' : `.${paise}`}`;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The booking forms write "[Practice area] [Mode: VIDEO_CALL] the matter". */
export function matter(description: string): { area?: string; mode?: string; text: string } {
  const match = /^(?:\[([^\]:]+)\]\s*)?(?:\[Mode:\s*([A-Z_]+)\]\s*)?([\s\S]*)$/.exec(description)!;
  const mode = match[2] === 'VIDEO_CALL' ? 'Video or phone' : match[2] === 'IN_PERSON' ? 'In person' : undefined;
  return { area: match[1], mode, text: match[3].trim() };
}

export const describeMatter = (area: string, mode: string, text: string) =>
  `${area ? `[${area}] ` : ''}[Mode: ${mode}] ${text.trim()}`;

export const fullName = (person?: { firstName: string; lastName: string } | null) =>
  person ? `${person.firstName} ${person.lastName}`.trim() : 'Unknown client';

/** The server's references are 25 letters long. The last eight are enough to read out, and search finds them. */
export const shortRef = (reference: string) => (reference.length > 16 ? reference.slice(-8).toUpperCase() : reference);

export const METHODS: Record<PaymentMethod, string> = { GPAY: 'Google Pay', CASH: 'Cash', BANK_TRANSFER: 'Bank transfer' };

export const sentence = (code: string) => {
  const words = code.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export function whatsAppLink(phone: string, text = ''): string | null {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  const number = digits.length === 10 ? `91${digits}` : digits;
  if (number.length < 11 || number.length > 15) return null;
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** Ready-made wording for the person in the office to send themselves. */
export function clientMessage(appointment: Appointment): string {
  const { status, preferredDate, preferredTime, referenceNumber, client } = appointment;
  const time = `${longDate(preferredDate)} at ${clock(preferredTime)}`;
  const hello = `Hello ${client?.firstName ?? ''}`.trim();
  const tail = `Reference: ${shortRef(referenceNumber)}. AB & Co. Legal`;
  switch (status) {
    case 'CONFIRMED':
    case 'UPCOMING':
    case 'REMINDER_SENT':
      return `${hello}, your consultation is confirmed for ${time}. ${tail}`;
    case 'CANCELLED':
      return `${hello}, your consultation on ${time} is cancelled. ${tail}`;
    case 'REJECTED':
      return `${hello}, we are unable to take the consultation requested for ${time}. ${tail}`;
    default:
      return `${hello}, about your consultation request for ${time}. ${tail}`;
  }
}

/** Times that can be booked on a day, from the office's own hours. */
export function slotsBetween(start: string, end: string, minutes: number): string[] {
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const step = minutes >= 5 ? minutes : 30;
  const slots: string[] = [];
  for (let at = toMinutes(start); at + step <= toMinutes(end); at += step) {
    slots.push(`${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`);
  }
  return slots;
}

/** Six-week-safe month grid, Monday first; null cells pad the first week. */
export function monthCells(month: string): (string | null)[] {
  const [year, m] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  return cells;
}

export function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export const isSunday = (day: string) => parts(day).getUTCDay() === 0;
