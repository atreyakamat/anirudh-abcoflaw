import { test, expect } from '@playwright/test';

// Needs the seeded dev database and the backend running.
const API = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3001/api/v1';
const admin = { username: 'admin', password: 'admin123' };

test.describe('Staff session', () => {
  test('survives the access token expiring', async ({ page, context }) => {
    await page.request.post(`${API}/auth/login`, { data: admin });
    await context.clearCookies({ name: 'access_token' });

    await page.goto('/payments');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect((await context.cookies()).some((c) => c.name === 'access_token')).toBe(true);
  });

  test('ends on logout, and signed-out visitors are sent to the login page', async ({ page, context }) => {
    await page.request.post(`${API}/auth/login`, { data: admin });
    const refresh = (await context.cookies()).find((c) => c.name === 'refresh_token')!;

    expect((await page.request.post(`${API}/auth/logout`)).status()).toBe(200);
    expect(await context.cookies()).toHaveLength(0);
    await context.addCookies([refresh]);
    expect((await page.request.post(`${API}/auth/refresh`)).status()).toBe(401);

    await page.goto('/dashboard');
    await page.waitForURL('**/login');
  });

  test('registering with a staff email address does not grant staff access', async ({ request }) => {
    const res = await request.post(`${API}/auth/register`, {
      data: { email: 'admin@lawpractice.local', password: 'Attacker#2027', firstName: 'Not', lastName: 'Admin' },
    });
    expect([201, 409]).toContain(res.status()); // 409 when a retry finds the account from the first attempt
    expect((await request.get(`${API}/users`)).status()).toBe(401);
  });
});

test.describe('Staff lists', () => {
  for (const path of ['payments', 'notifications', 'automations', 'settings/all', 'audit-logs']) {
    test(`GET /${path} answers a paged request`, async ({ request }) => {
      await request.post(`${API}/auth/login`, { data: admin });
      expect((await request.get(`${API}/${path}?limit=5&page=1`)).status()).toBe(200);
    });
  }

  test('the automations page renders its workflows', async ({ page }) => {
    await page.request.post(`${API}/auth/login`, { data: admin });
    await page.goto('/automations');
    await expect(page.getByText('Appointment Created Notification & Intake').first()).toBeVisible();
  });

  test('an automation is switched off, stays off, and is closed to the front desk', async ({ page }) => {
    await page.request.post(`${API}/auth/login`, { data: admin });
    await page.request.put(`${API}/automations/switches/client-reminders`, { data: { enabled: true } });
    await page.goto('/automations');
    const reminders = page.getByRole('switch', { name: 'Consultation reminders' });
    await expect(reminders).toBeChecked();
    await reminders.click();
    await expect(reminders).not.toBeChecked();
    // The switch moves at once and can be used again when the change is saved.
    await expect(reminders).toBeEnabled();
    await page.reload();
    await expect(reminders).not.toBeChecked();
    expect((await page.request.put(`${API}/automations/switches/client-reminders`, { data: { enabled: true } })).status()).toBe(200);
    expect((await page.request.put(`${API}/automations/switches/nothing`, { data: { enabled: true } })).status()).toBe(404);

    await page.request.post(`${API}/auth/login`, { data: { username: 'receptionist', password: 'receptionist123' } });
    expect((await page.request.get(`${API}/automations/switches`)).status()).toBe(403);
  });

  test('private settings stay private', async ({ request }) => {
    expect((await request.get(`${API}/settings/reminder_before_hours`)).status()).toBe(404);
    expect((await request.get(`${API}/settings/office_hours_start`)).status()).toBe(200);
  });
});
