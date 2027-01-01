import { test, expect } from '@playwright/test';

// Needs the seeded dev database and the backend running in development mode (fixed OTP).
const API = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3001/api/v1';

test.describe('Client Portal Journey E2E', () => {
  test('should render portal login page with OTP phone input', async ({ page }) => {
    await page.goto('/portal/login', { waitUntil: 'networkidle' });
    await expect(page).toHaveTitle(/AB & Co\. Legal|Client Portal/i);
    const phoneInput = page.locator('input[type="tel"]').first();
    await expect(phoneInput).toBeVisible({ timeout: 10000 });
  });

  test('a client signs in, sees only their own file, uploads a document and signs out', async ({ page }) => {
    const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const phone = stamp.slice(-10);
    const booking = await page.request.post(`${API}/appointments`, {
      data: {
        firstName: 'Portal', lastName: 'Client', email: `portal${stamp}@example.com`, phone,
        description: `Matter ${stamp}`, preferredDate: '2095-05-05', preferredTime: stamp.slice(-5),
      },
    });
    expect(booking.status()).toBe(201);

    // Signed-out visitors are sent to the client login, not the staff one.
    await page.goto('/portal');
    await page.waitForURL('**/portal/login');

    await page.locator('input[type="tel"]').fill(phone);
    await page.getByRole('button', { name: 'Send Verification Code' }).click();
    await page.getByLabel('Enter 6-Digit Code').fill('123456');
    await page.getByRole('button', { name: 'Verify & Access Portal' }).click();

    await expect(page.getByRole('heading', { name: 'Welcome back, Portal!' })).toBeVisible();
    await expect(page.getByText(`Matter ${stamp}`)).toBeVisible();

    await page.locator('input[type=file]').setInputFiles({
      name: 'id-proof.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF'),
    });
    await page.getByRole('button', { name: /^Upload "/ }).click();
    await expect(page.getByText('id-proof.pdf', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'My Appointments' }).click();
    await expect(page.getByText(`Matter ${stamp}`)).toBeVisible();

    expect((await page.request.get(`${API}/appointments`)).status()).toBe(403);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('**/portal/login');
    expect((await page.request.get(`${API}/portal/me`)).status()).toBe(401);
  });
});
