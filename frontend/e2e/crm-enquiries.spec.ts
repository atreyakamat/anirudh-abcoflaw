import { test, expect, type Page } from '@playwright/test';

const API = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3001/api/v1';
const signIn = (page: Page, username: string) => page.request.post(`${API}/auth/login`, { data: { username, password: `${username}123` } });

test('a website message is worked in the CRM until it has a client record', async ({ page }) => {
  const stamp = `${Date.now()}`.slice(-9);
  const name = `Enquirer ${stamp}`;
  const sent = await page.request.post(`${API}/contact`, { data: { name, email: `e${stamp}@example.com`, phone: `9${stamp}`, message: 'Please look at a sale deed.' } });
  expect(sent.status()).toBe(201);

  await signIn(page, 'receptionist');
  await page.goto('/enquiries');
  await page.getByRole('link', { name: new RegExp(name) }).click();
  await expect(page.getByText('Please look at a sale deed.')).toBeVisible();

  await page.getByLabel('Write what you did').fill('Called, papers come on Monday');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByLabel('Status')).toHaveValue('CONTACTED');
  await page.getByRole('button', { name: 'Make a client record' }).click();
  await page.getByRole('link', { name: 'Open the client record' }).click();
  await expect(page).toHaveURL(/\/clients\//);
  await expect(page.getByText(name).first()).toBeVisible();
});

test('enquiries are closed to people outside the office', async ({ playwright }) => {
  const outsider = await playwright.request.newContext();
  for (const path of ['enquiries', 'enquiries/waiting', 'extras', 'staff-tasks', 'attendance/today']) {
    expect((await outsider.get(`${API}/${path}`)).status(), path).toBe(401);
  }
});

test('tasks and attendance stay closed until the lawyer adds them', async ({ page }) => {
  await signIn(page, 'lawyer');
  for (const extra of ['tasks', 'attendance']) await page.request.put(`${API}/extras/${extra}`, { data: { enabled: false } });
  expect((await page.request.get(`${API}/staff-tasks`)).status()).toBe(403);

  await page.goto('/automations');
  for (const name of ['Staff tasks', 'Attendance']) {
    await page.getByRole('switch', { name }).click();
    await expect(page.getByRole('switch', { name })).toBeChecked();
    await expect(page.getByRole('switch', { name })).toBeEnabled();
  }

  await signIn(page, 'receptionist');
  expect((await page.request.put(`${API}/extras/tasks`, { data: { enabled: false } })).status()).toBe(403);
  await page.goto('/tasks');
  const title = `Collect copies ${Date.now()}`;
  await page.getByLabel('What needs doing').fill(title);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('checkbox', { name: new RegExp(title) }).click();
  await expect(page.getByText(title)).toHaveCount(0);

  // The database may already hold today's check-in from an earlier try, and a second one must be refused either way.
  await page.request.post(`${API}/attendance/check-in`);
  expect((await page.request.post(`${API}/attendance/check-in`)).status()).toBe(409);
  await page.goto('/attendance');
  await expect(page.getByRole('list', { name: 'Recorded days' }).getByRole('listitem').first()).toBeVisible();
});
