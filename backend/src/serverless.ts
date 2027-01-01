import { randomBytes } from 'crypto';
import { request as httpRequest, type IncomingMessage } from 'http';
import type { AddressInfo } from 'net';
import { Readable } from 'stream';
import type { ReadableStream } from 'stream/web';
import type { INestApplicationContext } from '@nestjs/common';
import { backgroundDone } from './common/background.js';
import { fillHostedSettings, missingSettings } from './common/config/hosted-settings.js';

/** The parts of Netlify's function context that are used here. */
export interface FunctionContext {
  ip?: string;
  deploy?: { context?: string };
  waitUntil?: (work: Promise<unknown>) => void;
}

interface Running {
  app: INestApplicationContext;
  port: number;
}

// One API per function instance, started by its first request and kept while the instance lives.
let running: Promise<Running> | undefined;

function start(isPreview = false): Promise<Running> {
  running ??= boot(isPreview).catch((error) => {
    running = undefined;
    throw error;
  });
  return running;
}

async function boot(isPreview: boolean): Promise<Running> {
  if (!isPreview) fillHostedSettings(process.env);
  // Loaded after the settings are in place, because some files read them as they load.
  const { createApp } = await import('./create-app.js');
  const app = await createApp();
  if (isPreview) {
    // Proves that the database engine was packed: it has to get as far as finding nobody at the address (P1001).
    const { PrismaService } = await import('./prisma/prisma.service.js');
    const problem = await app.get(PrismaService, { strict: false }).$connect().then(() => null, (error) => error);
    if (problem?.errorCode !== 'P1001') throw new Error(`the database engine did not load: ${problem?.message}`);
  }
  const server = await app.listen(0, '127.0.0.1');
  return { app, port: (server.address() as AddressInfo).port };
}

/** A preview of an unmerged change must never touch the practice's real records, so it gets no database at all. */
function usePreviewSettings(): void {
  const random = () => randomBytes(32).toString('hex');
  const nowhere = 'postgresql://127.0.0.1:1/none?connect_timeout=1';
  Object.assign(process.env, {
    DATABASE_URL: nowhere,
    DIRECT_URL: nowhere,
    SUPABASE_URL: '',
    SUPABASE_SECRET_KEY: '',
    JWT_SECRET: random(),
    JWT_REFRESH_SECRET: random(),
    ADMIN_PASSWORD: random(),
  });
}

const notReady = (message: string) =>
  Response.json({ success: false, statusCode: 503, message }, { status: 503, headers: { 'Cache-Control': 'no-store' } });

function forward(port: number, request: Request, body: Buffer, ip = ''): Promise<IncomingMessage> {
  const { pathname, search } = new URL(request.url);
  const headers = Object.fromEntries(request.headers);
  for (const name of ['connection', 'transfer-encoding', 'x-forwarded-for', 'x-real-ip', 'forwarded']) delete headers[name];
  // Netlify says who is asking. Anything the visitor wrote about that themselves is dropped above.
  if (ip) headers['x-forwarded-for'] = ip;
  headers['x-forwarded-proto'] = 'https';
  headers['content-length'] = String(body.length);

  return new Promise((resolve, reject) => {
    // A fresh connection each time: a frozen function can wake up to find an old one dead.
    httpRequest({ host: '127.0.0.1', port, method: request.method, path: pathname + search, headers, agent: false }, resolve)
      .on('error', reject)
      .end(body);
  });
}

function toResponse(answer: IncomingMessage, method: string): Response {
  const headers = new Headers();
  for (let i = 0; i < answer.rawHeaders.length; i += 2) {
    const name = answer.rawHeaders[i];
    if (!/^(connection|keep-alive|transfer-encoding)$/i.test(name)) headers.append(name, answer.rawHeaders[i + 1]);
  }
  const status = answer.statusCode ?? 502;
  const isEmpty = method === 'HEAD' || [204, 205, 304].includes(status);
  if (isEmpty) answer.resume();
  return new Response(isEmpty ? null : (Readable.toWeb(answer) as ReadableStream), { status, headers });
}

/** Answers one request to /api/v1 with the same API that runs as an ordinary server elsewhere. */
export async function handle(request: Request, context: FunctionContext = {}): Promise<Response> {
  process.env.HOSTED_FUNCTION = 'true';
  process.env.NODE_ENV = 'production';

  const isPreview = Boolean(context.deploy?.context && context.deploy.context !== 'production');
  if (isPreview) {
    if (running === undefined) usePreviewSettings();
    if (!new URL(request.url).pathname.includes('/health')) return notReady('This is a preview. It is not connected to the office.');
  } else if (missingSettings(process.env).length > 0) {
    console.error(`The office system is not connected. Set ${missingSettings(process.env).join(', ')} in Netlify.`);
    return notReady('The office system is not connected yet. Please contact the office directly.');
  }

  let port: number;
  try {
    ({ port } = await start(isPreview));
  } catch (error: any) {
    console.error(`The API could not start: ${error.message}`, error.stack);
    // A preview holds nothing private, so it can say what went wrong. Visitors to the real site are only told to wait.
    return notReady(isPreview ? `The API could not start: ${error.message}` : 'The office system is not available right now. Please try again in a moment.');
  }

  const answer = await forward(port, request, Buffer.from(await request.arrayBuffer()), context.ip);
  context.waitUntil?.(backgroundDone());
  return toResponse(answer, request.method);
}

/** What an ordinary server does on timers: due reminders, queued automations, and clearing uncollected files. */
export async function runDueWork(): Promise<void> {
  process.env.HOSTED_FUNCTION = 'true';
  process.env.NODE_ENV = 'production';
  if (missingSettings(process.env).length > 0) return;

  const { app } = await start();
  const [{ ClientUpdatesService }, { AutomationsService }, { DocumentStorage }] = await Promise.all([
    import('./modules/client-updates/client-updates.service.js'),
    import('./modules/automations/automations.service.js'),
    import('./modules/documents/document-storage.js'),
  ]);
  const find = { strict: false };
  const results = await Promise.allSettled([
    app.get(ClientUpdatesService, find).runReminders(),
    app.get(AutomationsService, find).processOutbox(),
    app.get(DocumentStorage, find).tidy(),
  ]);
  await backgroundDone();
  for (const result of results) if (result.status === 'rejected') console.error(`Scheduled work failed: ${result.reason?.message}`);
}
