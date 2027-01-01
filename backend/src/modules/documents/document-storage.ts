import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Readable } from 'stream';
import { inBackground } from '../../common/background.js';
import { isHostedFunction } from '../../common/config/hosted-settings.js';
import type { ReadableStream } from 'stream/web';

const UPLOAD_DIR = process.env.UPLOAD_DESTINATION || './uploads';
export const BUCKET = 'client-files';
const INCOMING = 'incoming';
const TICKET = /^incoming\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Marks a stored path as living in Supabase, so files saved on disk before the move still open. */
const IN_SUPABASE = `supabase:${BUCKET}/`;

/** Resolves a stored path and refuses anything outside the upload directory. */
export function resolveInsideUploads(storedPath: string, uploadDir = UPLOAD_DIR): string {
  const root = path.resolve(uploadDir);
  const resolved = path.resolve(storedPath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new NotFoundException('Document file not found');
  }
  return resolved;
}

/**
 * Where client files are kept: a private Supabase bucket when one is configured, otherwise this computer's disk.
 * Only this server holds the key, so every download still passes the sign-in and ownership checks in front of it.
 */
@Injectable()
export class DocumentStorage implements OnModuleInit {
  private readonly logger = new Logger(DocumentStorage.name);
  private readonly url: string;
  private readonly key: string;
  private ready?: Promise<void>;

  constructor(config: ConfigService) {
    this.url = config.get<string>('SUPABASE_URL', '').replace(/\/+$/, '');
    this.key = config.get<string>('SUPABASE_SECRET_KEY', '');
  }

  get inSupabase(): boolean {
    return Boolean(this.url && this.key);
  }

  async onModuleInit(): Promise<void> {
    // A function starts many times a day, so there the schedule looks after the bucket.
    if (isHostedFunction()) return;
    if (!this.inSupabase) {
      if (process.env.NODE_ENV === 'production') this.logger.warn('Files are kept on this server\'s own disk. Set SUPABASE_URL and SUPABASE_SECRET_KEY to keep them in Supabase.');
      return;
    }
    try {
      await (this.ready ??= this.prepareBucket());
    } catch (error: any) {
      // The rest of the practice's work should not stop because file storage is down for a moment.
      this.ready = undefined;
      this.logger.error(`Could not prepare file storage: ${error.message}`);
    }
  }

  /** The stored name is random, because a file's own name can give away a client or a matter. */
  async save(owner: string, originalName: string, buffer: Buffer, mimeType: string): Promise<{ fileName: string; filePath: string }> {
    const folder = owner.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const fileName = `${randomUUID()}${path.extname(originalName).toLowerCase().replace(/[^.a-z0-9]/g, '')}`;

    if (this.inSupabase) {
      if (isHostedFunction()) await this.bucketReady();
      const response = await this.call(`object/${BUCKET}/${folder}/${fileName}`, {
        method: 'POST',
        headers: { 'Content-Type': mimeType, 'Cache-Control': 'no-store' },
        body: new Uint8Array(buffer),
      });
      if (!response.ok) await this.fail('save', response);
      return { fileName, filePath: `${IN_SUPABASE}${folder}/${fileName}` };
    }

    const directory = path.join(UPLOAD_DIR, folder);
    await fs.mkdir(directory, { recursive: true });
    const filePath = path.join(directory, fileName);
    await fs.writeFile(filePath, buffer);
    return { fileName, filePath };
  }

  /**
   * A one-time address that a browser or phone can send a large file to directly, because a function takes only a few
   * megabytes at a time. The file waits under a random name until the upload request presents the ticket.
   */
  async uploadLink(): Promise<{ url: string; ticket: string } | null> {
    if (!this.inSupabase) return null;
    await this.bucketReady();
    const ticket = `${INCOMING}/${randomUUID()}`;
    const response = await this.call(`object/upload/sign/${BUCKET}/${ticket}`, { method: 'POST' });
    if (!response.ok) await this.fail('make an upload address', response);
    const { url } = (await response.json()) as { url: string };
    return { url: `${this.url}/storage/v1${url}`, ticket };
  }

  /** Collects a file that was sent with uploadLink(). It can be collected once. */
  async takeIncoming(ticket: unknown): Promise<Buffer> {
    if (!this.inSupabase || typeof ticket !== 'string' || !TICKET.test(ticket)) throw new BadRequestException('Please choose the file again');
    const response = await this.call(`object/${BUCKET}/${ticket}`);
    if (response.status === 400 || response.status === 404) throw new BadRequestException('The file did not arrive. Please choose it again.');
    if (!response.ok) await this.fail('collect', response);
    const file = Buffer.from(await response.arrayBuffer());
    inBackground(this.remove([ticket]));
    return file;
  }

  /** Keeps the bucket private and clears files that were sent but never collected. */
  async tidy(now = Date.now()): Promise<void> {
    if (!this.inSupabase) return;
    await this.prepareBucket();
    const response = await this.call(`object/list/${BUCKET}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: INCOMING, limit: 100, sortBy: { column: 'created_at', order: 'asc' } }) });
    if (!response.ok) await this.fail('list', response);
    const waiting = (await response.json()) as { name: string; created_at?: string }[];
    const old = waiting.filter(({ created_at }) => created_at && now - Date.parse(created_at) > 24 * 3_600_000);
    if (old.length > 0) await this.remove(old.map(({ name }) => `${INCOMING}/${name}`));
  }

  private async remove(paths: string[]): Promise<void> {
    const response = await this.call(`object/${BUCKET}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: paths }) });
    if (!response.ok) this.logger.error(`File storage could not clear a collected file: ${response.status}`);
  }

  private async bucketReady(): Promise<void> {
    this.ready ??= this.prepareBucket();
    try {
      await this.ready;
    } catch (error) {
      this.ready = undefined;
      throw error;
    }
  }

  async open(storedPath: string): Promise<Readable> {
    if (storedPath.startsWith(IN_SUPABASE)) {
      if (!this.inSupabase) throw new ServiceUnavailableException('File storage is not connected');
      const response = await this.call(`object/${BUCKET}/${storedPath.slice(IN_SUPABASE.length)}`);
      if (response.status === 400 || response.status === 404) throw new NotFoundException('Document file not found');
      if (!response.ok || !response.body) await this.fail('open', response);
      return Readable.fromWeb(response.body as ReadableStream);
    }

    const fullPath = resolveInsideUploads(storedPath);
    try {
      await fs.access(fullPath);
    } catch {
      throw new NotFoundException('Document file not found');
    }
    return createReadStream(fullPath);
  }

  /** Makes the bucket the first time, and closes it if someone has opened it to the public in the dashboard. */
  private async prepareBucket(): Promise<void> {
    const found = await this.call(`bucket/${BUCKET}`);
    const settings = { public: false, file_size_limit: 10 * 1024 * 1024 };
    if (found.ok) {
      const bucket = (await found.json()) as { public?: boolean };
      if (!bucket.public) return;
      this.logger.error(`The ${BUCKET} bucket was open to the public. Closing it.`);
      const closed = await this.call(`bucket/${BUCKET}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) });
      if (!closed.ok) await this.fail('close', closed);
      return;
    }
    const made = await this.call('bucket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: BUCKET, name: BUCKET, ...settings }) });
    if (!made.ok) await this.fail('prepare', made);
    this.logger.log(`Made the private ${BUCKET} bucket`);
  }

  private call(route: string, init: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array } = {}) {
    return fetch(`${this.url}/storage/v1/${route}`, {
      ...init,
      // New secret keys go in "apikey" alone. The older service_role key is a JWT and is also read from "Authorization".
      headers: { apikey: this.key, ...(this.key.startsWith('eyJ') ? { Authorization: `Bearer ${this.key}` } : {}), ...init.headers },
      signal: AbortSignal.timeout(30_000),
    });
  }

  private async fail(what: string, response: { status: number; text(): Promise<string> }): Promise<never> {
    this.logger.error(`File storage could not ${what}: ${response.status} ${(await response.text()).slice(0, 200)}`);
    throw new ServiceUnavailableException('File storage is not answering. Please try again in a moment.');
  }
}
