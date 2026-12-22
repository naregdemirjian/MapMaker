// A hot planet made in the Planet Studio and seen on the globe where its heat shows (step 2, D1008): the whole
// planet, the middle of its day from above, the evening and the morning edge of its day, its night side, low over the
// ground just past dusk, its sunrise; where its star is large in its sky, the planet before its star's face and the
// star's edge beside it. Under each camera asked for, and with the glow of hot ground at each strength asked for.
// node heat-views.mjs <out> <port> <name> <preset or -> '<json of slider positions 0..1000>' [cameras] [glows]
// (cameras: a list of eye, true, visible; left out, eye and true. glows: a list of strengths of the Look panel's
// "Heat glow", of 0 (off), 1 (true), 2, 4, 8, 16, 32, 64; left out, as the look opens. A build before step 2 has no such
// setting: it is left alone there. VIEWS: a list of the views wanted, left out for all. SHOTS: instead of every view
// under every camera at every strength, a list of camera:strength:views, as 'eye:1:whole,noon;visible:8:noon'.)
// LOCKED=true or false sets "Always one face to the star" (left out: the tides decide).
// PANELS: strengths at which the Look panel is photographed too. STILLS=1: a still of the whole planet, one after its
// clock has stood in three other seasons, one after its glow was off, and one more at once: the same each time?
import { startServer, launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [OUT, PORT, NAME, PRESET, SLIDERS, CAMS, GLOWS] = process.argv.slice(2);
const cameras = (CAMS || 'eye,true').split(',').filter(Boolean);
const glows = (GLOWS || '').split(',').filter(Boolean);
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `globe-${NAME}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
page.on('pageerror', (e) => log('pageerror', String(e).slice(0, 400)));
const only = (process.env.VIEWS || '').split(',').filter(Boolean), wanted = (n) => !only.length || only.includes(n);
const shot = async (n) => { await wait(page, 500); await page.screenshot({ path: join(OUT, `${NAME}-${n}.png`) }); log('shot', n, JSON.stringify(await page.evaluate(() => { const v = window.__globe, l = v?.light?.() ?? null, h = v?.heatTold?.() ?? null; return l && { camera: l.camera, eyeStops: Number(l.eyeStops?.toFixed(2)), glow: h ? `${h.shown} x${h.strength}` : '-' }; }))); };
const text = async (id) => (await page.getByTestId(id).first().textContent().catch(() => '')) ?? '';
try {
  await page.goto(srv.base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Globe heat');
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
    await page.getByTestId(`studio-step-${STEP[id] ?? 'star'}`).click();
    await page.getByTestId(`studio-control-${id}`).fill(String(pos));
    await wait(page, 200);
  }
  if (process.env.LOCKED) { await page.getByTestId('studio-step-planet').click(); await page.getByTestId('studio-control-locked').selectOption(process.env.LOCKED); await wait(page, 200); }
  await page.getByTestId('studio-step-history').click();
  await page.getByTestId('studio-control-span').fill('408');
  await wait(page, 1500);
  await page.waitForFunction(() => {
    const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? '';
    return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:');
  }, null, { timeout: 900000, polling: 1000 });
  // (What the Planet Studio tells of it: the globe's heat must agree.)
  for (const id of ['studio-readout-star', 'studio-readout-sunlight', 'studio-readout-temperature', 'studio-readout-surface', 'studio-readout-air']) { const t = await text(id); if (t) console.log(' ', id, '=', t.slice(0, 400)); }
  console.log('  the Studio says:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-testid^=studio-why], [data-testid^=studio-statement], .studio-follows li, .studio-family')].map((e) => e.textContent?.trim().slice(0, 240)).filter(Boolean).slice(0, 24))));
  await page.screenshot({ path: join(OUT, `${NAME}-studio.png`) });
  await page.getByTestId('studio-use').click();
  await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
  await page.waitForFunction(() => { const s = window.__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 600000, polling: 1000 });
  await wait(page, 4000);
  await page.getByTestId('view-button').click();
  await wait(page, 300);
  await page.getByTestId('view-globe').click();
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
    await page.waitForFunction(() => !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 500 }).catch(() => log('still waiting for the planet'));
    await wait(page, 2500);
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 });
    // (The eye's easing: until it has settled.)
    await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 120000, polling: 500 }).catch(() => log('the eye had not settled'));
    await wait(page, 1500);
  };
  await ready();
  await page.getByTestId('globe-look-quick').selectOption('photo');
  await ready();
  // (One time of day for every run: 12:00. An invented planet's clock has no date, so two runs on one day show the
  // same ground and sky.)
  await page.getByTestId('globe-clock-open').click();
  await page.getByTestId('globe-time-of-day').fill('720');
  await wait(page, 300);
  await page.getByTestId('globe-clock-close').click();
  await ready();
  // (The planet's heat on the globe, once the app has worked it out: a build of step 2 says when.)
  await page.waitForFunction(() => { const g = window.__globe; return !g?.heatShown || g.heatShown() !== 'waiting'; }, null, { timeout: 600000, polling: 1000 }).catch(() => log('the heat had not come'));
  await ready();
  const go = async (id) => { await page.getByTestId('globe-go-to').click(); await wait(page, 200); const it = page.getByTestId(`globe-preset-${id}`); if (!(await it.count())) { await page.keyboard.press('Escape'); return false; } await it.click(); await wait(page, 2600); await ready(); return true; };
  const place = async (view, n) => { await page.evaluate((to) => window.__globe.goTo(to, true), view); await ready(); await shot(n); };
  /** The views that go by where the star stands: found from the frame itself (the planet's own axes; its radius the Earth's in the view's measure). */
  const views = () => page.evaluate(async () => {
    const A = await import(new URL('globe3d.js', document.baseURI).href), g = window.__globe, f = g.frame(1280, 936);
    const m = f.planet.frame, sp = f.sun.p, own = [m[0] * sp[0] + m[1] * sp[1] + m[2] * sp[2], m[3] * sp[0] + m[4] * sp[1] + m[5] * sp[2], m[6] * sp[0] + m[7] * sp[1] + m[8] * sp[2]];
    const deg = 180 / Math.PI, sLon = Math.atan2(own[1], own[0]) * deg, sLat = Math.asin(own[2] / Math.hypot(...own)) * deg;
    const wrap = (x) => ((x + 540) % 360) - 180, far = 2.6 * 6371;
    const half = Math.asin(Math.min(1, f.sun.R / Math.hypot(...sp)));
    // (The star's direction in the view's own axes, for the two views with a large star: as kit/planet-views.mjs.)
    const v = g.view, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const mul = (a, k) => a.map((x) => x * k), add = (a, b) => a.map((x, i) => x + b[i]), norm = (a) => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
    const s = norm(own), e = norm(cross([0, 0, 1], s)), n = cross(s, e), R = 6371, at = (a) => add(mul(s, Math.cos(a / deg)), mul(e, Math.sin(a / deg)));
    void v; void dot;
    const out = half * deg + 12;
    return {
      sLon, sLat, starDeg: half * deg,
      noon: A.overPlace(wrap(sLon), sLat, far, 0, -90, 58),
      // (East of the place under the star lies its afternoon and evening: dusk a quarter of the way round.)
      dusk: A.overPlace(wrap(sLon + 90), 0, far, 0, -90, 58),
      evening: A.overPlace(wrap(sLon + 125), 0, far, 0, -90, 58),
      dawn: A.overPlace(wrap(sLon - 90), 0, far, 0, -90, 58),
      midnight: A.overPlace(wrap(sLon + 180), -sLat, far, 0, -90, 58),
      // (Low over the ground a little past dusk, looking on into the night along the horizon.)
      'low-dusk': A.overPlace(wrap(sLon + 97), 0, 420, 90, -10, 74),
      'low-noon': A.overPlace(wrap(sLon + 20), sLat, 420, 90, -12, 74),
      'down-noon': A.overPlace(wrap(sLon), sLat, 2500, 0, -90, 74),
      // (The night with the planet between the camera and its star: straight down on the middle of the night and on
      // the ground an hour or two after its star's last rim has set, and low over each, looking on along the horizon.)
      'down-midnight': A.overPlace(wrap(sLon + 180), -sLat, 2500, 0, -90, 74),
      'low-midnight': A.overPlace(wrap(sLon + 180), -sLat, 420, 90, -12, 74),
      // (The edge of the day itself: where the star's last rim sets, from above, and low over it looking north along
      // it, the day on the left.)
      'down-edge': A.overPlace(wrap(sLon + 90 + half * deg - 2), 0, 2500, 0, -90, 74),
      'low-edge': A.overPlace(wrap(sLon + 90 + half * deg - 5), 0, 420, 0, -14, 74),
      'down-night': A.overPlace(wrap(sLon + 90 + half * deg + 12), 0, 2500, 0, -90, 74),
      'low-night': A.overPlace(wrap(sLon + 90 + half * deg + 6), 0, 420, 90, -12, 74),
      ...(half > 0.09 ? { 'before-star': { pos: mul(s, -R / Math.sin(18 / deg)), fwd: s, up: n, fov: 100 }, 'star-edge': { pos: mul(at(out), -R / Math.sin(8 / deg)), fwd: at(out - 7), up: n, fov: 58 } } : {}),
    };
  });
  /** The glow of hot ground at a strength, by the Look panel's own control (none in a build before step 2). */
  const setGlow = async (v) => {
    await page.getByTestId('globe-open-look').click(); await wait(page, 500);
    const c = page.getByTestId('globe-heat');
    const has = (await c.count()) > 0;
    // (The control's steps: off, true, then doublings.)
    if (has) { await c.fill(String([0, 1, 2, 4, 8, 16, 32, 64].indexOf(Number(v)))); await wait(page, 300); }
    await page.getByTestId('globe-open-look').click(); await wait(page, 400);
    return has;
  };
  // (What to photograph: every view under each camera at each strength; or, with SHOTS, a list of
  // camera:strength:views, as 'eye:1:whole,noon;eye:8:whole;visible:1:noon' (views left out: all, or those of VIEWS).)
  const plan = process.env.SHOTS
    ? process.env.SHOTS.split(';').filter(Boolean).map((x) => { const [cam, glow, list] = x.split(':'); return { cam, glow: glow ?? '', views: (list || '').split(',').filter(Boolean) }; })
    : cameras.flatMap((cam) => (glows.length ? glows : ['']).map((glow) => ({ cam, glow, views: [] })));
  let camNow = '', told = false;
  const bare = new Set();
  for (const { cam, glow, views: list } of plan) {
    const want = (n) => (list.length ? list.includes(n) : wanted(n));
    if (cam !== camNow) {
      await page.getByTestId('globe-open-look').click(); await wait(page, 500);
      await page.getByTestId(`globe-camera-${cam}`).click(); await wait(page, 400);
      await page.getByTestId('globe-open-look').click(); await wait(page, 400);
      await ready();
      camNow = cam;
    }
    {
      if (glow !== '' && !(await setGlow(glow))) { log('no setting for the glow of hot ground in this build'); if (bare.has(cam)) continue; bare.add(cam); }
      const tag = `${cam}${glow === '' ? '' : `-glow${glow}`}`;
      if (want('whole') && await go('photo')) await shot(`whole-${tag}`);
      const at = await views();
      if (!told) { told = true; log('the star stands over', at.sLon.toFixed(1), at.sLat.toFixed(1), '· its radius in the sky', at.starDeg.toFixed(2), 'degrees'); }
      for (const n of ['noon', 'dusk', 'evening', 'dawn', 'midnight', 'low-dusk', 'low-noon', 'down-noon', 'down-midnight', 'low-midnight', 'down-edge', 'low-edge', 'down-night', 'low-night', 'before-star', 'star-edge']) if (at[n] && want(n)) await place(at[n], `${n}-${tag}`);
      if (want('sunrise') && await go('sun')) await shot(`sunrise-${tag}`);
    }
  }
  if (process.env.STILLS) {
    await go('photo');
    const still = () => page.evaluate(async () => {
      const b = await window.__globe.picture(1280, 936), h = new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()));
      return [...h].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
    });
    const time = await page.evaluate(() => window.__globe.settings.time), year = 1000 * 86400 * (await page.evaluate(() => window.__globe.world().yearDays ?? 365));
    const first = await still(), others = [];
    for (const part of [0.25, 0.5, 0.75]) { await page.evaluate((v) => window.__globe.set({ time: v }), time + part * year); await wait(page, 300); others.push(await still()); }
    await page.evaluate((v) => window.__globe.set({ time: v }), time); await wait(page, 300);
    const back = await still(), glow = await page.evaluate(() => window.__globe.settings.heatGlow);
    await page.evaluate(() => window.__globe.set({ heatGlow: 0 })); await wait(page, 300);
    const off = await still();
    await page.evaluate((v) => window.__globe.set({ heatGlow: v }), glow); await wait(page, 300);
    const on = await still(), again = await still();
    log('stills:', JSON.stringify({ first, others, back, off, on, again }), first === back && back === on && on === again ? 'THE SAME EVERY TIME' : 'NOT THE SAME');
  }
  // The Look panel with the setting (as the user finds it); with PANELS=0,1,8 the panel at each of those strengths
  // too (the whole planet behind it).
  for (const g of (process.env.PANELS || '').split(',').filter(Boolean)) {
    if (!(await setGlow(g))) break;
    await go('photo');
    await page.getByTestId('globe-open-look').click(); await wait(page, 600);
    await page.screenshot({ path: join(OUT, `${NAME}-look-panel-glow${g}.png`) });
    await page.getByTestId('globe-open-look').click(); await wait(page, 400);
  }
  await page.getByTestId('globe-open-look').click(); await wait(page, 600);
  await page.screenshot({ path: join(OUT, `${NAME}-look-panel.png`) });
  console.log('stats', JSON.stringify(await page.evaluate(() => { const v = window.__globe; return v ? { world: v.world().name, R: v.world().R, star: v.world().star, light: v.light?.(), heat: v.heatTold?.() ?? null } : null; })));
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, `${NAME}-FAILED.png`) }).catch(() => {}); }
finally { await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ } }
