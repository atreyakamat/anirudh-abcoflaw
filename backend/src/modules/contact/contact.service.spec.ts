import { ServiceUnavailableException } from '@nestjs/common';
import { ContactService } from './contact.service.js';

describe('ContactService', () => {
  const prisma = { user: { findMany: jest.fn() }, notification: { createMany: jest.fn() } };
  const service = new ContactService(prisma as any);
  const enquiry = { name: 'Meera', email: 'meera@example.com', message: 'Can you review a sale deed?' };

  beforeEach(() => jest.resetAllMocks());

  it('notifies every front-desk account', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);
    await service.createEnquiry(enquiry);

    const { data } = prisma.notification.createMany.mock.calls[0][0];
    expect(data.map((n: any) => n.userId)).toEqual(['u1', 'u2']);
    expect(data[0].message).toContain('Can you review a sale deed?');
  });

  it('fails loudly when nobody would receive the message', async () => {
    prisma.user.findMany.mockResolvedValue([]);
    await expect(service.createEnquiry(enquiry)).rejects.toThrow(ServiceUnavailableException);
  });
});
