import { BadRequestException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { PortalService } from './portal.service.js';

describe('PortalService', () => {
  const prisma: any = {
    client: { create: jest.fn(), findUnique: jest.fn() },
    appointment: { findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    document: { findFirst: jest.fn() },
    $queryRaw: jest.fn(),
    appointmentHistory: { create: jest.fn() },
    $transaction: jest.fn((queries) => Promise.all(queries)),
  };
  const jwt: any = { sign: () => 'token' };
  const appointments: any = { checkConflicts: jest.fn(), announceChange: jest.fn() };
  const client = { id: 'c1', phone: '9811122233', email: 'c@example.com', firstName: 'Meera', lastName: 'K' };

  const documents: any = { openForDownload: jest.fn() };
  const whatsapp: any = { isConfigured: false, sendLoginCode: jest.fn() };
  const contact: any = { createEnquiry: jest.fn().mockResolvedValue({ received: true }) };

  const build = (nodeEnv = 'development', env: Record<string, string> = {}) =>
    new PortalService(
      prisma,
      jwt,
      { get: (key: string, fallback?: string) => (key === 'NODE_ENV' ? nodeEnv : (env[key] ?? fallback)) } as any,
      appointments,
      documents,
      whatsapp,
      contact,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    whatsapp.isConfigured = false;
    prisma.$queryRaw.mockResolvedValue([{ id: 'c1' }]);
    prisma.client.findUnique.mockResolvedValue(client);
  });

  it('does not claim to have sent a code in production, where nothing delivers it', async () => {
    await expect(build('production').sendOtp(client.phone)).rejects.toThrow(ServiceUnavailableException);
    expect(prisma.client.create).not.toHaveBeenCalled();
  });

  it('sends a random code on WhatsApp in production, never shows it, and matches the number however it is typed', async () => {
    whatsapp.isConfigured = true;
    whatsapp.sendLoginCode.mockResolvedValue(true);
    const service = build('production', { WHATSAPP_TEMPLATE_LOGIN_CODE: 'login_code' });

    const answer = await service.sendOtp('+91-98111 22233');
    const [to, template, , code] = whatsapp.sendLoginCode.mock.calls[0];
    expect([to, template]).toEqual(['919811122233', 'login_code']);
    expect(code).toMatch(/^\d{6}$/);
    expect(JSON.stringify(answer)).not.toContain(code);
    await expect(service.sendOtp('9811122233')).rejects.toThrow('wait a minute');

    expect((await service.verifyOtp('9811122233', code)).user.id).toBe('c1');
    expect(prisma.client.create).not.toHaveBeenCalled();
  });

  it('passes a wish to be deleted to the office, without the stand-in email address', async () => {
    await build().askForDeletion('c1');
    expect(contact.createEnquiry).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Meera K', phone: client.phone, email: client.email }));
    prisma.client.findUnique.mockResolvedValue({ ...client, email: 'client_9811122233@client.local' });
    await build().askForDeletion('c1');
    expect(contact.createEnquiry.mock.lastCall[0].email).toBeUndefined();
  });

  it('opens a file only for the client it belongs to', async () => {
    prisma.document.findFirst.mockResolvedValue(null);
    await expect(build().openDocument('c1', 'someone-elses')).rejects.toThrow('Document not found');
    expect(prisma.document.findFirst.mock.calls[0][0].where).toMatchObject({ clientId: 'c1' });
    expect(documents.openForDownload).not.toHaveBeenCalled();
  });

  it('cancels an open consultation once and tells the office', async () => {
    const service = build();
    prisma.appointment.findFirst.mockResolvedValue({ id: 'a1', status: 'COMPLETED' });
    await expect(service.cancelAppointment('c1', 'a1')).rejects.toThrow(BadRequestException);

    prisma.appointment.findFirst.mockResolvedValue({ id: 'a1', status: 'CONFIRMED' });
    prisma.appointment.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.cancelAppointment('c1', 'a1')).rejects.toThrow('has just changed');

    prisma.appointment.updateMany.mockResolvedValue({ count: 1 });
    await service.cancelAppointment('c1', 'a1');
    expect(appointments.announceChange).toHaveBeenCalledTimes(1);
  });

  it('discards a code after five wrong guesses', async () => {
    const service = build();
    await service.sendOtp(client.phone);
    for (let i = 0; i < 5; i++) {
      await expect(service.verifyOtp(client.phone, '000000')).rejects.toThrow(UnauthorizedException);
    }
    await expect(service.verifyOtp(client.phone, '123456')).rejects.toThrow(UnauthorizedException);
  });

  it('never selects staff-only fields for the client', async () => {
    const service = build();
    await service.me('c1');
    await service.getAppointments('c1');
    expect(prisma.client.findUnique.mock.calls[0][0].select).not.toHaveProperty('notes');
    expect(prisma.appointment.findMany.mock.calls[0][0].select).not.toHaveProperty('lawyerNote');
  });

  it('refuses to reschedule a finished consultation and checks the slot for an open one', async () => {
    const service = build();
    prisma.appointment.findFirst.mockResolvedValue({ id: 'a1', status: 'COMPLETED' });
    await expect(service.rescheduleAppointment('c1', 'a1', '2030-01-07', '10:00')).rejects.toThrow(BadRequestException);

    prisma.appointment.findFirst.mockResolvedValue({ id: 'a1', status: 'CONFIRMED' });
    prisma.appointment.update.mockResolvedValue({ id: 'a1' });
    await service.rescheduleAppointment('c1', 'a1', '2030-01-07', '10:00');
    expect(appointments.checkConflicts).toHaveBeenCalledWith(new Date('2030-01-07'), '10:00', '10:00', 'a1');
  });
});
