const IST_MS = 5.5 * 60 * 60 * 1000;

export interface Named {
  id: string;
  firstName: string;
  lastName: string;
}

export const personName = (person?: Named | null) => (person ? `${person.firstName} ${person.lastName}`.trim() : '');

/** A day at the office as YYYY-MM-DD, wherever the reader is. */
export const officeDay = (offset = 0) => new Date(Date.now() + IST_MS + offset * 86_400_000).toISOString().slice(0, 10);

/** Days are stored as midnight UTC, so they are also read in UTC. */
export const dayLabel = (day: string) => new Date(`${day.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export const momentLabel = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** The office's clock time of a moment, as a time field wants it: 09:42. */
export const officeTime = (iso: string) => new Date(Date.parse(iso) + IST_MS).toISOString().slice(11, 16);

export const officeMoment = (day: string, time: string) => new Date(Date.parse(`${day.slice(0, 10)}T${time}:00Z`) - IST_MS).toISOString();

export const requestError = (error: any) => {
  const message = error?.response?.data?.message;
  return (Array.isArray(message) ? message[0] : message) ?? 'That did not work. Please try again.';
};
