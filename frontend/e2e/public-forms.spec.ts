import { test, expect } from '@playwright/test';

// Needs the seeded dev database and the backend running.
const API = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3001/api/v1';
const PDF = { name: 'sale-deed.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF') };
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

test.describe('Booking form', () => {
  test('books a consultation with an attachment and shows the real reference number', async ({ page }) => {
    await page.goto('/book');
    // Retry until hydrated: an empty first step must not advance.
    await expect(async () => {
      await page.getByPlaceholder('First Name').fill('Meera');
      await page.getByPlaceholder('Last Name').fill('Kulkarni');
      await page.getByPlaceholder('name@example.com').fill(`book${unique()}@example.com`);
      await page.getByPlaceholder('+91 98221 XXXXX').fill('9811122233');
      await page.getByRole('button', { name: 'Next Step' }).click();
      await expect(page.getByLabel('Practice area')).toBeVisible({ timeout: 1000 });
    }).toPass();

    await page.getByRole('button', { name: 'Next Step' }).click();
    await expect(page.getByLabel('Practice area')).toBeVisible();

    await page.getByLabel('Practice area').selectOption({ index: 1 });
    await page.getByLabel('Preferred date').fill(`20${40 + Math.floor(Math.random() * 40)}-03-0${1 + Math.floor(Math.random() * 9)}`);
    await page.getByLabel('Preferred time').fill(`1${Math.floor(Math.random() * 8)}:${10 + Math.floor(Math.random() * 50)}`);
    await page.getByLabel('Brief matter description').fill('Title check for a flat in Porvorim');
    await page.locator('input[type=file]').setInputFiles(PDF);
    await expect(page.getByText('sale-deed.pdf', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Next Step' }).click();

    // The summary has to stay on screen until the visitor confirms it.
    await expect(page.getByRole('heading', { name: /Summary & Confirmation/ })).toBeVisible();
    const created = page.waitForResponse((r) => r.url().endsWith('/appointments') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Confirm Request/ }).click();
    const { data } = await (await created).json();
    expect(data).not.toHaveProperty('client');
    await expect(page.getByText(data.referenceNumber, { exact: true })).toBeVisible();
  });
});

test.describe('Contact form', () => {
  test('delivers the enquiry to the staff notification inbox', async ({ page }) => {
    const marker = `Enquiry ${unique()}`;
    await page.goto('/contact');
    await expect(async () => {
      await page.getByLabel('Full Name *').fill('Arjun Naik');
      await page.getByLabel('Email Address *').fill('arjun@example.com');
      await page.getByLabel('Phone Number *').fill('9811122244');
      await page.getByLabel('Inquiry Context *').fill(marker);
      await page.getByRole('button', { name: 'Submit Inquiry' }).click();
      await expect(page.getByText(/inquiry received/i)).toBeVisible({ timeout: 3000 });
    }).toPass();

    await page.request.post(`${API}/auth/login`, { data: { username: 'admin', password: 'admin123' } });
    await page.goto('/notifications');
    await expect(page.getByText(marker).first()).toBeVisible();
  });
});
