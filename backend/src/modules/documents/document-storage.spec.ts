import { text } from 'stream/consumers';
import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { DocumentStorage } from './document-storage.js';

describe('DocumentStorage in Supabase', () => {
  const storage = (values: Record<string, string> = { SUPABASE_URL: 'https://x.supabase.co/', SUPABASE_SECRET_KEY: 'sb_secret_1' }) =>
    new DocumentStorage({ get: (key: string, fallback: string) => values[key] ?? fallback } as any);
  let calls: jest.SpyInstance;
  const answers = (...responses: Response[]) => responses.forEach((response) => calls.mockResolvedValueOnce(response));

  beforeEach(() => { calls = jest.spyOn(globalThis, 'fetch'); });
  afterEach(() => calls.mockRestore());

  it('saves under a random name and opens it again', async () => {
    answers(new Response('{}'), new Response('%PDF-1.7'));
    const { filePath } = await storage().save('../c1', 'Naik divorce.PDF', Buffer.from('%PDF-1.7'), 'application/pdf');
    expect(filePath).toMatch(/^supabase:client-files\/___c1\/[0-9a-f-]{36}\.pdf$/);
    expect(calls.mock.calls[0][1].headers).toMatchObject({ apikey: 'sb_secret_1', 'Content-Type': 'application/pdf' });
    expect(calls.mock.calls[0][1].headers.Authorization).toBeUndefined();

    expect(await text(await storage().open(filePath))).toBe('%PDF-1.7');
    expect(calls.mock.calls[1][0]).toBe(`https://x.supabase.co/storage/v1/object/${filePath.slice('supabase:'.length)}`);
  });

  it('says so when a file is missing or storage is down', async () => {
    answers(new Response('{}', { status: 400 }), new Response('down', { status: 500 }));
    await expect(storage().open('supabase:client-files/c1/a.pdf')).rejects.toThrow(NotFoundException);
    await expect(storage().save('c1', 'a.pdf', Buffer.from('x'), 'application/pdf')).rejects.toThrow(ServiceUnavailableException);
  });

  it('makes the bucket private, and closes one that was opened', async () => {
    answers(new Response('{}', { status: 400 }), new Response('{}'));
    await storage().onModuleInit();
    expect(JSON.parse(calls.mock.calls[1][1].body)).toMatchObject({ id: 'client-files', public: false });

    answers(new Response('{"public":true}'), new Response('{}'));
    await storage().onModuleInit();
    expect(calls.mock.calls[3][1].method).toBe('PUT');
    expect(JSON.parse(calls.mock.calls[3][1].body).public).toBe(false);
  });

  it('gives an address for one large file, and collects it once by its ticket', async () => {
    answers(new Response('{"public":false}'), new Response('{"url":"/object/upload/sign/client-files/incoming/x?token=t"}'));
    const link = await storage().uploadLink();
    expect(link).toMatchObject({ url: 'https://x.supabase.co/storage/v1/object/upload/sign/client-files/incoming/x?token=t' });

    answers(new Response('%PDF-1.7'), new Response('[]'));
    expect((await storage().takeIncoming(link!.ticket)).toString()).toBe('%PDF-1.7');
    expect(JSON.parse(calls.mock.calls[3][1].body)).toEqual({ prefixes: [link!.ticket] });
  });

  it.each(['c1/a.pdf', 'incoming/../c1/a.pdf', 'incoming/', 7, undefined])('never collects %p, which is not a ticket', async (ticket) => {
    await expect(storage().takeIncoming(ticket)).rejects.toThrow('choose the file again');
    expect(calls).not.toHaveBeenCalled();
  });

  it('clears only files that waited more than a day', async () => {
    const now = Date.parse('2027-01-03T00:00:00Z');
    answers(new Response('{"public":false}'), new Response(JSON.stringify([{ name: 'old', created_at: '2027-01-01T00:00:00Z' }, { name: 'new', created_at: '2027-01-02T23:00:00Z' }])), new Response('[]'));
    await storage().tidy(now);
    expect(JSON.parse(calls.mock.calls[2][1].body)).toEqual({ prefixes: ['incoming/old'] });
  });

  it('uses the disk when Supabase is not configured', () => {
    expect(storage({}).inSupabase).toBe(false);
  });
});
