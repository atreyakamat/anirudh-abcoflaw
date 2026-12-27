import { findInsecureSecrets } from './production-secrets.js';

const check = (values: Record<string, string>) => findInsecureSecrets((key) => values[key]);

describe('findInsecureSecrets', () => {
  const good = {
    JWT_SECRET: 'Zk3vQ9pL1xT7mB5nR2wY8sD4fG6hJ0aC',
    JWT_REFRESH_SECRET: 'aC0hJ6fG4sD8wY2nR5mB7xT1pL9vQ3Zk',
    ADMIN_PASSWORD: 'correct-horse-battery',
  };

  it('accepts real values', () => {
    expect(check(good)).toEqual([]);
  });

  it('reports missing values', () => {
    expect(check({})).toEqual(['JWT_SECRET', 'JWT_REFRESH_SECRET', 'ADMIN_PASSWORD']);
  });

  it.each([
    ['ADMIN_PASSWORD', 'admin123'],
    ['ADMIN_PASSWORD', 'change-this-in-production-strong-password-here'],
    ['JWT_SECRET', 'your-super-secret-jwt-key-min-32-chars-change-in-production'],
    ['JWT_REFRESH_SECRET', 'replace-with-secure-crypto-refresh-secret-key-32-chars'],
  ])('rejects the example value of %s', (key, value) => {
    expect(check({ ...good, [key]: value })).toEqual([key]);
  });
});
