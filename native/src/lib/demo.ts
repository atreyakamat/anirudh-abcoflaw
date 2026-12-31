import { ApiError, type RequestOptions } from './api';
import { TRANSITIONS, isOpen } from './flow';
import { describeMatter, today } from './format';
import type {
  Alert, Appointment, AutomationSwitch, AppointmentStatus, AuditEntry, Client, Doc, Faq, Page, Payment, Person, Post, Setting, StaffMember, StaffRole,
} from './types';

/**
 * An invented practice that lives only in the phone's memory, so the app can be tried with no server.
 * Every name, number and matter here is made up. It answers the same paths as the real API.
 */

let next = 200;
const id = (kind: string) => `demo-${kind}-${++next}`;
const now = () => new Date().toISOString();
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const day = (offset: number) => `${today(offset)}T00:00:00.000Z`;
const fail = (message: string, status = 400): never => {
  throw new ApiError(message, status);
};
const page = <T>(items: T[]): Page<T> => ({ items, total: items.length, page: 1, totalPages: 1, hasNextPage: false });
const has = (text: string | undefined, search: unknown) => !search || (text ?? '').toLowerCase().includes(String(search).toLowerCase());

export const DEMO_STAFF: Record<StaffRole, Person> = {
  LAWYER: { id: 'demo-lawyer', email: 'lawyer@demo.example', firstName: 'Demo', lastName: 'Lawyer', role: 'LAWYER' },
  RECEPTIONIST: { id: 'demo-desk', email: 'desk@demo.example', firstName: 'Demo', lastName: 'Receptionist', role: 'RECEPTIONIST' },
  ADMIN: { id: 'demo-admin', email: 'admin@demo.example', firstName: 'Demo', lastName: 'Admin', role: 'ADMIN' },
};
export const DEMO_CLIENT: Person = {
  id: 'demo-c1', email: 'asha@demo.example', phone: '90000 00001', firstName: 'Asha', lastName: 'Example', role: 'CLIENT',
};

function build() {
  const client = (n: number, firstName: string, notes?: string): Client => ({
    id: `demo-c${n}`, firstName, lastName: 'Example', email: `${firstName.toLowerCase()}@demo.example`, phone: `90000 0000${n}`, notes, createdAt: ago(n * 90),
  });
  const clients = [
    client(1, 'Asha', 'Prefers a call in the evening'), client(2, 'Rohan'), client(3, 'Meera'), client(4, 'Joseph'), client(5, 'Kavita'),
  ];

  const booking = (n: number, who: number, offset: number, time: string, status: AppointmentStatus, area: string, text: string, mode = 'IN_PERSON'): Appointment => ({
    id: `demo-a${n}`, clientId: `demo-c${who}`, referenceNumber: `DEMO-10${n}`, preferredDate: day(offset), preferredTime: time, status,
    description: describeMatter(area, mode, text), source: n % 2 ? 'WEBSITE' : 'RECEPTIONIST', createdAt: ago(40 + n * 6), notes: [],
    history: [{ id: `demo-h${n}`, previousStatus: null, newStatus: 'PENDING_REVIEW', reason: 'Appointment created', createdAt: ago(40 + n * 6) }],
  });
  const appointments = [
    booking(1, 1, 0, '11:00', 'UPCOMING', 'Property', 'Checking the papers for a flat before signing.'),
    booking(2, 2, 0, '15:30', 'CONFIRMED', 'Business', 'Partnership agreement for a small shop.', 'VIDEO_CALL'),
    booking(3, 3, 1, '10:30', 'PENDING_LAWYER_CONFIRMATION', 'Family and succession', 'Questions about a will.'),
    booking(4, 4, 2, '12:00', 'PENDING_REVIEW', 'Property', 'Boundary question with a neighbour.'),
    booking(5, 5, 4, '14:00', 'RESCHEDULED', 'Notary', 'Papers for a passport office.'),
    booking(6, 1, -20, '10:00', 'COMPLETED', 'Notary', 'Attested copies of a degree.'),
  ];

  const payments: Payment[] = [
    { id: 'demo-p1', appointmentId: 'demo-a6', clientId: 'demo-c1', amount: '1000', method: 'GPAY', status: 'PAID', referenceNumber: 'DEMO-PAY-1', paidAt: ago(480), createdAt: ago(480) },
    { id: 'demo-p2', appointmentId: 'demo-a2', clientId: 'demo-c2', amount: '1000', method: 'CASH', status: 'PENDING', createdAt: ago(20) },
  ];
  const documents: Doc[] = [
    { id: 'demo-d1', clientId: 'demo-c1', appointmentId: 'demo-a1', originalName: 'Sale agreement (sample).pdf', fileSize: 248_000, mimeType: 'application/pdf', documentType: 'PDF', uploadedAt: ago(30) },
    { id: 'demo-d2', clientId: 'demo-c3', appointmentId: 'demo-a3', originalName: 'Family tree (sample).jpg', fileSize: 610_000, mimeType: 'image/jpeg', documentType: 'JPG', uploadedAt: ago(12) },
  ];
  const alerts: Alert[] = [
    { id: 'demo-n1', type: 'APPOINTMENT_CREATED', title: 'New consultation request', message: 'Joseph Example asked for a consultation', isRead: false, createdAt: ago(1), data: { appointmentId: 'demo-a4' } },
    { id: 'demo-n2', type: 'SYSTEM', title: 'Website enquiry from Nisha Example', message: 'nisha@demo.example\nDo you handle tenancy agreements?', isRead: false, createdAt: ago(5), data: { kind: 'WEBSITE_ENQUIRY', email: 'nisha@demo.example', phone: null } },
    { id: 'demo-n3', type: 'APPOINTMENT_REMINDER', title: 'Consultation coming up', message: 'Asha Example, today at 11:00 AM', isRead: true, createdAt: ago(20), data: { appointmentId: 'demo-a1' } },
  ];
  const posts: Post[] = [
    { id: 'demo-b1', title: 'What to bring to a first consultation', slug: 'first-consultation', excerpt: 'A short checklist, written for the demo.', content: '## Before you come\n\n- A photo ID\n- Any letter or notice you received\n- Your questions, written down\n\nThis is sample text for the demo, not legal advice.', status: 'PUBLISHED', publishedAt: ago(200), createdAt: ago(210) },
    { id: 'demo-b2', title: 'Draft: how a sale deed is registered', slug: 'sale-deed', excerpt: 'Not published yet.', content: 'Sample draft for the demo.', status: 'DRAFT', createdAt: ago(50) },
  ];
  const faqs: Faq[] = [
    { id: 'demo-f1', question: 'How do I change my consultation time?', answer: 'Open the consultation and choose New time. The office confirms it.', isVisible: true },
    { id: 'demo-f2', question: 'Can I meet by video?', answer: 'Yes. Choose Video or phone when you book.', isVisible: true },
  ];
  const staff: StaffMember[] = (Object.keys(DEMO_STAFF) as StaffRole[]).map((role) => ({
    ...DEMO_STAFF[role], role, username: role.toLowerCase(), isActive: true,
  }));
  const automation = (id: string, title: string, description: string, sentCount: number): AutomationSwitch => ({
    id, title, description, enabled: true, missing: null, sentCount, failedCount: 0, lastSentAt: sentCount ? ago(3) : null,
  });
  const switches = [
    automation('staff-alerts', 'Booking alerts for staff', 'New requests, changes and cancellations reach staff phones right away.', 12),
    automation('enquiry-alerts', 'Website enquiry alerts', "A message sent through the contact form reaches the front desk's phones right away.", 4),
    automation('client-updates', 'Booking messages to clients', 'Clients get a WhatsApp message when staff confirm, move, decline or cancel.', 9),
    automation('client-reminders', 'Consultation reminders', 'Clients get one WhatsApp reminder before a confirmed consultation.', 6),
  ];
  const settings: Setting[] = [
    { key: 'office_hours_start', value: '10:00', category: 'office_hours', isPublic: true },
    { key: 'office_hours_end', value: '17:00', category: 'office_hours', isPublic: true },
    { key: 'slot_interval', value: 30, category: 'appointment', isPublic: true },
    { key: 'sunday_closed', value: true, category: 'office_hours', isPublic: true },
    { key: 'reminder_before_hours', value: 24, category: 'notifications', isPublic: false },
  ];
  const audit: AuditEntry[] = [
    { id: 'demo-l1', action: 'STATUS_CHANGE', entity: 'APPOINTMENT', createdAt: ago(3), user: DEMO_STAFF.LAWYER },
    { id: 'demo-l2', action: 'CREATE', entity: 'PAYMENT', createdAt: ago(20), user: DEMO_STAFF.RECEPTIONIST },
  ];
  return { clients, appointments, payments, documents, alerts, posts, faqs, staff, settings, audit, switches };
}

let db = build();
export function resetDemo() {
  db = build();
}

const find = <T extends { id: string }>(list: T[], key: string): T => list.find((item) => item.id === key) ?? fail('Not found', 404);
const withClient = (a: Appointment): Appointment => ({ ...a, client: db.clients.find((c) => c.id === a.clientId) });

function assertFree(date: string, time: string, except?: string) {
  const taken = db.appointments.some(
    (a) => a.id !== except && a.preferredDate.slice(0, 10) === date.slice(0, 10) && a.preferredTime === time && isOpen(a.status),
  );
  if (taken) fail('That time is no longer available. Please choose another time.', 409);
}

function move(a: Appointment, status: AppointmentStatus, reason?: string, byClient = false) {
  a.history = [
    { id: id('h'), previousStatus: a.status, newStatus: status, reason, changedByClient: byClient ? a.clientId : null, createdAt: now() },
    ...(a.history ?? []),
  ];
  a.status = status;
}

function tell(title: string, a: Appointment) {
  const who = withClient(a).client;
  db.alerts.unshift({ id: id('n'), type: 'SYSTEM', title, message: `${who?.firstName} ${who?.lastName}`, isRead: false, createdAt: now(), data: { appointmentId: a.id } });
}

function book(body: any, clientId?: string): Appointment {
  assertFree(body.preferredDate, body.preferredTime);
  let client = db.clients.find((c) => c.id === (clientId ?? body.clientId) || (body.email && c.email === body.email));
  if (!client) {
    client = { id: id('c'), firstName: body.firstName, lastName: body.lastName, email: body.email, phone: body.phone, createdAt: now() };
    db.clients.unshift(client);
  }
  const created: Appointment = {
    id: id('a'), clientId: client.id, referenceNumber: `DEMO-${next}`, description: body.description, preferredDate: `${body.preferredDate.slice(0, 10)}T00:00:00.000Z`,
    preferredTime: body.preferredTime, status: 'PENDING_REVIEW', source: body.source, createdAt: now(), notes: [], history: [],
  };
  db.appointments.unshift(created);
  tell('New consultation request', created);
  return created;
}

function addFile({ file, query }: RequestOptions, clientId?: string): Doc {
  const created: Doc = {
    id: id('d'), clientId: clientId ?? (query?.clientId as string), appointmentId: (query?.appointmentId as string) ?? null,
    originalName: file!.name, fileSize: file!.size, mimeType: file!.mimeType, documentType: file!.name.split('.').pop()!.toUpperCase(), uploadedAt: now(),
  };
  db.documents.unshift(created);
  return created;
}

function clientSide(path: string, options: RequestOptions, me: Person): unknown {
  const body = options.body as any;
  const mine = db.appointments.filter((a) => a.clientId === me.id);
  const own = (key: string) => mine.find((a) => a.id === key) ?? fail('Not found', 404);

  switch (`${options.method ?? 'GET'} ${path}`) {
    case 'GET /portal/me':
      return { ok: true, client: me };
    case 'GET /portal/appointments':
      return { ok: true, appointments: [...mine].sort((a, b) => b.preferredDate.localeCompare(a.preferredDate)) };
    case 'GET /portal/documents':
      return { ok: true, documents: db.documents.filter((d) => d.clientId === me.id) };
    case 'POST /portal/documents/upload':
      return { ok: true, document: addFile(options, me.id) };
    case 'POST /portal/appointments/reschedule': {
      const a = own(body.appointmentId);
      if (!isOpen(a.status)) fail('This consultation can no longer be rescheduled');
      assertFree(body.preferredDate, body.preferredTime, a.id);
      Object.assign(a, { originalDate: a.preferredDate, originalTime: a.preferredTime, preferredDate: `${body.preferredDate.slice(0, 10)}T00:00:00.000Z`, preferredTime: body.preferredTime });
      move(a, 'RESCHEDULED', body.reason, true);
      tell('Consultation rescheduled by the client', a);
      return { ok: true, appointment: a };
    }
    case 'POST /portal/appointments/cancel': {
      const a = own(body.appointmentId);
      if (!isOpen(a.status)) fail('This consultation can no longer be cancelled');
      move(a, 'CANCELLED', body.reason, true);
      tell('Consultation cancelled by the client', a);
      return { ok: true, appointment: a };
    }
    case 'POST /portal/appointments':
      return book(body, me.id);
    default:
      return shared(path);
  }
}

function shared(path: string): unknown {
  if (path === '/settings') return db.settings.filter((s) => s.isPublic);
  if (path === '/faqs') return db.faqs.filter((f) => f.isVisible);
  if (path === '/blogs/published') return page(db.posts.filter((p) => p.status === 'PUBLISHED'));
  if (path.startsWith('/blogs/slug/')) return db.posts.find((p) => p.slug === path.split('/').pop()) ?? fail('Not found', 404);
  return fail('This is not part of the demo', 404);
}

function staffSide(path: string, options: RequestOptions, me: Person): unknown {
  const { method = 'GET', query = {}, body: raw } = options;
  const body = raw as any;
  const [, area, key, action] = path.split('/');
  const reads = method === 'GET';

  switch (area) {
    case 'appointments': {
      if (reads && !key) {
        const { status, search, startDate, endDate } = query;
        return page(
          db.appointments
            .map(withClient)
            .filter((a) => (!status || a.status === status) && (has(a.client?.firstName, search) || has(a.description, search)))
            .filter((a) => (!startDate || a.preferredDate >= startDate) && (!endDate || a.preferredDate <= endDate))
            .sort((a, b) => a.preferredDate.localeCompare(b.preferredDate) || a.preferredTime.localeCompare(b.preferredTime)),
        );
      }
      if (key === 'office') return book(body);
      const a = find(db.appointments, key);
      if (reads) {
        return { ...withClient(a), documents: db.documents.filter((d) => d.appointmentId === a.id), payments: db.payments.filter((p) => p.appointmentId === a.id) };
      }
      if (action === 'status') {
        if (!TRANSITIONS[a.status].includes(body.status)) fail('This consultation has already moved on');
        move(a, body.status, body.reason);
      } else if (action === 'notes') {
        a.notes = [...(a.notes ?? []), { id: id('note'), content: body.content, createdAt: now(), user: me }];
      } else {
        const date = body.preferredDate ? `${body.preferredDate.slice(0, 10)}T00:00:00.000Z` : a.preferredDate;
        assertFree(date, body.preferredTime ?? a.preferredTime, a.id);
        Object.assign(a, body, { preferredDate: date });
        move(a, a.status, 'Appointment updated');
      }
      return withClient(a);
    }
    case 'calendar': {
      const { startDate = '', endDate = '' } = query as Record<string, string>;
      return db.appointments
        .filter((a) => a.preferredDate >= startDate && a.preferredDate <= endDate && !['CANCELLED', 'ARCHIVED'].includes(a.status))
        .map(withClient);
    }
    case 'clients': {
      if (reads && !key) return page(db.clients.filter((c) => has(`${c.firstName} ${c.lastName} ${c.email} ${c.phone}`, query.search)));
      if (!key) {
        if (db.clients.some((c) => c.email === body.email)) fail('A client with this email already exists', 409);
        const created: Client = { id: id('c'), createdAt: now(), ...body };
        db.clients.unshift(created);
        return created;
      }
      const c = find(db.clients, key);
      if (!reads) return Object.assign(c, body);
      return {
        ...c,
        appointments: db.appointments.filter((a) => a.clientId === c.id),
        payments: db.payments.filter((p) => p.clientId === c.id),
        documents: db.documents.filter((d) => d.clientId === c.id),
      };
    }
    case 'payments': {
      if (reads) return page(db.payments.filter((p) => !query.status || p.status === query.status).map((p) => ({ ...p, client: db.clients.find((c) => c.id === p.clientId) })));
      if (key) return Object.assign(find(db.payments, key), body);
      const created: Payment = { ...body, id: id('p'), clientId: find(db.appointments, body.appointmentId).clientId!, paidAt: body.status === 'PAID' ? now() : null, createdAt: now() };
      db.payments.unshift(created);
      return created;
    }
    case 'documents':
      if (method === 'DELETE') db.documents = db.documents.filter((d) => d.id !== key);
      else if (method === 'POST') return addFile(options);
      return db.documents;
    case 'notifications':
      if (key === 'unread-count') return db.alerts.filter((n) => !n.isRead).length;
      if (reads) return page(db.alerts);
      for (const n of db.alerts) if (key === 'read-all' || n.id === key) n.isRead = true;
      return { ok: true };
    case 'analytics': {
      const paid = db.payments.filter((p) => p.status === 'PAID');
      if (key === 'revenue') {
        return [5, 4, 3, 2, 1, 0].map((back) => ({ month: today(-30 * back).slice(0, 7), revenue: back ? 9000 - back * 1100 : 2000 }));
      }
      const waiting = db.payments.filter((p) => p.status === 'PENDING');
      const count = (status: AppointmentStatus) => db.appointments.filter((a) => a.status === status).length;
      return {
        todayAppointments: db.appointments.filter((a) => a.preferredDate.slice(0, 10) === today()).length,
        totalClients: db.clients.length,
        totalRevenue: paid.reduce((sum, p) => sum + Number(p.amount), 0),
        pendingPayments: { count: waiting.length, total: waiting.reduce((sum, p) => sum + Number(p.amount), 0) },
        statusCounts: (Object.keys(TRANSITIONS) as AppointmentStatus[]).map((status) => ({ status, count: count(status) })).filter((s) => s.count),
        sourceCounts: ['WEBSITE', 'RECEPTIONIST'].map((source) => ({ source, count: db.appointments.filter((a) => a.source === source).length })),
        practiceInsights: { topPracticeArea: 'Property', topPracticeShare: 33, completionRate: Math.round((count('COMPLETED') / db.appointments.length) * 100), totalAppointmentsCount: db.appointments.length },
      };
    }
    case 'blogs': {
      if (key === 'published' || key === 'slug') return shared(path);
      if (reads) return key ? find(db.posts, key) : page(db.posts);
      if (method === 'DELETE') {
        db.posts = db.posts.filter((p) => p.id !== key);
        return undefined;
      }
      const stamp = body.status === 'PUBLISHED' ? { publishedAt: now() } : {};
      if (key) return Object.assign(find(db.posts, key), body, stamp);
      const created: Post = { id: id('b'), slug: id('post'), createdAt: now(), ...body, ...stamp };
      db.posts.unshift(created);
      return created;
    }
    case 'faqs': {
      if (reads) return key === 'all' ? db.faqs : shared(path);
      if (method === 'DELETE') {
        db.faqs = db.faqs.filter((f) => f.id !== key);
        return undefined;
      }
      if (key) return Object.assign(find(db.faqs, key), body);
      const created: Faq = { id: id('f'), isVisible: true, ...body };
      db.faqs.push(created);
      return created;
    }
    case 'users': {
      if (reads) return page(db.staff);
      if (action === 'password') return undefined;
      const { password: _password, ...profile } = body;
      if (key) return Object.assign(find(db.staff, key), profile);
      const created: StaffMember = { id: id('u'), isActive: true, ...profile };
      db.staff.push(created);
      return created;
    }
    case 'settings':
      if (!reads) return Object.assign(db.settings.find((s) => s.key === key) ?? fail('Not found', 404), body);
      return key === 'all' ? db.settings : shared(path);
    case 'audit-logs':
      return page(db.audit);
    case 'automations':
      if (key === 'outbox') return page([]);
      if (key === 'switches') {
        if (reads) return db.switches;
        return Object.assign(db.switches.find((s) => s.id === action) ?? fail('Not found', 404), body);
      }
      return [];
    case 'search': {
      const q = String(query.q ?? '');
      if (q.length < 2) return [];
      return [
        ...db.clients.filter((c) => has(`${c.firstName} ${c.lastName} ${c.phone}`, q)).map((c) => ({ type: 'client', id: c.id, title: `${c.firstName} ${c.lastName}`, subtitle: c.email })),
        ...db.appointments.filter((a) => has(`${a.description} ${a.referenceNumber}`, q)).map((a) => ({ type: 'appointment', id: a.id, title: withClient(a).client!.firstName, subtitle: a.referenceNumber })),
      ];
    }
    default:
      return fail('This is not part of the demo', 404);
  }
}

/** Answers with copies, so a screen can never change the pretend database by accident. */
export function demoServer(path: string, options: RequestOptions, user: Person | null): unknown {
  const answer = !user ? shared(path) : user.role === 'CLIENT' ? clientSide(path, options, user) : staffSide(path, options, user);
  return answer === undefined ? undefined : JSON.parse(JSON.stringify(answer));
}
