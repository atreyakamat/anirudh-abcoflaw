/**
 * Renders the Android launcher icons and splash screens from the brand mark (frontend/src/app/icon.svg).
 * Run after `cap add android`: npm run icons. Uses the Playwright Chromium installed for the frontend E2E tests.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, '..');
const require = createRequire(join(repo, 'frontend', 'package.json'));
const { chromium } = require('@playwright/test');

const res = join(root, 'android', 'app', 'src', 'main', 'res');
const mark = readFileSync(join(repo, 'frontend', 'src', 'app', 'icon.svg'), 'utf8');
const BG = '#111827';

const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const browser = await chromium.launch();

async function render(file, width, height, html) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<!doctype html><style>html,body{margin:0;background:transparent}</style>${html}`);
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
}

const tile = (size, scale, radius, bg) =>
  `<div style="width:${size}px;height:${size}px;display:grid;place-items:center;border-radius:${radius}%;background:${bg}">` +
  `<div style="width:${size * scale}px;height:${size * scale}px">${mark.replace('<svg', '<svg width="100%" height="100%"')}</div></div>`;

try {
  for (const [name, factor] of Object.entries(densities)) {
    const dir = join(res, `mipmap-${name}`);
    const legacy = Math.round(48 * factor);
    const adaptive = Math.round(108 * factor);
    await render(join(dir, 'ic_launcher.png'), legacy, legacy, tile(legacy, 0.62, 22, BG));
    await render(join(dir, 'ic_launcher_round.png'), legacy, legacy, tile(legacy, 0.58, 50, BG));
    // Adaptive foreground: mark stays inside the central 66% safe zone over a transparent layer.
    await render(join(dir, 'ic_launcher_foreground.png'), adaptive, adaptive, tile(adaptive, 0.5, 0, 'transparent'));
  }

  writeFileSync(
    join(res, 'values', 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`,
  );

  // Splash screens keep the dimensions Capacitor generated for each bucket.
  const splashDirs = [...readdirSync(res).filter((d) => d.startsWith('drawable') && existsSync(join(res, d, 'splash.png')))];
  for (const d of splashDirs) {
    const file = join(res, d, 'splash.png');
    const png = readFileSync(file);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    const mk = Math.round(Math.min(width, height) * 0.22);
    await render(
      file,
      width,
      height,
      `<div style="width:${width}px;height:${height}px;background:${BG};display:grid;place-items:center">` +
        `<div style="width:${mk}px;height:${mk}px">${mark.replace('<svg', '<svg width="100%" height="100%"')}</div></div>`,
    );
  }
  console.log(`✓ launcher icons for ${Object.keys(densities).length} densities, ${splashDirs.length} splash screens`);
} finally {
  await browser.close();
}
