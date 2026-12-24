import { toPublicUser } from './users.service.js';

describe('toPublicUser', () => {
  it('never exposes the password hash', () => {
    const user: any = { id: 'u1', email: 'a@b.c', username: 'a', password: '$2b$10$hash', role: 'ADMIN', isActive: true };
    const result = toPublicUser(user);
    expect(result).not.toHaveProperty('password');
    expect(result).toMatchObject({ id: 'u1', email: 'a@b.c', role: 'ADMIN' });
    expect(user.password).toBe('$2b$10$hash'); // input is not mutated
  });
});
