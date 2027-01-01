import { hkdfSync } from 'crypto';

type Settings = Record<string, string | undefined>;

/** True inside a Netlify function: nothing runs between requests, so timers are off and the schedule does their work. */
export const isHostedFunction = (): boolean => process.env.HOSTED_FUNCTION === 'true';

/** What the owner fills in. Everything else follows from these. */
export const REQUIRED = ['SUPABASE_URL', 'SUPABASE_DB_HOST', 'SUPABASE_DB_PASSWORD', 'SUPABASE_SECRET_KEY', 'ADMIN_PASSWORD'] as const;

export function missingSettings(env: Settings): string[] {
  const hasAddresses = Boolean(env.DATABASE_URL && env.DIRECT_URL);
  return REQUIRED.filter((name) => !env[name]?.trim() && !(hasAddresses && name.startsWith('SUPABASE_DB_')));
}

/** The project's reference is the first part of its address: https://<reference>.supabase.co */
function projectOf(url: string): string {
  const host = new URL(url).hostname;
  if (!/^[a-z0-9]{10,}\.supabase\.co$/.test(host)) throw new Error('SUPABASE_URL should look like https://<project>.supabase.co');
  return host.split('.')[0];
}

/**
 * Works out the settings the API reads from the five in REQUIRED. A value that is already set always wins.
 * The password is encoded here, so it can hold any character. Session keys are derived from the Supabase secret key
 * unless they are set: replacing that key signs everyone out.
 */
export function fillHostedSettings(env: Settings): void {
  const missing = missingSettings(env);
  if (missing.length > 0) throw new Error(`Set ${missing.join(', ')}`);

  const secretKey = env.SUPABASE_SECRET_KEY!.trim();
  const derive = (purpose: string) => Buffer.from(hkdfSync('sha256', secretKey, 'abcoflaw', purpose, 32)).toString('hex');

  if (!env.DATABASE_URL || !env.DIRECT_URL) {
    const login = `postgresql://postgres.${projectOf(env.SUPABASE_URL!.trim())}:${encodeURIComponent(env.SUPABASE_DB_PASSWORD!)}@${env.SUPABASE_DB_HOST!.trim()}`;
    // Many short-lived functions share the transaction pooler. Migrations need the session one.
    env.DATABASE_URL ||= `${login}:6543/postgres?schema=public&sslmode=require&pgbouncer=true&connection_limit=5&connect_timeout=15&pool_timeout=20`;
    env.DIRECT_URL ||= `${login}:5432/postgres?schema=public&sslmode=require&connect_timeout=15`;
  }

  const defaults: Record<string, string> = {
    JWT_SECRET: derive('access tokens'),
    JWT_REFRESH_SECRET: derive('refresh tokens'),
    THROTTLE_LIMIT: '300',
    ...(env.URL ? { FRONTEND_URL: env.URL, CORS_ORIGINS: env.URL } : {}),
  };
  for (const [name, value] of Object.entries(defaults)) env[name] ||= value;
}
