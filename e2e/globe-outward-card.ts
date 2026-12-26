// The real Earth as a planet of a solar system of one's own, the sky of the place where that system stands, and the way out along
// the user's own links (D1185 to D1187), in the desktop app as a user has it: the maps made by the app's own commands, the Globe
// opened from the View menu, names in the list pressed. The sky is made while it is looked at, by the workers; what the card then
// holds of it is counted, and so is what the pictures show, each with a least and a most. Part of the Windows check (globe-direct3d.e2e.ts).
import type { Page } from 'playwright';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

/** A star and the real Earth, on a star map of one's own, which stands in an arm of a galaxy of one's own (made in the page). */
const MAKE = `
import { createSpaceMap, createWorld } from './src/domain/commands.ts';
import { addOwnBody } from './src/domain/own-system.ts';
import { linkMap } from './src/domain/links.ts';
import { spaceScene } from './src/space/scene.ts';
import { galaxyCached } from './src/space/galaxy.ts';
import { armPoint } from './src/space/legacy/galaxy-v1.ts';
import { spaceSettingsOf } from './src/world-model/world-settings.ts';
import { instant } from './src/core-time/index.ts';
import { fromGalactic } from './src/globe3d/outward.ts';
export { fromGalactic };
export function make(s) {
  const run = (f) => s.execute((w) => f(w)), of = (id) => spaceSettingsOf(s.world.get('map_space', id));
  const map = run((w) => createSpaceMap(w, 'Where it stands', 'solar', undefined, undefined, true));
  run((w) => addOwnBody(w, map, { kind: 'star', name: 'Sunna', star: 'G' }));
  const earth = run((w) => addOwnBody(w, map, { kind: 'planet', name: 'Terra', orbit: { au: 1, start: 100 }, radiusKm: 6371, color: '#4f86c6' })).id;
  const world = run((w) => createWorld(w, 'Terra', 6371.0088, 'natural-earth')); run((w) => linkMap(w, { spaceId: world, on: map, link: { kind: 'body', body: earth, name: 'Terra' } }));
  const near = run((w) => createSpaceMap(w, 'Its neighbours', 'invented', { seed: 3, count: 300, radiusLy: 50, shape: 'sphere' }));
  const far = run((w) => createSpaceMap(w, 'Its galaxy', 'galaxy', undefined, { seed: 7, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, kind: 'invented' }));
  const stars = spaceScene(of(near), instant(0, 0)).cat.stars, home = [...stars].sort((a, b) => Math.hypot(a.x, a.y, a.z) - Math.hypot(b.x, b.y, b.z))[0];
  run((w) => linkMap(w, { spaceId: map, on: near, link: { kind: 'star', body: home.id, name: home.name } }));
  const g = galaxyCached(of(far).galaxy), line = g.model.arms.flatMap((arm) => Array.from({ length: 400 }, (_, i) => armPoint(arm, arm.from + ((arm.to - arm.from) * i) / 399)));
  const off = (x) => Math.min(...line.map((p) => Math.hypot(p[0] - x.x, p[1] - x.y))), r = (x) => Math.hypot(x.x, x.y);
  const at = g.cat.stars.filter((x) => x.minor && r(x) > 21000 && r(x) < 30000).sort((a, b) => off(a) - off(b))[0];
  run((w) => linkMap(w, { spaceId: near, on: far, link: { kind: 'system', body: at.id, name: at.name } }));
  return { map, earth, from: [at.x, at.y, at.z] };
}`;

interface Traced { name: string; ph: string; ts: number; dur?: number; pid: number; tid: number; id?: string; cat?: string; args?: any }
/** What the browser was at in the longest waits of a flight, by its own trace: each process's threads that worked in them, and at what (`waits`: from and to, in ms since the mark `begin`). */
function atWhat(events: Traced[], waits: Array<[number, number]>): string[] {
  const mark = events.filter((e) => e.name === 'begin' && e.cat?.includes('blink.user_timing')).at(-1); if (!mark) return ['the trace has no beginning'];
  const names = new Map(events.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}:${e.tid}`, String(e.args?.name)])), all = events.filter((e) => e.ph === 'X' && (e.dur ?? 0) > 0);
  // (The page's own functions, by the samples of its thread.)
  const fn = new Map<string, { name: string; up?: string }>(), samples: Array<[number, string]> = [];
  for (const p of events.filter((e) => e.pid === mark.pid && e.tid === mark.tid && e.name === 'Profile')) {
    let at = p.args.data.startTime as number;
    for (const { args } of events.filter((e) => e.pid === mark.pid && e.name === 'ProfileChunk' && e.id === p.id).sort((x, y) => x.ts - y.ts)) {
      for (const n of args.data.cpuProfile?.nodes ?? []) fn.set(`${p.id}:${n.id}`, { name: n.callFrame.functionName, up: n.parent === undefined ? undefined : `${p.id}:${n.parent}` });
      (args.data.cpuProfile?.samples ?? []).forEach((id: number, i: number) => { at += args.data.timeDeltas[i]; samples.push([at, `${p.id}:${id}`]); });
    }
  }
  samples.sort((x, y) => x[0] - y[0]);
  return waits.flatMap(([a, b]) => {
    const from = mark.ts + a * 1000, to = mark.ts + b * 1000, inside = (e: Traced) => Math.max(0, Math.min(to, e.ts + e.dur!) - Math.max(from, e.ts)) / 1000, by = new Map<string, Map<string, { ms: number; n: number }>>();
    for (const e of all) { const ms = inside(e); if (ms <= 0) continue; const k = `${e.pid}:${e.tid}`, l = by.get(k) ?? new Map(), x = l.get(e.name) ?? { ms: 0, n: 0 }; x.ms += ms; x.n++; l.set(e.name, x); by.set(k, l); }
    const own = new Map<string, number>();
    samples.forEach(([t, id], i) => { if (t < from || t > to) return; const dt = ((samples[i + 1]?.[0] ?? t) - t) / 1000, seen = new Set<string>(); for (let n: string | undefined = id; n; n = fn.get(n)?.up) { const f = fn.get(n)?.name || '(no name)'; if (!seen.has(f)) { seen.add(f); own.set(f, (own.get(f) ?? 0) + dt); } } });
    const most = (l: Iterable<[string, number]>, n: number) => [...l].filter(([, ms]) => ms >= 15).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, ms]) => `${k} ${ms.toFixed(0)}`).join(', ');
    return [`a wait of ${(b - a).toFixed(0)} ms, ${(a / 1000).toFixed(1)} s after the start; the page's functions: ${most(own, 24)}`, ...[...by].map(([k, l]) => ({ who: names.get(k) ?? k, l })).map(({ who, l }) => ({ who, said: most([...l].map(([n, x]) => [`${n}${x.n > 1 ? ` (${x.n})` : ''}`, x.ms] as [string, number]), 14) })).filter((x) => x.said).map((x) => `   ${x.who}: ${x.said}`)];
  });
}

/** `traced`: the browser writes down what it does while it flies, and the log says what the longest waits were spent on (the flights take longer so). */
export async function outwardOnCard(page: Page, out: string, log: (...a: unknown[]) => void, fail: (why: string) => void, traced = false): Promise<void> {
  // (D1229) How long the page's own thread was held at a time, over a second, from here on: [when it was free again (s of the page's clock), for how long (s)].
  await page.evaluate(() => { const W = window as any; W.__held ??= []; if (!W.__heldBy) { let last = performance.now(); W.__heldBy = setInterval(() => { const now = performance.now(); if (now - last > 1100) W.__held.push([now / 1000, (now - last) / 1000]); last = now; }, 100); } });
  const kit = await build({ stdin: { contents: MAKE, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'iife', globalName: '__outward', platform: 'browser', target: 'es2022', write: false, define: { __APP_VERSION__: '"check"' } });
  await page.addScriptTag({ content: kit.outputFiles[0].text });
  const opened = Date.now(), marks: string[] = [], mark = (what: string) => { marks.push(`${what} ${((Date.now() - opened) / 1000).toFixed(1)}`); };
  const pageThen = await page.evaluate(() => performance.now() / 1000);
  const w = await page.evaluate(() => { const s = (window as any).__mapmaker.store, r = (window as any).__outward.make(s); s.openMap(r.map); return r as { map: string; earth: number; from: number[] }; });
  mark('its maps are made');
  await page.waitForTimeout(500);
  if (!(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await page.getByTestId('view-globe').click(); }
  mark('its Globe is asked for');
  // (D1229) What keeps the globe from being at rest, in a word ('': nothing): a slow machine is told from a fault by it.
  await page.evaluate(() => {
    (window as any).__waits = (id: number): string => {
      const v = (window as any).__globe; if (!v || v.at !== id || v.flying) return 'the globe';
      const R = v.renderer, coming = (l: Iterable<any>, on: (x: any) => boolean) => [...l].some((x) => on(x) && x.came < 1);
      if (v.earthWaits()) return 'the Earth\'s pictures';
      if (!v.isSeen() || coming(v.bags.values(), (b) => !!b.invented) || coming(v.faces.values(), (f) => f.layer >= 0)) return 'the worlds\' pictures';
      if (R.sky?.whole && R.sky.share < 1) return 'the sky of its place';
      if (v.ringsWait() || R.ballsWait()) return 'its programs';
      return v.settled() && v.cloudsShown() !== 'making' ? '' : R.meterPending ? 'the eye\'s meter' : 'the eye';
    };
  });
  /** Until it is at rest; told back: what was waited for, over a second, the longest first. */
  const rest = () => page.evaluate(async (id) => {
    const why = (window as any).__waits as (id: number) => string, took = new Map<string, number>(), from = performance.now(); let was = from;
    for (let w = why(id); w; w = why(id)) {
      await new Promise((r) => setTimeout(r, 300));
      const now = performance.now(); took.set(w, (took.get(w) ?? 0) + now - was); was = now;
      if (now - from > 300000) throw new Error(`the globe does not come to rest: ${w}`);
    }
    return [...took].filter(([, ms]) => ms > 1000).sort((x, y) => y[1] - x[1]).map(([w, ms]) => `${w} ${(ms / 1000).toFixed(0)} s`).join(', ');
  }, w.earth);
  const waited = [await rest()];
  mark('it is at rest');
  const tell = () => { const l = waited.filter(Boolean).join('; '); waited.length = 0; return l ? ` (waited for ${l})` : ''; };
  const drawn = () => page.evaluate(() => String((window as any).__globe.renderer.drawnBy));
  // (A drawing not prepared yet is stood in for by another: waited for.)
  await page.waitForFunction(() => /^cities/.test(String((window as any).__globe.renderer.drawnBy)), undefined, { timeout: 240000, polling: 300 }).catch(() => undefined);
  mark('its own drawing is there');
  waited.push(await rest());
  const held = await page.evaluate((from) => ((window as any).__held as Array<[number, number]>).filter(([at]) => at > from).map(([at, s]) => `${s.toFixed(1)} s until ${(at - from).toFixed(1)}`), pageThen);
  log(`the real Earth in a solar system of one's own, in seconds: ${marks.join(', ')}; the page's own thread held ${held.join(', ') || 'nowhere over a second'}`);
  log(`the real Earth in a solar system of one's own: its Globe open after ${((Date.now() - opened) / 1000).toFixed(1)} s, drawn by ${await drawn()}${tell()}`);
  if (!/^cities/.test(await drawn())) fail('the real Earth in a system of one\'s own is not drawn by its own programs');
  /** What stands on the globe, its far maps and names with it; counted: lit, blue, warm (a city's light), and how bright in all (0 to 1). */
  const picture = async (name: string) => {
    const r = await page.evaluate(async () => {
      const v = (window as any).__globe, c = new OffscreenCanvas(v.canvas.width, v.canvas.height), x = c.getContext('2d')!, from = performance.now();
      // (A view at rest draws nothing, and its canvas is then empty to whoever reads it: made to draw once more, each drawing is caught, and the last is the sharp one.)
      const R = v.renderer, was = R.render, panel = document.querySelector('[data-testid=globe-panel]') as HTMLElement, waits = new Map<string, number>(); let last = 0, drawings = 0, longest = 0;
      R.render = (...a: unknown[]) => { const t = performance.now(); was.apply(R, a); x.drawImage(v.canvas, 0, 0); last = performance.now(); drawings++; longest = Math.max(longest, last - t); };
      v.set({}); v.invalidate();
      for (const end = performance.now() + 60000; performance.now() < end;) {
        const t = performance.now(); await new Promise((r) => setTimeout(r, 200));
        if (last && performance.now() - last > 1200 && panel.dataset.kind === 'sharp' && v.settled()) break;
        const w = (window as any).__waits(v.at) || (panel.dataset.kind === 'sharp' ? 'nothing' : 'the sharp picture'); waits.set(w, (waits.get(w) ?? 0) + performance.now() - t);
      }
      R.render = was;
      // (A view that is long in coming to rest says why.)
      const took = performance.now() - from, late = took < 8000 ? '' : `at rest after ${(took / 1000).toFixed(0)} s: ${drawings} drawings, the longest ${longest.toFixed(0)} ms; waited for ${[...waits].filter(([, ms]) => ms > 500).sort((a, b) => b[1] - a[1]).map(([w, ms]) => `${w} ${(ms / 1000).toFixed(1)} s`).join(', ')}`;
      const layer = document.querySelector('[data-testid=globe-space]') as HTMLCanvasElement | null; if (layer && layer.style.display !== 'none' && layer.width) x.drawImage(layer, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height).data; let lit = 0, blue = 0, warm = 0, sum = 0;
      for (let i = 0; i < d.length; i += 4) { const s = d[i] + d[i + 1] + d[i + 2]; sum += s; if (s > 90) lit++; if (d[i + 2] > 60 && d[i + 2] > d[i] * 1.3) blue++; if (d[i] > 60 && d[i] > d[i + 2] * 1.25) warm++; }
      const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
      const n = d.length / 4; return { png: btoa(s), lit: lit / n, blue: blue / n, warm: warm / n, all: sum / n / 765, late };
    });
    writeFileSync(join(out, `${name}.png`), Buffer.from(r.png, 'base64'));
    if (r.late) log(`${name}: ${r.late}`);
    return r;
  };
  const share = (x: number) => `${(100 * x).toFixed(1)}%`, within = (what: string, x: number, least: number, most: number, say = share) => { if (!(x >= least && x <= most)) fail(`${what}: ${say(x)}, and should be ${say(least)} to ${say(most)}`); };
  /** The camera set over a place so many degrees from where the star stands overhead, looking straight down. */
  const over = (off: number, lat: number, km: number) => page.evaluate(([off, lat, km]) => {
    const v = (window as any).__globe, s = v.sys, t = v.settings.time, st = s.stand(t, s.at), p = s.sys.space.places(t).get(s.sys.space.stars[0].id) as number[], d = [0, 1, 2].map((i) => p[i] - st.at[i]), f = st.own as number[];
    const o = [0, 3, 6].map((k) => f[k] * d[0] + f[k + 1] * d[1] + f[k + 2] * d[2]), la = (lat * Math.PI) / 180, lo = Math.atan2(o[1], o[0]) + (off * Math.PI) / 180, n = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
    v.goTo({ pos: n.map((x) => x * (6371 + km)), fwd: n.map((x) => -x), up: [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)], fov: 40 }, true);
    return (((lo * 180) / Math.PI + 540) % 360) - 180;
  }, [off, lat, km] as const);
  // (The clock at a moment when the star stands over the Atlantic, so that the night's middle is over Asia: the same Earth in every run.)
  let lon = 0;
  for (let h = 0; h < 48; h++) {
    await page.evaluate((t) => (window as any).__globe.set({ time: t }), Date.UTC(2026, 11, 24) + h * 1800000);
    lon = await over(0, 15, 14000); if (Math.abs(lon + 95) < 5) break;
  }
  await page.waitForTimeout(500); waited.push(await rest());
  const day = await picture('own-earth-day');
  await over(180, 30, 9000); await page.waitForTimeout(500); waited.push(await rest()); await page.waitForTimeout(1500);
  const night = await picture('own-earth-night');
  log(`the real Earth in it: by day ${share(day.lit)} lit, ${share(day.blue)} blue (its star over ${lon.toFixed(0)} degrees east); its night side ${share(night.lit)} lit, ${share(night.warm)} by its cities; drawn by ${await drawn()}${tell()}`);
  within('the Earth\'s day in a system of one\'s own, lit', day.lit, 0.1, 0.9); within('its seas and air, blue', day.blue, 0.03, 0.8); within('its cities by night', night.warm, 0.002, 0.2);

  // The sky of its place: looked for, not kept yet, made by the workers while the globe is looked at.
  const sky = () => page.evaluate(() => { const u = (window as any).__globeSky?.(), v = (window as any).__globe; return u ? { stage: u.stage as string, workers: u.workers as number, took: u.took as { ready: number; made: number; work: number; kept: number; bytes: number }, share: v.skyShare as number, counts: v.renderer.sky?.counts as { stars: number; near: number; bytes: number } } : null; });
  await page.waitForFunction(() => { const u = (window as any).__globeSky?.(); return !u || u.stage === 'there' || u.stage === 'failed'; }, undefined, { timeout: 420000, polling: 500 });
  await page.waitForFunction(() => (window as any).__globe.skyShare === 1, undefined, { timeout: 30000, polling: 200 }).catch(() => undefined);
  const s = await sky();
  if (!s || s.stage !== 'there') { fail(`the sky of the place is not made (${s?.stage ?? 'none asked for'})`); return; }
  log(`the sky of its place: made in ${(s.took.made / 1000).toFixed(1)} s (${(s.took.work / 1000).toFixed(0)} s of work in all, on ${await page.evaluate(() => navigator.hardwareConcurrency)} processors), kept in ${(s.took.bytes / 1e6).toFixed(1)} MB; on the card ${s.counts.stars} stars, ${s.counts.near} neighbours, ${(s.counts.bytes / 1e6).toFixed(0)} MB; ${share(s.share ?? 0)} of it shown`);
  const plain = (x: number) => x.toFixed(0);
  within('the stars of the place\'s sky', s.counts.stars, 300000, 720000, plain); within('its neighbours', s.counts.near, 50, 300, plain); within('what it takes on the card, in MB', s.counts.bytes / 1e6, 30, 90, plain); within('how much of it shows', s.share ?? 0, 0.999, 1);
  /** The sky alone, the camera turned to a place on the galaxy's own axes (degrees along its plane from its middle's way, and over it). */
  const toward = (l: number, b: number, own: boolean) => page.evaluate(([l, b, own]) => {
    const W = window as any, v = W.__globe, R = v.renderer, r = Math.PI / 180, dir = W.__outward.fromGalactic([Math.cos(b * r) * Math.cos(l * r), Math.cos(b * r) * Math.sin(l * r), Math.sin(b * r)]) as number[];
    if (own) { W.__sky = R.sky; R.sky = null; } else if (W.__sky) { R.sky = W.__sky; W.__sky = null; }
    const cam = (fwd: number[], up: number[]) => v.sys.cam({ ...v.view, fwd, up }, v.settings.time).fwd as number[], dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], unit = (p: number[]) => { const k = Math.hypot(p[0], p[1], p[2]); return p.map((x) => x / k); };
    const d = unit([cam([1, 0, 0], [0, 0, 1]), cam([0, 1, 0], [0, 0, 1]), cam([0, 0, 1], [1, 0, 0])].map((m) => dot(m, dir))), up = unit([0, 0, 1].map((x, i) => x - d[2] * d[i]));
    v.goTo({ pos: d.map((x) => x * 60000), fwd: d, up, fov: 80 }, true);
  }, [l, b, own] as const);
  const middle = (Math.atan2(-w.from[1], -w.from[0]) * 180) / Math.PI;
  await toward(middle, 0, false); await page.waitForTimeout(500); waited.push(await rest()); await page.waitForTimeout(1500);
  const band = await picture('place-sky');
  await toward(middle, 0, true); await page.waitForTimeout(500); waited.push(await rest()); await page.waitForTimeout(1500);
  const before = await picture('place-sky-own');
  await toward(middle, 0, false); await page.waitForTimeout(500);
  log(`looked at towards its galaxy's middle: ${share(band.lit)} lit, ${share(band.all)} as bright as white in all; the app's own sky there ${share(before.lit)} and ${share(before.all)}${tell()}`);
  within('the galaxy from within, lit', band.lit, 0.05, 0.6); within('how bright it is in all', band.all, 0.02, 0.3);

  // (What the globe makes in quiet moments, as it has it for a user who looks about for a while: the maps further out drawn once unseen, the galaxy's picture painted.)
  const looked = Date.now();
  await page.waitForFunction(() => (window as any).__globeQuiet?.() === 'done', undefined, { timeout: 240000, polling: 500 }).catch(() => fail('what is made in quiet moments does not come to its end'));
  log(`what is made in quiet moments is there ${((Date.now() - looked) / 1000).toFixed(1)} s later`);
  // Out along the links, and home: as it runs, for the times; then each map as it stands.
  if (!(await page.getByTestId('globe-worlds-list').count())) await page.getByTestId('globe-open-worlds').click();
  const programs = () => page.evaluate(() => ((window as any).__globe.renderer.programs() as Array<{ name: string }>).map((p) => p.name));
  const fly = async (id: string, what: string) => {
    const before = new Set(await programs());
    await page.evaluate(() => {
      const v = (window as any).__globe, R = v.renderer, gl = R.gl as WebGL2RenderingContext, W = window as any, T = (W.__way = { set: 0, there: 0, drawn: [] as Array<{ t: number; by: string; done: number; way: number; fine: number; maps: string; mark: WebGLSync | null }> }), was = R.render;
      // (Each picture with when it was handed to the card, and when the card had done it.)
      R.render = (...a: unknown[]) => {
        was.apply(R, a); if (!v.flying) return;
        const f = v.sys.flight, mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
        T.drawn.push({ t: performance.now(), by: String(R.drawnBy), done: 0, way: f ? f.t / f.f.seconds : 1, fine: v.scale, maps: (v.farCamera().shares ?? []).map((x: number) => x.toFixed(2)).join('/'), mark });
      };
      const look = setInterval(() => { for (const d of T.drawn) if (d.mark && gl.getSyncParameter(d.mark, gl.SYNC_STATUS) === gl.SIGNALED) { d.done = performance.now(); gl.deleteSync(d.mark); d.mark = null; } if (T.there && !T.drawn.some((d) => d.mark)) clearInterval(look); }, 4);
      const tick = () => { if (!T.set && v.flying) T.set = performance.now(); if (T.set && !v.flying) { T.there = performance.now(); R.render = was; return; } requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    const cdp = traced ? await page.context().newCDPSession(page) : null;
    if (cdp) {
      await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { recordMode: 'recordAsMuchAsPossible', excludedCategories: ['*'], includedCategories: ['toplevel', 'devtools.timeline', 'gpu', 'gpu.angle', 'viz', 'skia', 'skia.gpu', 'skia.shaders', 'disabled-by-default-skia.gpu', 'disabled-by-default-skia.shaders', 'gpu.dawn', 'disabled-by-default-gpu.dawn', 'gpu.graphite.dawn', 'v8', 'disabled-by-default-v8.cpu_profiler', 'blink.user_timing'] } });
      await page.evaluate(() => { performance.mark('begin'); (window as any).__way.begin = performance.now(); });
    }
    await page.getByTestId(id).click();
    await page.waitForFunction(() => (window as any).__way.there > 0, undefined, { timeout: 240000, polling: 200 });
    await page.waitForFunction(() => !(window as any).__way.drawn.some((d: any) => d.mark), undefined, { timeout: 20000, polling: 100 }).catch(() => undefined);
    const t = await page.evaluate(() => { const T = (window as any).__way; return { set: T.set as number, there: T.there as number, drawn: T.drawn.map((d: any) => ({ ...d, mark: null })) as Array<{ t: number; by: string; done: number; way: number; fine: number; maps: string }> }; });
    const gaps = t.drawn.map((x, i) => ({ ms: x.t - (i ? t.drawn[i - 1].t : t.set), at: (x.t - t.set) / 1000, by: x.by })).sort((a, b) => a.ms - b.ms), mid = gaps[gaps.length >> 1]?.ms ?? 0, last = gaps[gaps.length - 1], asked = (await programs()).filter((n) => !before.has(n));
    log(`${what}: there after ${((t.there - t.set) / 1000).toFixed(1)} s, ${gaps.length} pictures of the globe on the way, one every ${mid.toFixed(0)} ms, the longest wait ${last?.ms.toFixed(0)} ms (${last?.at.toFixed(1)} s on the way, drawn by ${last?.by}); drawn by ${[...new Set(t.drawn.map((d) => d.by))].join(', ')}; asked of the card on the way: ${asked.join(', ') || 'nothing'}`);
    const took = t.drawn.map((d) => (d.done ? d.done - d.t : NaN)).filter(Number.isFinite).sort((a, b) => a - b), k = t.drawn.findIndex((d) => (d.t - t.set) / 1000 === last?.at);
    log(`${what}: the card was done with a picture ${took[took.length >> 1]?.toFixed(0)} ms after it had it, at the longest ${took[took.length - 1]?.toFixed(0)}; round the longest wait: ${t.drawn.map((d, i) => `${((d.t - t.set) / 1000).toFixed(2)} s +${(d.done - d.t).toFixed(0)} (${d.way.toFixed(2)} of the way, fineness ${d.fine.toFixed(2)}, maps ${d.maps}, ${d.by})`).slice(Math.max(0, k - 4), k + 3).join('; ')}`);
    if (cdp) {
      const over = new Promise<{ stream?: string }>((r) => cdp.once('Tracing.tracingComplete', r as never)); await cdp.send('Tracing.end'); const { stream } = await over; let text = '';
      for (;;) { const r = await cdp.send('IO.read', { handle: stream!, size: 4 << 20 }); text += r.base64Encoded ? Buffer.from(r.data, 'base64').toString() : r.data; if (r.eof) break; }
      await cdp.send('IO.close', { handle: stream! }); await cdp.detach();
      const begin = await page.evaluate(() => (window as any).__way.begin as number), waits = t.drawn.map((x, i) => [(i ? t.drawn[i - 1].t : t.set) - begin, x.t - begin] as [number, number]).sort((x, y) => y[1] - y[0] - (x[1] - x[0])).slice(0, 4);
      for (const line of atWhat(JSON.parse(text).traceEvents, waits)) log(`${what}: ${line}`);
    }
    if (asked.length) fail(`${what}: a drawing was first asked of the card on the way`);
    if (last && last.ms > 500 + 3 * mid) fail(`${what}: the picture stood still on the way`);
    await page.waitForTimeout(2500);
  };
  const level = () => page.evaluate(() => (window as any).__globe.levelAt() as number | null);
  await fly('globe-fly-out-1', 'out to the star map');
  const stars = await picture('out-star-map'), a = await level();
  await fly('globe-fly-out-2', 'on to the galaxy');
  const galaxy = await picture('out-galaxy'), b = await level();
  await fly(`globe-fly-${w.earth}`, 'and home to the planet');
  await rest();
  const home = await picture('out-and-home');
  log(`out along the links: the star map ${share(stars.lit)} lit (level ${a}), the galaxy ${share(galaxy.lit)} lit (level ${b}), home again ${share(home.lit)} lit and ${share(home.blue)} blue`);
  if (a === null || b === null || a === b) fail('the way out does not come to the two maps');
  within('the star map in the picture, lit', stars.lit, 0.002, 0.4); within('the galaxy in the picture, lit', galaxy.lit, 0.02, 0.7); within('the planet again, lit', home.lit, 0.02, 0.95);
}
