// The sky behind the globe, view by view (step 4's second round: ../../kit/sky-views.mjs with more views): the globe
// as it opens, low orbit at night, and the sky alone looked at from behind the Earth: the band's middle, the same
// through a long lens, the stretches of the band round the sky (the great rift, Cygnus, the far side, Vela, Carina,
// the clouds that rise above the middle), the two poles of the galaxy, the Magellanic Clouds together and each alone,
// and three constellations (north up).
//   node sky-views2.mjs <out> <port> [camera] [only]
// camera: eye, true or visible (left out: the look as it opens); only: names of views, comma-separated.
// Copy it into the copy of the app that is to be photographed (it drives that copy's own build), beside
// scripts/ui-shots/lib.mjs: <copy>/docs/research/globe/overhaul/step4/round2/kit/.
import { startServer, launch, newPage, newProjectWithMap, wait, VIEWPORT } from '../../../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [OUT, PORT, CAMERA, ONLY] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const tag = CAMERA ? `-${CAMERA}` : '', only = ONLY ? ONLY.split(',') : null;
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `globe-sky${tag}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
const shot = async (n) => { await wait(page, 500); await page.getByTestId('globe-canvas').screenshot({ path: join(OUT, `sky-${n}${tag}.png`) }); log('shot', n); };
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
  await wait(page, 2500);
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 });
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 120000, polling: 500 }).catch(() => log('the eye had not settled'));
  await wait(page, 1500);
};
const day = async (date, minutes) => {
  await page.getByTestId('globe-date').click();
  await page.getByTestId('globe-day').fill(date);
  await page.keyboard.press('Escape');
  await page.getByTestId('globe-time-of-day').fill(String(minutes));
  await ready();
};
// The galaxy's own longitude and latitude to the sky's (right ascension and declination of 2000, degrees).
const RAD = Math.PI / 180;
const dirOf = (ra, dec) => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
const GX = dirOf(266.40499, -28.93617), GZ = dirOf(192.85948, 27.12825), GY = [GZ[1] * GX[2] - GZ[2] * GX[1], GZ[2] * GX[0] - GZ[0] * GX[2], GZ[0] * GX[1] - GZ[1] * GX[0]];
const galactic = (l, b) => { const d = dirOf(l, b); return [0, 1, 2].map((i) => GX[i] * d[0] + GY[i] * d[1] + GZ[i] * d[2]); };
// A view of the sky alone: from 20,000 km out, the Earth behind the camera, `up` at the top of the picture.
const sky = async (fwd, up, fov) => {
  await page.evaluate(({ fwd, up, fov }) => {
    const v = window.__globe, jd = v.settings.time / 86400000 + 2440587.5, T = (jd - 2451545) / 36525;
    const g = ((((280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - (T ** 3) / 38710000) % 360) + 360) % 360) * Math.PI / 180;
    const toEarth = (a) => { const c = Math.cos(g), s = Math.sin(g); return [c * a[0] + s * a[1], -s * a[0] + c * a[1], a[2]]; };
    const d = fwd[0] * up[0] + fwd[1] * up[1] + fwd[2] * up[2], u0 = [up[0] - d * fwd[0], up[1] - d * fwd[1], up[2] - d * fwd[2]], l = Math.hypot(...u0), u = u0.map((x) => x / l);
    v.goTo({ pos: toEarth(fwd.map((x) => x * 26371)), fwd: toEarth(fwd), up: toEarth(u), fov }, true);
  }, { fwd, up, fov });
  await ready();
};
const want = (n) => !only || only.includes(n);
try {
  await newProjectWithMap(page, srv.base, 'Globe sky', 'earth');
  await page.getByTestId('view-button').click();
  await wait(page, 300);
  await page.getByTestId('view-globe').click();
  await ready();
  await page.getByTestId('globe-look-quick').selectOption('photo');
  await ready();
  await page.getByTestId('globe-clock-open').click();
  await day('2026-06-21', 720);
  if (CAMERA) {
    await page.getByTestId('globe-open-look').click(); await wait(page, 500);
    const pick = page.getByTestId(`globe-camera-${CAMERA}`);
    if (await pick.count()) await pick.click(); else log('no camera to choose: the look as it is');
    await page.getByTestId('globe-open-look').click(); await wait(page, 400);
    await ready();
  }
  // (The view `meter`, asked for by name only: what the Windows check reads, the eye's setting beside the sunlit
  // Earth and the meter's reading. The check's globe stands at the hour of its run: METER_AT, `<day> <minutes of
  // the day, UTC>;...`, gives the moments to read at.)
  if (only && only.includes('meter')) {
    for (const at of (process.env.METER_AT ?? '2026-06-21 720').split(';')) {
      const [d, m] = at.trim().split(' ');
      await day(d, Number(m));
      await page.evaluate(() => { const g = window.__globe; g.set({ mapLook: 'photo', camera: 'eye' }); g.goToPreset('photo', true); });
      await ready();
      log('meter', at, JSON.stringify(await page.evaluate(() => ({ time: new Date(window.__globe.settings.time).toISOString(), eyeStops: window.__globe.light().eyeStops, meter: window.__globe.renderer.meterNow() }))));
    }
  }
  // (The view `speed`, asked for by name only: the globe's own speed test, milliseconds a frame at the globe's size.)
  if (only && only.includes('speed')) {
    for (let k = 0; k < 3; k++) log('speed', JSON.stringify(await page.evaluate(async () => (await window.__globe.speedTest([[1250, 681]], 8)).map((r) => [r.view, +r.quickMs.toFixed(1), +r.sharpMs.toFixed(1)]))));
  }
  if (want('open')) { await page.getByTestId('globe-go-to').click(); await wait(page, 200); await page.getByTestId('globe-preset-photo').click(); await wait(page, 2600); await ready(); await shot('open'); }
  if (want('orbit')) {
    // Low orbit over the night side (the Pacific at this hour), looking along the ground to where the band rises
    // from the dark Earth, the Large Magellanic Cloud at the left.
    await page.evaluate(async () => { const A = await import(new URL('globe3d.js', document.baseURI).href); window.__globe.goTo(A.overPlace(-170, -15, 420, 205, -4, 74), true); });
    await ready(); await shot('orbit');
  }
  const N = [0, 0, 1], GN = galactic(0, 90);
  const views = [
    ['middle', galactic(0, 0), GN, 58], ['middle-wide', galactic(0, 0), GN, 100], ['lens', galactic(8, -3), GN, 12], ['lens-far', galactic(8, -3), GN, 4],
    ['dim', galactic(135, 0), GN, 58], ['pole-north', galactic(0, 90), galactic(0, 0), 58], ['pole-south', galactic(0, -90), galactic(0, 0), 58],
    ['clouds', dirOf(50, -72), N, 40], ['cross', dirOf(190, -60), N, 40], ['bear', dirOf(180, 55), N, 50],
    // (The second round's: the band's stretches by the galaxy's own longitude, the galaxy's north up.)
    ['south', galactic(3, -7), GN, 30], ['above', galactic(-4, 15), GN, 58], ['rift', galactic(35, 2), GN, 58], ['rift-wide', galactic(45, 0), GN, 100],
    ['cygnus', galactic(80, 0), GN, 58], ['vela', galactic(-95, 0), GN, 58], ['carina', galactic(-72, 0), GN, 58],
    ['carina-wide', galactic(-65, 0), GN, 100], ['large-cloud', dirOf(80.9, -69.75), N, 16], ['small-cloud', dirOf(13.2, -72.8), N, 12],
  ];
  for (const [n, fwd, up, fov] of views) if (want(n)) { await sky(fwd, up, fov); await shot(n); }
  if (want('orion')) { await day('2026-12-21', 720); await sky(dirOf(83.8, 0), N, 40); await shot('orion'); }
  // (The far side of the band, straight away from the galaxy's middle: in June the Sun stands there, so in December.)
  if (want('far')) { await day('2026-12-21', 720); await sky(galactic(180, 0), GN, 58); await shot('far'); }
  console.log('light', JSON.stringify(await page.evaluate(() => window.__globe?.light?.() ?? null)));
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, `sky-FAILED${tag}.png`) }).catch(() => {}); }
finally { await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ } }
