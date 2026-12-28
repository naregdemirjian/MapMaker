// (D3031) The galaxy moved with the mouse in the app itself: how many pictures of it a second, how late each comes after the hand, how long after letting go it is sharp;
// and pictures of the map taken in the middle of a drag, each beside the finished one of the very same camera. After a build:
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/page.ts <folder> [above,low,side,close,moved,wheel,studio,shots,before]
// B9_ANGLE=metal (a Mac), d3d11 (Windows): in a window of its own, drawn that way. B9_LOOK=tiny: a small galaxy (to try the tool); B9_QUICK=-8: a moving view's frames whole though there is no card, at that pace;
// B9_LOG=30: what the making does, half second by half second, so many seconds long; B9_MAP=1916x1118: how large the map is to be; B9_DPR=2: with so many pixels to a point; B9_KEEP=0: no pictures; 40: only of that frame of each usual turn; B9_TRACE=1: what the browser itself was busy with in one more turn of each view (trace.ts); B9_ARGS: more for the browser's command line; B9_COPY=1: the galaxy's canvas copied for the map, not handed over. Then: python3 docs/research/galaxy-look/b9/moving.py <folder>
import { chromium, type Page } from 'playwright';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from '../../../../e2e/harness.ts';
import { TRACED, traced } from './trace.ts';

const [into = 'e2e/output/b9-page', which = 'above,low,side,close,moved,wheel,studio,shots'] = process.argv.slice(2), angle = process.env.B9_ANGLE ?? '', port = Number(process.env.B9_PORT ?? 4593), h = new Harness(`b9-${port}`, port), t0 = Date.now();
const [W, H] = (process.env.B9_MAP ?? '1916x1118').split('x').map(Number), dpr = Number(process.env.B9_DPR ?? 1), look = process.env.B9_LOOK ?? 'on', quick = process.env.B9_QUICK === undefined ? null : Number(process.env.B9_QUICK), keeps = (process.env.B9_KEEP ?? '40,90').split(',').map(Number).filter((n) => n > 0), few = !!process.env.B9_KEEP, wants = which.split(',');
mkdirSync(into, { recursive: true });
const lines: string[] = [], say = (s: string): void => { const l = `${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s  ${s}`; lines.push(l); console.log(l); writeFileSync(join(into, 'page.txt'), lines.join('\n')); };
const page = (): Page => h.page;

/** What is watched in the page: its frames, the steps of the pointer, its long tasks; pictures of a canvas in some frames, with the camera they show. */
const WATCH = `window.__b9 = (() => {
  let on = null, n = 0; const cam = () => structuredClone(__mapmaker.store.camera), copy = (c) => { const k = new OffscreenCanvas(c.width, c.height); k.getContext('2d').drawImage(c, 0, 0); return k; }, kept = [];
  const step = (e) => { if (on) on.steps.push([performance.now(), e.timeStamp]); }; addEventListener('pointermove', step, true); addEventListener('wheel', step, { capture: true, passive: true });
  try { new PerformanceObserver((l) => { if (on) for (const e of l.getEntries()) { on.long.push(Math.round(e.duration)); on.longs.push([e.startTime - on.t0, e.duration]); } }).observe({ type: 'longtask' }); } catch { /* not told here */ }
  // (a canvas given another size is made anew, and the page waits for the card's process as it is)
  { const d = Object.getOwnPropertyDescriptor(OffscreenCanvas.prototype, 'width'); Object.defineProperty(OffscreenCanvas.prototype, 'width', { ...d, set(v) { if (on && v !== d.get.call(this)) { on.sized.push(v); on.sizes.push([performance.now() - on.t0, v]); } d.set.call(this, v); } }); }
  const frame = (t) => { if (on) { n++; on.frames.push(t); if (on.keep.includes(n)) { const c = document.querySelector(on.of); kept.push({ name: on.name, n, cam: cam(), canvas: copy(c) }); } } requestAnimationFrame(frame); }; requestAnimationFrame(frame);
  return {
    start(name, of, keep) { n = 0; on = { name, of, keep, t0: performance.now(), frames: [], steps: [], long: [], longs: [], sized: [], sizes: [], had: __mapmaker.look6State()?.pictures ?? 0 }; },
    stop() { const o = on, s = __mapmaker.look6State(), end = performance.now(); on = null; return { ms: end - o.t0, frames: o.frames, steps: o.steps, long: o.long, sized: o.sized, t0: o.t0, longs: o.longs, sizes: o.sizes, pictures: (s?.pictures ?? 0) - o.had, live: s?.live ? { ...s.live, times: s.live.times.filter((x) => x[0] >= o.t0) } : null }; },
    kept: () => kept.map(({ name, n, cam }) => ({ name, n, cam })),
    async bytes(i, of) { const c = i < 0 ? copy(document.querySelector(of)) : kept[i].canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = ''; const out = new Uint8Array(c.width * c.height * 3); for (let k = 0, q = 0; k < d.length; k += 4) { out[q++] = d[k]; out[q++] = d[k + 1]; out[q++] = d[k + 2]; } for (let k = 0; k < out.length; k += 32768) s += String.fromCharCode(...out.subarray(k, k + 32768)); return { w: c.width, h: c.height, rgb: btoa(s) }; },
    forget() { kept.length = 0; },
    // (the slices of the work at rest since then: what they were held to cost, how long they took; the last one: held to cost, took, of which the page may have had, seen under way)
    since(t) { const l = (__mapmaker.look6State()?.slices ?? []).filter((x) => x.t >= t), sum = (k) => l.reduce((a, x) => a + (x[k] ?? 0), 0), one = l[l.length - 1]; return l.length + ' slices held to cost ' + sum('est').toFixed(0) + ' took ' + sum('ms').toFixed(0) + (one ? ', the last ' + one.what + ' ' + one.units + ': ' + [one.est, one.ms, one.page, one.seen].map((x) => (x === undefined ? '-' : x.toFixed(1))).join(' ') : ''); },
  };
})();`;
type Got = { ms: number; frames: number[]; steps: [number, number][]; long: number[]; sized: number[]; t0: number; longs: [number, number][]; sizes: [number, number][]; pictures: number; live: { pace: number; ratio: number; page: number; known: number; barred: boolean; judged?: number[]; times: [number, number, number, number][] } | null };
const mid = (l: number[], q = 0.5): number => (l.length ? [...l].sort((a, b) => a - b)[Math.min(Math.floor(q * l.length), l.length - 1)] : NaN);
/** The table's line of one movement. */
function tell(name: string, g: Got): void {
  const s = g.ms / 1000, gaps = g.frames.slice(1).map((t, i) => t - g.frames[i]), l = g.live?.times ?? [], between = l.slice(1).map((x, i) => x[0] - l[i][0]);
  // (how late: from the pointer's last step before a picture was given to the card till the card had it done)
  const late = l.map(([at, done]) => { let e: number | null = null; for (const x of g.steps) if (x[0] <= at) e = x[1]; else break; return e === null ? NaN : done - e; }).filter((x) => x === x);
  say(`${name}: ${g.live?.barred ? `HELD TOO SLOW FOR WHOLE FRAMES (judged by ${g.live.judged?.join(' ')} ms); ` : ''}the page ${(g.frames.length / s).toFixed(0)} frames a second (at most ${Math.max(...gaps).toFixed(0)} ms between two); the galaxy ${(g.pictures / s).toFixed(0)} pictures a second${l.length > 2 ? `, ${mid(between).toFixed(1)} ms from one to the next, one in ten over ${mid(between, 0.9).toFixed(1)}, at most ${Math.max(...between).toFixed(0)}; the card took ${mid(l.map((x) => x[2])).toFixed(1)} ms over one (one in ten over ${mid(l.map((x) => x[2]), 0.9).toFixed(1)}); there ${mid(late).toFixed(1)} ms after the hand (one in ten over ${mid(late, 0.9).toFixed(1)}); paces ${[...new Set(l.map((x) => x[3]))].sort((a, b) => a - b).map((k) => `${k} (${Math.round((100 * l.filter((x) => x[3] === k).length) / l.length)} %)`).join(' ')}; the galaxy's part ${g.live!.ratio.toFixed(2)} times as long as counted, the page's ${g.live!.page.toFixed(1)} ms` : ''}; the page stood still over 50 ms ${g.long.length} times${g.long.length ? `, at most ${Math.max(...g.long)}` : ''}; a canvas made anew ${g.sized.length} times${g.sized.length ? ` (${g.sized.slice(0, 12).join(' ')})` : ''}`);
  // (frame by frame: ms after the movement began, what the card took @ the pace; when the page stood still, for how long; when the canvas was given which width)
  appendFileSync(join(into, 'frames.txt'), `${name}\n frames ${l.map((x) => `${(x[0] - g.t0).toFixed(0)}:${x[2].toFixed(0)}@${x[3]}`).join(' ')}\n still ${g.longs.map((x) => `${x[0].toFixed(0)}:${x[1].toFixed(0)}`).join(' ')}\n sizes ${g.sizes.map((x) => `${x[0].toFixed(0)}:${x[1]}`).join(' ')}\n`);
}
const rested = async (seconds = 240): Promise<void> => { await page().waitForFunction(() => { const v = (window as any).__mapmaker.galaxyVolume()?.drawn; return !!v && v.done; }, null, { polling: 50, timeout: seconds * 1000 }); };
/** B9_PROFILE=1: what the page does while it moves, and where it stood still: which of its own functions, or of the browser's, had the time (slower by it; for causes, not for the table). */
let cdp: any = null; const profiling = async (): Promise<void> => { if (!process.env.B9_PROFILE) return; cdp ??= await page().context().newCDPSession(page()); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); };
const profiled = async (name: string, g: Got): Promise<void> => {
  if (!process.env.B9_PROFILE) return; const { profile } = await cdp.send('Profiler.stop'), at = new Map<number, any>(profile.nodes.map((n: any) => [n.id, n])), up = new Map<number, number>(); for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id);
  const named = (n: any): string => `${n.callFrame.functionName || '-'}${n.callFrame.url ? `:${n.callFrame.lineNumber + 1}:${n.callFrame.columnNumber}` : ''}`, stack = (id: number): string => { const l: string[] = []; for (let k: number | undefined = id; k !== undefined && l.length < 5; k = up.get(k)) l.push(named(at.get(k))); return l.join(' < '); };
  const all = new Map<string, number>(), runs: Array<{ ms: number; by: Map<string, number> }> = []; let run: { ms: number; by: Map<string, number> } | null = null;
  profile.samples.forEach((id: number, i: number) => { const ms = (profile.timeDeltas[i + 1] ?? 0) / 1000, what = named(at.get(id)); if (/^\((idle|program|root)\)/.test(what) && !/program/.test(what)) { if (run && run.ms > 40) runs.push(run); run = null; return; } all.set(stack(id), (all.get(stack(id)) ?? 0) + ms); run ??= { ms: 0, by: new Map() }; run.ms += ms; run.by.set(stack(id), (run.by.get(stack(id)) ?? 0) + ms); }); if (run && (run as any).ms > 40) runs.push(run);
  const top = (m: Map<string, number>, n: number): string => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `    ${v.toFixed(1)} ${k}`).join('\n');
  appendFileSync(join(into, 'profile.txt'), `${name}, ${(g.ms / 1000).toFixed(1)} s: in all\n${top(all, 24)}\n${runs.sort((a, b) => b.ms - a.ms).slice(0, 5).map((r) => `  ${r.ms.toFixed(0)} ms at a stretch\n${top(r.by, 6)}`).join('\n')}\n`);
};
/** The pointer goes along `way` (pixels from the middle, by seconds) as a mouse tells of it, 125 times a second, for so long: a hand does not wait for the page to have taken in the step before. */
async function drag(name: string, at: { x: number; y: number }, way: (t: number) => [number, number], seconds: number, keep: number[], of: string, shift = false): Promise<Got> {
  const p = page(), xy = (t: number): [number, number] => { const [a, b] = way(t); return [at.x + a, at.y + b]; };
  await p.mouse.move(...xy(0)); if (shift) await p.keyboard.down('Shift'); await p.mouse.down(); await profiling(); await p.evaluate(([n, of, k]) => (window as any).__b9.start(n, of, k), [name, of, keep] as const); const t = Date.now();
  const on = new Set<Promise<unknown>>(), step = (s: number): void => { const m = p.mouse.move(...xy(s)).catch(() => undefined).finally(() => { on.delete(m); }); on.add(m); };
  for (let s = 0, n = 0; s < seconds; s = (Date.now() - t) / 1000) { if (on.size < 40) step(s); await new Promise((r) => setTimeout(r, Math.max(8 * ++n - (Date.now() - t), 1))); }
  await Promise.all(on);
  const got = await p.evaluate(() => (window as any).__b9.stop()) as Got; await p.mouse.up(); if (shift) await p.keyboard.up('Shift'); await profiled(name, got); return got;
}
/** How long after the last step the picture at rest is there (all its stars and rays; and passed in wholly); where that takes long, what was being worked on, each half second, and what a thousand units of each kind were held to cost. */
const sharp = async (most = 20, name = ''): Promise<string> => { const [says, rest] = await rests(most); if (name) appendFileSync(join(into, 'rest.txt'), `${name}: ${says.split('\n')[0]}\n${rest}\n`); return says; };
const rests = (most: number): Promise<[string, string]> => page().evaluate((most) => new Promise<[string, string]>((then) => {
  const t = performance.now(), m = (window as any).__mapmaker, n = m.look6State().pictures, log: string[] = []; let first = 0, told = 0; const large: number[] = [];
  const look = (): void => {
    const s = m.look6State(), v = m.galaxyVolume()?.drawn, ms = performance.now() - t; if (!first && v?.samples > 0) first = ms; for (const [i, k] of [1, 4].entries()) if (!large[i] && (s.live?.stills ?? 0) >= k) large[i] = ms;
    if (ms > told) { told += 500; log.push(`${(ms / 1000).toFixed(1)} ${s.job || '-'} | ${(window as any).__b9.since(performance.now() - 500)} | ${JSON.stringify(s.costs ?? {}).replace(/["{}]/g, '')}`); }
    if (v?.done || ms > 1000 * most) then([`${large.length ? `as large as at rest after ${large[0].toFixed(0)} ms, four such frames after ${(large[1] ?? NaN).toFixed(0)}; ` : ''}all its stars and rays ${first.toFixed(0)} ms after the last step, all done ${ms.toFixed(0)}; ${s.pictures - n} pictures${ms > 4000 ? `\n           ${log.slice(0, 40).join('\n           ')}` : ''}`,
      // (ms after the last step: a moving view's frame given to the card, done, of that the card's; a slice of the work at rest: when it was done, what it was, of how much, held to cost, took, of which the page may have had, seen under way)
      [...(s.live?.times ?? []).filter((x: number[]) => x[1] >= t).map((x: number[]) => [x[0] - t, `   ${(x[0] - t).toFixed(0)} a frame, done ${(x[1] - t).toFixed(0)}, took ${x[2].toFixed(1)}`]), ...(s.slices ?? []).filter((x: any) => x.t >= t).map((x: any) => [x.t - t, `   ${(x.t - t).toFixed(0)} ${x.what} ${x.units}: ${[x.est, x.ms, x.page, x.seen].map((y) => (Number.isFinite(y) ? y.toFixed(1) : '-')).join(' ')}`])].sort((a: any, b: any) => a[0] - b[0]).map((x: any) => x[1]).join('\n')]); else requestAnimationFrame(look);
  }; look();
}), most);
const camera = (c: Record<string, number>): Promise<void> => page().evaluate((c) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, ...c }); }, c);

try {
  await h.startServer(); h.browser = await chromium.launch({ channel: 'chrome', headless: !angle, args: [...(angle ? [`--use-angle=${angle}`, '--ignore-gpu-blocklist'] : []), ...(process.env.B9_ARGS?.split(' ') ?? [])] });
  let size = { width: W, height: H }; h.context = await h.browser.newContext({ viewport: size, deviceScaleFactor: dpr }); await h.context.addInitScript({ content: `${process.env.B9_COPY ? 'delete OffscreenCanvas.prototype.transferToImageBitmap;' : ''}${WATCH}` }); h.page = h.watch(await h.context.newPage()); const p = page(); p.setDefaultTimeout(300_000);
  await p.goto(h.baseUrl); await p.waitForFunction(() => !!(window as any).__mapmaker); await p.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v === 'on' ? true : v, q ?? undefined), [look, quick] as const);
  await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Studio'); await p.getByTestId('project-create').click(); await p.getByTestId('map-gallery').waitFor();
  await p.getByTestId('new-map-galaxies').check(); await p.getByTestId('new-map-galaxy').focus(); await p.keyboard.press('Space'); await p.getByTestId('new-map-create').click(); await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(1500);
  const b0 = (await p.getByTestId('map-canvas').boundingBox())!; size = { width: Math.round(2 * W - b0.width), height: Math.round(2 * H - b0.height) }; await p.setViewportSize(size); await p.waitForTimeout(500);
  const box = (await p.getByTestId('map-canvas').boundingBox())!, middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }; say(`the map ${box.width.toFixed(0)} x ${box.height.toFixed(0)} points, ${dpr} pixels to a point; drawn by ${await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2')!, i = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)); })}`);
  // (a movement while the galaxy is still being made)
  await p.waitForFunction(() => (window as any).__mapmaker.look6State()?.pictures > 0, null, { polling: 50 }); say('its first picture is there'); await p.waitForTimeout(1000);
  const turns = (v: number, up = 0) => (t: number): [number, number] => [Math.min(0.42 * box.width, 0.9 * v) * Math.sin((v * t) / Math.min(0.42 * box.width, 0.9 * v)), up * Math.sin(2 * t)];
  if (!wants.includes('before')) tell('turned while it is made', await drag('making', middle, turns(400), 2, [], 'canvas'));
  if (process.env.B9_LOG) say(`while it is made: ${await sharp(Number(process.env.B9_LOG))}`);
  await rested(600); say(`the galaxy is made: ${JSON.stringify(await p.evaluate(() => (window as any).__mapmaker.look6State()?.times))}`); await p.waitForTimeout(1500);
  const canvas = '[data-testid=map-canvas]', views: Record<string, Record<string, number>> = { above: { lat: 50, zoom: 0 }, low: { lat: 14, zoom: 0.3 }, side: { lat: 4, zoom: 0.3 }, close: { lat: 50, zoom: 2.4 }, moved: { lat: 50, zoom: 1 } };
  /** (of the shot editor and of the studio: the frames as they were) */
  const look1 = async (of: string): Promise<void> => {
    const list = await p.evaluate(() => (window as any).__b9.kept()) as { name: string; n: number }[];
    for (const [i, k] of list.entries()) { const g = await p.evaluate(([j, of]) => (window as any).__b9.bytes(j, of), [i, of] as const) as { w: number; h: number; rgb: string }; writeFileSync(join(into, `look-${k.name}-${k.n}-${g.w}x${g.h}.rgb`), Buffer.from(g.rgb, 'base64')); }
    await p.evaluate(() => (window as any).__b9.forget());
  };
  const save = async (): Promise<void> => {
    const list = await p.evaluate(() => (window as any).__b9.kept()) as { name: string; n: number; cam: Record<string, number> }[];
    for (const [i, k] of list.entries()) {
      const put = async (what: string, j: number): Promise<void> => { const g = await p.evaluate(([j, of]) => (window as any).__b9.bytes(j, of), [j, canvas] as const) as { w: number; h: number; rgb: string }; writeFileSync(join(into, `app-${k.name}-${k.n}-${what}.rgb`), Buffer.from(g.rgb, 'base64')); writeFileSync(join(into, `app-${k.name}-${k.n}.json`), JSON.stringify({ W: g.w, H: g.h, cam: k.cam })); };
      await put('seen', i); await camera(k.cam); await p.waitForTimeout(300); await rested(); await p.waitForTimeout(300); await put('true', -1);
    }
    await p.evaluate(() => (window as any).__b9.forget());
  };
  for (const name of wants.filter((x) => views[x])) {
    await camera(views[name]); await p.waitForTimeout(300); await rested(); await p.waitForTimeout(700);
    const shift = name === 'moved'; tell(shift ? 'moved sideways' : `${name}, a usual turn`, await drag(name, middle, turns(400, name === 'above' || shift ? 40 : 0), 2.5, keeps, canvas, shift)); say(`${name}: ${await sharp(20, `${name}, a usual turn`)}`);
    if (process.env.B9_TRACE) { await h.browser.startTracing(p, { categories: TRACED }); const g = await drag(`${name}-traced`, middle, turns(400), 1.2, [], canvas), json = (await h.browser.stopTracing()).toString(); tell(`${name}, a usual turn, watched`, g); say(`what the browser was busy with, in ms a frame of the page:\n           ${traced(json, Math.max(g.frames.length, 1)).join('\n           ')}`); if (process.env.B9_TRACE !== '1') writeFileSync(join(into, `${name}-trace.json`), json); await sharp(); }
    tell(`${name}, the fastest`, await drag(`${name}-fast`, middle, turns(1500), 1.5, few ? [] : [30], canvas, shift)); say(`${name}: ${await sharp(20, `${name}, the fastest`)}`); await save();
  }
  if (wants.includes('wheel')) {
    await camera({ lat: 50, zoom: 0 }); await p.waitForTimeout(300); await rested(); await p.waitForTimeout(500); await p.mouse.move(middle.x, middle.y); await p.evaluate(([of, k]) => (window as any).__b9.start('wheel', of, k), [canvas, few ? [] : [50]] as const);
    const t = Date.now(); for (let s = 0; s < 3; s = (Date.now() - t) / 1000) { await p.mouse.wheel(0, s < 1.5 ? -14 : 14); await p.waitForTimeout(12); } tell('zoomed in and out', await p.evaluate(() => (window as any).__b9.stop()) as Got); say(`wheel: ${await sharp()}`); await save();
  }
  if (wants.includes('before')) {
    // (the way before this step, as fast as it could be: small pictures in slices, the last one laid as a sheet meanwhile)
    await p.evaluate((v) => (window as any).__mapmaker.setLook6(v === 'on' ? true : v, 3), look); await camera({ lat: 50, zoom: 0 }); await p.waitForTimeout(300); await rested(); tell('the way before, above, a usual turn', await drag('old', middle, turns(400, 40), 2.5, [], canvas)); say(`the way before: ${await sharp()}`);
    await p.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v === 'on' ? true : v, q ?? undefined), [look, quick] as const);
  }
  if (wants.includes('shots')) {
    await h.goto('shots'); await p.getByTestId('new-shot').click(); await p.waitForTimeout(1500); await rested(); await p.waitForTimeout(500); const c = p.locator('canvas:visible').first(), b = (await c.boundingBox())!;
    tell('the shot editor, a usual turn', await drag('shots', { x: b.x + b.width / 2, y: b.y + b.height / 2 }, turns(400), 2.5, keeps.slice(0, 1), 'canvas')); say(`shots: ${await sharp()}`); await look1('canvas'); await p.screenshot({ path: join(into, 'shots.png') }); await h.goto('map'); await p.waitForTimeout(500);
  }
  if (wants.includes('studio')) {
    await p.getByTestId('menu-map').click().catch(() => undefined); await p.keyboard.press('Escape');
    await p.getByTestId('open-gallery').click({ timeout: 5000 }).catch(() => undefined); if (!(await p.getByTestId('map-gallery').isVisible().catch(() => false))) { await p.reload(); await p.waitForFunction(() => !!(window as any).__mapmaker); await p.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v === 'on' ? true : v, q ?? undefined), [look, quick] as const); await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Another'); await p.getByTestId('project-create').click(); await p.getByTestId('map-gallery').waitFor(); }
    await p.getByTestId('new-map-galaxies').check(); await p.getByTestId('new-map-galaxy').focus(); await p.keyboard.press('Space'); await p.getByTestId('new-map-galaxy-studio').click(); await p.getByTestId('galaxy-studio').waitFor();
    const done = (): Promise<unknown> => p.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-done') === '1', null, { polling: 100, timeout: 600_000 }); await p.waitForTimeout(3000); const c = (await p.getByTestId('gs-canvas').boundingBox())!, at = { x: c.x + c.width / 2, y: c.y + c.height / 2 };
    tell('the studio, a usual turn while the galaxy is made', await drag('studio-making', at, turns(400), 2, [], canvas)); await done(); await p.waitForTimeout(1500); say(`the studio's picture ${c.width.toFixed(0)} x ${c.height.toFixed(0)} points`);
    tell('the studio, a usual turn', await drag('studio', at, turns(400), 2.5, keeps.slice(0, 1), '[data-testid=gs-canvas]')); await look1('[data-testid=gs-canvas]'); await done(); await p.screenshot({ path: join(into, 'studio.png') });
  }
  say(`what its work costs here: ${JSON.stringify(await p.evaluate(() => (window as any).__mapmaker.look6State()?.costs))}`); await h.finish();
} catch (e) { say(`failed: ${(e as Error).message}`); await h.page?.screenshot({ path: join(into, 'FAILED.png') }).catch(() => undefined); await h.finish(e); }
