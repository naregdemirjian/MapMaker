// (Step 6b) The app itself, open on solar systems of a project's own, driven by jobs:
//   KEEP=<projects> USER_DIR=<the browser's folder> [LOOK=<port: a second client may look in>] node app.mjs <root of a built copy> <out> <port> <box> [<systems, by comma>]
// Makes the project once (made.ts; the project and all that the browser keeps are found again next time), switches solar systems
// on the globe on (SWITCH=0: leaves them off), then waits in <box> for jobs: <name>.json = { "run": "<file.mjs>", "args": {..},
// "out": .., "reload": true (after a new build), "quit": true }; <name>.done says that it is done, or what failed. A job's file
// exports one function: async ({ page, log, out, args, open, still, at, fly, world, held, screen, wait, faults }).
import { join, resolve } from 'node:path'; import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync, renameSync } from 'node:fs'; import { spawn } from 'node:child_process'; import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright'; import { build } from 'esbuild';
const [ROOT, OUT, PORT, BOX, WHICH = 'asta'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true }); mkdirSync(BOX, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const keep = resolve(process.env.KEEP ?? join(OUT, 'projects')), user = resolve(process.env.USER_DIR ?? join(OUT, 'user')), kept = existsSync(keep) && readdirSync(keep).length > 0; mkdirSync(keep, { recursive: true });
const [W, H] = (process.env.VIEW ?? '1916x1118').split('x').map(Number);
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(ROOT), 'dist', 'server.mjs'), '--port', PORT, '--projects', keep, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => { let o = ''; const t = setTimeout(() => rej(new Error('no server: ' + o)), 60000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); res(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => rej(new Error(o))); });
const kit = (await build({ entryPoints: [join(import.meta.dirname, 'made.ts')], bundle: true, format: 'iife', globalName: '__kit', platform: 'browser', target: 'chrome120', write: false, logLevel: 'warning', define: { __APP_VERSION__: '"kit"' } })).outputFiles[0].text;
const browser = await chromium.launchPersistentContext(user, { viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.DPR ?? 1), ...(process.env.LOOK ? { args: [`--remote-debugging-port=${process.env.LOOK}`] } : {}) }), page = browser.pages()[0] ?? await browser.newPage();
const wait = (ms) => page.waitForTimeout(ms), faults = [];
page.on('console', (m) => { if (/GL error|ERROR|rror:|shader|TypeError|Warning:/.test(m.text())) { faults.push(m.text()); console.log(m.text().slice(0, 900)); } });
page.on('pageerror', (e) => { faults.push(String(e)); console.log('page error', String(e?.stack ?? e).slice(0, 900)); });
await page.addInitScript(([w, on]) => { try { localStorage.setItem('mapmaker.globe.cloudWidth', w); if (on) localStorage.setItem('mapmaker.globe.systems', '1'); } catch { /* (no store) */ } }, [process.env.CLOUD_WIDTH ?? '2048', process.env.SWITCH !== '0']);

/** The map of a name opened (a map's own name, or a system's), in its globe (`globe` false: as it stands). */
const open = async (name, globe = true) => {
  await page.evaluate((n) => { const s = window.__mapmaker.store, sp = s.world.all('map_space').find((x) => x.name === n); if (!sp) throw new Error(`no map ${n}`); if (s.spaceId !== sp.id) s.openMap(sp.id); }, name); await wait(400);
  if (globe && !(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await wait(300); await page.getByTestId('view-globe').click(); }
};
/** The globe at rest: ready, nothing on its way, nothing in the making. */
const still = async (ms = Number(process.env.STILL ?? 90000)) => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: ms, polling: 200 }); await wait(500);
  await page.waitForFunction(() => (window.__globe?.settled?.() ?? true) && !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: ms, polling: 200 });
};
/** Where the camera is. */
const at = () => page.evaluate(() => { const v = window.__globe, s = window.__mapmaker.store; return { map: s.world?.get('map_space', s.spaceId)?.name, at: v?.at, flying: v?.flying, where: document.querySelector('[data-testid=globe-where]')?.textContent, shown: v?.inventedShown?.()?.split('|')[1], came: v?.worn?.came, bags: v?.bags ? [...v.bags.keys()] : null, clouds: v?.cloudsShown?.(), heat: v?.heatShown?.() }; });
const world = (name) => page.evaluate((n) => { const s = window.__mapmaker.store; for (const m of s.world.all('map_space')) { const own = JSON.parse(m.settings || '{}').space?.own; const b = own?.bodies.find((x) => x.name === n); if (b) return b.id; } return null; }, name);
/** Flies to a world by a click on its name in the list (null: the whole system); ms from the click to the arrival. */
const fly = async (name, { settle = true } = {}) => {
  const id = name === null ? null : await world(name);
  if (await page.evaluate((i) => window.__globe.at === i, id ?? -1)) { await page.getByTestId(id === null ? 'globe-fly-outside' : `globe-fly-${id}`).click(); await wait(1200); if (settle) await still(); return 0; }   // (there already)
  await page.evaluate(() => { window.__set = null; window.__came = null; const v = window.__globe, t = performance.now(), tick = () => { if (!window.__set && v.flying) window.__set = performance.now(); if (window.__set && !v.flying) { window.__came = performance.now(); return; } if (performance.now() - t < 240000) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await page.getByTestId(id === null ? 'globe-fly-outside' : `globe-fly-${id}`).click();
  await page.waitForFunction(() => window.__came, null, { timeout: 240000, polling: 50 }); const ms = await page.evaluate(() => window.__came - window.__set); if (settle) await still(); return ms;
};
/** What holds the page still while `f` runs: the longest stretches the page did not come to rest in, by the browser's own samples, and what it was doing. */
const held = async (f, n = 6) => {
  const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
  let r; try { r = await f(); } finally { r = { r, profile: (await cdp.send('Profiler.stop')).profile }; await cdp.detach(); }
  const p = r.profile, by = new Map(p.nodes.map((x) => [x.id, x])), up = new Map(p.nodes.flatMap((x) => (x.children ?? []).map((c) => [c, x.id]))), runs = []; let run = null, t = p.startTime;
  p.samples.forEach((id, i) => {
    t += p.timeDeltas[i]; const f0 = by.get(id).callFrame.functionName, dt = (p.timeDeltas[i + 1] ?? 0) / 1000;
    if (f0 === '(idle)' || f0 === '(program)') { run = null; return; }
    if (!run) runs.push(run = { at: (t - p.startTime) / 1000, ms: 0, by: new Map() });
    run.ms += dt; const path = []; for (let k = id; k !== undefined && path.length < 60; k = up.get(k)) { const c = by.get(k).callFrame; if (c.functionName && c.functionName !== '(root)') path.push(c.functionName); }
    for (const x of new Set(path)) run.by.set(x, (run.by.get(x) ?? 0) + dt);
  });
  const longest = runs.sort((a, b) => b.ms - a.ms).slice(0, n).map((x) => ({ at: Math.round(x.at), ms: +x.ms.toFixed(1), by: [...x.by].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([g, ms]) => `${g} ${ms.toFixed(0)}`).join(', ') }));
  return { result: r.r, longest };
};
const screen = async (name, o = {}) => { const f = join(o.out ?? OUT, `${name}.${o.type === 'jpeg' ? 'jpg' : 'png'}`); mkdirSync(o.out ?? OUT, { recursive: true }); await page.screenshot({ path: f, timeout: 120000, ...(o.type === 'jpeg' ? { type: 'jpeg', quality: o.quality ?? 90 } : {}), ...(o.clip ? { clip: o.clip } : {}) }); return f; };
const enter = async (again) => {
  if (again) await page.reload(); else await page.goto(base);
  await page.waitForFunction(() => !!window.__mapmaker); await page.addScriptTag({ content: kit });
  await page.waitForFunction(() => document.querySelector('.project-row') || document.querySelector('[data-testid=view-button]') || document.querySelector('[data-testid=project-new]'), null, { timeout: 60000 });
  if (kept || again) { if (await page.locator('.project-row').first().isVisible().catch(() => false)) { await page.locator('.project-row').first().dblclick(); await wait(1500); if (await page.getByTestId('home-continue').isVisible().catch(() => false)) await page.getByTestId('home-continue').click(); } await wait(800); return; }
  await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('System'); await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-customsolar').waitFor({ timeout: 60000 }); await page.getByTestId('new-map-customsolar').check(); await page.getByTestId('new-map-name').fill('First'); await page.getByTestId('new-map-create').click(); await page.getByTestId('own-first-star').waitFor({ timeout: 60000 });
  const made = {}; for (const w of WHICH.split(',')) made[w] = await page.evaluate((x) => window.__kit.make(window.__mapmaker.store, x), w);
  writeFileSync(join(keep, '..', 'made.json'), JSON.stringify(made, null, 1)); log('made', JSON.stringify(made)); await wait(1500);
};
const job = async (q) => {
  if (q.reload) { await enter(true); log('opened again'); }
  if (q.run) return (await import(`${pathToFileURL(resolve(q.run)).href}?${Date.now()}`)).default({ page, log, out: resolve(q.out ?? OUT), args: q.args ?? {}, open, still, at, fly, world, held, screen, wait, faults });
};
try { await enter(false); log('ready:', JSON.stringify(await page.evaluate(() => window.__mapmaker.store.world.all('map_space').map((x) => x.name)))); } catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 8).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
log('waiting in', BOX);
for (let on = true; on;) {
  const f = readdirSync(BOX).filter((x) => x.endsWith('.json')).sort()[0];
  if (!f) { await new Promise((r) => setTimeout(r, 150)); continue; }
  const q = JSON.parse(readFileSync(join(BOX, f), 'utf8')); renameSync(join(BOX, f), join(BOX, f.replace(/json$/, 'taken'))); let said = 'done';
  try { if (q.quit) on = false; else { const r = await job(q); if (r !== undefined) said = typeof r === 'string' ? r : JSON.stringify(r, null, 1); } } catch (e) { said = `FAILED ${String(e?.stack ?? e).split('\n').slice(0, 10).join('\n')}`; log(said.slice(0, 900)); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
  writeFileSync(join(BOX, f.replace(/json$/, 'part')), said); renameSync(join(BOX, f.replace(/json$/, 'part')), join(BOX, f.replace(/json$/, 'done')));
}
await browser.close(); server.kill(); process.exit(0);
