// (Step 9) A world's ground in the light of its suns, photographed as stills from cameras placed by a place on it and by how high
// a sun stands there:
//   KEEP=<projects> STAY=<box> node photographer.mjs <root of a built copy> <out> <port> <world> [<shots.mjs>]
// world: earth | solar | quick:<preset> | sim:<preset or ->[|<json of slider positions 0..1000>] (the Planet Studio's sliders) |
//   system:<name of ../suns/systems.mjs> (a custom solar system, its planet's own map opened).
// KEEP: the project is kept there and opened again next time (copy it for another build). RELIEF=1: its land made in detail first.
// ONLY=<names' beginnings>, SIZE=<W>x<H>, AGAIN=<out of an earlier run: the same cameras and moments>. CLOUD_WIDTH (4096).
// STAY: stays open and takes a job whenever a file <name>.json is put into that folder: { shots, only, size, out, again, reload (after a
// new build; swap: its globe alone, at once), eval (code), times: { rounds, n } (the shots timed instead of taken), screen: file, quit }; <name>.done says it is done
// (each job a name of its own: job.sh).
// A shot: { name, world?, look?, set? (settings), time? (ISO), to: [lon, lat] (what is looked at), sun: its height there (degrees),
//   which? (which sun: 0), side: 'evening' | 'morning', far: how far off the camera stands (km along the ground), km: how high,
//   turn: 0 looks toward that sun, 180 away from it, 90 with it on the left; fov, up?: degrees the picture's middle is lifted over the
//   place, down?: true (straight down over the place) } or { over: [lon, lat, km, heading, pitch, fov] } or { view, time (ms) }
//   or { whole: [degrees from the place under the sun, radii off, fov, lift] }. Under `set`, clouds: false shows the bare ground.
import { join, resolve } from 'node:path'; import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync, renameSync } from 'node:fs'; import { spawn } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [ROOT, OUT, PORT, WORLD, SHOTS] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const { launch, newPage, wait } = await import(pathToFileURL(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs')).href);
const load = async (f) => { const got = (await import(`${pathToFileURL(resolve(f)).href}?${Date.now()}`)).default; return Array.isArray(got) ? got : got[WORLD] ?? got; };
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const keep = resolve(process.env.KEEP ?? join(OUT, 'projects')), kept = existsSync(keep) && readdirSync(keep).length > 0; mkdirSync(keep, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(ROOT), 'dist', 'server.mjs'), '--port', PORT, '--projects', keep, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => { let o = ''; const t = setTimeout(() => rej(new Error('no server: ' + o)), 60000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); res(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => rej(new Error(o))); });
const browser = await launch(), page = await newPage(browser);
page.on('console', (m) => { if (/GL error|ERROR|rror:|shader|Warning:/.test(m.text())) console.log(m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('page error', String(e).slice(0, 600)));
await page.addInitScript((w) => { try { localStorage.setItem('mapmaker.globe.cloudWidth', w); } catch { /* (no store) */ } }, process.env.CLOUD_WIDTH ?? '4096');
const [kind, what = ''] = WORLD.split(/:(.*)/s), own = kind === 'quick' || kind === 'sim' || kind === 'system';
const sys = kind === 'system' ? (await import(pathToFileURL(join(import.meta.dirname, '../suns/systems.mjs')).href)).default[what] : null;
const ready = async () => {
  await page.waitForFunction((own) => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]') && (!own || !!window.__globe?.inventedShown()), own, { timeout: 900000, polling: 300 }); await wait(page, 600);
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 600000, polling: 300 });
};
const STEP = { starMass: 'star', distance: 'star', eccentricity: 'star', radius: 'planet', tilt: 'planet', day: 'planet', pressure: 'air', co2: 'air', clouds: 'air', water: 'air', heat: 'interior' };
const body = async (b) => {
  await page.getByTestId('own-body-dialog').waitFor(); await page.getByTestId('own-body-name').fill(b.name);
  if (b.cls) await page.getByTestId('own-body-star').selectOption(b.cls);
  const o = b.kind === 'planet' ? { dist: b.au, ...(b.orbit ?? {}) } : b.orbit;
  if (b.kind === 'planet' && await page.getByTestId('own-body-around').count()) await page.getByTestId('own-body-around').selectOption({ index: 0 });
  if (o) { await page.getByTestId('own-orbit-choice').selectOption('own'); await page.getByTestId('own-orbit-distance').fill(String(o.dist)); await page.getByTestId('own-orbit-e').fill('0'); await page.getByTestId('own-orbit-tilt').fill('0'); await page.getByTestId('own-orbit-start').fill(String(o.start ?? 0)); }
  else if (b.kind === 'star') await page.getByTestId('own-orbit-choice').selectOption('usual');
  if (b.kind !== 'star') { await page.getByTestId('own-body-radius').fill(String(b.radius)); await page.getByTestId('own-body-map').setChecked(true); }
  await wait(page, 200); await page.getByTestId('own-body-ok').click(); await page.getByTestId('own-body-dialog').waitFor({ state: 'detached' }); await wait(page, 500);
};
const enter = async () => { await page.locator('.project-row').first().dblclick(); await wait(page, 1500); if (await page.getByTestId('home-continue').isVisible().catch(() => false)) await page.getByTestId('home-continue').click(); await wait(page, 1000); };
const landThere = () => page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world?.get('map_space', s.spaceId); return !!sp && !!s.terrainOf(sp); }, null, { timeout: 900000, polling: 500 });
const opened = async () => {
  if (sys) await page.evaluate((name) => { const s = window.__mapmaker.store, sp = s.world.all('map_space').find((x) => x.name === name); if (s.spaceId !== sp.id) s.openMap(sp.id); }, sys.planet.name);
  if (own) { await landThere(); await wait(page, 1500); }
  if (own && process.env.RELIEF) {
    if (await page.getByTestId('globe-panel').count()) { await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-map').click(); await wait(page, 1500); }
    await page.locator('[data-testid=relief-make], [data-testid=relief-ready]').first().waitFor({ timeout: 300000 });
    if (await page.getByTestId('relief-make').count()) { log('its land in detail'); await page.getByTestId('relief-make').click(); }
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith("Today's land in detail"), null, { timeout: 3600000, polling: 1000 }); log('land made');
    await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return !!c && String(c.key).startsWith('ground:'); }, null, { timeout: 3600000, polling: 1000 }); log('ground coloured'); await wait(page, 4000);
  }
  if (!(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-globe').click(); }
  await page.getByTestId('globe-camera').waitFor({ timeout: 60000 }); if (await page.getByTestId('globe-look-quick').count()) await page.getByTestId('globe-look-quick').selectOption('photo').catch(() => {});
  await ready(); log('open:', await page.evaluate(() => { const g = window.__mapmaker.store, sp = g.world?.get('map_space', g.spaceId), t = sp && g.terrainOf(sp)?.grid; return `${window.__globe.light().text}${t ? ` · heights ${t.width} x ${t.height}` : ''}`; }));
};
// What the page is told of a shot: its camera and its moment, by the frame's own numbers.
const PAGE = `
  const RAD = Math.PI / 180, R = 6371.0088, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mul = (a, k) => a.map((x) => x * k), add = (...l) => l.reduce((a, b) => a.map((x, i) => x + b[i])), norm = (a) => mul(a, 1 / Math.hypot(...a));
  const place = (lon, lat) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
  // The ways to the suns on the world's own turning axes (the view's), at a moment, seen from near a place.
  const suns = (v, t, near) => { const f = v.frame(64, 36, near ?? v.view, t), m = f.planet.frame, to = (x) => norm([0, 3, 6].map((r) => m[r] * x[0] + m[r + 1] * x[1] + m[r + 2] * x[2])); return [to(f.sun.p), ...(f.suns?.lights ?? []).map((l) => to(l.to))]; };
  const camera = (pos, to, up0, fov, up = 0) => { const f0 = norm(add(to, mul(pos, -1))), r = norm(cross(f0, up0)), u = cross(r, f0), a = up * RAD; return { pos, fwd: norm(add(mul(f0, Math.cos(a)), mul(u, Math.sin(a)))), up: norm(add(mul(u, Math.cos(a)), mul(f0, -Math.sin(a)))), fov }; };
`;
const AIM = `(async ({ s, was }) => { ${PAGE}
  const v = window.__globe; v.set({ speed: 0, worldNames: false, ...(s.time && !was ? { time: Date.parse(s.time) } : {}), ...(s.set ?? {}) });
  // (In a system of the user's own each planet has its own look: what is set of it goes there.)
  if (v.sys && s.set) { const id = v.worn.body ?? v.sys.at, of = new Map(v.looks), base = of.get(id) ?? v.dressed(); of.set(id, { ...base, ...s.set }); v.setLooks(of); }
  if (was) { v.set({ time: was.time }); v.goTo(was.view, true); return; }
  if (s.over) { const A = await import(new URL('globe3d.js', document.baseURI).href); v.goTo(A.overPlace(...s.over), true); return; }
  if (s.view) { v.goTo(s.view, true); return; }
  if (s.whole) { const [a, far, fov, lift = 0] = s.whole, l = suns(v, v.settings.time)[s.which ?? 0], e = norm(cross([0, 0, 1], l)), n = cross(l, e), p = norm(add(mul(l, Math.cos(a * RAD)), mul(e, Math.sin(a * RAD)), mul(n, Math.sin(lift * RAD)))); v.goTo(camera(mul(p, R * far), [0, 0, 0], [0, 0, 1], fov), true); return; }
  const n = place(...s.to), i = s.which ?? 0, near = { pos: mul(n, R + 400), fwd: mul(n, -1), up: norm(cross(n, norm(cross([0, 0, 1], n)))), fov: 50 };
  v.goTo(near, true);
  // The moment that sun stands so high there, on its way down (evening) or up.
  if (s.sun !== undefined) {
    const high = (t) => Math.asin(dot(suns(v, t, near)[i], n)) / RAD - s.sun, way = s.side === 'morning' ? 1 : -1, step = 3e5; let t = v.settings.time, a = high(t), got = null;
    for (let k = 0; k < 6000 && got === null; k++) { const b = high(t + step); if (a * b <= 0 && Math.sign(b - a) === way) { let lo = t, hi = t + step; for (let j = 0; j < 24; j++) { const m = (lo + hi) / 2; if (high(m) * a > 0) lo = m; else hi = m; } got = (lo + hi) / 2; } t += step; a = b; }
    if (got === null) throw new Error(s.name + ': that sun never stands so there'); v.set({ time: got });
  }
  const l = suns(v, v.settings.time, near)[i], flat = norm(add(l, mul(n, -dot(l, n)))), left = cross(n, flat), look = add(mul(flat, Math.cos((s.turn ?? 0) * RAD)), mul(left, -Math.sin((s.turn ?? 0) * RAD)));
  if (s.down) { v.goTo({ pos: mul(n, R + s.km), fwd: mul(n, -1), up: look, fov: s.fov ?? 50 }, true); return; }
  const g = s.far / R, p = norm(add(mul(n, Math.cos(g)), mul(look, -Math.sin(g))));
  v.goTo(camera(mul(p, R + s.km), mul(n, R), p, s.fov ?? 50, s.up ?? 0), true);
})`;
// After a new build: the open globe goes on with the new code (its classes and its programs; what it holds stays), without opening the app again.
const SWAP = `(async () => {
  const text = await (await fetch(new URL('globe3d.js', document.baseURI) + '?' + performance.now())).text(), url = URL.createObjectURL(new Blob([text + '\\nexport { GlobeRenderer as __Renderer };'], { type: 'text/javascript' })), A = await import(url), v = window.__globe, R = v.renderer;
  Object.setPrototypeOf(v, A.GlobeView.prototype); Object.setPrototypeOf(R, A.__Renderer.prototype); R.scenes.clear(); R.shades = null; R.finalSuns = null;
  v.touch?.(); v.invalidate?.();
  for (let i = 0; i < 600 && !R.ready(v.scene()); i++) await new Promise((r) => setTimeout(r, 100));
  // (Proof that it draws by the new build: its program's text is a part of the new file's.)
  const gl = R.gl, src = gl.getShaderSource(R.scenes.get(R.drawnBy ?? v.scene())?.comp.fs ?? [...R.scenes.values()][0].comp.fs), lines = src.split('\\n').filter((l) => l.length > 60 && !l.includes('0.')), held = lines.filter((l) => text.includes(l)).length;
  if (held < 0.9 * lines.length) throw new Error('the globe still draws by an older build (' + held + ' of ' + lines.length + ' lines)');
  return text.length + ' letters, ' + held + ' of ' + lines.length + ' lines of its program in the new file';
})()`;
/** The words a job may hold. */
const WORDS = ['shots', 'only', 'size', 'out', 'again', 'reload', 'swap', 'eval', 'times', 'screen', 'quit'];
let world = '', look = '';
const setUp = async (s, was) => {
  if (s.world && s.world !== world) { world = s.world; await page.getByTestId('globe-world-quick').selectOption(world); await page.waitForFunction((x) => window.__globe.world().id === x, world, { timeout: 60000 }); await wait(page, 1500); await ready(); }
  const want = s.look ?? 'photo'; if (want !== look) { look = want; await page.getByTestId('globe-look-quick').selectOption(want).catch(() => {}); await wait(page, 300); }
  await page.evaluate(`${AIM}(${JSON.stringify({ s, was })})`);
  await page.evaluate(async () => { const v = window.__globe; for (let i = 0; i < 100 && v.settings.rings && !v.renderer.tex?.['ring:saturn']; i++) await new Promise((r) => setTimeout(r, 100)); for (let i = 0; i < 2400 && !(v.settled?.() ?? true); i++) await new Promise((r) => setTimeout(r, 100)); });
};
const save = (out, name, png, facts) => { mkdirSync(out, { recursive: true }); writeFileSync(join(out, `${name}.png`), Buffer.from(png, 'base64')); writeFileSync(join(out, `${name}.json`), JSON.stringify(facts, null, 1)); };
const wasOf = (again, s) => (again ? JSON.parse(readFileSync(join(again, `${s.name}.json`), 'utf8')) : null);
const picked = (shots, only) => shots.filter((s) => !only || only.split(',').some((x) => s.name.startsWith(x)));
const take = async (shots, { only, size, out = OUT, again, screen }) => { for (const s of picked(shots, only)) {
  const [W, H] = size ? size.split('x').map(Number) : [s.W ?? 1916, s.H ?? 1118];
  await setUp(s, wasOf(again, s));
  const r = await page.evaluate(async ({ W, H }) => {
    const v = window.__globe, t1 = performance.now(), blob = await v.picture(W, H), ms = performance.now() - t1, u = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
    const fr = v.frame(W, H); return { png: btoa(t), ms, time: v.settings.time, view: v.view, by: v.renderer.drawnBy, stops: fr.light.stops, gain: fr.light.gain, text: v.light().text };
  }, { W, H });
  save(out, s.name, r.png, { ...r, png: undefined, shot: s });
  if (screen) { await page.waitForFunction(() => window.__globe.settled(), null, { timeout: 600000 }); await wait(page, 900); await page.screenshot({ path: join(out, `${s.name}-rest.png`), timeout: 120000 }); await page.evaluate(() => window.__globe.set({ quality: 'quick' })); await wait(page, 3000); await page.screenshot({ path: join(out, `${s.name}-moving.png`), timeout: 120000 }); await page.evaluate(() => window.__globe.set({ quality: 'auto' })); await ready(); }
  log(s.name, `${(r.ms / 1000).toFixed(1)} s`, new Date(r.time).toISOString(), `by ${r.by}, stops ${r.stops.toFixed(1)}`);
} };
// The same views timed: on the move and at rest, ms a frame, by the drawing alone (the least of `rounds` says the most: other work only adds).
// `without`: a part of the frame left out in every other run (high: the land's shadows), so that what it costs is told in one page.
const times = async (shots, { only, size = '640x373', out = OUT, again, times: { rounds = 8, n = 2, without } }) => {
  const [W, H] = size.split('x').map(Number), got = {};
  for (const s of picked(shots, only)) { await setUp(s, wasOf(again, s));
    const g = await page.evaluate(async ({ W, H, rounds, n, without }) => {
      const v = window.__globe, R = v.renderer, f = v.frame(W, H, v.view, v.settings.time, v.eye?.stops ?? 0), bare = without ? { ...f, [without]: undefined } : null, run = (q, k, f1 = f) => { const f = f1; R.render(f, q); R.sync(); const t0 = performance.now(); for (let i = 0; i < k; i++) R.render(f, q); R.sync(); return (performance.now() - t0) / k; }, quick = [], sharp = [], quick0 = [], sharp0 = [];
      for (let i = 0; i < rounds; i++) { if (bare) { quick0.push(run({ air: 2, steps: 24, stepsMin: 8, scale: 1 }, n, bare)); sharp0.push(run({ air: 0, steps: 40, stepsMin: 12, scale: 1 }, Math.max(1, n >> 1), bare)); }
        quick.push(run({ air: 2, steps: 24, stepsMin: 8, scale: 1 }, n)); sharp.push(run({ air: 0, steps: 40, stepsMin: 12, scale: 1 }, Math.max(1, n >> 1))); await new Promise((r) => setTimeout(r, 20)); }
      return { quick, sharp, by: R.drawnBy, ...(bare ? { quick0, sharp0 } : {}) };
    }, { W, H, rounds, n, without });
    got[s.name] = g; log(s.name.padEnd(18), `on the move ${Math.min(...g.quick).toFixed(1)} ms · at rest ${Math.min(...g.sharp).toFixed(1)} ms · by ${g.by}${g.quick0 ? ` · without its ${without}: ${Math.min(...g.quick0).toFixed(1)}, ${Math.min(...g.sharp0).toFixed(1)}: x ${(Math.min(...g.quick) / Math.min(...g.quick0)).toFixed(3)}, ${(Math.min(...g.sharp) / Math.min(...g.sharp0)).toFixed(3)}` : ''}`); }
  mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'times.json'), JSON.stringify(got, null, 1));
};
try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  if (kept) await enter();
  else {
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Ground'); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 });
    if (kind === 'earth') await page.getByTestId('new-map-earth').check();
    else if (kind === 'solar') await page.getByTestId('new-map-solar').check();
    else if (sys) await page.getByTestId('new-map-customsolar').check();
    else if (kind === 'quick') { await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-planet').check(); await wait(page, 500); await page.getByTestId(`planet-preset-${what}`).click(); await page.getByTestId('planet-seed').fill('7'); }
    else { await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-sim').check(); }
    if (own) await page.getByTestId('new-map-name').fill(sys ? 'The system' : 'Home');
    await wait(page, 400); await page.getByTestId('new-map-create').click();
    if (sys) {
      await page.getByTestId('own-first-star').waitFor({ timeout: 60000 });
      for (const [i, s] of sys.stars.entries()) { if (i) { const b = page.getByTestId('own-add-star'), box = await b.boundingBox(); await b.click({ position: { x: box.width - 6, y: box.height / 2 } }); } else await page.getByTestId('own-first-star').click(); await body(s); }
      await page.getByTestId('own-add-planet').click(); await page.evaluate((v) => { const r = Math.random; window.__random = () => { Math.random = r; }; Math.random = () => v; }, sys.seed); await body(sys.planet); await page.evaluate(() => window.__random());
    }
    if (kind === 'sim') {
      const [preset, sliders] = what.split(/\|(.*)/s);
      await page.getByTestId('planet-studio').waitFor(); await page.getByTestId('studio-step-interior').click(); await page.getByTestId('studio-seed').fill(process.env.SEED ?? '7');
      if (preset && preset !== '-') { await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${preset}`).click(); await wait(page, 300); }
      for (const [id, pos] of Object.entries(JSON.parse(sliders || '{}'))) { const tab = page.getByTestId(`studio-step-${STEP[id] ?? 'star'}`); if (await tab.count()) await tab.click(); await page.getByTestId(`studio-control-${id}`).fill(String(pos)); await wait(page, 200); }
      await page.getByTestId('studio-step-history').click(); await page.getByTestId('studio-control-span').fill('408'); await wait(page, 1500);
      await page.waitForFunction(() => { const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? ''; return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:'); }, null, { timeout: 900000, polling: 500 });
      await page.getByTestId('studio-use').click(); await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
    }
    await wait(page, 4000);
  }
  await opened();
  if (SHOTS && SHOTS !== '-') await take(await load(SHOTS), { only: process.env.ONLY, size: process.env.SIZE, again: process.env.AGAIN });
  if (process.env.STAY) {
    const box = resolve(process.env.STAY); mkdirSync(box, { recursive: true }); log('waiting in', box);
    for (let on = true; on;) {
      const f = readdirSync(box).filter((x) => x.endsWith('.json')).sort()[0];
      if (!f) { await new Promise((r) => setTimeout(r, 200)); continue; }
      await new Promise((r) => setTimeout(r, 80));
      const name = f.slice(0, -5), taken = join(box, `${name}.taken`); renameSync(join(box, f), taken);
      const q = JSON.parse(readFileSync(taken, 'utf8')); let said = 'done';
      try {
        const odd = Object.keys(q).filter((k) => !WORDS.includes(k)); if (odd.length) throw new Error(`this photographer does not know: ${odd.join(', ')} (started before it was taught?)`);
        if (q.quit) on = false;
        if (q.reload) { await page.reload(); await page.waitForFunction(() => !!window.__mapmaker); await page.waitForFunction(() => document.querySelector('.project-row') || document.querySelector('[data-testid=view-button]'), null, { timeout: 60000 }); if (await page.locator('.project-row').first().isVisible().catch(() => false)) await enter(); world = look = ''; await opened(); }
        if (q.swap) log('swapped:', await page.evaluate(SWAP));
        if (q.eval) { said = JSON.stringify(await page.evaluate(q.eval), null, 1) ?? 'nothing'; log('eval', said.slice(0, 600)); }
        if (q.shots && q.times) await times(await load(q.shots), q);
        else if (q.shots) await take(await load(q.shots), q);
        if (typeof q.screen === 'string') await page.screenshot({ path: q.screen });
      } catch (e) { said = `FAILED ${String(e?.stack ?? e).slice(0, 1200)}`; log(said.split('\n').slice(0, 6).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
      writeFileSync(join(box, `${name}.done`), said);
    }
  }
} catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 6).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
await wait(page, 500); await browser.close(); server.kill(); process.exit(0);
