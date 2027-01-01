import { cn } from '@/lib/utils';
import type { Named } from '@/lib/office';

export type EnquiryStatus = 'NEW' | 'CONTACTED' | 'BOOKED' | 'CLOSED';

export interface Enquiry {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string;
  source: keyof typeof SOURCES;
  status: EnquiryStatus;
  followUpOn: string | null;
  createdAt: string;
  assignedTo: Named | null;
}

export interface EnquiryRecord extends Enquiry {
  client: Named | null;
  activity: { id: string; text: string; createdAt: string; user: Named | null }[];
}

export const SOURCES = { WEBSITE: 'Website', PHONE: 'Phone call', WHATSAPP: 'WhatsApp', WALK_IN: 'Walk-in', REFERRAL: 'Referral' } as const;

export const STATUSES: Record<EnquiryStatus, string> = { NEW: 'New', CONTACTED: 'Contacted', BOOKED: 'Booked', CLOSED: 'Closed' };

const TONES: Record<EnquiryStatus, string> = {
  NEW: 'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300',
  CONTACTED: 'bg-blue-100 text-blue-900 dark:bg-blue-500/15 dark:text-blue-300',
  BOOKED: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300',
  CLOSED: 'bg-muted text-muted-foreground',
};

export function EnquiryBadge({ status }: { status: EnquiryStatus }) {
  return <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium', TONES[status])}>{STATUSES[status]}</span>;
}

export const fieldClass = 'mt-1 min-h-11 w-full rounded-lg border bg-background px-3 text-sm';
export const primaryButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60';
export const quietButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium hover:bg-accent disabled:opacity-60';
