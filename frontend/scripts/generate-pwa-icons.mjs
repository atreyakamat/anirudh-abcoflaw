/**
 * Renders the PWA icon set from the brand mark in src/app/icon.svg.
 * Usage: npm run pwa:icons -w frontend   (uses the Playwright Chromium already used for E2E)
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'icons');
const mark = readFileSync(join(root, 'src', 'app', 'icon.svg'), 'utf8');
const BACKGROUND = '#111827';

// scale = share of the canvas the mark occupies; maskable icons must stay inside the 80% safe zone.
const icons = [
  { file: 'icon-192.png', size: 192, scale: 0.62, radius: 0.22 },
  { file: 'icon-512.png', size: 512, scale: 0.62, radius: 0.22 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.5, radius: 0 },
  { file: 'apple-touch-icon.png', size: 180, scale: 0.6, radius: 0 },
];

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
  for (const { file, size, scale, radius } of icons) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<!doctype html><style>
      html,body{margin:0;background:transparent}
      .tile{width:${size}px;height:${size}px;background:${BACKGROUND};border-radius:${radius * size}px;display:grid;place-items:center}
      svg{width:${size * scale}px;height:${size * scale}px}
    </style><div class="tile">${mark}</div>`);
    await page.screenshot({ path: join(outDir, file), omitBackground: true });
    await page.close();
    console.log(`✓ icons/${file}`);
  }
} finally {
  await browser.close();
}
