import { ClientUpdatesService } from './client-updates.service.js';

describe('ClientUpdatesService', () => {
  const now = new Date('2030-01-07T04:30:00Z'); // 10:00 AM in Goa
  const booking = (over = {}): any => ({
    id: 'a1', clientId: 'c1', status: 'CONFIRMED', referenceNumber: 'REF1',
    preferredDate: new Date('2030-01-08T00:00:00Z'), preferredTime: '09:00',
    client: { firstName: 'Asha', lastName: 'Naik', phone: '9800000001' }, ...over,
  });

  const setup = (due: any[] = [], { connected = true, claimed = 1, off = [] as string[] } = {}) => {
    const prisma: any = {
      appointment: { findMany: jest.fn().mockResolvedValue(due), updateMany: jest.fn().mockResolvedValue({ count: claimed }), update: jest.fn() },
      appointmentHistory: { create: jest.fn() },
      setting: { findUnique: jest.fn().mockResolvedValue({ value: 24 }) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]) },
      notification: { createMany: jest.fn() },
    };
    const whatsapp: any = { isConfigured: connected, sendTemplate: jest.fn().mockResolvedValue(true) };
    const config: any = { get: (key: string, fallback?: unknown) => (key.startsWith('WHATSAPP_TEMPLATE_') && fallback === undefined ? key.toLowerCase() : fallback) };
    const push: any = { isConfigured: true, send: jest.fn().mockResolvedValue({ sent: 2, failed: 0 }) };
    const switches: any = { isOn: jest.fn(async (id: string) => !off.includes(id)), record: jest.fn() };
    return { prisma, whatsapp, push, switches, service: new ClientUpdatesService(prisma, whatsapp, config, push, switches) };
  };

  it('puts a new booking in every staff inbox', async () => {
    const { prisma, service } = setup();
    await service.onCreated(booking({ status: 'PENDING_REVIEW' }));
    const { data } = prisma.notification.createMany.mock.calls[0][0];
    expect(data.map((n: any) => n.userId)).toEqual(['u1', 'u2']);
    expect(data[0].message).toContain('Asha Naik');
    expect(data[0].data).toEqual({ appointmentId: 'a1' });
  });

  it('rings staff phones without naming the client', async () => {
    const { push, switches, service } = setup();
    await service.onCreated(booking({ status: 'PENDING_REVIEW' }));
    expect(push.send).toHaveBeenCalledWith(['u1', 'u2'], 'New consultation request');
    expect(switches.record).toHaveBeenCalledWith('staff-alerts', 2, 0, undefined);
  });

  it('keeps the inbox notice but sends nothing once the switches are off', async () => {
    const { prisma, push, whatsapp, service } = setup([booking()], { off: ['staff-alerts', 'client-updates', 'client-reminders'] });
    await service.onChanged({ appointment: booking(), previousStatus: 'PENDING_LAWYER_CONFIRMATION', newStatus: 'CONFIRMED', changedBy: 'staff' });
    await service.runReminders(now);
    expect(prisma.notification.createMany).toHaveBeenCalled();
    expect(push.send).not.toHaveBeenCalled();
    expect(whatsapp.sendTemplate).not.toHaveBeenCalled();
  });

  it('messages the client when staff confirm, but not when the client made the change', async () => {
    const { whatsapp, service } = setup();
    await service.onChanged({ appointment: booking(), previousStatus: 'CONFIRMED', newStatus: 'CANCELLED', changedBy: 'client' });
    expect(whatsapp.sendTemplate).not.toHaveBeenCalled();

    await service.onChanged({ appointment: booking(), previousStatus: 'PENDING_LAWYER_CONFIRMATION', newStatus: 'CONFIRMED', changedBy: 'staff' });
    expect(whatsapp.sendTemplate).toHaveBeenCalledWith('919800000001', 'whatsapp_template_confirmed', 'en', ['Asha', expect.any(String), '9:00 AM', 'REF1']);
  });

  it('reminds only about consultations inside the window', async () => {
    const { prisma, whatsapp, service } = setup([
      booking(),
      booking({ id: 'later', preferredTime: '11:00' }),
      booking({ id: 'past', preferredDate: new Date('2030-01-07T00:00:00Z'), preferredTime: '09:00' }),
      booking({ id: 'odd', preferredTime: 'morning' }),
    ]);
    await service.runReminders(now);
    expect(whatsapp.sendTemplate).toHaveBeenCalledTimes(1);
    expect(prisma.appointment.updateMany.mock.calls.map(([q]: any) => [q.where.id, q.data.status])).toEqual([['a1', 'UPCOMING'], ['a1', 'REMINDER_SENT']]);
  });

  it('never records a reminder it could not send', async () => {
    const { prisma, service } = setup([booking({ status: 'UPCOMING' })], { connected: false });
    await service.runReminders(now);
    expect(prisma.appointment.updateMany).not.toHaveBeenCalled();
  });

  it('leaves a consultation alone when someone else changed it first', async () => {
    const { whatsapp, service } = setup([booking()], { claimed: 0 });
    await service.runReminders(now);
    expect(whatsapp.sendTemplate).not.toHaveBeenCalled();
  });

  it('does not throw into the booking when the inbox is unavailable', async () => {
    const { prisma, service } = setup();
    prisma.user.findMany.mockRejectedValue(new Error('database down'));
    await expect(service.onCreated(booking())).resolves.toBeUndefined();
  });
});
