import { DEMO_CLIENT, DEMO_STAFF, demoServer, resetDemo } from '../src/lib/demo';
import { today } from '../src/lib/format';
import type { Appointment, Page } from '../src/lib/types';

const desk = (path: string, options = {}) => demoServer(path, options, DEMO_STAFF.RECEPTIONIST) as any;
const client = (path: string, options = {}) => demoServer(path, options, DEMO_CLIENT) as any;

beforeEach(resetDemo);

it('carries a client booking through to the office and back', () => {
  const booked = client('/portal/appointments', { method: 'POST', body: { description: 'A new matter for the demo', preferredDate: today(9), preferredTime: '10:00' } });
  expect(desk('/notifications/unread-count')).toBe(3);

  desk(`/appointments/${booked.id}/status`, { method: 'PUT', body: { status: 'PENDING_LAWYER_CONFIRMATION' } });
  desk(`/appointments/${booked.id}/status`, { method: 'PUT', body: { status: 'CONFIRMED' } });
  expect(client('/portal/appointments').appointments.find((a: Appointment) => a.id === booked.id).status).toBe('CONFIRMED');
});

it('follows the same rules as the real server', () => {
  expect(() => desk('/appointments/demo-a4/status', { method: 'PUT', body: { status: 'COMPLETED' } })).toThrow('already moved on');
  expect(() => desk('/appointments/demo-a3', { method: 'PUT', body: { preferredDate: today(), preferredTime: '11:00' } })).toThrow('no longer available');
  expect(() => client('/portal/appointments/cancel', { method: 'POST', body: { appointmentId: 'demo-a2' } })).toThrow('Not found');
});

it('shows a client nothing but their own file', () => {
  const { appointments } = client('/portal/appointments');
  expect(appointments.every((a: Appointment) => a.clientId === DEMO_CLIENT.id)).toBe(true);
  expect(() => client('/clients')).toThrow();
});

it('hands out copies, so screens cannot change the data', () => {
  const page = desk('/appointments') as Page<Appointment>;
  page.items[0].status = 'ARCHIVED';
  expect(desk(`/appointments/${page.items[0].id}`).status).not.toBe('ARCHIVED');
});

it('keeps an automation off once it is switched off', () => {
  desk('/automations/switches/client-reminders', { method: 'PUT', body: { enabled: false } });
  const off = desk('/automations/switches').filter((item: { enabled: boolean }) => !item.enabled);
  expect(off.map((item: { id: string }) => item.id)).toEqual(['client-reminders']);
});

it('takes an enquiry from the first call to a client record', () => {
  const made = desk('/enquiries', { method: 'POST', body: { name: 'Leena Example', phone: '90000 00055', email: 'leena@demo.example', message: 'A lease', source: 'PHONE' } });
  expect(desk('/enquiries/waiting').fresh).toBe(2);
  desk(`/enquiries/${made.id}/activity`, { method: 'POST', body: { text: 'Called back' } });
  expect(desk(`/enquiries/${made.id}`).status).toBe('CONTACTED');
  const { client } = desk(`/enquiries/${made.id}/client`, { method: 'POST' });
  expect(desk(`/clients/${client.id}`).firstName).toBe('Leena');
});

it('offers tasks and attendance only once they are added', () => {
  expect(desk('/extras')).toEqual({ tasks: false, attendance: false });
  desk('/extras/tasks', { method: 'PUT', body: { enabled: true } });
  expect(desk('/extras').tasks).toBe(true);
  desk('/attendance/check-in', { method: 'POST' });
  expect(() => desk('/attendance/check-in', { method: 'POST' })).toThrow('already checked in');
});
