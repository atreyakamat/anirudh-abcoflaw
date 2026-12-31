import { test, expect, type APIRequestContext } from '@playwright/test';

// What the native app relies on, checked against the real API and database.
const API = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3001/api/v1';

async function staff(request: APIRequestContext, username: string) {
  const response = await request.post(`${API}/auth/mobile/login`, { data: { username, password: `${username}123` } });
  expect(response.status()).toBe(200);
  const { data } = await response.json();
  return { ...data, headers: { Authorization: `Bearer ${data.accessToken}` } };
}

test('a client books on the phone, staff are told, and the client cancels', async ({ playwright }) => {
  const request = await playwright.request.newContext();
  const stamp = `${Date.now()}`.slice(-9);
  const minutes = String(Number(stamp.slice(-4)) % 60).padStart(2, '0');
  const hours = String(Number(stamp.slice(-4)) % 24).padStart(2, '0');
  const day = `20${50 + (Number(stamp.slice(-6, -4)) % 40)}-03-1${stamp.slice(-7, -6)}`;

  // The office saved the number one way; the client types it another way and still reaches the same record.
  const desk = await staff(request, 'receptionist');
  const saved = await request.post(`${API}/clients`, {
    headers: desk.headers,
    data: { firstName: 'Phone', lastName: 'Tester', email: `phone${stamp}@example.com`, phone: `+91-8${stamp}` },
  });
  const client = (await saved.json()).data;
  await request.post(`${API}/portal/send-otp`, { data: { phone: `08${stamp}` } });
  const signIn = await request.post(`${API}/portal/verify-otp`, { data: { phone: `8${stamp}`, code: '123456', native: true } });
  const { token, user } = (await signIn.json()).data;
  expect(user.id).toBe(client.id);
  expect(signIn.headers()['set-cookie']).toBeUndefined();
  const asClient = { Authorization: `Bearer ${token}` };

  const booked = await request.post(`${API}/portal/appointments`, {
    headers: asClient,
    data: { description: `Phone booking ${stamp}`, preferredDate: day, preferredTime: `${hours}:${minutes}` },
  });
  expect(booked.status()).toBe(201);
  const appointment = (await booked.json()).data;

  const lawyer = await staff(request, 'lawyer');
  await expect(async () => {
    const alerts = (await (await request.get(`${API}/notifications?limit=50`, { headers: lawyer.headers })).json()).data.items;
    expect(alerts.map((a: { data?: { appointmentId?: string } }) => a.data?.appointmentId)).toContain(appointment.id);
  }).toPass({ timeout: 10_000 });

  const cancel = () => request.post(`${API}/portal/appointments/cancel`, { headers: asClient, data: { appointmentId: appointment.id } });
  expect((await (await cancel()).json()).data.appointment.status).toBe('CANCELLED');
  expect((await cancel()).status()).toBe(400);
  expect((await request.get(`${API}/clients`, { headers: asClient })).status()).toBe(403);
});

test('a phone session renews once per token, ends at sign-out, and changes are logged', async ({ playwright }) => {
  const request = await playwright.request.newContext();
  const desk = await staff(request, 'receptionist');
  const renew = (refreshToken: string) => request.post(`${API}/auth/mobile/refresh`, { data: { refreshToken } });

  const renewed = (await (await renew(desk.refreshToken)).json()).data;
  expect(renewed.accessToken).toBeTruthy();
  expect((await renew(desk.refreshToken)).status()).toBe(401);
  await request.post(`${API}/auth/mobile/logout`, { data: { refreshToken: renewed.refreshToken } });
  expect((await renew(renewed.refreshToken)).status()).toBe(401);

  const admin = await staff(request, 'admin');
  await expect(async () => {
    const log = (await (await request.get(`${API}/audit-logs?action=LOGIN&limit=20`, { headers: admin.headers })).json()).data.items;
    expect(log.map((entry: { userId: string }) => entry.userId)).toContain(desk.user.id);
  }).toPass({ timeout: 10_000 });
});

test("the front desk never receives the lawyer's private notes", async ({ playwright }) => {
  const request = await playwright.request.newContext();
  const [desk, lawyer] = [await staff(request, 'receptionist'), await staff(request, 'lawyer')];
  const { items } = (await (await request.get(`${API}/appointments?limit=1`, { headers: desk.headers })).json()).data;
  const path = `${API}/appointments/${items[0].id}`;
  const secret = `private note ${Date.now()}`;
  expect((await request.post(`${path}/notes`, { headers: lawyer.headers, data: { content: secret } })).status()).toBe(201);
  expect(await (await request.get(path, { headers: lawyer.headers })).text()).toContain(secret);
  expect(await (await request.get(path, { headers: desk.headers })).text()).not.toContain(secret);
});

test('files are not accepted from someone who has not signed in', async ({ playwright }) => {
  const request = await playwright.request.newContext();
  const file = { name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') };
  expect((await request.post(`${API}/documents/upload`, { multipart: { file } })).status()).toBe(401);
});
