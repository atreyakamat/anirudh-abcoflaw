import { test, expect, type Page } from '@playwright/test';

// Needs the seeded dev database and the backend running (admin / receptionist logins from the seed).
const API = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3001/api/v1';
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function login(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.locator('input').first().fill(username);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.waitForURL('**/dashboard');
}

// The backend refuses double-booked slots (409), so every test books its own date and time.
function uniqueSlot() {
  const day = String(1 + Math.floor(Math.random() * 28)).padStart(2, '0');
  const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, '0');
  const hour = String(9 + Math.floor(Math.random() * 9)).padStart(2, '0');
  const minute = String(Math.floor(Math.random() * 60)).padStart(2, '0');
  return { preferredDate: `${2030 + Math.floor(Math.random() * 20)}-${month}-${day}`, preferredTime: `${hour}:${minute}` };
}

async function bookConsultation(page: Page, label: string) {
  const res = await page.request.post(`${API}/appointments`, {
    data: {
      firstName: 'E2E', lastName: label, email: `e2e${unique()}@example.com`, phone: '9811122233',
      description: `E2E ${label} matter`, ...uniqueSlot(), source: 'WEBSITE',
    },
  });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).data.id as string;
}

test.describe('Appointment workflow', () => {
  test('moves a booking from review to confirmed and records history', async ({ page }) => {
    const id = await bookConsultation(page, 'Confirm');
    await login(page, 'admin', 'admin123');
    await page.goto(`/appointments/${id}`);

    await expect(page.getByText('Pending Review').first()).toBeVisible();
    await page.getByRole('button', { name: 'Send for lawyer confirmation' }).click();
    await expect(page.getByText('Pending Lawyer Confirmation').first()).toBeVisible();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(page.getByText('Confirmed').first()).toBeVisible();
    await expect(page.getByRole('region', { name: 'History' })).toContainText('Pending Lawyer Confirmation → Confirmed');
  });

  test('rejecting asks for a reason and stores it', async ({ page }) => {
    const id = await bookConsultation(page, 'Reject');
    await login(page, 'admin', 'admin123');
    await page.goto(`/appointments/${id}`);
    await page.getByRole('button', { name: 'Send for lawyer confirmation' }).click();
    await expect(page.getByText('Pending Lawyer Confirmation').first()).toBeVisible();

    await page.getByRole('button', { name: 'Reject', exact: true }).click();
    await page.getByLabel('Reason (optional)').fill('Outside our practice areas');
    await page.getByRole('dialog').getByRole('button', { name: 'Reject', exact: true }).click();
    await expect(page.getByRole('region', { name: 'History' })).toContainText('Outside our practice areas');
  });

  test('lawyer can add a private note', async ({ page }) => {
    const id = await bookConsultation(page, 'Note');
    await login(page, 'admin', 'admin123');
    await page.goto(`/appointments/${id}`);
    await page.getByLabel('Add a note').fill('Client prefers evening calls');
    await page.getByRole('button', { name: 'Add note' }).click();
    await expect(page.getByRole('region', { name: 'Notes' })).toContainText('Client prefers evening calls');
  });
});

test.describe('Clients', () => {
  test('adds a client from the directory and validates input', async ({ page }) => {
    await login(page, 'admin', 'admin123');
    await page.goto('/clients');
    // Retry the first click until the page has hydrated and the dialog opens.
    await expect(async () => {
      await page.getByRole('button', { name: /^Add/ }).click();
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
    }).toPass();
    await page.getByRole('dialog').getByRole('button', { name: 'Add client' }).click();
    await expect(page.getByText('First name is required')).toBeVisible();

    const email = `client${unique()}@example.com`;
    await page.getByLabel('First name').fill('Meera');
    await page.getByLabel('Last name').fill('Kulkarni');
    await page.getByLabel('Phone').fill('9822334455');
    await page.getByLabel('Email').fill(email);
    await page.getByRole('dialog').getByRole('button', { name: 'Add client' }).click();
    await expect(page.getByText('Client added')).toBeVisible();
  });
});

test.describe('Staff and access control', () => {
  test('admin creates a staff account and the API never leaks password hashes', async ({ page }) => {
    await login(page, 'admin', 'admin123');
    await page.goto('/staff');
    await expect(async () => {
      await page.getByRole('button', { name: /^Add/ }).click();
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
    }).toPass();
    const username = `staff${unique()}`;
    await page.getByLabel('First name').fill('New');
    await page.getByLabel('Last name').fill('Hire');
    await page.getByLabel('Email').fill(`${username}@example.com`);
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Temporary password').fill('Welcome#2027');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Staff account created')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Staff accounts' })).toContainText(`@${username}`);

    const res = await page.request.get(`${API}/users`);
    expect(res.ok()).toBeTruthy();
    expect(JSON.stringify(await res.json())).not.toContain('$2b$');
  });

  test('receptionists do not see admin-only navigation and cannot read staff', async ({ page }) => {
    await login(page, 'receptionist', 'receptionist123');
    await page.getByRole('button', { name: 'More' }).or(page.getByRole('link', { name: 'Documents' })).first().click();
    await expect(page.getByRole('link', { name: 'Documents' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Staff' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Audit Logs' })).toHaveCount(0);
    expect((await page.request.get(`${API}/users`)).status()).toBe(403);
  });
});

test.describe('Documents', () => {
  test('an uploaded file can be downloaded, and a disguised script is refused', async ({ page }) => {
    const id = await bookConsultation(page, 'Docs');
    await login(page, 'admin', 'admin123');

    const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
    const ok = await page.request.post(`${API}/documents/upload?appointmentId=${id}`, {
      multipart: { file: { name: 'brief.pdf', mimeType: 'application/pdf', buffer: pdf } },
    });
    expect(ok.status()).toBe(201);
    const docId = (await ok.json()).data.id;

    const download = await page.request.get(`${API}/documents/${docId}/download`);
    expect(download.status()).toBe(200);
    expect(download.headers()['content-disposition']).toContain('attachment');
    expect((await download.body()).toString()).toContain('%PDF-1.4');

    const fake = await page.request.post(`${API}/documents/upload?appointmentId=${id}`, {
      multipart: { file: { name: 'evil.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<script>alert(1)</script>') } },
    });
    expect(fake.status()).toBe(400);
  });
});
