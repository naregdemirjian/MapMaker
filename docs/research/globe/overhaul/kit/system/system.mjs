// (Step 6a) A solar system of a project flown through on the globe (the trial's hand in the page: window.__system):
//   node system.mjs <root of a built copy with the trial's patch> <out> <port> <box>
// Makes the project once (KEEP=<folder>, opened again next time): a star, two planets and a moon with quick planets as
// their maps, a gas giant and a small moon without. Then waits in <box> for jobs: <name>.json = { "run": "<file.mjs>",
// "args": {..}, "out": .., "reload": true (after a new build), "quit": true }; <name>.done says that it is done. A job's file
// exports one function: async ({ page, log, out, save, ev, args }).
import { join, resolve } from 'node:path'; import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'; import { spawn } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [ROOT, OUT, PORT, BOX] = process.argv.slice(2); mkdirSync(OUT, { recursive: true }); mkdirSync(BOX, { recursive: true });
const { launch, newPage, wait } = await import(pathToFileURL(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs')).href);
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const keep = resolve(process.env.KEEP ?? join(OUT, 'projects')), kept = existsSync(keep) && readdirSync(keep).length > 0; mkdirSync(keep, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(ROOT), 'dist', 'server.mjs'), '--port', PORT, '--projects', keep, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => { let o = ''; const t = setTimeout(() => rej(new Error('no server: ' + o)), 60000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); res(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => rej(new Error(o))); });
const browser = await launch(), page = await newPage(browser);
page.on('console', (m) => { if (/GL error|ERROR|rror:|shader|trial/.test(m.text())) console.log(m.text().slice(0, 900)); });
page.on('pageerror', (e) => console.log('page error', String(e?.stack ?? e).slice(0, 700)));
await page.addInitScript((w) => { try { localStorage.setItem('mapmaker.globe.cloudWidth', w); } catch { /* (no store) */ } }, process.env.CLOUD_WIDTH ?? '2048');
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 300 }); await wait(page, 600);
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 600000, polling: 300 });
};
const project = async (open) => {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  if (open) { await page.waitForFunction(() => document.querySelector('.project-row') || document.querySelector('[data-testid=view-button]'), null, { timeout: 60000 }); if (await page.locator('.project-row').first().isVisible().catch(() => false)) { await page.locator('.project-row').first().dblclick(); await wait(page, 1500); if (await page.getByTestId('home-continue').isVisible().catch(() => false)) await page.getByTestId('home-continue').click(); } }
  else {
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('System'); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 }); await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-planet').check(); await wait(page, 500);
    await page.getByTestId('planet-preset-earthlike').click(); await page.getByTestId('planet-seed').fill('7'); await page.getByTestId('new-map-name').fill('Tirra'); await wait(page, 300); await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world?.get('map_space', s.spaceId); return !!sp && !!s.terrainOf(sp); }, null, { timeout: 300000, polling: 500 });
    await page.evaluate(() => window.__system.build(window.__mapmaker.store.spaceId)); await wait(page, 1500);
  }
  await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world?.get('map_space', s.spaceId); return !!sp && !!s.terrainOf(sp); }, null, { timeout: 300000, polling: 500 });
  if (!(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-globe').click(); }
  await ready(); log('the globe is open'); await page.evaluate(() => window.__system.find());
  // (Each world's pictures made once and kept on the card: how long each piece takes.)
  // (The live globe draws nothing meanwhile: its software drawing would be counted. PROFILE=1: what holds the page still, by the browser's own samples.)
  const list = await page.evaluate(() => { window.__globe.busy = window.__globe.filming = true; return window.__system.open(window.__system.map); }), told = { list, out: [] }, cdp = process.env.PROFILE ? await page.context().newCDPSession(page) : null;
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); }
  for (const r of list.flatMap((x) => [x, ...x.moons])) if (r.map) {
    if (cdp) await cdp.send('Profiler.start');
    told.out.push(await page.evaluate((id) => window.__system.make(id), r.id));
    if (cdp) held(r.name, (await cdp.send('Profiler.stop')).profile);
  }
  await page.evaluate(() => { window.__globe.busy = window.__globe.filming = false; });
  writeFileSync(join(OUT, 'made.json'), JSON.stringify(told, null, 1)); log('worlds made:', JSON.stringify(told.out));
};
/** The longest stretches the page did not come to rest in, and what it was doing in each. */
function held(name, p) {
  const by = new Map(p.nodes.map((n) => [n.id, n])), up = new Map(p.nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id]))), runs = [];
  let run = null;
  p.samples.forEach((id, i) => {
    const n = by.get(id), f = n.callFrame.functionName, dt = (p.timeDeltas[i + 1] ?? 0) / 1000;
    if (f === '(idle)' || f === '(program)') { run = null; return; }
    if (!run) runs.push(run = { ms: 0, by: new Map() });
    run.ms += dt; const path = []; for (let k = id; k !== undefined && path.length < 40; k = up.get(k)) { const c = by.get(k).callFrame; if (c.functionName && c.functionName !== '(root)') path.push(c.functionName); }
    for (const x of new Set(path)) run.by.set(x, (run.by.get(x) ?? 0) + dt);
  });
  for (const r of runs.sort((a, b) => b.ms - a.ms).slice(0, 7)) log('held', name, `${r.ms.toFixed(0)} ms:`, [...r.by].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([f, t]) => `${f} ${t.toFixed(0)}`).join(', '));
}
const save = (out, name, b64, ext = 'png') => { mkdirSync(out, { recursive: true }); writeFileSync(join(out, `${name}.${ext}`), Buffer.from(b64, 'base64')); };
try { await project(kept); } catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 8).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
log('waiting in', BOX);
for (let on = true; on;) {
  const f = readdirSync(BOX).filter((x) => x.endsWith('.json')).sort()[0];
  if (!f) { await new Promise((r) => setTimeout(r, 200)); continue; }
  await new Promise((r) => setTimeout(r, 100));
  const q = JSON.parse(readFileSync(join(BOX, f), 'utf8')); rmSync(join(BOX, f));
  try {
    if (q.quit) on = false;
    if (q.reload) await project(true);
    if (q.run) await (await import(`${pathToFileURL(resolve(q.run)).href}?${Date.now()}`)).default({ page, log, out: resolve(q.out ?? OUT), save: (n, b, x) => save(resolve(q.out ?? OUT), n, b, x), args: q.args ?? {} });
  } catch (e) { log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 8).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
  writeFileSync(join(BOX, f.replace(/json$/, 'done')), 'done');
}
await wait(page, 300); await browser.close(); server.kill(); process.exit(0);
