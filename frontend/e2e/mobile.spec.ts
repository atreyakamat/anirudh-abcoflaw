import { test, expect, devices } from '@playwright/test';

// Requires the seeded dev database (admin / admin123) and the backend running.
test.use({ ...devices['Pixel 7'] });

test.describe('Mobile-first dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.locator('input').first().fill('admin');
    await page.locator('input[type=password]').fill('admin123');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.waitForURL('**/dashboard');
  });

  test('shows the bottom tab bar and navigates with it', async ({ page }) => {
    const tabs = page.getByRole('navigation', { name: 'Primary' });
    await expect(tabs).toBeVisible();
    await tabs.getByRole('link', { name: 'Bookings' }).click();
    await expect(page).toHaveURL(/\/appointments/);
    await expect(page.getByRole('list', { name: 'Appointments' })).toBeVisible();
    await expect(tabs.getByRole('link', { name: 'Bookings' })).toHaveAttribute('aria-current', 'page');
  });

  test('More opens the full menu', async ({ page }) => {
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('link', { name: 'Payments' })).toBeVisible();
  });

  for (const path of ['/dashboard', '/appointments', '/clients', '/payments']) {
    test(`${path} does not scroll sideways`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // Poll so lists that render after their data loads are measured too.
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { timeout: 4000 })
        .toBeLessThanOrEqual(0);
    });
  }
});
