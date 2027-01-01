import { ApiError, request, setServer, setSession, whenSignedOut } from '../src/lib/api';

jest.mock('../src/lib/storage', () => ({ read: jest.fn(async () => null), write: jest.fn(async () => {}) }));

const user = { id: 'u1', email: 'a@example.com', firstName: 'A', lastName: 'B', role: 'LAWYER' as const };
const answer = (status: number, body: unknown) => ({ status, ok: status < 400, json: async () => body }) as Response;
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
  setServer('https://crm.example.com/api/v1');
  setSession({ mode: 'live', user, accessToken: 'old', refreshToken: 'r1' });
});

const tokenOf = (call: unknown[]) => (call[1] as { headers: Record<string, string> }).headers.Authorization;

it('renews an ended session once for several calls at the same time', async () => {
  fetchMock.mockImplementation(async (url: string, init: { headers: Record<string, string> }) => {
    if (url.endsWith('/auth/mobile/refresh')) return answer(200, { data: { user, accessToken: 'new', refreshToken: 'r2' } });
    return init.headers.Authorization === 'Bearer new' ? answer(200, { data: 'ok' }) : answer(401, {});
  });
  expect(await Promise.all([request('/a'), request('/b'), request('/c')])).toEqual(['ok', 'ok', 'ok']);
  expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/refresh'))).toHaveLength(1);
});

it('signs out when the session cannot be renewed, but not when the server is only busy', async () => {
  const signedOut = jest.fn();
  whenSignedOut(signedOut);
  fetchMock.mockImplementation(async (url: string) => (url.endsWith('/refresh') ? answer(503, {}) : answer(401, {})));
  await expect(request('/a')).rejects.toThrow('busy');
  expect(signedOut).not.toHaveBeenCalled();

  fetchMock.mockImplementation(async () => answer(401, {}));
  await expect(request('/a')).rejects.toThrow('sign in again');
  expect(signedOut).toHaveBeenCalledTimes(1);
});

it('says what went wrong in plain words', async () => {
  fetchMock.mockResolvedValueOnce(answer(409, { message: 'that time is taken' }));
  await expect(request('/a')).rejects.toThrow('That time is taken');
  fetchMock.mockResolvedValueOnce(answer(500, { message: 'relation "Client" does not exist' }));
  await expect(request('/a')).rejects.toThrow('Something went wrong on the server');
  fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
  await expect(request('/a')).rejects.toThrow('Check your internet connection');
  fetchMock.mockResolvedValueOnce(answer(200, '<html>'));
  await expect(request('/a')).rejects.toBeInstanceOf(ApiError);
});

it('leaves empty filters out of the address', async () => {
  fetchMock.mockResolvedValue(answer(200, { data: [] }));
  await request('/clients', { query: { search: '', page: 2, status: undefined } });
  expect(fetchMock.mock.calls[0][0]).toBe('https://crm.example.com/api/v1/clients?page=2');
  expect(tokenOf(fetchMock.mock.calls[0])).toBe('Bearer old');
});
