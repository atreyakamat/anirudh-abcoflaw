export type StaffRole = 'ADMIN' | 'LAWYER' | 'RECEPTIONIST';
export type Role = StaffRole | 'CLIENT';

export type AppointmentStatus =
  | 'PENDING_REVIEW'
  | 'PENDING_LAWYER_CONFIRMATION'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'RESCHEDULED'
  | 'UPCOMING'
  | 'REMINDER_SENT'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ARCHIVED';

export interface Person {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: Role;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface Client {
  id: string;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  notes?: string | null;
  createdAt: string;
  _count?: { appointments: number; payments: number };
}

export interface ClientRecord extends Client {
  appointments: Appointment[];
  payments: Payment[];
  documents: Doc[];
}

export interface HistoryEntry {
  id: string;
  previousStatus: AppointmentStatus | null;
  newStatus: AppointmentStatus;
  reason?: string | null;
  changedByClient?: string | null;
  createdAt: string;
}

export interface Note {
  id: string;
  content: string;
  createdAt: string;
  user?: { firstName: string; lastName: string };
}

export interface Appointment {
  id: string;
  clientId?: string;
  referenceNumber: string;
  description: string;
  preferredDate: string;
  preferredTime: string;
  originalDate?: string | null;
  originalTime?: string | null;
  status: AppointmentStatus;
  source?: string;
  createdAt: string;
  client?: Client;
  documents?: Doc[];
  payments?: Payment[];
  history?: HistoryEntry[];
  notes?: Note[];
}

export type PaymentMethod = 'CASH' | 'GPAY' | 'BANK_TRANSFER';
export type PaymentStatus = 'PENDING' | 'PAID' | 'PARTIAL' | 'VOID';

export interface Payment {
  id: string;
  appointmentId: string;
  clientId: string;
  /** Decimals travel as text so no paisa is lost. */
  amount: string | number;
  method: PaymentMethod;
  status: PaymentStatus;
  referenceNumber?: string | null;
  notes?: string | null;
  paidAt?: string | null;
  createdAt: string;
  client?: Client;
  appointment?: { id: string; referenceNumber: string; description: string };
}

export interface Doc {
  id: string;
  clientId?: string | null;
  appointmentId?: string | null;
  originalName: string;
  fileSize: number;
  mimeType: string;
  documentType: string;
  uploadedAt: string;
}

export interface Alert {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  data?: { appointmentId?: string; enquiryId?: string; kind?: string; email?: string; phone?: string | null } | null;
}

export interface Post {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content?: string;
  status: 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED';
  publishedAt?: string | null;
  createdAt: string;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  isVisible: boolean;
}

export interface StaffMember {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  isActive: boolean;
}

export interface Setting {
  key: string;
  value: unknown;
  category: string;
  isPublic: boolean;
}

export interface DashboardStats {
  todayAppointments: number;
  totalClients: number;
  totalRevenue: number;
  pendingPayments: { count: number; total: number };
  statusCounts: { status: AppointmentStatus; count: number }[];
  sourceCounts: { source: string; count: number }[];
  practiceInsights: {
    topPracticeArea: string | null;
    topPracticeShare: number;
    completionRate: number;
    totalAppointmentsCount: number;
  };
}

export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  createdAt: string;
  user?: { firstName: string; lastName: string } | null;
}

export interface Workflow {
  id: string;
  name: string;
  triggerEvent: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export type EnquiryStatus = 'NEW' | 'CONTACTED' | 'BOOKED' | 'CLOSED';
export type EnquirySource = 'WEBSITE' | 'PHONE' | 'WHATSAPP' | 'WALK_IN' | 'REFERRAL';
export interface Named {
  id: string;
  firstName: string;
  lastName: string;
}

export interface Enquiry {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  message: string;
  source: EnquirySource;
  status: EnquiryStatus;
  followUpOn?: string | null;
  createdAt: string;
  assignedTo?: Named | null;
}

export interface EnquiryRecord extends Enquiry {
  client?: Named | null;
  activity: { id: string; text: string; createdAt: string; user?: Named | null }[];
}

export interface WaitingEnquiries {
  fresh: number;
  followUps: number;
  items: Enquiry[];
}

export type TeamMember = Named & { role: StaffRole };

/** Parts of the CRM the practice can add when it wants them. */
export interface Extras {
  tasks: boolean;
  attendance: boolean;
}

export interface StaffTask {
  id: string;
  title: string;
  details?: string | null;
  dueOn?: string | null;
  doneAt?: string | null;
  assignedTo: Named;
  createdBy?: Named | null;
  createdAt: string;
}

export interface AttendanceDay {
  id: string;
  day: string;
  inAt: string;
  outAt?: string | null;
  correction?: string | null;
  user?: Named;
}

export interface AutomationSwitch {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  missing: string | null;
  sentCount: number;
  failedCount: number;
  lastSentAt: string | null;
}

export interface OutboxEvent {
  id: string;
  eventType: string;
  status: 'PENDING' | 'PROCESSING' | 'RETRY_PENDING' | 'COMPLETED' | 'DEAD_LETTER';
  attemptCount: number;
  lastError?: string | null;
  createdAt: string;
}

export interface SearchHit {
  type: 'client' | 'appointment' | 'blog' | 'payment';
  id: string;
  title: string;
  subtitle: string;
}

export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  /** Present only when the app runs in a browser. */
  webFile?: Blob;
}
