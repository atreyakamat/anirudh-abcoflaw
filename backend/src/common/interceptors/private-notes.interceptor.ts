import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { map, Observable } from 'rxjs';
import { PaginatedResultDto } from '../dto/pagination.dto.js';

const MAY_READ_NOTES: string[] = [UserRole.LAWYER, UserRole.ADMIN];

/** Records and pages of them. Dates, decimals, files and the raw response object are left alone. */
function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype || value instanceof PaginatedResultDto;
}

/**
 * Drops the lawyer's private notes from an answer, however deep they sit. A list called "notes" holds consultation
 * notes; plain text called "notes" is the front desk's own remark on a client record and stays.
 */
export function withoutPrivateNotes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutPrivateNotes);
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, item]) => key !== 'lawyerNote' && !(key === 'notes' && Array.isArray(item)))
      .map(([key, item]) => [key, withoutPrivateNotes(item)]),
  );
}

/** One place for the rule, so an endpoint added later cannot forget it. */
@Injectable()
export class PrivateNotesInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest();
    return next.handle().pipe(map((body) => (MAY_READ_NOTES.includes(request.user?.role) ? body : withoutPrivateNotes(body))));
  }
}
