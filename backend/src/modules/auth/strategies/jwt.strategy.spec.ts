import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy.js';

describe('JwtStrategy', () => {
  const admin = { id: 'u1', email: 'admin@lawpractice.local', role: 'ADMIN', isActive: true };
  const prisma = {
    user: { findFirst: jest.fn() },
    client: { findUnique: jest.fn() },
  };
  const config = { get: (key: string) => (key === 'JWT_SECRET' ? 'test-secret' : undefined) };
  const strategy = new JwtStrategy(prisma as any, config as any);

  beforeEach(() => jest.resetAllMocks());

  it('never turns a client token into a staff session, even when the emails match', async () => {
    prisma.user.findFirst.mockResolvedValue(admin);
    prisma.client.findUnique.mockResolvedValue(null);

    await expect(
      strategy.validate({ sub: 'portal-1', email: admin.email, role: 'CLIENT', type: 'access' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it('resolves a portal token to its client', async () => {
    prisma.client.findUnique.mockResolvedValue({ id: 'c1', email: 'c@example.com', deletedAt: null });
    await expect(strategy.validate({ sub: 'c1', email: 'c@example.com', role: 'CLIENT' })).resolves.toEqual({
      id: 'c1', email: 'c@example.com', role: 'CLIENT',
    });
  });

  it('looks staff up by id for our own tokens and by email for Supabase tokens', async () => {
    prisma.user.findFirst.mockResolvedValue(admin);

    await strategy.validate({ sub: 'u1', email: admin.email, role: 'ADMIN', type: 'access' });
    expect(prisma.user.findFirst).toHaveBeenLastCalledWith({ where: { id: 'u1' } });

    await strategy.validate({ sub: 'supabase-id', email: admin.email, role: 'authenticated' });
    expect(prisma.user.findFirst).toHaveBeenLastCalledWith({ where: { email: admin.email } });
  });

  it('rejects refresh tokens and inactive staff', async () => {
    await expect(strategy.validate({ sub: 'u1', email: admin.email, type: 'refresh' })).rejects.toThrow(UnauthorizedException);
    prisma.user.findFirst.mockResolvedValue({ ...admin, isActive: false });
    await expect(strategy.validate({ sub: 'u1', email: admin.email, type: 'access' })).rejects.toThrow(UnauthorizedException);
  });
});
