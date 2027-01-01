import type { Person, PickedFile } from './types';
import { read, write } from './storage';

export interface Session {
  mode: 'live' | 'demo';
  user: Person;
  accessToken: string;
  /** Staff only; clients sign in again when their token ends. */
  refreshToken?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  file?: PickedFile;
}

type DemoServer = (path: string, options: RequestOptions, user: Person | null) => unknown;

const TIMEOUT_MS = 20_000;

let server = '';
let session: Session | null = null;
let demo: DemoServer | null = null;
let onSignedOut: () => void = () => {};
let renewing: Promise<boolean> | null = null;

export const currentServer = () => server;
export function setServer(url: string) {
  server = url;
}
export function setSession(next: Session | null) {
  session = next;
}
export function setDemoServer(handler: DemoServer | null) {
  demo = handler;
}
export function whenSignedOut(handler: () => void) {
  onSignedOut = handler;
}
export const authHeader = (): Record<string, string> => (session ? { Authorization: `Bearer ${session.accessToken}` } : {});

function address(path: string, query: RequestOptions['query'] = {}): string {
  const pairs = Object.entries(query).filter(([, value]) => value !== undefined && value !== '');
  const search = pairs.map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`).join('&');
  return `${server}${path}${search ? `?${search}` : ''}`;
}

async function send(path: string, { method = 'GET', query, body, file }: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', ...authHeader() };
  let payload: BodyInit | undefined;

  if (file) {
    const form = new FormData();
    if (file.webFile) form.append('file', file.webFile, file.name);
    else {
      const { File } = await import('expo-file-system');
      const source = new File(file.uri);
      // Expo's fetch sends anything with bytes(); passing our own name keeps the picked file's real name.
      form.append('file', { name: file.name, type: file.mimeType, bytes: () => source.bytes() } as unknown as Blob);
    }
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), file ? TIMEOUT_MS * 4 : TIMEOUT_MS);
  try {
    return await fetch(address(path, query), { method, headers, body: payload, signal: abort.signal });
  } catch {
    throw new ApiError(
      abort.signal.aborted ? 'The server took too long to answer. Please try again.' : 'Could not reach the server. Check your internet connection.',
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}

/** One renewal at a time: refresh tokens work once, so two parallel renewals would sign the person out. */
export function renewSession(): Promise<boolean> {
  renewing ??= (async () => {
    const old = session;
    if (!old?.refreshToken) return false;
    const response = await send('/auth/mobile/refresh', { method: 'POST', body: { refreshToken: old.refreshToken } });
    if (response.status >= 500 || response.status === 429) throw new ApiError('The server is busy. Please try again in a moment.', response.status);
    if (!response.ok) return false;
    const { data } = await response.json();
    session = { ...old, user: { ...old.user, ...data.user }, accessToken: data.accessToken, refreshToken: data.refreshToken };
    await write('session', session);
    return true;
  })().finally(() => {
    renewing = null;
  });
  return renewing;
}

function messageFrom(body: any, status: number): string {
  const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
  if (status >= 500 && status !== 503) return 'Something went wrong on the server. Please try again.';
  if (status === 429 && !message?.includes('code')) return 'Too many tries. Please wait a minute.';
  if (typeof message !== 'string') return 'That did not work. Please try again.';
  return message.charAt(0).toUpperCase() + message.slice(1);
}

/** Above this a file goes straight to storage, because the hosted API takes only a few megabytes at a time. */
const DIRECT_ABOVE = 4 * 1024 * 1024;

async function sendToStorage({ file, ...options }: RequestOptions & { file: PickedFile }): Promise<RequestOptions> {
  const { link } = await request<{ link: { url: string; ticket: string } | null }>('/documents/upload/link', { method: 'POST' });
  // There is no link when the server keeps files on its own disk. It takes the whole file then.
  if (!link) return { ...options, file };
  const body = file.webFile ?? (await new (await import('expo-file-system')).File(file.uri).bytes());
  // The address carries its own permission, so the person's sign-in is not sent along.
  const sent = await fetch(link.url, { method: 'PUT', headers: { 'Content-Type': file.mimeType }, body: body as BodyInit }).catch(() => null);
  if (!sent?.ok) throw new ApiError('The file could not be sent. Check your internet connection and try again.', 0);
  return { ...options, body: { ticket: link.ticket, name: file.name, type: file.mimeType } };
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (session?.mode === 'demo') {
    if (!demo) throw new ApiError('The demo is not available', 0);
    // A short wait, so loading states look the way they do with a real server.
    await new Promise((done) => setTimeout(done, 150));
    return demo(path, options, session?.user ?? null) as T;
  }

  if (options.file && options.file.size > DIRECT_ABOVE) options = await sendToStorage(options as RequestOptions & { file: PickedFile });

  const usedToken = session?.accessToken;
  let response = await send(path, options);
  if (response.status === 401 && session) {
    const alreadyRenewed = session.accessToken !== usedToken;
    if (alreadyRenewed || (await renewSession())) response = await send(path, options);
    if (response.status === 401) {
      onSignedOut();
      throw new ApiError('Please sign in again', 401);
    }
  }

  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(messageFrom(body, response.status), response.status);
  if (!body || typeof body !== 'object' || !('data' in body)) {
    throw new ApiError('This address answered, but it is not the practice server', response.status);
  }
  return body.data as T;
}

export const documentAddress = (id: string) =>
  address(session?.user.role === 'CLIENT' ? `/portal/documents/${id}/download` : `/documents/${id}/download`);

export async function restore(): Promise<Session | null> {
  const [savedServer, savedSession] = await Promise.all([read<string>('server'), read<Session>('session')]);
  server = savedServer ?? '';
  session = savedSession;
  return savedSession;
}
