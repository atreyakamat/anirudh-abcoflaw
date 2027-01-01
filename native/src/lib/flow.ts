import type { AppointmentStatus, EnquirySource, EnquiryStatus, StaffRole } from './types';

/** Mirrors AppointmentsService.validTransitions in the backend; the server stays the authority (see flow.test.ts). */
export const TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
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

export type Tone = 'neutral' | 'info' | 'good' | 'warn' | 'bad';

export const STATUS: Record<AppointmentStatus, { label: string; clientLabel: string; tone: Tone }> = {
  PENDING_REVIEW: { label: 'New request', clientLabel: 'Being reviewed', tone: 'warn' },
  PENDING_LAWYER_CONFIRMATION: { label: 'Awaiting lawyer', clientLabel: 'Being reviewed', tone: 'warn' },
  CONFIRMED: { label: 'Confirmed', clientLabel: 'Confirmed', tone: 'good' },
  REJECTED: { label: 'Declined', clientLabel: 'Not available', tone: 'bad' },
  RESCHEDULED: { label: 'New time to confirm', clientLabel: 'New time requested', tone: 'info' },
  UPCOMING: { label: 'Upcoming', clientLabel: 'Coming up', tone: 'good' },
  REMINDER_SENT: { label: 'Reminded', clientLabel: 'Coming up', tone: 'good' },
  COMPLETED: { label: 'Completed', clientLabel: 'Completed', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', clientLabel: 'Cancelled', tone: 'bad' },
  ARCHIVED: { label: 'Archived', clientLabel: 'Closed', tone: 'neutral' },
};

export interface FlowAction {
  status: AppointmentStatus;
  label: string;
  tone: 'primary' | 'danger' | 'quiet';
  /** Hard-to-undo steps ask first and take a reason. */
  asks: boolean;
}

const ACTIONS: Partial<Record<AppointmentStatus, Omit<FlowAction, 'status'>>> = {
  PENDING_LAWYER_CONFIRMATION: { label: 'Send to the lawyer', tone: 'primary', asks: false },
  CONFIRMED: { label: 'Confirm', tone: 'primary', asks: false },
  REJECTED: { label: 'Decline', tone: 'danger', asks: true },
  CANCELLED: { label: 'Cancel', tone: 'danger', asks: true },
  UPCOMING: { label: 'Mark as upcoming', tone: 'quiet', asks: false },
  REMINDER_SENT: { label: 'Mark as reminded', tone: 'quiet', asks: false },
  COMPLETED: { label: 'Mark as completed', tone: 'primary', asks: false },
  ARCHIVED: { label: 'Archive', tone: 'quiet', asks: false },
};

/** Next steps for a consultation. Moving it to a new time has its own screen, so it is not listed here. */
export function actionsFor(status: AppointmentStatus): FlowAction[] {
  return TRANSITIONS[status].flatMap((next) => {
    const action = ACTIONS[next];
    return action ? [{ status: next, ...action }] : [];
  });
}

const OPEN: AppointmentStatus[] = [
  'PENDING_REVIEW',
  'PENDING_LAWYER_CONFIRMATION',
  'CONFIRMED',
  'RESCHEDULED',
  'UPCOMING',
  'REMINDER_SENT',
];

export const isOpen = (status: AppointmentStatus) => OPEN.includes(status);
export const isAgreed = (status: AppointmentStatus) => ['CONFIRMED', 'UPCOMING', 'REMINDER_SENT'].includes(status);

export type Ability =
  | 'notes'
  | 'recordPayments'
  | 'deleteDocuments'
  | 'insights'
  | 'posts'
  | 'faqs'
  | 'deletePosts'
  | 'team'
  | 'automations'
  | 'extras'
  | 'attendanceOfAll'
  | 'audit'
  | 'settings';

const ABILITIES: Record<Ability, StaffRole[]> = {
  notes: ['ADMIN', 'LAWYER'],
  recordPayments: ['ADMIN', 'RECEPTIONIST'],
  deleteDocuments: ['ADMIN', 'RECEPTIONIST'],
  insights: ['ADMIN', 'LAWYER'],
  posts: ['ADMIN', 'LAWYER'],
  faqs: ['ADMIN', 'LAWYER'],
  deletePosts: ['ADMIN'],
  team: ['ADMIN'],
  automations: ['ADMIN', 'LAWYER'],
  extras: ['ADMIN', 'LAWYER'],
  attendanceOfAll: ['ADMIN', 'LAWYER'],
  audit: ['ADMIN'],
  settings: ['ADMIN'],
};

export const can = (role: string | undefined, ability: Ability) =>
  ABILITIES[ability].includes(role as StaffRole);

export const ENQUIRY_STATUS: Record<EnquiryStatus, { label: string; tone: Tone }> = {
  NEW: { label: 'New', tone: 'warn' },
  CONTACTED: { label: 'Contacted', tone: 'info' },
  BOOKED: { label: 'Booked', tone: 'good' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};

export const ENQUIRY_SOURCE: Record<EnquirySource, string> = { WEBSITE: 'Website', PHONE: 'Phone call', WHATSAPP: 'WhatsApp', WALK_IN: 'Walk-in', REFERRAL: 'Referral' };
