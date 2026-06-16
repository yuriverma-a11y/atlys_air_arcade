import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';

/* M0 frame capture. Usage: node tools/shot.mjs [label] */
const PAGE_URL = 'http://localhost:5176';
const SHOT_DIR = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOT_DIR, { recursive: true });
const label = process.argv[2] ?? 'frame';

const browser = await puppeteer.launch({
  headless: true,
  args: ['--window-size=1700,1000', '--use-gl=angle'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('[shot] pageerror:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('[shot] console:', m.text()); });

await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction('window.__m0Ready === true', { timeout: 30000 });
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: `${SHOT_DIR}${label}.png` });
console.log('[shot] saved', `tools/shots/${label}.png`);
await browser.close();
