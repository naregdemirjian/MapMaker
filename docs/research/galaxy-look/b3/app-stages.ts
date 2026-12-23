// What app.ts can do in the app.
import { join } from 'node:path';
import type { Harness } from '../../../../e2e/harness.ts';

type Any = any;
/** A new project with one galaxy map: the Milky Way as a new map has it (`milkyway`), or an own galaxy. */
export async function openGalaxy(h: Harness, which = 'milkyway', name = 'Look'): Promise<void> {
  const { page } = h;
  await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill(name); await page.getByTestId('project-create').click();
  await page.getByTestId('map-gallery').waitFor(); await page.getByTestId('new-map-galaxies').check();
  await page.getByTestId(which === 'milkyway' ? 'new-map-milkyway' : 'new-map-galaxy').focus(); await page.keyboard.press('Space');
  await page.getByTestId('new-map-create').click();
}
/** How look 6 stands, and what the map's last frame drew. */
export const state = (h: Harness): Promise<Any> => h.page.evaluate(() => { const m = (window as any).__mapmaker, v = m.galaxyVolume(); return { ...m.look6State(), ok: v?.ok, drawn: v?.drawn }; });
export const shot = async (h: Harness, name: string): Promise<void> => { await h.page.screenshot({ path: join(h.out, `${name}.png`) }); };
/** Waits until `test` (of `state`) holds, or so many seconds. */
export async function until(h: Harness, what: string, test: (s: Any) => boolean, seconds: number): Promise<Any> {
  const t0 = Date.now(); let s: Any;
  do { s = await state(h); if (s.error) break; if (test(s)) { console.log(`${what}: ${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(s)); return s; } await h.page.waitForTimeout(150); } while (Date.now() - t0 < seconds * 1000);
  console.log(`${what}: NOT within ${seconds} s`, JSON.stringify(s)); return s;
}

/** The whole way of a small galaxy: the draft, the finished one, at rest. */
export async function tiny(h: Harness, which = 'milkyway', on = 'tiny'): Promise<void> {
  await h.page.evaluate((v) => (window as any).__mapmaker.setLook6(v === 'tiny' ? 'tiny' : v === 'on'), on);
  await openGalaxy(h, which);
  await until(h, 'first picture', (s) => s.drawn?.ready !== false && s.drawn != null, 60); await shot(h, 'a-first');
  await until(h, 'draft at rest', (s) => s.done >= 1 && s.drawn?.samples >= 1, 60); await shot(h, 'b-draft');
  await until(h, 'done', (s) => !!s.drawn?.done, 90); await shot(h, 'c-done');
}
/** (To find a fault by) what the work waits for, second by second. */
export async function trace(h: Harness, on = 'tiny', seconds = '45'): Promise<void> {
  await h.page.evaluate((v) => (window as any).__mapmaker.setLook6(v === 'tiny' ? 'tiny' : v === 'on'), on);
  await openGalaxy(h);
  const t0 = Date.now(); let was = '';
  while (Date.now() - t0 < Number(seconds) * 1000) {
    const s = await state(h), sl = await h.page.evaluate(() => { const x = (window as any).__mapmaker.galaxySlices(); return x && { n: x.ends.length, last: x.times.slice(-6).map(Math.round) }; });
    const line = JSON.stringify([s.done, s.job, s.drawn?.samples, s.drawn?.done, sl, s.error]); if (line !== was) console.log(((Date.now() - t0) / 1000).toFixed(1), line); was = line;
    await h.page.waitForTimeout(700);
  }
}
/** Keeps moving the map's camera, a step a frame (degrees round, degrees up, zoom), until `stand`. */
export const move = (h: Harness, dLon: number, dLat = 0, dZoom = 0): Promise<void> => h.page.evaluate(([a, b, c]) => {
  const m = (window as any).__mapmaker, w = window as any; w.__go = true; w.__frames = []; let was = performance.now();
  const step = (): void => { if (!w.__go) return; const now = performance.now(), k = m.store.camera; w.__frames.push(now - was); was = now; m.store.setCamera({ ...k, lon: ((k.lon + a + 540) % 360) - 180, lat: Math.max(-90, Math.min(90, k.lat + b)), zoom: k.zoom + c }); requestAnimationFrame(step); };
  requestAnimationFrame(step);
}, [dLon, dLat, dZoom] as const);
/** Stops it: the frames' times (ms). */
export const stand = (h: Harness): Promise<number[]> => h.page.evaluate(() => { const w = window as any; w.__go = false; return w.__frames as number[]; });
export const camera = (h: Harness, c: Record<string, unknown>): Promise<void> => h.page.evaluate((v) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, ...v }); }, c);
const frames = (f: number[]): string => { const s = [...f].sort((a, b) => a - b); return `${f.length} frames, middle ${s[s.length >> 1]?.toFixed(0)} ms, one in ten over ${s[Math.floor(0.9 * s.length)]?.toFixed(0)} ms`; };
/** A turn: three moments while it moves, then at rest. `quick`: how the moving pictures are made (0: as on a fast card; '': as this computer can). */
export async function turn(h: Harness, on = 'tiny', quick = '0', step = '1.2', rest = 'draft'): Promise<void> {
  await h.page.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v === 'tiny' ? 'tiny' : v === 'on', q === '' ? undefined : Number(q)), [on, quick] as const);
  await openGalaxy(h);
  await until(h, 'first picture', (s) => s.drawn?.ready !== false && s.drawn != null, 60);
  if (rest === 'whole') await until(h, 'done', (s) => !!s.drawn?.done, 500);
  await move(h, Number(step), Number(step) / 6);
  for (const n of [1, 2, 3]) { await h.page.waitForTimeout(3000); await shot(h, `turn-${n}`); }
  console.log(`while it turns: ${frames(await stand(h))}`, JSON.stringify(await state(h)));
  await shot(h, 'turn-4-stops'); await until(h, 'at rest', (s) => s.drawn?.samples >= 1, 60); await h.page.waitForTimeout(600); await shot(h, 'turn-5-rest');
}
/** All the pictures of the step: the first view (draft, then finished), from above, from the side, a turn, a zoom in. `on`: 'on' (the whole galaxy), 'tiny', 'off' (today's look). */
export async function all(h: Harness, on = 'on', quick = '0', only = 'above,side,turn,zoom', which = 'milkyway'): Promise<void> {
  const has = (k: string): boolean => only.split(',').includes(k), rest = async (name: string): Promise<void> => { await h.page.waitForTimeout(300); await until(h, name, (s) => !!s.drawn?.done, 240); await shot(h, name); };
  await h.page.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v === 'tiny' ? 'tiny' : v === 'on', q === '' ? undefined : Number(q)), [on, quick] as const);
  await openGalaxy(h, which); const t0 = Date.now(), at = (): string => `${((Date.now() - t0) / 1000).toFixed(0)} s after opening`;
  await until(h, 'first picture', (s) => s.drawn != null && s.drawn.ready !== false, 200); await h.page.waitForTimeout(400); await shot(h, '1-first'); console.log(at());
  if (on !== 'off') { await until(h, 'the draft at rest', (s) => s.drawn?.samples >= 1, 120); await h.page.waitForTimeout(500); await shot(h, '2-draft'); console.log(at()); }
  await rest('3-first-view'); console.log(at());
  if (has('above')) { await camera(h, { lat: 89.9 }); await rest('4-above'); }
  if (has('side')) { await camera(h, { lat: 0 }); await rest('5-side'); }
  if (has('turn')) {
    await camera(h, { lat: 28 }); await h.page.waitForTimeout(1500); await move(h, 0.7, 0.05);
    for (const n of [1, 2, 3]) { await h.page.waitForTimeout(2500); await shot(h, `6-turn-${n}`); }
    console.log(`while it turns: ${frames(await stand(h))}`, JSON.stringify(await state(h))); await shot(h, '6-turn-4-stops'); await rest('6-turn-5-rest');
  }
  if (has('zoom')) for (const z of [0.52, 1.5, 2.5]) { await camera(h, { lat: 50, lon: -60, zoom: z, target: [-14000, 9000, 0] }); await rest(`7-zoom-${z}`); }
}
