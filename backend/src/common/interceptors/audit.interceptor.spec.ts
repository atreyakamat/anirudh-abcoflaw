import { lastValueFrom, of } from 'rxjs';
import { AuditInterceptor, describeChange } from './audit.interceptor.js';

describe('AuditInterceptor', () => {
  const run = async (request: any, response: unknown) => {
    const logAsync = jest.fn();
    const context: any = { getType: () => 'http', switchToHttp: () => ({ getRequest: () => request }) };
    await lastValueFrom(new AuditInterceptor({ logAsync } as any).intercept(context, { handle: () => of(response) }));
    return logAsync;
  };

  it('names each kind of change', () => {
    expect(describeChange('POST', '/api/v1/clients')).toEqual({ action: 'CREATE', entity: 'CLIENT' });
    expect(describeChange('PUT', '/api/v1/appointments/a1/status')).toEqual({ action: 'STATUS_CHANGE', entity: 'APPOINTMENT' });
    expect(describeChange('POST', '/api/v1/appointments/a1/notes')).toEqual({ action: 'UPDATE', entity: 'APPOINTMENT' });
    expect(describeChange('POST', '/api/v1/documents/upload?clientId=c1')).toEqual({ action: 'CREATE', entity: 'DOCUMENT' });
    expect(describeChange('POST', '/api/v1/auth/mobile/login')).toEqual({ action: 'LOGIN', entity: 'USER' });
    expect(describeChange('POST', '/api/v1/auth/refresh')).toBeNull();
    expect(describeChange('POST', '/api/v1/chatbot/message')).toBeNull();
  });

  it('keeps field names but never the values', async () => {
    const logAsync = await run(
      { method: 'PUT', originalUrl: '/api/v1/users/u2/password', params: { id: 'u2' }, body: { newPassword: 'secret-value' }, user: { id: 'u1', role: 'ADMIN' } },
      undefined,
    );
    expect(logAsync.mock.calls[0][0]).toMatchObject({ userId: 'u1', action: 'PASSWORD_CHANGE', entityId: 'u2', newValue: { fields: ['newPassword'] } });
    expect(JSON.stringify(logAsync.mock.calls)).not.toContain('secret-value');
  });

  it('records a staff sign-in and ignores visitors and clients', async () => {
    const login = await run({ method: 'POST', originalUrl: '/api/v1/auth/login', body: { username: 'a', password: 'secret-value' } }, { user: { id: 'u1', role: 'ADMIN' } });
    expect(login).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(login.mock.calls)).not.toContain('secret-value');

    expect(await run({ method: 'POST', originalUrl: '/api/v1/appointments', body: {} }, { id: 'a1' })).not.toHaveBeenCalled();
    expect(await run({ method: 'POST', originalUrl: '/api/v1/appointments', body: {}, user: { id: 'c1', role: 'CLIENT' } }, { id: 'a1' })).not.toHaveBeenCalled();
  });
});
