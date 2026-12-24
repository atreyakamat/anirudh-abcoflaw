import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Meta signs every webhook delivery: `X-Hub-Signature-256: sha256=<hex HMAC of the raw body, keyed by the app secret>`.
 * The comparison is constant-time and rejects anything that is not a well-formed sha256 header.
 */
export function isValidMetaSignature(rawBody: Buffer | undefined, header: string | undefined, appSecret: string): boolean {
  if (!rawBody || !header || !appSecret) return false;
  const [scheme, provided] = header.split('=');
  if (scheme !== 'sha256' || !provided || !/^[0-9a-f]{64}$/i.test(provided)) return false;

  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(provided, 'hex'));
}
