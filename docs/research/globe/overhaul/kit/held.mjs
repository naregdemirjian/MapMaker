// What holds the page while a quick planet's map is opened for the first time (D1165): every task of the page's own thread
// as the browser records it, by function (a thousand samples a second), and the frames that came meanwhile. 25 seconds.
// From the repository's root, after `node scripts/build.mjs` (ROOT: another built copy, to compare the two):
//   node docs/research/globe/overhaul/kit/held.mjs 4841 '{"preset":"earthlike","seed":7}'
// preset: one of the New map window's; view: "globe" opens the globe at once, look: "map" with the map laid on it; palette: "mapcolour" gives the satellite
// colours; trace: false leaves the recording out (it slows the page a little) and gives the times alone.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(process.env.ROOT ?? join(import.meta.dirname, '../../../../..')), [PORT, ARGS] = process.argv.slice(2);
const a = { preset: 'earthlike', seed: 7, view: 'terrain', look: null, palette: null, trace: true, W: 1916, H: 1118, ...JSON.parse(ARGS || '{}') };
const { startServer, launch, newPage, wait } = await import(pathToFileURL(join(ROOT, 'scripts/ui-shots/lib.mjs')).href);
/** The work looked for, by the names its functions had before D1165 and have since. */
const WORK = {
  'the land': ['generatePlanetAsync', 'planetSteps', 'row', 'finish'], 'the colours': ['biomeColours', 'biomeSteps', 'planetMapColours', 'planetMapSteps'],
  'the rivers': ['mapRivers'], 'trimToLand': ['trimToLand'], 'the canvas handed over': ['transferToImageBitmap'],
};
/** React's own functions, left out of the list of the longest tasks. */
const REACT = /^(perform|flush|process(Root)|commit|work(Loop)|render(Root|With)|begin(Work)|recursively|updateFunction|mountIndet)/;
const srv = await startServer(Number(PORT), `held-${PORT}`), browser = await launch(), page = await newPage(browser, { width: a.W, height: a.H });
try {
  await page.goto(srv.base); await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Held'); await page.getByTestId('project-create').click();
  // A blank map first, so that the app is warm and stands still.
  await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-round').check(); await page.getByTestId('new-map-create').click(); await wait(page, 2500);
  await page.evaluate(() => window.__mapmaker.store.set({ dialog: 'new-world' })); await wait(page, 600);
  await page.getByTestId('new-map-newplanet').first().check(); await page.getByTestId('new-map-planet').first().check(); await wait(page, 400);
  await page.getByTestId(`planet-preset-${a.preset}`).click(); await page.getByTestId('planet-seed').fill(String(a.seed)); await wait(page, 800);
  if (a.trace) await browser.startTracing(page, { categories: ['-*', 'toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'v8.execute', 'disabled-by-default-v8.cpu_profiler', 'blink.user_timing'] });
  await page.evaluate(() => {
    performance.mark('begin');
    const h = window.__held = { from: performance.now(), frames: [], on: true }; let last = h.from;
    const frame = () => { if (!h.on) return; const now = performance.now(); h.frames.push([now - h.from, now - last]); last = now; requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  });
  await page.getByTestId('new-map-create').click();
  if (a.view === 'globe') await page.evaluate(() => window.__mapmaker.store.chooseView('globe'));
  if (a.look) await page.getByTestId('globe-look-quick').selectOption(a.look);
  if (a.palette) await page.evaluate((palette) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette })); }, a.palette);
  const got = await page.evaluate(async ([globe, look]) => {
    const h = window.__held, s = window.__mapmaker.store, t = { heights: 0, globe: 0 }, since = () => performance.now() - h.from;
    while (since() < 90_000 && !(t.heights && since() > t.heights + 6000 && (!globe || t.globe))) {
      if (!t.heights && [...s.planets.values()].some((v) => v !== 'making')) t.heights = since();
      if (!t.globe && t.heights && (!look || window.__globeMap?.().base) && document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]')) t.globe = since();
      await new Promise((r) => setTimeout(r, 25));
    }
    h.on = false;
    return { ...t, frames: h.frames };
  }, [a.view === 'globe', a.look]);
  const tasks = a.trace ? tasksOf(JSON.parse((await browser.stopTracing()).toString()).traceEvents) : [];
  console.log(`${a.preset} ${a.seed}: its heights there after ${s1(got.heights)} s${got.globe ? `, the planet on the globe after ${s1(got.globe)} s` : ''}; longest between two frames ${s1(Math.max(...got.frames.map((f) => f[1])))} s`);
  const mine = (t, names) => Math.max(0, ...t.by.filter(([f]) => names.includes(f)).map(([, ms]) => ms));
  for (const [name, names] of Object.entries(WORK)) {
    const of = tasks.filter((t) => mine(t, names)), ms = of.map((t) => mine(t, names)).sort((x, y) => y - x);
    if (of.length) console.log(`  ${name}: ${of.length} pieces, the longest ${ms.slice(0, 3).map((x) => x.toFixed(1)).join(', ')} ms, over 16 ms ${ms.filter((x) => x > 16).length}; ${s1(ms.reduce((x, y) => x + y, 0))} s of work in ${s1(of.at(-1).at + of.at(-1).ms - of[0].at)} s`);
  }
  // The frames while the planet is made, and its rivers (D1166), those beside the page's other long work left out.
  for (const [what, names] of [['it is', [...WORK['the land'], ...WORK['the colours']]], ['its rivers are', WORK['the rivers']]]) {
    const making = (t) => mine(t, names) > 0, made = tasks.filter(making), other = tasks.filter((t) => !making(t) && t.ms > 12);
    const gaps = got.frames.filter(([t, gap]) => made.length && t - gap >= made[0].at && t <= made.at(-1).at + made.at(-1).ms && !other.some((x) => x.at < t && x.at + x.ms > t - gap)).map((f) => f[1]).sort((x, y) => x - y);
    if (gaps.length) console.log(`  from one frame to the next while ${what} made: ${gaps[gaps.length >> 1].toFixed(0)} ms (the middle one), nine in ten within ${gaps[Math.floor(gaps.length * 0.9)].toFixed(0)}, the longest ${gaps.at(-1).toFixed(0)}`);
  }
  if (tasks.length) console.log('  the longest tasks of all:');
  for (const t of [...tasks].sort((x, y) => y.ms - x.ms).slice(0, 8)) console.log(`    ${t.ms.toFixed(0).padStart(5)} ms at ${s1(t.at)} s: ${t.by.filter(([f]) => !REACT.test(f)).slice(0, 9).map(([f, ms]) => `${f} ${ms.toFixed(0)}`).join(', ')}`);
} catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 6).join(' | ')); process.exitCode = 1; } finally {
  await browser.close(); await new Promise((r) => setTimeout(r, 1500));
  try { srv.stop(); } catch { /* (its folder is still being written to: it goes at the next run) */ }
}

function s1(ms) { return (ms / 1000).toFixed(1); }

/** The tasks of the page's thread of 1 ms and more since the mark, each with the time in it by function (a function's callers have its time too). */
function tasksOf(events) {
  const mark = events.find((e) => e.name === 'begin' && e.cat?.includes('blink.user_timing')), { pid, tid, ts: from } = mark, tasks = [];
  for (const e of events.filter((e) => e.pid === pid && e.tid === tid && e.ts >= from && e.ph === 'X' && /RunTask$/.test(e.name) && e.dur >= 1000).sort((x, y) => x.ts - y.ts)) {
    const last = tasks.at(-1);
    if (!last || e.ts >= last.ts + last.dur) tasks.push({ ts: e.ts, dur: e.dur, by: new Map() });
  }
  const names = new Map(), up = new Map(), samples = [];
  for (const p of events.filter((e) => e.pid === pid && e.tid === tid && e.name === 'Profile')) {
    let t = p.args.data.startTime;
    for (const { args: { data } } of events.filter((e) => e.pid === pid && e.name === 'ProfileChunk' && e.id === p.id).sort((x, y) => x.ts - y.ts)) {
      for (const n of data.cpuProfile?.nodes ?? []) { names.set(`${p.id}:${n.id}`, n.callFrame.functionName); if (n.parent !== undefined) up.set(`${p.id}:${n.id}`, `${p.id}:${n.parent}`); }
      (data.cpuProfile?.samples ?? []).forEach((id, i) => { t += data.timeDeltas[i]; samples.push([t, `${p.id}:${id}`]); });
    }
  }
  samples.sort((x, y) => x[0] - y[0]);
  let k = 0;
  samples.forEach(([t, id], i) => {
    while (k < tasks.length && tasks[k].ts + tasks[k].dur < t) k++;
    const task = tasks[k], seen = new Set();
    if (!task || t < task.ts) return;
    const dt = Math.min((samples[i + 1]?.[0] ?? t) - t, task.ts + task.dur - t);
    for (let n = id; n !== undefined; n = up.get(n)) { const f = names.get(n); if (f && !/^\((root|program|idle)\)$/.test(f) && !seen.has(f)) { seen.add(f); task.by.set(f, (task.by.get(f) ?? 0) + dt); } }
  });
  return tasks.map((t) => ({ at: (t.ts - from) / 1000, ms: t.dur / 1000, by: [...t.by].map(([f, us]) => [f, us / 1000]).filter(([, ms]) => ms >= 1.5).sort((x, y) => y[1] - x[1]) }));
}
