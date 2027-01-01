import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { DocumentStorage } from './document-storage.js';

/**
 * Lets an upload arrive as a ticket for a file already sent to storage, in place of the file itself.
 * The handler gets the same file either way, so every size, type and ownership check still runs.
 */
@Injectable()
export class LargeFileInterceptor implements NestInterceptor {
  constructor(private readonly storage: DocumentStorage) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<Request>();
    const { ticket, name, type } = (request.body ?? {}) as Record<string, unknown>;
    if (!request.file && ticket !== undefined) {
      const buffer = await this.storage.takeIncoming(ticket);
      request.file = { buffer, size: buffer.length, originalname: String(name ?? 'file').slice(0, 255), mimetype: String(type ?? '') } as Express.Multer.File;
    }
    return next.handle();
  }
}
