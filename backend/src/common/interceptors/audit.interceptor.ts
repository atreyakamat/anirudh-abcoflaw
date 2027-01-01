import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { AuditAction, AuditEntity } from '@prisma/client';
import { Observable, tap } from 'rxjs';
import { AuditLogsService } from '../../modules/audit-logs/audit-logs.service.js';

const ENTITIES: Record<string, AuditEntity> = {
  appointments: AuditEntity.APPOINTMENT,
  clients: AuditEntity.CLIENT,
  payments: AuditEntity.PAYMENT,
  documents: AuditEntity.DOCUMENT,
  users: AuditEntity.USER,
  blogs: AuditEntity.BLOG_POST,
  faqs: AuditEntity.FAQ,
  settings: AuditEntity.SETTING,
  calendar: AuditEntity.AVAILABILITY_SLOT,
  automations: AuditEntity.SETTING,
  extras: AuditEntity.SETTING,
};

export function describeChange(method: string, path: string): { action: AuditAction; entity: AuditEntity } | null {
  const segments = path.split('?')[0].split('/').filter(Boolean);
  const start = segments.findIndex((segment) => segment in ENTITIES || segment === 'auth');
  if (start < 0) return null;

  const last = segments[segments.length - 1];
  if (segments[start] === 'auth') {
    return last === 'login' ? { action: AuditAction.LOGIN, entity: AuditEntity.USER } : null;
  }

  const entity = ENTITIES[segments[start]];
  if (method === 'DELETE') return { action: AuditAction.SOFT_DELETE, entity };
  if (last === 'status') return { action: AuditAction.STATUS_CHANGE, entity };
  if (last === 'password') return { action: AuditAction.PASSWORD_CHANGE, entity };
  if (method === 'POST' && (segments.length === start + 1 || last === 'upload' || last === 'office')) return { action: AuditAction.CREATE, entity };
  return { action: AuditAction.UPDATE, entity };
}

/** Records who changed what. It keeps field names, never their contents, so the log holds no case details or passwords. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditLogs: AuditLogsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return next.handle();

    const change = describeChange(request.method, request.originalUrl ?? request.url);
    if (!change) return next.handle();

    return next.handle().pipe(
      tap((response) => {
        const result = response?.data ?? response;
        const signedIn = change.action === AuditAction.LOGIN ? result?.user : request.user;
        // Clients are not staff accounts; their own changes are kept in the appointment history.
        if (!signedIn?.id || signedIn.role === 'CLIENT') return;

        const fields = change.action === AuditAction.LOGIN ? [] : Object.keys(request.body ?? {});
        this.auditLogs.logAsync({
          userId: signedIn.id,
          action: change.action,
          entity: change.entity,
          entityId: String(request.params?.id ?? request.params?.key ?? result?.id ?? signedIn.id),
          newValue: { fields, ...(change.action === AuditAction.STATUS_CHANGE ? { status: request.body?.status } : {}) },
          reason: typeof request.body?.reason === 'string' ? request.body.reason : undefined,
          ipAddress: request.ip,
          userAgent: request.get?.('user-agent'),
        });
      }),
    );
  }
}
