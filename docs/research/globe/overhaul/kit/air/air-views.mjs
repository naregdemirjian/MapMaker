// (Step 3c) One world on the globe, photographed as stills from a list of views:
//   node air-views.mjs <root of a built copy> <out> <port> <world> <shots.json>
// world: earth | solar | quick:<preset> | sim:<preset or ->[|<json of slider positions 0..1000>]
//   (the Planet Studio's sliders: starMass, distance, radius, pressure, co2, clouds, water)
// A shot: { name, look?, world? (a solar system's), camera?, time?, tod? (the minute of the day), set? (settings),
//   trial? (a patch of the planet's facts for the kit's hook, as the gases the Studio has no control for),
//   preset? | over? [lon, lat, km, heading, pitch, lens] | sun? [degrees from the place under the star, distance in
//   radii, lens, lift] (the whole planet from there: 0 its lit face, 90 half lit, 160 a crescent, 176 the ring of air
//   against the star) | low? [degrees from the place under the star, km up, lens, pitch, turn, north] (low orbit, looking towards the star, or turned
//   from it: 180 looks away; pitch -90 straight down; north: so many degrees toward the pole from there),
//   aim? [degrees up, lens], shift? (the clock on by so many minutes), W?, H? }
// Stills by the globe's own `picture` (the finest quality, no panels), so two copies of the app can be laid dot on dot.
import { join, resolve } from 'node:path'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [ROOT, OUT, PORT, WORLD, SHOTS] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const { startServer, launch, newPage, wait } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `air-${PORT}`), browser = await launch(), page = await newPage(browser);
page.on('console', (m) => { if (/GL error|ERROR/.test(m.text())) console.log(m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('page error', String(e).slice(0, 300)));
for (const [k, v] of [['mapmaker.globe.ownClouds', process.env.OWN_CLOUDS], ['mapmaker.globe.cloudWidth', process.env.CLOUD_WIDTH ?? '4096'], ['mapmaker.globe.cloudHeight', process.env.CLOUD_HEIGHT]]) if (v !== undefined && v !== '') await page.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch { /* (no store) */ } }, [k, v]);
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 400 }); await wait(page, 1500);
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp' && (window.__globe?.settled?.() ?? true), null, { timeout: 600000, polling: 400 }); await wait(page, 500);
};
const STEP = { starMass: 'star', distance: 'star', eccentricity: 'star', radius: 'planet', tilt: 'planet', day: 'planet', pressure: 'air', co2: 'air', clouds: 'air', water: 'air', heat: 'interior' };
try {
  const [kind, what = ''] = WORLD.split(/:(.*)/s);
  await page.goto(srv.base); await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill(`Air ${PORT}`); await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 });
  if (kind === 'earth') await page.getByTestId('new-map-earth').check();
  else if (kind === 'solar') await page.getByTestId('new-map-solar').check();
  else if (kind === 'quick') { await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-planet').check(); await wait(page, 500); await page.getByTestId(`planet-preset-${what}`).click(); await page.getByTestId('planet-seed').fill('7'); }
  else { await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-sim').check(); }
  if (kind !== 'earth' && kind !== 'solar') await page.getByTestId('new-map-name').fill('Air');
  await wait(page, 400); await page.getByTestId('new-map-create').click();
  if (kind === 'sim') {
    const [preset, sliders] = what.split(/\|(.*)/s);
    await page.getByTestId('planet-studio').waitFor(); await page.getByTestId('studio-step-interior').click(); await page.getByTestId('studio-seed').fill(process.env.SEED ?? '7');
    if (preset && preset !== '-') { await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${preset}`).click(); await wait(page, 300); }
    for (const [id, pos] of Object.entries(JSON.parse(sliders || '{}'))) { const tab = page.getByTestId(`studio-step-${STEP[id] ?? 'star'}`); if (await tab.count()) await tab.click(); await page.getByTestId(`studio-control-${id}`).fill(String(pos)); await wait(page, 200); }
    await page.getByTestId('studio-step-history').click(); await page.getByTestId('studio-control-span').fill('408'); await wait(page, 1500);
    await page.waitForFunction(() => { const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? ''; return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:'); }, null, { timeout: 900000, polling: 500 });
    for (const id of ['studio-readout-star', 'studio-readout-sunlight']) log(id, ((await page.getByTestId(id).first().textContent().catch(() => '')) ?? '').slice(0, 160));
    await page.getByTestId('studio-use').click(); await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
  }
  if (kind === 'quick' || kind === 'sim') await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world?.get('map_space', s.spaceId); return !!sp && !!s.terrainOf(sp); }, null, { timeout: 300000, polling: 500 });
  await wait(page, 6000);
  await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-globe').click(); await ready();
  log('opens as', await page.getByTestId('globe-look-quick').inputValue().catch(() => '?'));
  let look = '', world = '', tod = null;
  for (const s of JSON.parse(readFileSync(SHOTS, 'utf8'))) {
    if (process.env.ONLY && !process.env.ONLY.split(',').some((x) => s.name.startsWith(x))) continue;
    // (D1083) NO_TWIN=1: the clouds' height as if the card had not prepared it yet (what is shown meanwhile).
    if (process.env.NO_TWIN) await page.evaluate(() => { window.__globe.renderer.twinReady = () => false; });
    if (s.world && s.world !== world) { world = s.world; await page.getByTestId('globe-world-quick').selectOption(world); await wait(page, 3000); await ready(); }
    const want = s.look ?? 'photo';
    if (want !== look) { look = want; if (want !== 'opens' && await page.getByTestId('globe-look-quick').count()) { await page.getByTestId('globe-look-quick').selectOption(want); await ready(); } }
    if (s.tod !== undefined && s.tod !== tod) { tod = s.tod; await page.getByTestId('globe-clock-open').click(); await page.getByTestId('globe-time-of-day').fill(String(s.tod)); await wait(page, 300); await page.getByTestId('globe-clock-close').click(); await ready(); }
    const r = await page.evaluate(async (s) => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), v = window.__globe;
      if (s.trial !== undefined && v.trialAir) { v.trialAir(s.trial); await new Promise((r) => setTimeout(r, 400)); }
      v.set({ ...(s.camera ? { camera: s.camera } : {}), ...(s.time ? { time: Date.parse(s.time), speed: 0 } : { speed: 0 }), ...(s.set ?? {}) });
      if (s.preset) v.goTo(A.presetView(s.preset, v.settings.time, v.world()), true);
      if (s.over) v.goTo(A.overPlace(...s.over), true);
      if (s.sun || s.low) {
        // (The star's direction in the view's own axes: the planet's, its radius the Earth's. Asked of the photograph:
        // under a lamp the frame's "sun" is the lamp.)
        const was = v.settings.mapLook; if (was !== 'photo') v.set({ mapLook: 'photo' });
        const f = v.frame(1280, 936), w = v.view, R = 6371, deg = Math.PI / 180;
        if (was !== 'photo') v.set({ mapLook: was });
        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const mul = (a, k) => a.map((x) => x * k), add = (a, b) => a.map((x, i) => x + b[i]), norm = (a) => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
        const cw = f.camera, hand = dot(cross(cw.fwd, cw.up), cw.right) > 0 ? 1 : -1;
        const fv = norm(w.fwd), uv = norm(add(w.up, mul(fv, -dot(w.up, fv)))), rv = mul(cross(fv, uv), hand);
        const sw = norm(f.sun.p), sv = norm(add(add(mul(rv, dot(sw, cw.right)), mul(uv, dot(sw, cw.up))), mul(fv, dot(sw, cw.fwd))));
        const e = norm(cross([0, 0, 1], sv)), n = cross(sv, e), at = (a) => add(mul(sv, Math.cos(a * deg)), mul(e, Math.sin(a * deg)));
        if (s.sun) { const [a, d, fov, lift = 0] = s.sun, p = at(a), l = lift * deg; v.goTo({ pos: mul(p, R * d), fwd: norm(add(mul(p, -Math.cos(l)), mul(n, Math.sin(l)))), up: norm(add(mul(n, Math.cos(l)), mul(p, Math.sin(l)))), fov }, true); }
        else { const [a, h, fov, pitch = 0, turn = 0, north = 0] = s.low, p0 = at(a), p = norm(add(mul(p0, Math.cos(north * deg)), mul(n, Math.sin(north * deg)))), t1 = add(mul(sv, Math.sin(a * deg)), mul(e, -Math.cos(a * deg))), t0 = norm(add(t1, mul(p, -dot(t1, p)))), side = [p[1] * t0[2] - p[2] * t0[1], p[2] * t0[0] - p[0] * t0[2], p[0] * t0[1] - p[1] * t0[0]], t = add(mul(t0, Math.cos(turn * deg)), mul(side, Math.sin(turn * deg))), q = pitch * deg; v.goTo({ pos: mul(p, R + h), fwd: norm(add(mul(t, Math.cos(q)), mul(p, Math.sin(q)))), up: norm(add(mul(p, Math.cos(q)), mul(t, -Math.sin(q)))), fov }, true); }
      }
      // (A total eclipse of the Sun from the ground, the next after the shot's time: the lens asked, in degrees.)
      if (s.eclipse) { const e = A.findEclipse('solar', v.settings.time, 1); v.set({ time: e.time, speed: 0 }); v.goTo({ ...A.eclipseView({ kind: 'solar', time: e.time, lon: e.lon, lat: e.lat }, 'ground'), fov: s.eclipse }, true); }
      if (s.aim) { const w = v.view, a = s.aim[0] * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); v.goTo({ pos: w.pos, fwd: w.fwd.map((x, i) => x * c + w.up[i] * n), up: w.up.map((x, i) => x * c - w.fwd[i] * n), fov: s.aim[1] }, true); }
      if (s.shift) v.set({ time: v.settings.time + s.shift * 60000 });
      await new Promise((r) => setTimeout(r, 1500));
      for (let i = 0; i < 120 && !(v.settled?.() ?? true); i++) await new Promise((r) => setTimeout(r, 500));
      const blob = await v.picture(s.W ?? 1200, s.H ?? 800), u = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
      const fr = v.frame(s.W ?? 1200, s.H ?? 800), a = fr.atmosphere;
      return { png: btoa(t), air: a ? { Rg: a.Rg, Rt: a.Rt, rayleigh: a.rayleigh, rayleighH: a.rayleighH, mieScat: a.mieScat, mieAbs: a.mieAbs, mieH: a.mieH, mieG: a.mieG, ozone: a.ozone } : null, sunE: fr.sun?.E, exposure: fr.exposure, world: v.world().name, look: v.settings.mapLook };
    }, s);
    writeFileSync(join(OUT, `${s.name}.png`), Buffer.from(r.png, 'base64')); writeFileSync(join(OUT, `${s.name}.json`), JSON.stringify({ ...r, png: undefined, shot: s })); log(s.name, r.world, r.look);
    await ready();
    if (process.env.MOVING) {
      // (D1082) MOVING=1: the same view as the screen shows it, at rest and as it is drawn on the move (the quality
      // held at "quick"): two screenshots beside the still.
      await page.screenshot({ path: join(OUT, `${s.name}-rest.png`) });
      log('at rest drawn by', await page.evaluate(() => { const R = window.__globe.renderer; return `${R.drawnBy}; the card ${R.programs().some((P) => P.done === null) ? 'cannot say' : 'says'} when a program is prepared`; }));
      await page.evaluate(() => window.__globe.set({ quality: 'quick' })); await wait(page, 3000);
      await page.screenshot({ path: join(OUT, `${s.name}-moving.png`) });
      await page.evaluate(() => window.__globe.set({ quality: 'auto' })); await ready();
    }
  }
} catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 5).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ } process.exit(0);
