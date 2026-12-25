// (Step 5c) The worlds of a solar system on the globe: moons, a moon's giant, two suns; made in the app by its own screens (a
// custom solar system, "Make its map too" ticked where `map`), and photographed as stills:
//   node photographer.mjs <root of a built copy> <out> <port> <system of systems.mjs> [<shots.mjs>]
// As ../suns/photographer.mjs, with every body's own map: a shot says `home`, the world it is seen from (its map is opened).
// KEEP=<folder>: the project is kept there and opened again next time (the planet is made once; copy the folder for
// another build). ONLY=<names' beginnings>. SIZE=<W>x<H>. AGAIN=<folder of an earlier run>: the same cameras and moments
// as that run wrote beside its pictures (for a build that knows one sun only). CLOUD_HEIGHT=1: the clouds with height
// (0: without). CLOUD_WIDTH: their picture's width (4096; the app's own on an able card is 8192; the picture of the clouds
// with height is half as wide).
// STAY=<folder>: stays open and takes more whenever a file <name>.json is put there ({ "shots": file, "only", "size", "out",
// "again", "reload": true after a new build, "times": file (with "size", "rounds", "n"), "eval": code, "quit": true }); <name>.done
// says they are taken.
// The shots' file gives a list: { name, look?, set? (settings), time? (ISO), when? (code giving the moment, ms), cam? (code
// giving { pos, to | fwd, up?, fov? }), W?, H? }, the code in the page's own terms: km from the world's middle on the globe's
// axes; suns ({ at, R, S, teffK }), sun, sun2, sun3 (the ways to them), pole, R, around(t) (the suns at a moment); at(name, t?) where a
// body stands from the world's middle, ball(name) all of it; least(f, from, step, days) the moment f is least.
import { join, resolve } from 'node:path'; import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'; import { spawn } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [ROOT, OUT, PORT, SYSTEM, SHOTS] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const { launch, newPage, wait } = await import(pathToFileURL(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs')).href);
const load = async (f) => { const got = (await import(`${pathToFileURL(resolve(f)).href}?${Date.now()}`)).default; return Array.isArray(got) ? got : got[SYSTEM] ?? got; };
const sys = await load(join(import.meta.dirname, 'systems.mjs'));
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const keep = resolve(process.env.KEEP ?? join(OUT, 'projects')), kept = existsSync(keep) && readdirSync(keep).length > 0; mkdirSync(keep, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(ROOT), 'dist', 'server.mjs'), '--port', PORT, '--projects', keep, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => { let o = ''; const t = setTimeout(() => rej(new Error('no server: ' + o)), 60000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); res(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => rej(new Error(o))); });
const browser = await launch(), page = await newPage(browser);
page.on('console', (m) => { if (/GL error|ERROR|rror:|shader/.test(m.text())) console.log(m.text().slice(0, 900)); });
page.on('pageerror', (e) => console.log('page error', String(e).slice(0, 400)));
await page.addInitScript(([w, h]) => { try { localStorage.setItem('mapmaker.globe.cloudWidth', w); if (h) localStorage.setItem('mapmaker.globe.cloudHeight', h); } catch { /* (no store) */ } }, [process.env.CLOUD_WIDTH ?? '4096', process.env.CLOUD_HEIGHT ?? '']);
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]') && !!window.__globe?.inventedShown(), null, { timeout: 900000, polling: 300 }); await wait(page, 600);
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 600000, polling: 300 });
};
const body = async (b) => {
  await page.getByTestId('own-body-dialog').waitFor();
  await page.getByTestId('own-body-name').fill(b.name);
  if (b.cls) await page.getByTestId('own-body-star').selectOption(b.cls);
  const o = b.kind === 'planet' ? { dist: b.au, ...(b.orbit ?? {}) } : b.orbit;
  if (b.kind === 'moon') await page.getByTestId('own-body-around').selectOption({ label: await page.getByTestId('own-body-around').locator('option').allTextContents().then((l) => l.find((x) => x.startsWith(b.around))) });
  else if (b.kind === 'planet' && await page.getByTestId('own-body-around').count()) await page.getByTestId('own-body-around').selectOption({ index: b.around ?? 0 });
  if (o) { await page.getByTestId('own-orbit-choice').selectOption('own'); await page.getByTestId('own-orbit-distance').fill(String(o.dist)); await page.getByTestId('own-orbit-e').fill(String(o.e ?? 0)); await page.getByTestId('own-orbit-tilt').fill(String(o.tilt ?? 0)); await page.getByTestId('own-orbit-start').fill(String(o.start ?? 0)); }
  else if (b.kind === 'star') await page.getByTestId('own-orbit-choice').selectOption('usual');
  if (b.kind !== 'star') { await page.getByTestId('own-body-radius').fill(String(b.radius)); if (b.color) await page.getByTestId('own-body-colour').fill(b.color); await page.getByTestId('own-body-map').setChecked(!!b.map); }
  await wait(page, 200); await page.getByTestId('own-body-ok').click(); await page.getByTestId('own-body-dialog').waitFor({ state: 'detached' }); await wait(page, 500);
};
let home = sys.home;
const openPlanet = async () => {
  if (sys.solar) return;
  await page.evaluate((name) => { const s = window.__mapmaker.store, sp = s.world.all('map_space').find((x) => x.name === name); if (s.spaceId !== sp.id) s.openMap(sp.id); }, home);
  await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world?.get('map_space', s.spaceId); return !!sp && !!s.terrainOf(sp); }, null, { timeout: 900000, polling: 500 });
};
const opened = async () => {
  // (The real planets: a map of the solar system, one of them chosen on its globe.)
  if (sys.solar) {
    if (!(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-globe').click(); }
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 900000, polling: 500 });
    await page.getByTestId('globe-world-quick').selectOption(home);
    await page.waitForFunction((w) => window.__globe?.world().id === w && window.__globe.settled(), home, { timeout: 600000, polling: 300 }); return log(home, 'is shown');
  }
  await openPlanet(); log(`${home}: its land is there`);
  if (!(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-globe').click(); }
  await page.getByTestId('globe-look-quick').waitFor({ timeout: 60000 }); await page.getByTestId('globe-look-quick').selectOption('photo');
  await ready(); log('the globe is open:', await page.evaluate(() => window.__globe.light().text), '· clouds', await page.evaluate(() => window.__globe.cloudsShown()), '· heat', await page.evaluate(() => window.__globe.heatShown()));
};
const enter = async () => { await page.locator('.project-row').first().dblclick(); await wait(page, 1500); if (await page.getByTestId('home-continue').isVisible().catch(() => false)) await page.getByTestId('home-continue').click(); await wait(page, 1000); };
try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  if (kept) { await enter(); }
  else {
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Suns'); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-customsolar').waitFor({ timeout: 60000 }); if (sys.solar) { await page.getByTestId('new-map-solar').check(); await wait(page, 400); await page.getByTestId('new-map-create').click(); await wait(page, 5000); } else {
    await page.getByTestId('new-map-customsolar').check();
    await page.getByTestId('new-map-name').fill('The system'); await page.getByTestId('new-map-create').click(); await page.getByTestId('own-first-star').waitFor({ timeout: 60000 });
    // (The map's own ≡ button lies over most of "+ Star": pressed at its right end, where it shows.)
    for (const [i, s] of sys.stars.entries()) { if (i) { const b = page.getByTestId('own-add-star'), box = await b.boundingBox(); await b.click({ position: { x: box.width - 6, y: box.height / 2 } }); } else await page.getByTestId('own-first-star').click(); await body(s); }
    // (Each world's seed is a lot: held, so that the same ones come again.)
    for (const b of sys.bodies) {
      await page.getByTestId(b.kind === 'moon' ? 'own-add-moon' : 'own-add-planet').click();
      await page.evaluate((v) => { const r = Math.random; window.__random = () => { Math.random = r; }; Math.random = () => v; }, b.seed ?? 0.5); await body(b); await page.evaluate(() => window.__random());
    }
    log('made: ', await page.evaluate(() => window.__mapmaker.store.world.all('map_space').map((x) => x.name).join(', ')));
    await page.screenshot({ path: join(OUT, 'system.png') });
    }
  }
  if (sys.relief && process.env.RELIEF) {
    await openPlanet(); await wait(page, 1500);
    if (await page.getByTestId('globe-panel').count()) { await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-map').click(); await wait(page, 1500); }
    await page.locator('[data-testid=relief-make], [data-testid=relief-ready]').first().waitFor({ timeout: 300000 });
    if (await page.getByTestId('relief-make').count()) { log('its land in detail'); await page.getByTestId('relief-make').click(); }
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith("Today's land in detail"), null, { timeout: 3600000, polling: 1000 }); log('land made');
    await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return !!c && String(c.key).startsWith('ground:'); }, null, { timeout: 3600000, polling: 1000 }); log('ground coloured'); await wait(page, 4000);
  }
  if (!process.env.MAKE) await opened();
  const take = async (shots, only, size, out, again) => { for (const s of shots) {
    if (only && !only.split(',').some((x) => s.name.startsWith(x))) continue;
    if (s.home && s.home !== home) { home = s.home; await opened(); }
    const [W, H] = size ? size.split('x').map(Number) : [s.W ?? 1916, s.H ?? 1118];
    const was = again ? JSON.parse(readFileSync(join(again, `${s.name}.json`), 'utf8')) : null;
    const r = await page.evaluate(async ({ s, W, H, was }) => {
      const v = window.__globe; v.set({ speed: 0, ...(s.time ? { time: Date.parse(s.time) } : {}), ...(s.set ?? {}) });
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const mul = (a, k) => a.map((x) => x * k), add = (...l) => l.reduce((a, b) => a.map((x, i) => x + b[i])), len = (a) => Math.hypot(...a), norm = (a) => mul(a, 1 / len(a));
      const turn = (x, axis, deg) => { const k = norm(axis), c = Math.cos(deg * Math.PI / 180), n = Math.sin(deg * Math.PI / 180); return add(mul(x, c), mul(cross(k, x), n), mul(k, dot(k, x) * (1 - c))); };
      const RAD = Math.PI / 180, deg = (a, b) => Math.atan2(len(cross(a, b)), dot(a, b)) / RAD;
      // (A way up that has s at `as` and m at `am` degrees from it; the first moment from `from` at which f passes `v`.)
      const zen = (s, m, as, am, side = 1) => { const cs = Math.cos(as * RAD), cm = Math.cos(am * RAD), c = dot(s, m), b = (cm - cs * c) / (1 - c * c), q = add(mul(s, cs - b * c), mul(m, b)); return norm(add(q, mul(norm(cross(s, m)), side * Math.sqrt(Math.max(0, 1 - dot(q, q)))))); };
      const pass = (f, x, from, step, days, way = 0) => { let a = f(from) - x; for (let t = from; t < from + days * 864e5; t += step) { const b = f(t + step) - x; if (a * b <= 0 && (!way || Math.sign(b - a) === way)) return t + step * Math.abs(a) / Math.max(1e-9, Math.abs(a) + Math.abs(b)); a = b; } return from; };
      const least = (f, from, step, days) => { let b = from, m = Infinity; for (let t = from; t <= from + days * 864e5; t += step) { const x = f(t); if (x < m) { m = x; b = t; } } for (let h = step / 2; h > 500; h /= 2) for (const t of [b - h, b + h]) { const x = f(t); if (x < m) { m = x; b = t; } } return b; };
      const around = (t) => v.around?.(v.world(), t).suns ?? v.sunsAt?.(v.world(), t) ?? [{ id: 0, at: v.frame(64, 36, v.view, t).sun.p, R: v.frame(64, 36, v.view, t).sun.R, S: 1, teffK: 5772 }];
      const scope = () => { const suns = around(v.settings.time).slice().sort((a, b) => a.id - b.id), f = v.frame(64, 36), way = (i) => (suns[i] ? norm(suns[i].at) : null), R = v.world().R;
        return { suns, sun: way(0), sun2: way(1), sun3: way(2), R, pole: f.planet.pole, frame: f.planet.frame, time: v.settings.time, around: (t) => around(t).slice().sort((a, b) => a.id - b.id), ball: (n, t = v.settings.time) => v.around(v.world(), t).balls.find((b) => b.name === n), at: (n, t = v.settings.time) => v.around(v.world(), t).balls.find((b) => b.name === n).at, least, dot, cross, mul, add, len, norm, turn, deg, zen, pass, dip: (h) => Math.acos(R / (R + h)) / RAD, RAD }; };
      const run = (code, q) => new Function(...Object.keys(q), code)(...Object.values(q));
      // (The worlds round this one, once the card has their drawing.)
      if (s.wait !== false) for (let i = 0; i < 1200 && !(v.settled?.() ?? true); i++) await new Promise((r) => setTimeout(r, 100));
      let view = null;
      if (was) { v.set({ time: was.time }); v.goTo(was.view, true); }
      else {
        if (s.when) v.set({ time: run(s.when, scope()) });
        if (s.cam) {
          const f = v.frame(320, 187), w = v.view, q = scope(), c = run(s.cam, q), cw = f.camera, hand = dot(cross(cw.fwd, cw.up), cw.right) > 0 ? 1 : -1;
          const fv = norm(w.fwd), uv = norm(add(w.up, mul(fv, -dot(w.up, fv)))), rv = mul(cross(fv, uv), hand);
          const toView = (x) => add(add(mul(rv, dot(x, cw.right)), mul(uv, dot(x, cw.up))), mul(fv, dot(x, cw.fwd)));
          const fwd = norm(c.fwd ?? add(c.to, mul(c.pos, -1))), up0 = c.up ?? q.pole, up = norm(add(up0, mul(fwd, -dot(up0, fwd))));
          v.goTo({ pos: mul(toView(c.pos), 6371 / q.R), fwd: toView(fwd), up: toView(up), fov: c.fov ?? 40 }, true);
        }
      }
      // (The rings' own picture is read when they are first shown: plain stripes stand in for it until then.)
      for (let i = 0; i < 100 && v.settings.rings && !v.renderer.tex?.['ring:saturn']; i++) await new Promise((r) => setTimeout(r, 100));
      await new Promise((r) => setTimeout(r, 200)); view = v.view;
      const t1 = performance.now(), blob = await v.picture(W, H), ms = performance.now() - t1, u = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
      const fr = v.frame(W, H), n = (l) => l?.map((x) => +x.toPrecision(4));
      return { png: btoa(t), ms, time: v.settings.time, view, text: v.light().text, by: v.renderer.drawnBy, stops: fr.light.stops, gain: fr.light.gain, first: { E: n(fr.sun.E), L: n(fr.sun.L), cap: fr.sun.cap, halo: n(fr.sun.halo) }, bodies: fr.bodies && { balls: fr.bodies.balls.length, shades: fr.bodies.shades.length, onWorld: fr.bodies.onWorld, lamps: fr.bodies.lamps.map((l) => ({ E: n(l.E), wide: l.wide, air: l.air })), points: fr.bodies.points.length, ring: !!fr.bodies.ring }, suns: fr.suns && { share: fr.suns.share, lights: fr.suns.lights.map((l) => ({ E: n(l.E), share: l.share, ang: l.ang })), faces: fr.suns.faces.map((x) => ({ L: n(x.L), cap: x.cap, halo: n(x.halo) })), glares: fr.suns.glares.length } };
    }, { s: { ...s }, W, H, was });
    mkdirSync(out, { recursive: true }); writeFileSync(join(out, `${s.name}.png`), Buffer.from(r.png, 'base64')); writeFileSync(join(out, `${s.name}.json`), JSON.stringify({ ...r, png: undefined }, null, 1));
    log(s.name, `${(r.ms / 1000).toFixed(1)} s`, new Date(r.time).toISOString(), `by ${r.by}, stops ${r.stops.toFixed(1)}`, r.text, r.suns ? `lights ${1 + r.suns.lights.length} faces ${1 + r.suns.faces.length}` : 'one sun', r.bodies ? `balls ${r.bodies.balls} points ${r.bodies.points} shades ${r.bodies.shades} (${r.bodies.onWorld} on it) lamps ${r.bodies.lamps.length}${r.bodies.ring ? ' ring' : ''}` : 'no bodies');
  } };
  // What the further suns cost: each view with the system's suns and with one star, turn about, `rounds` times over; at rest
  // (sharp) and on the move (quick), ms a frame, by the drawing alone (view.ts speedTest's way). ../bodies/costs.py reads it.
  const costs = async (list, { size = '640x373', rounds = 8, n = 2, out = OUT }) => {
    const [W, H] = size.split('x').map(Number), got = {};
    for (const c of list) {
      const g = (got[c.view] = { 'one sun': { quick: [], sharp: [] }, 'its suns': { quick: [], sharp: [] } });
      await take([{ ...c, name: `time-${c.view}` }], null, size, out);
      // (Other neighbours than its own, by `sys`: times.mjs.)
      await page.evaluate((sys) => { window.__own ??= window.__globe.system; window.__system = sys ? new Function(sys)() : window.__own; }, c.sys ?? null);
      for (let r = 0; r <= rounds; r++) for (const k of r % 2 ? ['its suns', 'one sun'] : ['one sun', 'its suns']) {
        const ms = await page.evaluate(({ many, W, H, n }) => {
          const v = window.__globe, R = v.renderer; v.setSystem(many ? window.__system : null);
          const f = v.frame(W, H, v.view, v.settings.time, 0);
          const run = (q, k) => { R.render(f, q); R.sync(); const t0 = performance.now(); for (let i = 0; i < k; i++) R.render(f, q); R.sync(); return (performance.now() - t0) / k; };
          return { quick: run({ air: 2, steps: 24, stepsMin: 8, scale: 1 }, n), sharp: run({ air: 0, steps: 40, stepsMin: 12, scale: 1 }, Math.max(1, Math.round(n / 2))), by: R.drawnBy };
        }, { many: k === 'its suns', W, H, n: r ? n : 1 });
        if (r) { g[k].quick.push(ms.quick); g[k].sharp.push(ms.sharp); } else log(c.view, k, 'drawn by', ms.by);
      }
    }
    mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'costs.json'), JSON.stringify(got, null, 1));
  };
  if (SHOTS && SHOTS !== '-') await take(await load(SHOTS), process.env.ONLY, process.env.SIZE, OUT, process.env.AGAIN);
  if (process.env.STAY) {
    const box = resolve(process.env.STAY); mkdirSync(box, { recursive: true }); log('waiting in', box);
    for (let on = true; on;) {
      const f = readdirSync(box).filter((x) => x.endsWith('.json')).sort()[0];
      if (!f) { await new Promise((r) => setTimeout(r, 300)); continue; }
      await new Promise((r) => setTimeout(r, 100));
      const q = JSON.parse(readFileSync(join(box, f), 'utf8')); rmSync(join(box, f)); let said = 'done';
      try {
        if (q.quit) on = false;
        if (q.reload) { await page.reload(); await page.waitForFunction(() => !!window.__mapmaker); await page.waitForFunction(() => document.querySelector('.project-row') || document.querySelector('[data-testid=view-button]'), null, { timeout: 60000 }); if (await page.locator('.project-row').first().isVisible().catch(() => false)) await enter(); await opened(); }
        if (q.eval) { said = JSON.stringify(await page.evaluate(q.eval), null, 1); log('eval', said.slice(0, 1500)); }
        // (A real hand: each step gives the place on the page by its own sum, then moves there, or presses.)
        for (const h of q.hand ?? []) { const [x, y] = await page.evaluate(h.at); await page.mouse.move(x, y); if (h.do === 'click') await page.mouse.click(x, y); if (h.do === 'double') await page.mouse.dblclick(x, y); await page.waitForTimeout(h.wait ?? 300); if (h.say) { said = JSON.stringify(await page.evaluate(h.say)); log('hand', h.do ?? 'move', Math.round(x), Math.round(y), said.slice(0, 600)); } }
        if (q.shots) await take(await load(q.shots), q.only, q.size, q.out ?? OUT, q.again);
        if (q.times) await costs(await load(q.times), q);
        if (q.screen) await page.screenshot({ path: q.screen });
      } catch (e) { said = String(e?.stack ?? e).slice(0, 1200); log('FAILED', said.split('\n').slice(0, 6).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
      writeFileSync(join(box, f.replace(/json$/, 'done')), said);
    }
  }
} catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 6).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
await wait(page, 500); await browser.close(); server.kill(); process.exit(0);
