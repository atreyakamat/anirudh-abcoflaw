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

  it('uses the disk when Supabase is not configured', () => {
    expect(storage({}).inSupabase).toBe(false);
  });
});
