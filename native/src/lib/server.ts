// Whole addresses only: "10.evil.example" is not a computer on the office Wi-Fi.
const PRIVATE_HOST = /^(localhost|127(\.\d{1,3}){3}|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/;

/** Builds for the app store switch this off, so they speak https only (see app.config.js). */
const LAN_HTTP = process.env.EXPO_PUBLIC_LAN_HTTP !== '0';

/**
 * Turns what someone typed into the API's address, or explains what is wrong with it. Plain http would send
 * passwords and case files unprotected, so it is accepted only for a computer on the same network.
 */
export function parseServer(input: string): { url: string } | { error: string } {
  const typed = input.trim().replace(/\/+$/, '');
  if (!typed) return { error: 'Enter the address of your practice, like crm.example.com' };

  const guess = /^[a-z]+:\/\//i.test(typed) ? typed : `${LAN_HTTP && PRIVATE_HOST.test(typed.split(/[:/]/)[0]) ? 'http' : 'https'}://${typed}`;
  const match = /^(https?):\/\/([a-z0-9.-]+)(:\d{1,5})?(\/[^?#\s]*)?$/i.exec(guess);
  if (!match) return { error: 'That does not look like a web address' };

  const [, scheme, host, port = '', path = ''] = match;
  if (!host.includes('.') && host !== 'localhost') return { error: 'That does not look like a web address' };
  if (scheme.toLowerCase() === 'http' && !(LAN_HTTP && PRIVATE_HOST.test(host))) return { error: 'The address has to start with https://' };

  const base = path.replace(/\/api\/v1.*$/, '').replace(/\/+$/, '');
  return { url: `${scheme.toLowerCase()}://${host.toLowerCase()}${port}${base}/api/v1` };
}

/** Store builds know their practice, so nobody has to type an address. Test builds ask for it. */
export const PRACTICE = practiceAddress(process.env.EXPO_PUBLIC_SERVER);

export function practiceAddress(address = ''): string {
  const parsed = address ? parseServer(address) : { url: '' };
  if ('error' in parsed) throw new Error(`EXPO_PUBLIC_SERVER: ${parsed.error}`);
  return parsed.url;
}

/** The practice's own privacy policy, on the same site as its API. */
export const privacyPage = (url: string) => url.replace(/\/api\/v1$/, '/privacy');

export const displayServer = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/api\/v1$/, '');
