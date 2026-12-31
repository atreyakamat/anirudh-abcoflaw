import { ServiceUnavailableException } from '@nestjs/common';
import { ContactService } from './contact.service.js';

describe('ContactService', () => {
  const prisma = { user: { findMany: jest.fn() }, notification: { createMany: jest.fn() } };
  const push = { isConfigured: true, send: jest.fn() };
  const switches = { isOn: jest.fn(), record: jest.fn() };
  const service = new ContactService(prisma as any, push as any, switches as any);
  const enquiry = { name: 'Meera', email: 'meera@example.com', message: 'Can you review a sale deed?' };

  beforeEach(() => jest.resetAllMocks());

  it('notifies every front-desk account', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);
    await service.createEnquiry(enquiry);

    const { data } = prisma.notification.createMany.mock.calls[0][0];
    expect(data.map((n: any) => n.userId)).toEqual(['u1', 'u2']);
    expect(data[0].message).toContain('Can you review a sale deed?');
  });

  it('rings the front desk without the visitor\'s name, and still takes the message when that fails', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'u1' }]);
    switches.isOn.mockResolvedValue(true);
    push.send.mockRejectedValue(new Error('Firebase is down'));
    await expect(service.createEnquiry(enquiry)).resolves.toEqual({ received: true });
    await new Promise(setImmediate);
    expect(push.send).toHaveBeenCalledWith(['u1'], 'New website enquiry');
  });

  it('fails loudly when nobody would receive the message', async () => {
    prisma.user.findMany.mockResolvedValue([]);
    await expect(service.createEnquiry(enquiry)).rejects.toThrow(ServiceUnavailableException);
  });
});
