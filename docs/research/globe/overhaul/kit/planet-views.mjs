// A simulated planet made in the Planet Studio and seen on the globe under each camera (step 1, D1001): whole, low
// orbit, looking down, its sunrise, its night side; and the Look panel with the camera's settings. Where its star is
// large in its sky (D1006), two more: the planet before its star's face, and the star's edge beside the whole planet.
// node planet-views.mjs <out> <port> <name> <preset or -> '<json of slider positions 0..1000>' [cameras]
// (sliders: starMass, distance, eccentricity, radius, tilt, day, pressure, co2, clouds, water, heat; MORE=1 for the wider ranges.)
// (cameras: a list of eye, true, visible; left out, all three. With CAMERAS=none, the look as it opens: for a build
// before the cameras.)
import { startServer, launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ownClouds } from './clouds/own.mjs';
const [OUT, PORT, NAME, PRESET, SLIDERS, CAMS] = process.argv.slice(2);
const cameras = (CAMS ?? 'visible,eye,true').split(',').filter(Boolean);
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `globe-${NAME}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
await ownClouds(page);
page.on('pageerror', (e) => log('pageerror', String(e).slice(0, 400)));
const shot = async (n) => { await wait(page, 500); await page.screenshot({ path: join(OUT, `${NAME}-${n}.png`) }); log('shot', n, JSON.stringify(await page.evaluate(() => window.__globe?.light?.() ?? null))); };
const text = async (id) => (await page.getByTestId(id).first().textContent().catch(() => '')) ?? '';
try {
  await page.goto(srv.base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Globe light');
  await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 });
  await page.getByTestId('new-map-newplanet').check();
  await page.getByTestId('new-map-sim').check();
  await page.getByTestId('new-map-name').fill(NAME);
  await page.getByTestId('new-map-create').click();
  await page.getByTestId('planet-studio').waitFor();
  await page.getByTestId('studio-step-interior').click();
  await page.getByTestId('studio-seed').fill('7');
  if (PRESET && PRESET !== '-') { await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${PRESET}`).click(); }
  const STEP = { starMass: 'star', distance: 'star', eccentricity: 'star', radius: 'planet', tilt: 'planet', day: 'planet', pressure: 'air', co2: 'air', clouds: 'air', water: 'air', heat: 'interior' };
  for (const [id, pos] of Object.entries(JSON.parse(SLIDERS || '{}'))) {
    const tab = page.getByTestId(`studio-step-${STEP[id] ?? 'star'}`);
    if (await tab.count()) await tab.click();
    // (MORE=1: the wider ranges, as a tilt past 90 degrees: a planet turning the other way.)
    if (process.env.MORE) { const m = page.getByTestId('studio-more'); if (await m.count()) await m.check(); }
    await page.getByTestId(`studio-control-${id}`).fill(String(pos));
    await wait(page, 200);
  }
  await page.getByTestId('studio-step-history').click();
  await page.getByTestId('studio-control-span').fill('408');
  await wait(page, 1500);
  await page.waitForFunction(() => {
    const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? '';
    return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:');
  }, null, { timeout: 600000, polling: 1000 });
  for (const id of ['studio-readout-star', 'studio-readout-sunlight']) console.log(' ', id, '=', (await text(id)).slice(0, 200));
  await page.getByTestId('studio-use').click();
  await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
  await page.waitForFunction(() => { const s = window.__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 300000, polling: 1000 });
  await wait(page, 4000);
  await page.getByTestId('view-button').click();
  await wait(page, 300);
  await page.getByTestId('view-globe').click();
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
    await page.waitForFunction(() => !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 500 }).catch(() => log('still waiting for the planet'));
    await wait(page, 2500);
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 });
    // (The eye's easing, where the globe has one: until it has settled.)
    await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 120000, polling: 500 }).catch(() => log('the eye had not settled'));
    await wait(page, 1500);
  };
  await ready();
  await page.getByTestId('globe-look-quick').selectOption('photo');
  await ready();
  // (D1006) One time of day for every run: 12:00 (an invented planet's clock has no date, so the sky's stars and
  // the ground under each view are the same from run to run within one day); the clock folded again.
  await page.getByTestId('globe-clock-open').click();
  await page.getByTestId('globe-time-of-day').fill('720');
  await wait(page, 300);
  await page.getByTestId('globe-clock-close').click();
  await ready();
  const go = async (id) => { await page.getByTestId('globe-go-to').click(); await wait(page, 200); const it = page.getByTestId(`globe-preset-${id}`); if (!(await it.count())) { await page.keyboard.press('Escape'); return false; } await it.click(); await wait(page, 2600); await ready(); return true; };
  for (const cam of cameras) {
    const tag = cam === 'none' ? 'today' : cam;
    if (cam !== 'none') {
      await page.getByTestId('globe-open-look').click(); await wait(page, 500);
      await page.getByTestId(`globe-camera-${cam}`).click(); await wait(page, 400);
      await ready();
      await shot(`look-${tag}`);
      await page.getByTestId('globe-open-look').click(); await wait(page, 400);
    }
    for (const [p, n] of [['photo', 'whole'], ['station', 'low-orbit'], ['down', 'down'], ['sun', 'sunrise'], ['night', 'night']]) if (await go(p)) await shot(`${n}-${tag}`);
    // (D1006) Where the planet's star is large in its sky, the two together: the planet before its star's face (a
    // wide lens, the star whole behind it), and the star's edge beside the whole planet. And the star's face where the
    // camera is set for it: a small star's through a long lens (the eye closes for it), any star's with the camera of
    // true brightness at the setting for its face. Placed from the frame itself: the star's direction in the view's
    // own axes (the planet's, its radius the Earth's).
    const more = await page.evaluate(() => {
      const g = window.__globe, v = g.view, f = g.frame(1280, 936);
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const mul = (a, k) => a.map((x) => x * k), add = (a, b) => a.map((x, i) => x + b[i]), norm = (a) => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
      const half = Math.asin(Math.min(1, f.sun.R / Math.hypot(...f.sun.p))), deg = Math.PI / 180;
      const cw = f.camera, hand = dot(cross(cw.fwd, cw.up), cw.right) > 0 ? 1 : -1;
      const fv = norm(v.fwd), uv = norm(add(v.up, mul(fv, -dot(v.up, fv)))), rv = mul(cross(fv, uv), hand);
      const sw = norm(f.sun.p), s = norm(add(add(mul(rv, dot(sw, cw.right)), mul(uv, dot(sw, cw.up))), mul(fv, dot(sw, cw.fwd))));
      const e = norm(cross([0, 0, 1], s)), n = cross(s, e), R = 6371, at = (a) => add(mul(s, Math.cos(a * deg)), mul(e, Math.sin(a * deg)));
      const large = half > 0.09, before = { pos: mul(s, -R / Math.sin(18 * deg)), fwd: s, up: n, fov: 100 };
      // (The planet 12 degrees past the star's edge, 16 degrees wide; the picture's middle between the two.)
      const out = half / deg + 12;
      return {
        large,
        two: large ? { 'before-star': before, 'star-edge': { pos: mul(at(out), -R / Math.sin(8 * deg)), fwd: at(out - 7), up: n, fov: 58 } } : {},
        face: large ? before : { pos: mul(s, R + 2600), fwd: s, up: n, fov: Math.min(15, Math.max(1.5, (6 * half) / deg)) },
        // (D1061) The lit face whole, from over the point under the star: where a one-faced world's cloud stands.
        lit: { pos: mul(s, R * 3.6), fwd: mul(s, -1), up: n, fov: 40 },
        // (The fixed setting at which the star's face is at half the picture's 1.)
        faceStops: Math.max(-24, Math.round(2 * (g.settings.trueStops - Math.log2(Math.max(...f.sun.L, 1e-30) / 0.5))) / 2),
      };
    });
    const place = async (view, n) => { await page.evaluate((to) => window.__globe.goTo(to, true), view); await ready(); await shot(`${n}-${tag}`); };
    await place(more.lit, 'lit-face');
    for (const [n, view] of Object.entries(more.two)) {
      await place(view, n);
      // (With SIZES=1: the same view as a still at four sizes, to see that the picture is the same whatever its size
      // in dots: 320 and 640 wide at four samples a dot, 1,280 at four, 2,560 at one.)
      if (process.env.SIZES && n === 'before-star') for (const w of [320, 640, 1280, 2560]) {
        const png = await page.evaluate(async (W) => {
          const b = await window.__globe.picture(W, Math.round((W * 936) / 1280));
          return await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(b); });
        }, w);
        writeFileSync(join(OUT, `${NAME}-size-${w}-${tag}.png`), Buffer.from(png, 'base64'));
        log('still', w);
        await ready();
      }
    }
    if (cam === 'eye' && !more.large) await place(more.face, 'star-face');
    if (cam === 'true') {
      const stops = async (v) => { await page.getByTestId('globe-open-look').click(); await wait(page, 400); await page.getByTestId('globe-true-stops').fill(String(v)); await wait(page, 300); await page.getByTestId('globe-open-look').click(); await wait(page, 400); };
      await stops(more.faceStops);
      log('the setting for the star\'s face:', more.faceStops, 'stops');
      await place(more.face, 'star-face');
      await stops(0);
    }
  }
  console.log('stats', JSON.stringify(await page.evaluate(() => { const v = window.__globe; return v ? { world: v.world().name, R: v.world().R, star: v.world().star, light: v.light?.() } : null; })));
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, `${NAME}-FAILED.png`) }).catch(() => {}); }
finally { await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ } }
