import { firstValueFrom, of } from 'rxjs';
import { PaginatedResultDto } from '../dto/pagination.dto.js';
import { PrivateNotesInterceptor } from './private-notes.interceptor.js';

describe('PrivateNotesInterceptor', () => {
  const day = new Date('2030-01-08T00:00:00Z');
  const booking = () => ({ id: 'a1', preferredDate: day, lawyerNote: 'secret', notes: [{ content: 'secret' }], client: { notes: 'Prefers calls after 5' } });
  const answer = (role: string | undefined, body: unknown) => {
    const context: any = { getType: () => 'http', switchToHttp: () => ({ getRequest: () => ({ user: role ? { role } : undefined }) }) };
    return firstValueFrom(new PrivateNotesInterceptor().intercept(context, { handle: () => of(body) }));
  };

  it.each(['LAWYER', 'ADMIN'])('lets %s read them', async (role) => {
    expect(await answer(role, booking())).toEqual(booking());
  });

  it.each(['RECEPTIONIST', 'CLIENT', undefined])('keeps them from %s', async (role) => {
    expect(await answer(role, booking())).toEqual({ id: 'a1', preferredDate: day, client: { notes: 'Prefers calls after 5' } });
  });

  it('reaches into lists and pages', async () => {
    const page = new PaginatedResultDto([booking()], 1, 1, 20);
    for (const body of [[booking()], page, { client: { appointments: [booking()] } }]) {
      expect(JSON.stringify(await answer('RECEPTIONIST', body))).not.toContain('secret');
    }
  });
});
