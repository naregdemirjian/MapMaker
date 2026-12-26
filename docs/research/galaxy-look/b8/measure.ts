// (D3030) What a galaxy costs in the app, from the click to the finished picture: program by program, stage by stage, the
// card's drawing and the page's and the workers' part apart, memory too. After a build:
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b8/measure.ts <what> [arguments]      (what: `stages` below)
// What it finds goes to e2e/output/b8-<port>: a table (.txt), the plain numbers (.json), pictures.
// B8_LOOK=tiny: small galaxies (to try it out); lean: small pictures of whole galaxies, so that the processor's own way through one is seen, as beside a fast card; B8_BARE=1: without the card's clock and the probe's own cost (true times);
// B8_PROFILE=1: what the page was busy with whenever it stood still.
import { chromium, type Page } from 'playwright';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from '../../../../e2e/harness.ts';
import { programName } from './names.ts';

const [what = 'now', ...args] = process.argv.slice(2), port = Number(process.env.B8_PORT ?? 4581), look = process.env.B8_LOOK ?? 'on', bare = !!process.env.B8_BARE, h = new Harness(`b8-${port}`, port);
const size = /^(\d+)x(\d+)$/.exec(process.env.MAPMAKER_E2E_VIEWPORT ?? '1916x1118')!, viewport = { width: Number(size[1]), height: Number(size[2]) }, page = (): Page => h.page;
const log: string[] = [], say = (s: string): void => { log.push(s); console.log(s); };

/** The software in a browser of its own, the probe before it. */
async function open(): Promise<void> {
  await h.startServer();
  h.browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...(bare ? [] : ['--enable-privileged-webgl-extension', '--enable-webgl-developer-extensions']), ...(process.env.B8_ARGS ?? '').split(' ').filter(Boolean)] });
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
const pad = (s: string | number, n: number): string => String(s).padStart(n), left = (s: string, n: number): string => s.slice(0, n).padEnd(n), sec = (ms: number): string => (ms / 1000).toFixed(ms < 9950 ? 2 : 1);

/** (B8_PROFILE=1) What the page was busy with whenever it had no pause for over 80 ms: how long, and the functions that took most of it, each with the way to it. */
function busy(p: { nodes: Array<{ id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] }>; samples: number[]; timeDeltas: number[] }): string[] {
  const node = new Map(p.nodes.map((n) => [n.id, n])), over = new Map<number, number>(); for (const n of p.nodes) for (const c of n.children ?? []) over.set(c, n.id);
  const name = (id: number): string => { const f = node.get(id)!.callFrame; return `${f.functionName || `line ${f.lineNumber}`}`; }, way = (id: number): string => { const l: string[] = []; for (let n: number | undefined = id; n !== undefined && l.length < 40; n = over.get(n)) l.push(name(n)); return l.filter((x) => x !== '(root)').slice(0, 7).join(' < '); };
  const runs: { at: number; ms: number; by: Map<number, number> }[] = []; let t = 0, run: (typeof runs)[0] | null = null, pause = 0;
  p.samples.forEach((id, i) => { const d = (p.timeDeltas[i + 1] ?? 0) / 1000, idle = /^\((idle|program)\)$/.test(name(id)); if (idle) { pause += d; if (pause > 3) { if (run && run.ms > 80) runs.push(run); run = null; } } else { if (!run) run = { at: t, ms: 0, by: new Map() }; else if (pause) run.ms += pause; pause = 0; run.ms += d; run.by.set(id, (run.by.get(id) ?? 0) + d); } t += d; }); if (run && (run as (typeof runs)[0]).ms > 80) runs.push(run);
  return runs.sort((a, b) => b.ms - a.ms).slice(0, 24).map((r) => `  ${r.ms.toFixed(0)} ms at ${(r.at / 1000).toFixed(2)} s\n${[...r.by].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, ms]) => `      ${ms.toFixed(0)} ms  ${way(id)}`).join('\n')}`);
}
/** (B8_PROFILE=1) The page's own work in all, function by function: what stays on every computer, however fast its card. */
function work(p: Parameters<typeof busy>[0]): string[] {
  const names = new Map(p.nodes.map((n) => [n.id, n.callFrame.functionName || `line ${n.callFrame.lineNumber}`])), by = new Map<string, number>(); let all = 0;
  p.samples.forEach((id, i) => { const n = names.get(id)!, ms = (p.timeDeltas[i + 1] ?? 0) / 1000; if (/^\((idle|program|root)\)$/.test(n)) return; by.set(n, (by.get(n) ?? 0) + ms); all += ms; });
  return [`  in all ${sec(all)} s`, ...[...by].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([n, ms]) => `  ${left(n, 34)} ${pad(ms.toFixed(0), 7)} ms`)];
}
/** One thing done and watched until its galaxy is finished: `go` does it, `ends` tells when (asked in the page). Its table. */
async function watched(name: string, go: () => Promise<void>, ends: string, seconds = 900, kept = false): Promise<Taken> {
  await page().evaluate(() => { const w = window as any; w.__b8.start(); w.__b8had = w.__mapmaker.look6State()?.pictures ?? 0; }); const peak: Record<string, number> = {}, t0 = Date.now(), cdp = process.env.B8_PROFILE ? await h.context!.newCDPSession(page()) : null;
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start'); }
  await go();
  // (each new step of what is seen, by the page's own clock)
  // (`kept`: the galaxy may be one of the looks before, which look 6 knows nothing of)
  await page().evaluate(([ends, kept]) => { const w = window as any, test = new Function('s', 'v', `return ${ends}`), was: Record<string, boolean> = {}; w.__b8done = false; const told = (n: string, on: boolean): void => { if (on && !was[n]) { was[n] = true; w.__b8.mark(n); } }; const step = (): void => { const s = w.__mapmaker.look6State(), v = w.__mapmaker.galaxyVolume()?.drawn; if (s && (was['first picture'] || s.pictures > w.__b8had)) { told('first picture', s.answered); told('all its shapes', s.done >= 1 && s.answered && /one there/.test(s.waits)); told('made', s.done >= 2); if (test(s, v)) { told('finished', true); w.__b8done = true; return; } } else if (kept && test(s, v)) { w.__b8done = true; return; } requestAnimationFrame(step); }; step(); }, [ends, kept] as const);
  while (Date.now() - t0 < seconds * 1000 && !(await page().evaluate(() => (window as any).__b8done))) { await page().waitForTimeout(500); for (const [k, v] of Object.entries(memory())) peak[k] = Math.max(peak[k] ?? 0, v); }
  for (let i = 0; i < 100 && (await page().evaluate(() => (window as any).__b8.waiting())) > 0; i++) await page().waitForTimeout(100);
  const profile = cdp && (await cdp.send('Profiler.stop')).profile; await cdp?.detach();
  const got = await page().evaluate(() => (window as any).__b8.take()) as Taken, programs = await page().evaluate(() => (window as any).__b8.programs()) as Array<{ id: number; begun: number; link: number; ready: number; asked: number; first: number; used: boolean; sources: string[] }>, state = await page().evaluate(() => (window as any).__mapmaker.look6State());
  const names = programs.map((p) => programName(p.sources)), draws = got.draws.map(([k, ms, n, units, most]) => { const [stage, id] = k.split('|'); return { stage, program: /^\d+$/.test(id) ? names[Number(id)] : id, ms, n, units, most }; });
  all[name] = { ...got, draws, state, programs: programs.map((p, i) => ({ ...p, name: names[i], sources: undefined })), memory: peak };
  const drawn = draws.reduce((a, d) => a + d.ms, 0), by = (f: (d: (typeof draws)[0]) => string): [string, number, number][] => { const m = new Map<string, [number, number]>(); for (const d of draws) { const k = f(d), x = m.get(k) ?? [0, 0]; m.set(k, [x[0] + d.ms, x[1] + d.n]); } return [...m].map(([k, [ms, n]]): [string, number, number] => [k, ms, n]).sort((a, b) => b[1] - a[1]); };
  say(`\n== ${name} ==`); say(got.marks.map(([k, t]) => `${k} ${sec(t)} s`).join(' · ')); say(`the card drew ${sec(drawn)} s of ${sec(got.ms)}; its pictures ${got.card.now.toFixed(0)} MB, at most ${got.card.most.toFixed(0)}; processes at most ${JSON.stringify(peak)} MB; the page's own ${got.page_mb.toFixed(0)} MB`);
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
  /** A galaxy's map in the shot editor, its first shot made there (B8_LOOK=off: one of the looks before, as kept maps have): what the page is held up by. (Arguments: for how many seconds.) */
  async shots() {
    const p = page(); await newProject(); await galaxyPage(); await p.getByTestId('new-map-create').click(); await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(4000); await h.goto('shots');
    await watched('the shot editor', () => p.getByTestId('new-shot').click(), `(window.__b8end ??= performance.now() + ${1000 * Number(args[0] ?? 60)}) < performance.now()`, 900, true);
  },
  /** The studio opened; a start chosen; a slider let go; a dial of the light alone; used for a new map. (Arguments: which of these.) */
  async studio() {
    const p = page(), wants = (x: string): boolean => !args.length || args.includes(x); await newProject(); await galaxyPage();
    const opens = async (): Promise<void> => { await p.getByTestId('new-map-galaxy-studio').click(); await p.getByTestId('galaxy-studio').waitFor(); await p.getByTestId('gs-topic-arms').click(); };
    if (wants('open')) await watched('the studio opened', opens, STUDIO_DONE); else { await opens(); await p.waitForTimeout(6000); }
    if (wants('start')) await watched('a start chosen', async () => { await p.getByTestId('gs-topic-start').click(); await p.getByTestId('gs-start-m51').click(); await p.mouse.move(700, 1110); }, STUDIO_DONE);
    if (wants('dial')) { await p.getByTestId('gs-topic-arms').click(); const c = p.getByTestId('gs-control-winding'), v = Number(await c.inputValue()); await watched('a slider let go', () => c.fill(String(v + 3)), STUDIO_DONE); }
    if (wants('light')) { await p.getByTestId('gs-topic-middle').click().catch(() => undefined); const c = p.getByTestId('gs-control-middle'); await watched('a dial of light', () => c.fill('800'), STUDIO_DONE); }
    if (wants('use')) { await p.getByTestId('gs-topic-map').click(); await watched('used for a new map', () => p.getByTestId('gs-finish').click(), MAP_DONE); }
  },
};
try { await open(); await stages[what](); await h.finish(); } catch (e) { await h.page?.screenshot({ path: join(h.out, 'FAILED.png') }).catch(() => undefined); await h.finish(e); }
