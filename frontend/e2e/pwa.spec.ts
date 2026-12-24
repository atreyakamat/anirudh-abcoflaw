import { test, expect } from '@playwright/test';

// The service worker only registers in production builds: run with `npm run build && npm run start`.
test.describe('PWA', () => {
  test('serves an installable manifest with maskable icon and shortcuts', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBeTruthy();
    const manifest = await res.json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/dashboard');
    expect(manifest.icons.map((i: { purpose: string }) => i.purpose)).toContain('maskable');
    expect(manifest.shortcuts.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      expect((await request.get(icon.src)).ok()).toBeTruthy();
    }
  });

  test('serves the worker uncached so updates reach installed apps', async ({ request }) => {
    const res = await request.get('/sw.js');
    expect(res.ok()).toBeTruthy();
    expect(res.headers()['cache-control']).toContain('no-cache');
  });

  test('registers the worker, shows the offline page, and never caches API responses', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    const cachedPaths = await page.evaluate(async () => {
      const paths: string[] = [];
      for (const name of await caches.keys()) {
        for (const req of await (await caches.open(name)).keys()) paths.push(new URL(req.url).pathname);
      }
      return paths;
    });
    expect(cachedPaths).toContain('/offline.html');
    expect(cachedPaths.some((p) => p.startsWith('/api/'))).toBe(false);

    await context.setOffline(true);
    await page.goto('/dashboard').catch(() => undefined);
    await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible();
    await context.setOffline(false);
  });
});
