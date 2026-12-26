// (Step 5a) One world on the globe with other bodies round it (the trial's hook, trialBodies), photographed as stills:
//   node photographer.mjs <root of a built copy with the trial's patch> <out> <port> <world> <scenes.mjs>
// world: earth | solar | quick:<preset> | sim:<preset or ->[|<json of slider positions 0..1000>] (as air/air-views.mjs)
// The shots' file gives a list: { name, look?, set? (settings), world? (a solar system's), time? (ISO), bodies? (what
// trialBodies takes; null: none), when? (code giving the moment, ms), cam? (code giving the camera), W?, H? }.
// The code is written in the page's own terms, on the globe's axes, in km from the world's middle: R, sun (the way to
// the first star), sun2, ball(id) ({ at, R }), pole, around(time), meet(pair, dir, from) and the vectors' sums (add, mul, norm, cross, dot, turn).
// RELIEF=1: the planet's land made in detail (at 5 km) before the first shot; kept with the project.
// KEEP=<folder>: the project is kept there and opened again next time (a planet is made once). ONLY=<names' beginnings>.
// CLOUD_HEIGHT=1: the clouds with height (D1081). SIZE=<W>x<H>: another size for every shot. STAY=<folder>: stays open after the shots and takes more whenever a file
// <name>.json is put there ({ "shots": file, "only": .., "size": .., "out": .., "reload": true after a new build, "quit": true });
// <name>.done says that they are taken.
import { join, resolve } from 'node:path'; import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'; import { spawn } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [ROOT, OUT, PORT, WORLD, SHOTS] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const { launch, newPage, wait } = await import(pathToFileURL(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs')).href);
const shotsOf = async (f) => (await import(`${pathToFileURL(resolve(f)).href}?${Date.now()}`)).default;
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const keep = resolve(process.env.KEEP ?? join(OUT, 'projects')), kept = existsSync(keep) && readdirSync(keep).length > 0; mkdirSync(keep, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(ROOT), 'dist', 'server.mjs'), '--port', PORT, '--projects', keep, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => { let o = ''; const t = setTimeout(() => rej(new Error('no server: ' + o)), 60000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); res(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => rej(new Error(o))); });
const browser = await launch(), page = await newPage(browser);
page.on('console', (m) => { if (/GL error|ERROR|rror:|shader/.test(m.text())) console.log(m.text().slice(0, 600)); });
page.on('pageerror', (e) => console.log('page error', String(e).slice(0, 400)));
await page.addInitScript(([w, h]) => { try { localStorage.setItem('mapmaker.globe.cloudWidth', w); if (h) localStorage.setItem('mapmaker.globe.cloudHeight', h); } catch { /* (no store) */ } }, [process.env.CLOUD_WIDTH ?? '4096', process.env.CLOUD_HEIGHT ?? '']);
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 300 }); await wait(page, 600);
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 600000, polling: 300 });
};
const STEP = { starMass: 'star', distance: 'star', eccentricity: 'star', radius: 'planet', tilt: 'planet', day: 'planet', pressure: 'air', co2: 'air', clouds: 'air', water: 'air', heat: 'interior' };
try {
  const [kind, what = ''] = WORLD.split(/:(.*)/s);
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  if (kept) { await page.locator('.project-row').first().dblclick(); await wait(page, 1500); if (await page.getByTestId('home-continue').isVisible().catch(() => false)) await page.getByTestId('home-continue').click(); }
  else {
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Bodies'); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 });
    if (kind === 'earth') await page.getByTestId('new-map-earth').check();
    else if (kind === 'solar') await page.getByTestId('new-map-solar').check();
    else if (kind === 'quick') { await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-planet').check(); await wait(page, 500); await page.getByTestId(`planet-preset-${what}`).click(); await page.getByTestId('planet-seed').fill('7'); }
    else { await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-sim').check(); }
    if (kind !== 'earth' && kind !== 'solar') await page.getByTestId('new-map-name').fill('Home');
    await wait(page, 400); await page.getByTestId('new-map-create').click();
    if (kind === 'sim') {
      const [preset, sliders] = what.split(/\|(.*)/s);
      await page.getByTestId('planet-studio').waitFor(); await page.getByTestId('studio-step-interior').click(); await page.getByTestId('studio-seed').fill(process.env.SEED ?? '7');
      if (preset && preset !== '-') { await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${preset}`).click(); await wait(page, 300); }
      for (const [id, pos] of Object.entries(JSON.parse(sliders || '{}'))) { const tab = page.getByTestId(`studio-step-${STEP[id] ?? 'star'}`); if (await tab.count()) await tab.click(); await page.getByTestId(`studio-control-${id}`).fill(String(pos)); await wait(page, 200); }
      await page.getByTestId('studio-step-history').click(); await page.getByTestId('studio-control-span').fill('408'); await wait(page, 1500);
      await page.waitForFunction(() => { const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? ''; return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:'); }, null, { timeout: 900000, polling: 500 });
      await page.getByTestId('studio-use').click(); await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
    }
  }
  const opened = async () => {
  if (kind === 'quick' || kind === 'sim') await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world?.get('map_space', s.spaceId); return !!sp && !!s.terrainOf(sp); }, null, { timeout: 300000, polling: 500 });
  await wait(page, kept ? 1500 : 5000);
  // (RELIEF=1: the planet's land made in detail first, as its user would; kept with the project. Some minutes.)
  if (kind === 'sim' && process.env.RELIEF) {
    if (await page.getByTestId('globe-panel').count()) { await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-map').click(); await wait(page, 1500); }
    await page.locator('[data-testid=relief-make], [data-testid=relief-ready]').first().waitFor({ timeout: 300000 });
    if (await page.getByTestId('relief-make').count()) { log('its land in detail'); await page.getByTestId('relief-make').click(); }
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith("Today's land in detail"), null, { timeout: 3600000, polling: 1000 }); log('land made');
    await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return !!c && String(c.key).startsWith('ground:'); }, null, { timeout: 3600000, polling: 1000 }); log('ground coloured'); await wait(page, 4000);
  }
  if (!(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-globe').click(); }
  await ready(); log('open');
  };
  await opened();
  let world = '', look = '';
  const take = async (shots, only, size, out) => { for (const s of shots) {
    if (only && !only.split(',').some((x) => s.name.startsWith(x))) continue;
    if (s.world && s.world !== world) { world = s.world; await page.getByTestId('globe-world-quick').selectOption(world); await page.waitForFunction((x) => window.__globe.world().id === x, world, { timeout: 60000 }).catch(() => log('the world did not change')); await wait(page, 1500); await ready(); }
    const want = s.look ?? 'photo';
    if (want !== look) { look = want; if (await page.getByTestId('globe-look-quick').count()) { await page.getByTestId('globe-look-quick').selectOption(want); await wait(page, 300); } }
    const [W, H] = size ? size.split('x').map(Number) : [s.W ?? 1916, s.H ?? 1118];
    const r = await page.evaluate(async ({ s, W, H }) => {
      const v = window.__globe; v.set({ speed: 0, ...(s.time ? { time: Date.parse(s.time) } : {}), ...(s.set ?? {}) });
      if (s.bodies !== undefined) v.trialBodies(s.bodies);
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const mul = (a, k) => a.map((x) => x * k), add = (...l) => l.reduce((a, b) => a.map((x, i) => x + b[i])), len = (a) => Math.hypot(...a), norm = (a) => mul(a, 1 / len(a));
      const turn = (x, axis, deg) => { const k = norm(axis), c = Math.cos(deg * Math.PI / 180), n = Math.sin(deg * Math.PI / 180); return add(mul(x, c), mul(cross(k, x), n), mul(k, dot(k, x) * (1 - c))); };
      const meet = (p, dir = 1, from = undefined) => v.trialMeeting(p, dir, from);
      const scope = () => {
        const a = v.trialAround?.() ?? { suns: [], balls: [] }, f = v.frame(320, 187), R = v.world().R;
        const suns = a.suns.length ? a.suns : [{ at: f.sun.p, R: f.sun.R }];
        return { R, suns, sun: norm(suns[0].at), sun2: suns[1] ? norm(suns[1].at) : null, balls: a.balls, ball: (id) => a.balls.find((b) => b.id === id), pole: f.planet.pole, meet, add, mul, norm, cross, dot, len, turn, time: v.settings.time, around: (t) => v.trialAround(t) };
      };
      const run = (code, q) => new Function(...Object.keys(q), `return (${code});`)(...Object.values(q));
      let when = null;
      if (s.when) { when = run(s.when, scope()); v.set({ time: typeof when === 'number' ? when : when.time }); }
      if (s.cam) {
        const f = v.frame(320, 187), w = v.view, q = scope(), c = run(s.cam, q), cw = f.camera, hand = dot(cross(cw.fwd, cw.up), cw.right) > 0 ? 1 : -1;
        const fv = norm(w.fwd), uv = norm(add(w.up, mul(fv, -dot(w.up, fv)))), rv = mul(cross(fv, uv), hand);
        const toView = (x) => add(add(mul(rv, dot(x, cw.right)), mul(uv, dot(x, cw.up))), mul(fv, dot(x, cw.fwd)));
        const fwd = norm(c.fwd ?? add(c.to, mul(c.pos, -1))), up0 = c.up ?? q.pole, up = norm(add(up0, mul(fwd, -dot(up0, fwd))));
        v.goTo({ pos: mul(toView(c.pos), 6371 / q.R), fwd: toView(fwd), up: toView(up), fov: c.fov ?? 40 }, true);
      }
      await new Promise((r) => setTimeout(r, 200));
      const t1 = performance.now(), blob = await v.picture(W, H), ms = performance.now() - t1, u = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
      const fr = v.frame(W, H), b = fr.bodies;
      return { png: btoa(t), ms, when, stops: fr.light.stops, gain: fr.light.gain, b: b?.more && b.faces && b.points && { more: b.more.map((m) => ({ E: m.E, ang: m.ang })), air: b.air, faces: b.faces.length, balls: b.balls.map((x) => ({ R: x.R, d: Math.hypot(...x.c), rock: x.rock, col: x.col, lamp: x.lamp?.E })), shades: b.shades.map((x) => [x.sun, x.on, Math.round(x.Rb)]), points: b.points.length, ring: b.ring ? [Math.min(...b.ring), Math.max(...b.ring)] : null, corona: b.corona } };
    }, { s: { ...s }, W, H });
    mkdirSync(out, { recursive: true }); writeFileSync(join(out, `${s.name}.png`), Buffer.from(r.png, 'base64')); writeFileSync(join(out, `${s.name}.json`), JSON.stringify({ ...r, png: undefined }, null, 1));
    log(s.name, `${(r.ms / 1000).toFixed(1)} s`, r.when && typeof r.when === 'object' ? `${r.when.type} ${new Date(r.when.time).toISOString()}` : '', `stops ${r.stops.toFixed(1)}`, r.b ? `suns+${r.b.faces} lamps ${r.b.more.length - r.b.faces} balls ${r.b.balls.length} shades ${r.b.shades.length} points ${r.b.points}` : 'alone');
  } };
  // The table of costs: { view, cam, time?, sets: { name: bodies } } each: the same view with other bodies round the world,
  // turn about, `rounds` times over; at rest (sharp) and on the move (quick), ms a frame, by the drawing alone.
  const costs = async (list, only, size, out, rounds, n) => {
    const [W, H] = size.split('x').map(Number), got = {};
    for (const c of list) {
      if (only && !only.split(',').some((x) => c.view.startsWith(x))) continue;
      const names = Object.keys(c.sets); got[c.view] = Object.fromEntries(names.map((k) => [k, { quick: [], sharp: [] }]));
      // (The view is set with nothing round the world: the same camera for every set.)
      await take([{ name: `time-${c.view}`, bodies: c.sets[c.first ?? names[0]], time: c.time, when: c.when, cam: c.cam, set: c.set }], null, size, out);
      for (let r = 0; r < rounds + 1; r++) for (const k of r % 2 ? [...names].reverse() : names) {
        const ms = await page.evaluate(({ b, set, W, H, n }) => { const v = window.__globe; if (set) v.set(set); v.trialBodies(b); return v.trialTime(W, H, n); }, { b: c.sets[k], set: c.setsOf?.[k] ?? null, W, H, n: r ? n : 1 });
        if (r) { got[c.view][k].quick.push(ms.quick); got[c.view][k].sharp.push(ms.sharp); }
      }
      const base = got[c.view][names[0]], mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
      for (const k of names) { const g = got[c.view][k]; log(c.view.padEnd(10), k.padEnd(16), `on the move ${g.quick.map((x) => x.toFixed(0)).join(' ')} ms = ${(mean(g.quick) / mean(base.quick)).toFixed(2)}`, `| at rest ${g.sharp.map((x) => x.toFixed(0)).join(' ')} ms = ${(mean(g.sharp) / mean(base.sharp)).toFixed(2)}`); }
    }
    mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'costs.json'), JSON.stringify(got, null, 1));
  };
  if (SHOTS && SHOTS !== '-') await take(await shotsOf(SHOTS), process.env.ONLY, process.env.SIZE, OUT);
  if (process.env.STAY) {
    const box = resolve(process.env.STAY); mkdirSync(box, { recursive: true }); log('waiting in', box);
    for (let on = true; on;) {
      const f = readdirSync(box).filter((x) => x.endsWith('.json')).sort()[0];
      if (!f) { await new Promise((r) => setTimeout(r, 300)); continue; }
      await new Promise((r) => setTimeout(r, 100));
      const q = JSON.parse(readFileSync(join(box, f), 'utf8')); rmSync(join(box, f));
      try {
        if (q.quit) on = false;
        if (q.reload) { await page.reload(); await page.waitForFunction(() => !!window.__mapmaker); await page.waitForFunction(() => document.querySelector('.project-row') || document.querySelector('[data-testid=view-button]'), null, { timeout: 60000 }); if (await page.locator('.project-row').first().isVisible().catch(() => false)) { await page.locator('.project-row').first().dblclick(); await wait(page, 1500); if (await page.getByTestId('home-continue').isVisible().catch(() => false)) await page.getByTestId('home-continue').click(); } world = look = ''; await opened(); }
        if (q.shots) await take(await shotsOf(q.shots), q.only, q.size, q.out ?? OUT);
        if (q.time) await costs(await shotsOf(q.time), q.only, q.size ?? '640x373', q.out ?? OUT, q.rounds ?? 2, q.n ?? 4);
      } catch (e) { log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 6).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
      writeFileSync(join(box, f.replace(/json$/, 'done')), 'done');
    }
  }
} catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 6).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
await wait(page, 500); await browser.close(); server.kill(); process.exit(0);
