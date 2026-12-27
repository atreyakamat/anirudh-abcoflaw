import { BadRequestException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { PortalService } from './portal.service.js';

describe('PortalService', () => {
  const prisma: any = {
    client: { findFirst: jest.fn(), create: jest.fn(), findUnique: jest.fn() },
    appointment: { findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    appointmentHistory: { create: jest.fn() },
    $transaction: jest.fn((queries) => Promise.all(queries)),
  };
  const jwt: any = { sign: () => 'token' };
  const appointments: any = { checkConflicts: jest.fn() };
  const client = { id: 'c1', phone: '9811122233', email: 'c@example.com', firstName: 'Meera', lastName: 'K' };

  const build = (nodeEnv = 'development') =>
    new PortalService(
      prisma,
      jwt,
      { get: (key: string, fallback?: string) => (key === 'NODE_ENV' ? nodeEnv : fallback) } as any,
      appointments,
      {} as any,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.client.findFirst.mockResolvedValue(client);
  });

  it('does not claim to have sent a code in production, where nothing delivers it', async () => {
    await expect(build('production').sendOtp(client.phone)).rejects.toThrow(ServiceUnavailableException);
    expect(prisma.client.create).not.toHaveBeenCalled();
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
    prisma.client.findUnique.mockResolvedValue(client);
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
