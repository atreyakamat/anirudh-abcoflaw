import { ServiceUnavailableException } from '@nestjs/common';
import { ContactService } from './contact.service.js';

describe('ContactService', () => {
  const prisma = { user: { findMany: jest.fn() }, notification: { createMany: jest.fn() } };
  const push = { isConfigured: true, send: jest.fn() };
  const switches = { isOn: jest.fn(), record: jest.fn() };
  const enquiries = { receive: jest.fn() };
  const service = new ContactService(prisma as any, push as any, switches as any, enquiries as any);
  const enquiry = { name: 'Meera', email: 'meera@example.com', message: 'Can you review a sale deed?' };

  beforeEach(() => {
    jest.resetAllMocks();
    enquiries.receive.mockResolvedValue({ id: 'e1' });
  });

  it('keeps the enquiry and notifies every front-desk account', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);
    await service.createEnquiry(enquiry);

    const { data } = prisma.notification.createMany.mock.calls[0][0];
    expect(data.map((n: any) => n.userId)).toEqual(['u1', 'u2']);
    expect(data[0].message).toContain('Can you review a sale deed?');
    expect(data[0].data.enquiryId).toBe('e1');
    expect(enquiries.receive).toHaveBeenCalledWith(expect.objectContaining(enquiry));
  });

  it('rings the front desk without the visitor\'s name, and still takes the message when that fails', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'u1' }]);
    switches.isOn.mockResolvedValue(true);
    push.send.mockRejectedValue(new Error('Firebase is down'));
    await expect(service.createEnquiry(enquiry)).resolves.toEqual({ received: true });
    await new Promise(setImmediate);
    expect(push.send).toHaveBeenCalledWith(['u1'], 'New website enquiry');
  });

  it('does not ask the visitor to send it again when only the notice fails', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'u1' }]);
    prisma.notification.createMany.mockRejectedValue(new Error('busy'));
    await expect(service.createEnquiry(enquiry)).resolves.toEqual({ received: true });
  });

  it('fails loudly when nobody would receive the message', async () => {
    prisma.user.findMany.mockResolvedValue([]);
    await expect(service.createEnquiry(enquiry)).rejects.toThrow(ServiceUnavailableException);
    expect(enquiries.receive).not.toHaveBeenCalled();
  });
});
