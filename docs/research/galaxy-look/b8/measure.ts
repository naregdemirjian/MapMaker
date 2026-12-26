// (D3030) What a galaxy costs in the app, from the click to the finished picture: program by program, stage by stage, the
// card's drawing and the page's and the workers' part apart, memory too. After a build:
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b8/measure.ts <what> [arguments]      (what: `stages` below)
// What it finds goes to e2e/output/b8-<port>: a table (.txt), the plain numbers (.json), pictures.
// B8_LOOK=tiny: small galaxies (to try it out); lean: small pictures of whole galaxies, so that the processor's own way through one is seen, as beside a fast card; B8_BARE=1: without the card's clock and the probe's own cost (true times);
// B8_PROFILE=1: what the page was busy with whenever it stood still.
// B8_ANGLE=d3d11 (Windows), metal (a Mac): in a window of its own, drawn that way: with `card`, the run for a real graphics card (windows.yml and mac.yml, started by hand with "galaxy").
import { chromium, type Page } from 'playwright';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from '../../../../e2e/harness.ts';
import { programName } from './names.ts';

const [what = 'now', ...args] = process.argv.slice(2), port = Number(process.env.B8_PORT ?? 4581), angle = process.env.B8_ANGLE ?? '', h = new Harness(`b8-${port}`, port);
let look = process.env.B8_LOOK ?? 'on', bare = !!process.env.B8_BARE, limit = 900;
const size = /^(\d+)x(\d+)$/.exec(process.env.MAPMAKER_E2E_VIEWPORT ?? '1916x1118')!, viewport = { width: Number(size[1]), height: Number(size[2]) }, page = (): Page => h.page;
const log: string[] = [], say = (s: string): void => { log.push(s); console.log(s); };

/** The software in a browser of its own, the probe before it. */
async function open(): Promise<void> {
  await h.startServer();
  h.browser = await chromium.launch({ channel: 'chrome', headless: !angle, args: [...(angle ? [`--use-angle=${angle}`, '--ignore-gpu-blocklist'] : []), ...(bare && what !== 'card' ? [] : ['--enable-privileged-webgl-extension', '--enable-webgl-developer-extensions']), ...(process.env.B8_ARGS ?? '').split(' ').filter(Boolean)] });
  await fresh();
}
/** The software opened anew, as on a computer that has never had it. */
async function fresh(): Promise<void> {
  await h.context?.close();
  h.context = await h.browser.newContext({ viewport, deviceScaleFactor: 1 }); await h.context.addInitScript({ path: join(import.meta.dirname, 'probe.js') });
  h.page = h.watch(await h.context.newPage()); page().setDefaultTimeout(1_800_000); await page().goto(h.baseUrl); await page().waitForFunction(() => !!(window as any).__mapmaker); await page().evaluate(() => (window as any).__mapmaker.allLists());
  await looks();
}
/** Which galaxies it makes. */
const LEAN = { draft: { ground: 512, gas: 768, warm: 384, past: 256, lights: 384 }, whole: { ground: 1024, gas: 768, warm: 384, past: 256, lights: 384 } };
const looks = async (): Promise<void> => { await page().evaluate((v) => (window as any).__mapmaker.setLook6(v), look === 'on' ? true : look === 'off' ? false : look === 'lean' ? LEAN : look); if (bare) await page().evaluate(() => (window as any).__b8.timing(false)); };
/** The browser's own memory now (MB): the page's process, and the card's (which without a card does the drawing). */
function memory(): Record<string, number> {
  const out: Record<string, number> = {}; if (process.platform !== 'linux') return out;
  for (const p of readdirSync('/proc').filter((x) => /^\d+$/.test(x))) try { const cmd = readFileSync(`/proc/${p}/cmdline`, 'utf8'); if (!/chrome/.test(cmd)) continue; const type = /--type=([\w-]+)/.exec(cmd)?.[1] ?? 'browser', mb = Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${p}/status`, 'utf8'))?.[1] ?? 0) / 1024; out[type] = Math.max(out[type] ?? 0, Math.round(mb)); } catch { /* it is gone */ }
  return out;
}
type Taken = { ms: number; draws: [string, number, number, number, number][]; page: [string, number, number, number][]; long: [number, number][]; gaps: [number, number][]; frames: number; tasks: [string, number, number][]; marks: [string, number][]; card: { now: number; most: number }; page_mb: number; at: string };
const all: Record<string, unknown> = {};
/** Every program made: how many pictures it reads, how long the card took to make it and to draw with it the first time (ms). The main numbers of each thing watched. */
const made = new Map<string, { reads: number; ready: number; first: number }>(), main: string[] = [], smooth: string[] = [];
const pad = (s: string | number, n: number): string => String(s).padStart(n), left = (s: string, n: number): string => s.slice(0, n).padEnd(n), sec = (ms: number): string => (ms / 1000).toFixed(ms < 9950 ? 2 : 1);

/** (B8_PROFILE=1) What the page was busy with whenever it had no pause for over 80 ms: how long, the functions that took most of it, each with the way to it, and what the largest took with all they called. */
function busy(p: { nodes: Array<{ id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] }>; samples: number[]; timeDeltas: number[] }): string[] {
  const node = new Map(p.nodes.map((n) => [n.id, n])), over = new Map<number, number>(); for (const n of p.nodes) for (const c of n.children ?? []) over.set(c, n.id);
  const name = (id: number): string => { const f = node.get(id)!.callFrame; return `${f.functionName || `line ${f.lineNumber}`}`; }, way = (id: number): string => { const l: string[] = []; for (let n: number | undefined = id; n !== undefined && l.length < 40; n = over.get(n)) l.push(name(n)); return l.filter((x) => x !== '(root)').slice(0, 7).join(' < '); };
  const runs: { at: number; ms: number; by: Map<number, number> }[] = []; let t = 0, run: (typeof runs)[0] | null = null, pause = 0;
  p.samples.forEach((id, i) => { const d = (p.timeDeltas[i + 1] ?? 0) / 1000, idle = /^\((idle|program)\)$/.test(name(id)); if (idle) { pause += d; if (pause > 3) { if (run && run.ms > 80) runs.push(run); run = null; } } else { if (!run) run = { at: t, ms: 0, by: new Map() }; else if (pause) run.ms += pause; pause = 0; run.ms += d; run.by.set(id, (run.by.get(id) ?? 0) + d); } t += d; }); if (run && (run as (typeof runs)[0]).ms > 80) runs.push(run);
  const whole = (by: Map<number, number>): string => { const sum = new Map<string, number>(); for (const [id, ms] of by) { const seen = new Set<string>(); for (let n: number | undefined = id; n !== undefined; n = over.get(n)) seen.add(name(n)); for (const f of seen) sum.set(f, (sum.get(f) ?? 0) + ms); } return [...sum].filter(([f, ms]) => ms >= 5 && !/^(line |\(root\))/.test(f)).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([f, ms]) => `${f} ${ms.toFixed(0)}`).join(', '); };
  return runs.sort((a, b) => b.ms - a.ms).slice(0, 24).map((r) => `  ${r.ms.toFixed(0)} ms at ${(r.at / 1000).toFixed(2)} s\n${[...r.by].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, ms]) => `      ${ms.toFixed(0)} ms  ${way(id)}`).join('\n')}\n      with all they called: ${whole(r.by)}`);
}
/** (B8_PROFILE=1) The page's own work in all, function by function: what stays on every computer, however fast its card. */
function work(p: Parameters<typeof busy>[0]): string[] {
  const names = new Map(p.nodes.map((n) => [n.id, n.callFrame.functionName || `line ${n.callFrame.lineNumber}`])), by = new Map<string, number>(); let all = 0;
  p.samples.forEach((id, i) => { const n = names.get(id)!, ms = (p.timeDeltas[i + 1] ?? 0) / 1000; if (/^\((idle|program|root)\)$/.test(n)) return; by.set(n, (by.get(n) ?? 0) + ms); all += ms; });
  return [`  in all ${sec(all)} s`, ...[...by].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([n, ms]) => `  ${left(n, 34)} ${pad(ms.toFixed(0), 7)} ms`)];
}
/** One thing done and watched until its galaxy is finished: `go` does it, `ends` tells when (asked in the page). Its table. */
async function watched(name: string, go: () => Promise<void>, ends: string, seconds = limit, kept = false): Promise<Taken> {
  for (let i = 2, of = name; all[name]; i++) name = `${of} (${i})`;
  await page().evaluate(() => { const w = window as any; w.__b8.start(); w.__b8had = w.__mapmaker.look6State()?.pictures ?? 0; }); const peak: Record<string, number> = {}, t0 = Date.now(), cdp = process.env.B8_PROFILE ? await h.context!.newCDPSession(page()) : null;
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start'); }
  await go();
  // (each new step of what is seen, by the page's own clock)
  // (`kept`: the galaxy may be one of the looks before, which look 6 knows nothing of)
  await page().evaluate(([ends, kept]) => { const w = window as any, test = new Function('s', 'v', `return ${ends}`), was: Record<string, boolean> = {}; w.__b8done = false; const told = (n: string, on: boolean): void => { if (on && !was[n]) { was[n] = true; w.__b8.mark(n); } }; const step = (): void => { const s = w.__mapmaker.look6State(), v = w.__mapmaker.galaxyVolume()?.drawn; if (s && (was['first picture'] || (s.seen ?? s.pictures) > w.__b8had)) { told('first picture', s.answered || s.seen !== undefined); told('all its shapes', s.done >= 1 && s.answered && /one there/.test(s.waits)); told('made', s.done >= 2); if (test(s, v)) { told('finished', true); w.__b8done = true; return; } } else if (kept) { told('first picture', !!v); if (test(s, v)) { told('finished', true); w.__b8done = true; return; } } requestAnimationFrame(step); }; step(); }, [ends, kept] as const);
  while (Date.now() - t0 < seconds * 1000 && !(await page().evaluate(() => (window as any).__b8done))) { await page().waitForTimeout(500); for (const [k, v] of Object.entries(memory())) peak[k] = Math.max(peak[k] ?? 0, v); }
  for (let i = 0; i < 100 && (await page().evaluate(() => (window as any).__b8.waiting())) > 0; i++) await page().waitForTimeout(100);
  const profile = cdp && (await cdp.send('Profiler.stop')).profile; await cdp?.detach();
  const got = await page().evaluate(() => (window as any).__b8.take()) as Taken, programs = await page().evaluate(() => (window as any).__b8.programs()) as Array<{ id: number; begun: number; link: number; ready: number; asked: number; first: number; used: boolean; sources: string[]; reads: number }>, state = await page().evaluate(() => (window as any).__mapmaker.look6State());
  const names = programs.map((p) => programName(p.sources)); programs.forEach((p, i) => { if (!made.has(names[i])) made.set(names[i], { reads: p.reads, ready: p.ready, first: p.first }); }); const draws = got.draws.map(([k, ms, n, units, most]) => { const [stage, id] = k.split('|'); return { stage, program: /^\d+$/.test(id) ? names[Number(id)] : id, ms, n, units, most }; });
  all[name] = { ...got, draws, state, programs: programs.map((p, i) => ({ ...p, name: names[i], sources: undefined })), memory: peak };
  const drawn = draws.reduce((a, d) => a + d.ms, 0), by = (f: (d: (typeof draws)[0]) => string): [string, number, number][] => { const m = new Map<string, [number, number]>(); for (const d of draws) { const k = f(d), x = m.get(k) ?? [0, 0]; m.set(k, [x[0] + d.ms, x[1] + d.n]); } return [...m].map(([k, [ms, n]]): [string, number, number] => [k, ms, n]).sort((a, b) => b[1] - a[1]); };
  say(`\n== ${name} ==`); say(got.marks.map(([k, t]) => `${k} ${sec(t)} s`).join(' · ')); say(`the card drew ${sec(drawn)} s of ${sec(got.ms)}; its pictures ${got.card.now.toFixed(0)} MB, at most ${got.card.most.toFixed(0)}; processes at most ${JSON.stringify(peak)} MB; the page's own ${got.page_mb.toFixed(0)} MB`);
  main.push(`| ${name} | ${['first picture', 'all its shapes', 'made', 'finished'].map((k) => { const m = got.marks.find((x) => x[0] === k); return m ? sec(m[1]) : '-'; }).join(' | ')} | ${got.long.filter((l) => l[1] > 100).length} | ${Math.max(0, ...got.long.map((l) => l[1]))} | ${got.card.most.toFixed(0)} |`);
  say(`the page stood still over 50 ms ${got.long.length} times, ${sec(got.long.reduce((a, l) => a + l[1], 0))} s in all, the longest: ${[...got.long].sort((a, b) => b[1] - a[1]).slice(0, 12).map((l) => `${l[1]} ms at ${sec(l[0])}`).join(', ')}`);
  say(`frames ${got.frames}; gaps over 100 ms: ${got.gaps.filter((g) => g[1] > 100).length}, the longest ${[...got.gaps].sort((a, b) => b[1] - a[1]).slice(0, 8).map((l) => `${l[1]} at ${sec(l[0])}`).join(', ')}`);
  if (profile) { say('\nthe page without a pause for over 80 ms'); for (const l of busy(profile as Parameters<typeof busy>[0])) say(l); say('\nthe page\'s own work'); for (const l of work(profile as Parameters<typeof busy>[0])) say(l); }
  say('\nstage by stage'); for (const [k, ms, n] of by((d) => d.stage)) if (ms > 5) say(`  ${left(k, 34)} ${pad(sec(ms), 8)} s ${pad(((100 * ms) / drawn).toFixed(1), 6)} % ${pad(n, 7)} drawings`);
  say('\nprogram by program'); for (const [k, ms, n] of by((d) => d.program)) if (ms > 5) say(`  ${left(k, 40)} ${pad(sec(ms), 8)} s ${pad(((100 * ms) / drawn).toFixed(1), 6)} % ${pad(n, 7)} drawings`);
  say('\nthe page itself, waiting for the card or handing it things'); for (const [k, ms, n, most] of [...got.page].sort((a, b) => b[1] - a[1])) if (ms > 2) say(`  ${left(k, 34)} ${pad(sec(ms), 8)} s ${pad(n, 7)} times, the longest ${most.toFixed(0)} ms`);
  const tasks = new Map<string, number[]>(); for (const [t, , ms] of got.tasks) tasks.set(t, [...(tasks.get(t) ?? []), ms]);
  if (tasks.size) { say('\nthe workers (from handing over to the answer)'); for (const [t, l] of [...tasks].sort((a, b) => b[1].reduce((x, y) => x + y) - a[1].reduce((x, y) => x + y))) say(`  ${left(t, 34)} ${pad(sec(l.reduce((a, b) => a + b)), 8)} s in ${l.length}: ${l.slice(0, 14).join(', ')} ms`); say(`  when: ${got.tasks.map((t) => `${t[0].replace('galaxy6', '')} ${sec(t[1])}+${sec(t[2])}`).join('; ')}`); }
  const fresh = programs.map((p, i) => ({ ...p, name: names[i] })).filter((p) => p.begun > 0); if (fresh.length) { say(`\nprograms made meanwhile: ${fresh.length}, begun in ${sec(fresh.reduce((a, p) => a + p.link, 0))} s of the page's, waited for ${sec(fresh.reduce((a, p) => a + p.asked, 0))} s, their first drawing ${sec(fresh.reduce((a, p) => a + p.first, 0))} s`); for (const p of [...fresh].sort((a, b) => b.ready + b.first - a.ready - a.first).slice(0, 14)) say(`  ${left(p.name, 40)} begun at ${pad(sec(p.begun), 6)} s, there after ${pad(p.ready.toFixed(0), 5)} ms, waited for ${pad(p.asked.toFixed(0), 5)} ms, its first drawing ${pad(p.first.toFixed(0), 5)} ms`); }
  say(`\ntimes as the software tells them: ${JSON.stringify(state?.times)}; costs ${JSON.stringify(state?.costs)}`);
  await page().screenshot({ path: join(h.out, `${name.replace(/\W+/g, '-')}.png`) }); save(); return got;
}
const save = (): void => { writeFileSync(join(h.out, `${what}.txt`), log.join('\n')); writeFileSync(join(h.out, `${what}.json`), JSON.stringify(all)); };

/** How smoothly it moves while `go` moves the pointer: the page's frames, the galaxy's new pictures. */
async function moving(name: string, go: (t: number) => Promise<void>, seconds = 4): Promise<void> {
  const pictures = (): Promise<number> => page().evaluate(() => (window as any).__mapmaker.look6State()?.pictures ?? 0);
  await page().evaluate(() => { const b = (window as any).__b8; b.timing(false); b.start(); }); const n0 = await pictures(), t0 = Date.now(); for (let t = 0; t < seconds; t = (Date.now() - t0) / 1000) await go(t);
  const got = await page().evaluate(() => (window as any).__b8.take()) as Taken, s = got.ms / 1000, n = (await pictures()) - n0; all[name] = got; if (!bare) await page().evaluate(() => (window as any).__b8.timing(true));
  smooth.push(`${name}: ${(got.frames / s).toFixed(0)} frames a second, ${(n / s).toFixed(0)} new pictures of the galaxy a second, ${got.gaps.length} times over 50 ms between two frames, at most ${Math.max(0, ...got.gaps.map((g) => g[1]))} ms`);
  say(smooth.at(-1)!); save();
}
const newProject = async (): Promise<void> => { const p = page(); await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Studio'); await p.getByTestId('project-create').click(); await p.getByTestId('map-gallery').waitFor(); };
const galaxyPage = async (): Promise<void> => { const p = page(); await p.getByTestId('new-map-galaxies').check(); await p.getByTestId('new-map-galaxy').focus(); await p.keyboard.press('Space'); };
const MAP_DONE = '!!v && v.done && s.done >= 2', STUDIO_DONE = "s.done >= 2 && s.answered && !s.job && document.querySelector('[data-testid=gs-status]')?.textContent.includes('Finished picture')";
const stages: Record<string, () => Promise<void>> = {
  /** *Make one now* on the New map page, to the finished galaxy. */
  async now() { await newProject(); await galaxyPage(); await watched('make one now', () => page().getByTestId('new-map-create').click(), MAP_DONE); },
  /** *Make one now*, kept on this computer once it is finished and the map at rest; the software opened anew, and the map. */
  async again() {
    const p = page(); await newProject(); await galaxyPage(); await watched('make one now', () => p.getByTestId('new-map-create').click(), MAP_DONE);
    const t0 = Date.now(); await p.evaluate(() => (window as any).__b8.start()); await p.waitForFunction(() => (window as any).__mapmaker.look6State()?.kept, null, { polling: 100, timeout: 300_000 }).catch(() => say('NOT kept'));
    const got = await p.evaluate(() => (window as any).__b8.take()) as Taken; say(`\nlaid away after ${sec(Date.now() - t0)} s; the page stood still over 50 ms ${got.long.length} times, the longest ${Math.max(0, ...got.long.map((l) => l[1]))} ms; asks the card took ${sec(got.draws.reduce((a, d) => a + d[1], 0))} s; workers ${JSON.stringify(got.tasks.slice(0, 5))} of ${got.tasks.length}`); all['laid away'] = got;
    await p.reload(); await p.waitForFunction(() => !!(window as any).__mapmaker); await looks();
    await p.getByTestId('project-Studio').dblclick(); await p.getByTestId('home-continue').waitFor(); await watched('the map opened again', () => p.getByTestId('home-continue').click(), MAP_DONE);
  },
  /** A map of a galaxy of a look before look 6, as kept ones are (B8_LOOK=off): from the click to its sharp picture. (Arguments: for how many seconds at most.) */
  async kept() { await newProject(); await galaxyPage(); await watched('a kept galaxy opened', () => page().getByTestId('new-map-create').click(), '!!v && v.done', Number(args[0] ?? 200), true); },
  /** A galaxy's map in the shot editor, its first shot made there (B8_LOOK=off: one of the looks before, as kept maps have): what the page is held up by. (Arguments: for how many seconds.) */
  async shots() {
    const p = page(); await newProject(); await galaxyPage(); await p.getByTestId('new-map-create').click(); await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(4000); await h.goto('shots');
    await watched('the shot editor', () => p.getByTestId('new-shot').click(), `(window.__b8end ??= performance.now() + ${1000 * Number(args[0] ?? 60)}) < performance.now()`, 900, true);
  },
  /** What else draws a new galaxy, watched for what holds the page up: six variations; a film; the map's poster (their pictures small, `setTinyFinals`, `setTinyFilms`). (Arguments: which of these.) */
  async others() {
    const p = page(), wants = (x: string): boolean => !args.length || args.includes(x), hook = (f: string, v: unknown): Promise<void> => p.evaluate(([f, v]) => { (window as any).__mapmaker[f as string](v); }, [f, v] as const);
    await newProject(); await galaxyPage(); await p.getByTestId('new-map-galaxy-studio').click(); await p.getByTestId('galaxy-studio').waitFor();
    await p.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.textContent?.includes('Finished picture'), null, { polling: 500, timeout: limit * 1000 });
    await hook('setTinyFinals', { samples: 2, smallSamples: 2, map: 1024 }); await hook('setTinyFilms', { width: 480, height: 270, fps: 3 });
    if (wants('variations')) await watched('six variations', () => p.getByTestId('gs-topic-variations').click(), "document.querySelectorAll('[data-testid=gs-variations] canvas[data-ready=\"1\"]').length >= 6", limit, true);
    if (wants('film')) { await p.getByTestId('gs-topic-map').click(); await p.getByTestId('gs-film').click(); await p.getByTestId('gs-film-length').selectOption('5'); await watched('a film', () => p.getByTestId('gs-film-make').click(), '(window.__b8ran ||= __mapmaker.galaxyFilmState().running) && !__mapmaker.galaxyFilmState().running', limit, true); }
    if (wants('poster')) {
      await p.getByTestId('gs-topic-map').click(); await p.getByTestId('gs-finish').click(); await p.getByTestId('map-canvas').waitFor(); await p.waitForFunction(() => (window as any).__mapmaker.galaxyVolume()?.drawn?.done, null, { polling: 500, timeout: limit * 1000 });
      await p.getByTestId('menu-file').click(); await p.getByTestId('command-export').click(); await watched('a poster\'s small picture', () => p.getByTestId('export-export-poster').click(), "document.querySelector('[data-testid=poster-preview]')?.style.opacity === '1'", limit, true);
      await p.getByTestId('poster-by-pixels').check(); await p.getByTestId('poster-width').fill('2400'); await watched('a poster', () => p.getByTestId('poster-export').click(), "!!document.querySelector('[data-testid=poster-result]')", limit, true);
    }
  },
  /** The map's view turned and zoomed, after `now`. */
  async moves() {
    const p = page(), b = (await p.getByTestId('map-canvas').boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2, camera = (): Promise<string> => p.evaluate(() => JSON.stringify((window as any).__mapmaker.store.camera)), was = await camera();
    await p.mouse.move(x, y); await p.mouse.down(); await moving('the map turned', async (t) => { await p.mouse.move(x + 260 * Math.sin(1.4 * t), y + 90 * Math.sin(0.9 * t)); await p.waitForTimeout(8); }); await p.mouse.up(); if (await camera() === was) say('(the view did NOT turn)');
    await moving('the map zoomed', async (t) => { await p.mouse.wheel(0, Math.sin(1.6 * t) > 0 ? -40 : 40); await p.waitForTimeout(12); });
  },
  /** The run for a real card: everything above one after the other in true times, how smoothly it moves, how long its programs take and how many pictures each reads; at the end once more with the card's clock, for the table. */
  async card() {
    const t0 = Date.now(), card = await page().evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return 'no WebGL2'; const i = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)); }), soft = /SwiftShader|Basic Render|llvmpipe/i.test(card);
    say(`drawn by: ${card}`); if (soft && look === 'on') { look = 'lean'; say('(no graphics card here: the galaxies are whole, their pictures small; what counts here is how long the programs take to be made, and how many pictures each reads)'); }
    limit = 300; bare = true; await fresh(); await stages.now(); await stages.moves(); await fresh(); await stages.studio(); await fresh(); await stages.again(); bare = false; await fresh(); await stages.now();
    const most = Math.max(...[...made.values()].map((m) => m.reads)); say(`\n== the main numbers (seconds; drawn by ${card}) ==`); for (const l of ['| | first picture | all its shapes | made | finished | times over 0.1 s | the longest (ms) | card (MB) |', '|---|---|---|---|---|---|---|---|', ...main]) say(l); for (const l of smooth) say(l);
    say(`\n${made.size} programs; each reads ${most} pictures at most; the longest in the making:`); for (const [n, m] of [...made].sort((a, b) => b[1].ready + b[1].first - a[1].ready - a[1].first).slice(0, 12)) say(`  ${left(n, 40)} there after ${pad(m.ready.toFixed(0), 6)} ms, its first drawing ${pad(m.first.toFixed(0), 5)} ms, ${m.reads} pictures`);
    say(`\nin all ${((Date.now() - t0) / 60_000).toFixed(1)} minutes`); if (most > 16) throw new Error(`a program reads ${most} pictures: Direct3D gives sixteen`);
    const late = main.filter((l) => l.split('|')[5]?.trim() === '-'); if (late.length) throw new Error(`not finished within ${limit} seconds: ${late.map((l) => l.split('|')[1].trim()).join(', ')}`);
  },
  /** The studio opened; a start chosen; a slider let go; a dial of the light alone; used for a new map. (Arguments: which of these.) */
  async studio() {
    const p = page(), wants = (x: string): boolean => !args.length || args.includes(x); await newProject(); await galaxyPage();
    const opens = async (): Promise<void> => { await p.getByTestId('new-map-galaxy-studio').click(); await p.getByTestId('galaxy-studio').waitFor(); await p.getByTestId('gs-topic-arms').click(); };
    if (wants('open')) await watched('the studio opened', opens, STUDIO_DONE); else { await opens(); await p.waitForTimeout(6000); }
    if (wants('start')) await watched('a start chosen', async () => { await p.getByTestId('gs-topic-start').click(); await p.getByTestId('gs-start-m51').click(); await p.mouse.move(700, 1110); }, STUDIO_DONE);
    if (wants('dial')) { await p.getByTestId('gs-topic-arms').click(); const c = p.getByTestId('gs-control-winding'), v = Number(await c.inputValue()); await watched('a slider let go', () => c.fill(String(v + 3)), STUDIO_DONE); }
    if (wants('light')) { await p.getByTestId('gs-topic-middle').click().catch(() => undefined); const c = p.getByTestId('gs-control-middle'); await watched('a dial of light', () => c.fill('800'), STUDIO_DONE); }
    if (wants('drag')) { await p.getByTestId('gs-topic-arms').click(); const b = (await p.getByTestId('gs-control-winding').boundingBox())!, y = b.y + b.height / 2, x = (t: number): number => b.x + b.width * (0.5 + 0.35 * Math.sin(1.6 * t)); await p.mouse.move(x(0), y); await p.mouse.down(); await moving('a slider dragged', async (t) => { await p.mouse.move(x(t), y); await p.waitForTimeout(8); }); await p.mouse.up(); await p.waitForTimeout(1000); }
    if (wants('use')) { await p.getByTestId('gs-topic-map').click(); await watched('used for a new map', () => p.getByTestId('gs-finish').click(), MAP_DONE); }
  },
};
try { await open(); for (const w of what.split(',')) await stages[w](); await h.finish(); } catch (e) { await h.page?.screenshot({ path: join(h.out, 'FAILED.png') }).catch(() => undefined); await h.finish(e); }
