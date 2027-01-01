import { fillHostedSettings, missingSettings } from './hosted-settings.js';
import { findInsecureSecrets } from './production-secrets.js';

const given = () => ({
  SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  SUPABASE_DB_HOST: 'aws-0-ap-southeast-1.pooler.supabase.com',
  SUPABASE_DB_PASSWORD: 'p@ss/w:rd#1',
  SUPABASE_SECRET_KEY: 'sb_secret_made_up_for_a_test',
  ADMIN_PASSWORD: 'correct-horse-battery',
  URL: 'https://site.example',
}) as Record<string, string | undefined>;

describe('fillHostedSettings', () => {
  it('builds both database addresses, whatever the password holds', () => {
    const env = given();
    fillHostedSettings(env);
    const pooled = new URL(env.DATABASE_URL!);
    expect(decodeURIComponent(pooled.password)).toBe('p@ss/w:rd#1');
    expect(pooled.username).toBe('postgres.abcdefghijklmnopqrst');
    expect([pooled.port, pooled.searchParams.get('pgbouncer')]).toEqual(['6543', 'true']);
    expect(new URL(env.DIRECT_URL!).port).toBe('5432');
    expect(env.CORS_ORIGINS).toBe('https://site.example');
  });

  it('gives two different, steady session keys that pass the production check', () => {
    const [first, second] = [given(), given()];
    fillHostedSettings(first);
    fillHostedSettings(second);
    expect(first.JWT_SECRET).toBe(second.JWT_SECRET);
    expect(first.JWT_SECRET).not.toBe(first.JWT_REFRESH_SECRET);
    expect(findInsecureSecrets((key) => first[key])).toEqual([]);
  });

  it('keeps values that were set by hand', () => {
    const env = { ...given(), JWT_SECRET: 'chosen-by-the-owner-and-long-enough-0001' };
    fillHostedSettings(env);
    expect(env.JWT_SECRET).toBe('chosen-by-the-owner-and-long-enough-0001');
  });

  it('names what is missing and refuses an address that is not a project', () => {
    expect(missingSettings({ ...given(), ADMIN_PASSWORD: ' ' })).toEqual(['ADMIN_PASSWORD']);
    expect(() => fillHostedSettings({ ...given(), SUPABASE_SECRET_KEY: undefined })).toThrow('SUPABASE_SECRET_KEY');
    expect(() => fillHostedSettings({ ...given(), SUPABASE_URL: 'https://supabase.com/dashboard/project/abc' })).toThrow('SUPABASE_URL');
  });
});
