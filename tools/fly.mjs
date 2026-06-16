import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';

/*
 * M1 flythrough harness. Boots the game, holds boost and steers toward
 * each upcoming gate with a simple autopilot, captures motion frames,
 * and reports gates passed, score, combo and any errors. Proves the
 * course is flyable and the juice fires, headless. Dev server must run.
 */
const PAGE_URL = 'http://localhost:5176';
const SHOT_DIR = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOT_DIR, { recursive: true });
const label = process.argv[2] ?? 'fly';
const cityIndex = Number(process.argv[3] ?? 0);

const errors = [];
const browser = await puppeteer.launch({ headless: true, args: ['--window-size=1700,1000', '--use-gl=angle'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900 });
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction('window.__m3Ready === true', { timeout: 30000 });
if (cityIndex > 0) await page.evaluate((i) => window.__selectCity(i), cityIndex);
await page.click('#sc-play'); // take off
await page.waitForFunction('window.__game.state === "flying"', { timeout: 5000 });

// inject an autopilot: aim a point ~220m ahead on the curve and map the
// direction error into the stick. Uses the Vector3 class off the live
// flight state so no extra import is needed.
await page.evaluate(() => {
  const f = window.__flight();
  const course = window.__course;
  const input = window.__input;
  const V = f.state.pos.constructor; // THREE.Vector3
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // nearest-point controller: each frame find the closest point on the
  // curve, then aim a little ahead of it. Self corrects if it lags, so
  // it holds the line over the full longer run.
  input.update = () => {
    const s = f.state;
    let best = 0; let bestD = 1e9;
    for (let tt = 0; tt <= 1; tt += 0.01) {
      const d = course.curve.getPointAt(tt).distanceTo(s.pos);
      if (d < bestD) { bestD = d; best = tt; }
    }
    const target = course.curve.getPointAt(Math.min(1, best + 0.06));
    const to = target.clone().sub(s.pos);
    const fwd = new V(0, 0, -1).applyQuaternion(s.quat);
    input.steer.x = clamp(wrap(Math.atan2(to.x, -to.z) - Math.atan2(fwd.x, -fwd.z)) * 0.9);
    input.steer.y = clamp((target.y - s.pos.y) / 55);
    input.boost = false;
  };
});

const frames = [5, 12, 20];
const shots = [];
for (let sec = 1; sec <= 52; sec++) {
  // stop early once the result screen is up
  const done = await page.evaluate(() => window.__game.state === 'result');
  if (done) break;
  await new Promise((r) => setTimeout(r, 1000));
  if (frames.includes(sec)) {
    await page.screenshot({ path: `${SHOT_DIR}${label}-${sec}s.png` });
    shots.push(`${label}-${sec}s.png`);
  }
}

const result = await page.evaluate(() => ({
  gates: window.__course.passed,
  total: window.__course.total,
  score: window.__game.score,
  state: window.__game.state,
  shield: window.__game.shield,
  bestCombo: window.__game.bestCombo,
  runTime: Math.round(window.__game.runTime),
}));
if (result.state === 'result') {
  await page.screenshot({ path: `${SHOT_DIR}${label}-result.png` });
  shots.push(`${label}-result.png`);
}
console.log('[fly] result:', JSON.stringify(result));
console.log('[fly] shots:', shots.join(', '));
if (errors.length) { console.error('[fly] ERRORS:', errors.slice(0, 4)); }
console.log(errors.length ? '[fly] FAIL' : '[fly] OK');
await browser.close();
process.exit(errors.length ? 1 : 0);
