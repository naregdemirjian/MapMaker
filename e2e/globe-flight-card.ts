// One flight between two worlds of a solar system of one's own, in the desktop app as a user has it (D1169, D1170): the system made by
// the app's own commands, its Globe opened from the View menu, a name in the list pressed. Once as it runs, for the times: from the
// press to the arrival, the longest wait for a picture on the way, and whether the card had to prepare a drawing meanwhile that had
// not been asked for before. Then back, the page's clock moved on by hand, for pictures of it; and the whole system from outside.
// Part of the Windows check (globe-direct3d.e2e.ts).
import type { Page } from 'playwright';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

/** A star, two planets with quick maps and a moon without one (made in the page). */
const MAKE = `
import { createPlanet, createSpaceMap } from './src/domain/commands.ts';
import { addOwnBody } from './src/domain/own-system.ts';
import { linkMap } from './src/domain/links.ts';
import { planetParamsOf } from './src/terrain/planet.ts';
import { AU_KM } from './src/space/solar.ts';
export function make(s) {
  const run = (f) => s.execute((w) => f(w)), map = run((w) => createSpaceMap(w, 'Flown through', 'solar', undefined, undefined, true)), body = (b) => run((w) => addOwnBody(w, map, b)).id;
  const quick = (id, name, km, preset, seed) => { const m = run((w) => createPlanet(w, name, km, planetParamsOf({ preset, seed }))); run((w) => linkMap(w, { spaceId: m, on: map, link: { kind: 'body', body: id, name } })); };
  body({ kind: 'star', name: 'Star', star: 'G' });
  const a = body({ kind: 'planet', name: 'Blue', orbit: { au: 1, start: 100 }, radiusKm: 6371, color: '#4f86c6' }); quick(a, 'Blue', 6371, 'earthlike', 7);
  body({ kind: 'moon', name: 'Grey', around: a, orbit: { au: 260000 / AU_KM, start: 60, tilt: 4 }, radiusKm: 1100, color: '#b9b2a6' });
  const b = body({ kind: 'planet', name: 'Brown', orbit: { au: 1.55, start: 168, tilt: 1.5, e: 0.05 }, radiusKm: 5200, color: '#c98a4b' }); quick(b, 'Brown', 5200, 'desert', 11);
  return { map, a, b };
}`;

export async function flightOnCard(page: Page, out: string, log: (...a: unknown[]) => void, fail: (why: string) => void): Promise<{ map: string; a: number; b: number }> {
  const kit = await build({ stdin: { contents: MAKE, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'iife', globalName: '__flight', platform: 'browser', target: 'es2022', write: false, define: { __APP_VERSION__: '"check"' } });
  await page.addScriptTag({ content: kit.outputFiles[0].text });
  // (Its clouds in a picture 2,048 dots across, as elsewhere in the check: the card is the processor.)
  await page.evaluate(() => localStorage.setItem('mapmaker.globe.cloudWidth', '2048'));
  const w = await page.evaluate(() => { const s = (window as any).__mapmaker.store, r = (window as any).__flight.make(s); s.openMap(r.map); return r as { map: string; a: number; b: number }; });
  if (!(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await page.getByTestId('view-globe').click(); }
  const opened = Date.now(), G = 'window.__globe';
  /** The globe at rest at a body, all of it there: its pictures, its clouds, the eye. */
  const rest = (id: number) => page.waitForFunction((id) => { const v = (window as any).__globe; return v?.at === id && !v.flying && !!v.inventedShown() && v.isSeen() && v.settled() && v.cloudsShown() !== 'making'; }, id, { timeout: 300000, polling: 300 });
  await rest(w.a);
  log(`a solar system of one's own: its Globe open at its first planet, all of it there, after ${((Date.now() - opened) / 1000).toFixed(1)} s`);
  const programs = () => page.evaluate(() => ((window as any).__globe.renderer.programs() as Array<{ name: string }>).map((p) => p.name));
  // (The drawings of a place still to come are asked for one after the other: the flight starts once none is left.)
  await page.waitForFunction(() => ((window as any).__globe.renderer.programs() as Array<{ done: boolean | null }>).every((p) => p.done !== false), undefined, { timeout: 300000, polling: 300 });
  if (!(await page.getByTestId('globe-worlds-list').count())) await page.getByTestId('globe-open-worlds').click();
  const before = new Set(await programs());
  await page.evaluate(() => {
    // (Every picture on the way: when it was drawn, by which kind's programs.)
    const v = (window as any).__globe, R = v.renderer, W = window as any, T = (W.__way = { set: 0, there: 0, drawn: [] as Array<{ t: number; by: string }> }), was = R.render.bind(R);
    R.render = (...a: unknown[]) => { was(...a); if (v.flying) T.drawn.push({ t: performance.now(), by: String(R.drawnBy) }); };
    const tick = () => { if (!T.set && v.flying) T.set = performance.now(); if (T.set && !v.flying) { T.there = performance.now(); R.render = was; return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await page.getByTestId(`globe-fly-${w.b}`).click();
  await page.waitForFunction(() => (window as any).__way.there > 0, undefined, { timeout: 240000, polling: 200 });
  const way = await page.evaluate(() => (window as any).__way as { set: number; there: number; drawn: Array<{ t: number; by: string }> });
  const gaps = way.drawn.map((d, i) => ({ ms: d.t - (i ? way.drawn[i - 1].t : way.set), by: d.by, at: (d.t - way.set) / 1000 })).sort((x, y) => x.ms - y.ms), middle = gaps[gaps.length >> 1]?.ms ?? 0, last = gaps[gaps.length - 1];
  const new_ = (await programs()).filter((n) => !before.has(n));
  log(`a flight between two worlds: there ${((way.there - way.set) / 1000).toFixed(1)} s after it set out, ${way.drawn.length} pictures on the way, one every ${middle.toFixed(0)} ms (the card is the processor), the longest wait for one ${last?.ms.toFixed(0)} ms (${last?.at.toFixed(1)} s on the way, drawn by ${last?.by}); drawn by ${[...new Set(way.drawn.map((d) => d.by))].join(', ')}; asked of the card on the way: ${new_.join(', ') || 'nothing new'}`);
  if (new_.length) fail('a drawing was first asked of the card on the way of a flight');
  if (last && last.ms > 500 + 3 * middle) fail('the picture stood still on the way of a flight');
  await rest(w.b);
  // Back, picture by picture.
  const picture = async (name: string, atRest = false) => {
    const r = await page.evaluate(async (atRest) => {
      const v = (window as any).__globe, c = new OffscreenCanvas(v.canvas.width, v.canvas.height), x = c.getContext('2d')!;
      // (A view at rest draws nothing, and its canvas is empty to whoever reads it: it is made to draw once more, sharp.)
      const T = (window as any).__clock; if (atRest) { v.set({}); T.step(0); v.invalidate(); T.step(600); } else T.step(0);
      x.drawImage(v.canvas, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data; let lit = 0, mid = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { const on = d[i] + d[i + 1] + d[i + 2] > 90 ? 1 : 0, px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width); lit += on; if (Math.abs(px - c.width / 2) < 0.1 * c.width && Math.abs(py - c.height / 2) < 0.1 * c.height) { mid += on; n++; } }
      const layer = document.querySelector('[data-testid=globe-worlds]') as HTMLCanvasElement | null; if (layer && layer.style.display !== 'none' && layer.width) x.drawImage(layer, 0, 0, c.width, c.height);
      const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
      return { png: btoa(s), lit: lit / (c.width * c.height), mid: mid / n, names: layer?.dataset.names ?? '' };
    }, atRest);
    writeFileSync(join(out, `${name}.png`), Buffer.from(r.png, 'base64'));
    return r;
  };
  await page.evaluate(() => {
    const W = window as any, raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window), now = performance.now.bind(performance), q = new Map<number, FrameRequestCallback>(); let on = false, t = 0, n = 1e9;
    window.requestAnimationFrame = (f) => { if (!on) return raf(f); q.set(++n, f); return n; };
    window.cancelAnimationFrame = (i) => { if (!q.delete(i)) caf(i); };
    performance.now = () => (on ? t : now());
    const run = (go: (f: FrameRequestCallback) => void) => { const l = [...q.values()]; q.clear(); l.forEach(go); };
    // (By hand every picture asked for is drawn, however many the processor still has to do: D1191.)
    const R = W.__globe.renderer;
    W.__clock = { hold() { t = now(); on = true; R.behind = () => false; }, step(ms: number) { t += ms; run((f) => f(t)); }, go() { on = false; delete R.behind; run((f) => raf(f)); } };
  });
  await page.evaluate(() => (window as any).__clock.hold());
  await page.waitForTimeout(200);
  await page.getByTestId(`globe-fly-${w.a}`).click();
  await page.waitForTimeout(200);
  const said: string[] = [];
  let seconds = 0;
  for (let i = 0; i <= 10 * 12; i++) {
    const flying = await page.evaluate((ms) => { (window as any).__clock.step(ms); return (window as any).__globe.flying as boolean; }, i ? 100 : 0);
    seconds = i / 10;
    if (i % 10 === 4 || !flying) { const r = await picture(`flight-${String(i).padStart(3, '0')}`); said.push(`${seconds.toFixed(1)} s ${(100 * r.lit).toFixed(1)}% lit${r.names ? `, named ${r.names.split('|').join(' and ')}` : ''}`); }
    if (i > 2 && !flying) break;
  }
  await page.evaluate(() => (window as any).__clock.go());
  log(`back, by a clock moved on by hand: there after ${seconds.toFixed(1)} s; ${said.join('; ')}`);
  if (seconds < 3 || seconds > 7) fail('a flight does not take its 4 to 6 seconds');
  await rest(w.a);
  // The whole system.
  await page.getByTestId('globe-fly-outside').click();
  await page.waitForFunction(() => { const v = (window as any).__globe; return v.at === -1 && !v.flying && v.settled(); }, undefined, { timeout: 240000, polling: 300 });
  await page.evaluate(() => (window as any).__clock.hold());
  const whole = await picture('flight-outside', true);
  await page.evaluate(() => (window as any).__clock.go());
  log(`the whole system: drawn by ${await page.evaluate(`String(${G}.renderer.drawnBy)`)}; ${(100 * whole.lit).toFixed(1)}% lit; named ${whole.names.split('|').join(', ')}`);
  if (whole.lit < 0.002) fail('the whole system is not in the picture');
  // (Two of the three: in a window as small as the runner's the note on how to move lies over the third, whose name then stays away.)
  if (['Star', 'Blue', 'Brown'].filter((name) => whole.names.split('|').includes(name)).length < 2) fail('from outside the worlds are not named in the picture');
  return w;
}
