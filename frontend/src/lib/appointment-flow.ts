import type { AppointmentStatus } from '@/types';

/** Mirrors AppointmentsService.validTransitions in the backend; the server remains the authority. */
export const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING_REVIEW: ['PENDING_LAWYER_CONFIRMATION', 'CANCELLED'],
  PENDING_LAWYER_CONFIRMATION: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['UPCOMING', 'CANCELLED', 'RESCHEDULED'],
  REJECTED: ['ARCHIVED'],
  RESCHEDULED: ['CONFIRMED', 'CANCELLED'],
  UPCOMING: ['REMINDER_SENT', 'COMPLETED', 'CANCELLED'],
  REMINDER_SENT: ['COMPLETED', 'CANCELLED'],
  COMPLETED: ['ARCHIVED'],
  CANCELLED: ['ARCHIVED'],
  ARCHIVED: [],
};

export interface FlowAction {
  status: AppointmentStatus;
  label: string;
  tone: 'primary' | 'positive' | 'danger' | 'neutral';
  /** Destructive or hard-to-undo steps ask for confirmation and an optional reason. */
  needsReason: boolean;
}

const ACTIONS: Partial<Record<AppointmentStatus, Omit<FlowAction, 'status'>>> = {
  PENDING_LAWYER_CONFIRMATION: { label: 'Send for lawyer confirmation', tone: 'primary', needsReason: false },
  CONFIRMED: { label: 'Confirm', tone: 'positive', needsReason: false },
  REJECTED: { label: 'Reject', tone: 'danger', needsReason: true },
  CANCELLED: { label: 'Cancel', tone: 'danger', needsReason: true },
  RESCHEDULED: { label: 'Mark rescheduled', tone: 'neutral', needsReason: true },
  UPCOMING: { label: 'Mark upcoming', tone: 'primary', needsReason: false },
  REMINDER_SENT: { label: 'Reminder sent', tone: 'neutral', needsReason: false },
  COMPLETED: { label: 'Mark completed', tone: 'positive', needsReason: false },
  ARCHIVED: { label: 'Archive', tone: 'neutral', needsReason: false },
};

export function actionsFor(status: AppointmentStatus): FlowAction[] {
  return (STATUS_TRANSITIONS[status] ?? []).map((next) => ({ status: next, ...ACTIONS[next]! }));
}

export const TONE_CLASS: Record<FlowAction['tone'], string> = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
  positive: 'bg-green-600 text-white hover:bg-green-700',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  neutral: 'border bg-card hover:bg-accent',
};
