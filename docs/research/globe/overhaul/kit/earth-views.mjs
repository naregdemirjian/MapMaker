// The Earth on the globe, view by view (step 1's "no worse" pictures): whole, low orbit, sunrise, the night side with
// its city lights, the Earth and the Moon, an eclipse of the Sun and of the Moon (from space and from the ground).
// node earth-views.mjs <out> <port> [camera]     (camera: eye, true or visible; left out, the look as it opens)
import { startServer, launch, newPage, newProjectWithMap, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ownClouds } from './clouds/own.mjs';
const [OUT, PORT, CAMERA] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const tag = CAMERA ? `-${CAMERA}` : '';
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `globe-earth${tag}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
await ownClouds(page);
const shot = async (n) => { await wait(page, 500); await page.screenshot({ path: join(OUT, `earth-${n}${tag}.png`) }); log('shot', n); };
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
  await wait(page, 2500);
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 });
  // (The eye's easing, where the globe has one: until it has settled.)
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 120000, polling: 500 }).catch(() => log('the eye had not settled'));
  await wait(page, 1500);
};
const menu = async (id) => { await page.getByTestId('globe-go-to').click(); await wait(page, 200); const it = page.getByTestId(id); if (!(await it.count())) { await page.keyboard.press('Escape'); return false; } await it.click(); await wait(page, 2600); await ready(); return true; };
try {
  await newProjectWithMap(page, srv.base, 'Globe light', 'earth');
  await page.getByTestId('view-button').click();
  await wait(page, 300);
  await page.getByTestId('view-globe').click();
  await ready();
  await page.getByTestId('globe-look-quick').selectOption('photo');
  await ready();
  // One moment for every run: 21 June 2026, 12:00 world time.
  await page.getByTestId('globe-clock-open').click();
  await page.getByTestId('globe-date').click();
  await page.getByTestId('globe-day').fill('2026-06-21');
  await page.keyboard.press('Escape');
  await page.getByTestId('globe-time-of-day').fill('720');
  await ready();
  if (CAMERA) {
    await page.getByTestId('globe-open-look').click(); await wait(page, 500);
    const pick = page.getByTestId(`globe-camera-${CAMERA}`);
    if (await pick.count()) await pick.click(); else log('no camera to choose: the look as it is');
    await page.getByTestId('globe-open-look').click(); await wait(page, 400);
    await ready();
  }
  for (const p of ['photo', 'station', 'sun', 'night', 'moon', 'down']) if (await menu(`globe-preset-${p}`)) await shot(`go-${p}`);
  // The night side from closer: the city lights of Europe and Asia.
  await page.evaluate(async () => { const A = await import(new URL('globe3d.js', document.baseURI).href); window.__globe.goTo(A.overPlace(100, 28, 5200, 0, -90), true); });
  await ready(); await shot('night-cities');
  if (await menu('globe-eclipse-solar-next')) {
    await shot('eclipse-sun-space');
    await page.getByTestId('globe-eclipse-ground').click(); await wait(page, 2600); await ready(); await shot('eclipse-sun-ground');
    // The partial phase, 25 minutes before: the Moon's bite out of the Sun (seen as through a Sun filter).
    const at = await page.evaluate(async () => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), e = A.findEclipse('solar', Date.UTC(2026, 5, 21, 12), 1);
      return { time: e.time - 25 * 60000, lon: e.lon, lat: e.lat };
    });
    const m = new Date(at.time);
    await page.getByTestId('globe-time-of-day').fill(String(m.getUTCHours() * 60 + m.getUTCMinutes()));
    await page.evaluate(async (p) => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), v = window.__globe;
      v.goTo(A.eclipseView({ kind: 'solar', time: v.settings.time, lon: p.lon, lat: p.lat }, 'ground'), true);
    }, at);
    await ready(); await shot('eclipse-sun-partial');
  }
  if (await menu('globe-eclipse-lunar-next')) {
    await shot('eclipse-moon-space');
    await page.getByTestId('globe-eclipse-ground').click(); await wait(page, 2600); await ready(); await shot('eclipse-moon-ground');
  }
  console.log('light', JSON.stringify(await page.evaluate(() => window.__globe?.light?.() ?? null)));
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, `earth-FAILED${tag}.png`) }).catch(() => {}); }
finally { await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ } }
