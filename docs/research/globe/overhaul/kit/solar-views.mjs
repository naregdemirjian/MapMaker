// The real planets on the globe (a map of our solar system, its Globe view), and the Earth from far out: beyond the
// Moon, among the planets, among the nearby stars, the galaxy whole (the camera let out as far as it goes, as a map
// linked on to the galaxy would let it).
// node solar-views.mjs <out> <port> [camera]     (camera: eye, true or visible; left out, the look as it opens)
import { startServer, launch, newPage, newProjectWithMap, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ownClouds } from './clouds/own.mjs';
const [OUT, PORT, CAMERA] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const tag = CAMERA ? `-${CAMERA}` : '';
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `globe-solar${tag}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
await ownClouds(page);
const shot = async (n) => { await wait(page, 500); await page.screenshot({ path: join(OUT, `${n}${tag}.png`) }); log('shot', n); };
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
  await wait(page, 2500);
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 });
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 120000, polling: 500 }).catch(() => log('the eye had not settled'));
  await wait(page, 1500);
};
const go = async (id) => { await page.getByTestId('globe-go-to').click(); await wait(page, 200); const it = page.getByTestId(`globe-preset-${id}`); if (!(await it.count())) { await page.keyboard.press('Escape'); return false; } await it.click(); await wait(page, 2600); await ready(); return true; };
try {
  await newProjectWithMap(page, srv.base, 'Globe light', 'solar');
  await page.getByTestId('view-button').click();
  await wait(page, 300);
  await page.getByTestId('view-globe').click();
  await ready();
  // One moment for every run: 21 June 2026, 12:00 world time.
  await page.getByTestId('globe-clock-open').click();
  await page.getByTestId('globe-date').click();
  await page.getByTestId('globe-day').fill('2026-06-21');
  await page.keyboard.press('Escape');
  await page.getByTestId('globe-time-of-day').fill('720');
  await ready();
  let chosen = false;
  for (const world of ['mars', 'saturn', 'neptune', 'mercury', 'venus', 'jupiter']) {
    await page.getByTestId('globe-world-quick').selectOption(world);
    await wait(page, 1500); await ready();
    // (A planet's picture is read the first time it is shown.)
    await wait(page, 3000); await ready();
    // (The camera is chosen on the first planet: the Earth under the solar system's map is lit by a lamp, which has none.)
    if (CAMERA && !chosen) {
      chosen = true;
      await page.getByTestId('globe-open-look').click(); await wait(page, 500);
      const pick = page.getByTestId(`globe-camera-${CAMERA}`);
      if (await pick.count()) await pick.click(); else log('no camera to choose: the look as it is');
      await page.getByTestId('globe-open-look').click(); await wait(page, 400);
      await ready();
    }
    await shot(`${world}-whole`);
    if (['mars', 'saturn', 'neptune'].includes(world)) {
      if (await go('station')) await shot(`${world}-low-orbit`);
      if (await go('sun')) await shot(`${world}-sunrise`);
    }
    console.log(world, 'light', JSON.stringify(await page.evaluate(() => window.__globe?.light?.() ?? null)));
  }
  // The Earth from far out.
  await page.getByTestId('globe-world-quick').selectOption('earth');
  await wait(page, 1500); await ready();
  await shot('earth-whole-solar-map');
  for (const [name, km, waitMs] of [['far-1-beyond-the-moon', 6e6, 4000], ['far-2-inner-planets', 4.5e8, 6000], ['far-3-solar-system', 9e9, 6000], ['far-4-nearby-stars', 4e14, 15000], ['far-5-galaxy', 1.6e18, 60000]]) {
    await page.evaluate((alt) => {
      const v = window.__globe; v.setReach('galaxy');
      const p = v.view.pos, r = Math.hypot(p[0], p[1], p[2]), k = (6371.0088 + alt) / r;
      v.goTo({ ...v.view, pos: [p[0] * k, p[1] * k, p[2] * k] }, true);
    }, km);
    await wait(page, waitMs); await ready();
    await shot(name);
  }
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, `solar-FAILED${tag}.png`) }).catch(() => {}); }
finally { await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ } }
