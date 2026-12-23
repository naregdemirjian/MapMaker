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
    const line = JSON.stringify([+s.done?.toFixed(3), s.job, s.drawn?.samples, s.drawn?.done, sl, s.costs, s.error]); if (line !== was) console.log(((Date.now() - t0) / 1000).toFixed(1), line); was = line;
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
/** From now on what the page's pictures take on the card is counted (all of them: today's looks keep no count of their own). */
export const countMemory = (h: Harness): Promise<void> => h.page.evaluate(() => {
  const P = WebGL2RenderingContext.prototype as Any, w = window as Any, bytes = new WeakMap<object, number>(); w.__mem = { now: 0, most: 0 };
  const per: Record<number, number> = { [P.RGBA32F]: 16, [P.RG32F]: 8, [P.R32F]: 4, [P.RGBA16F]: 8, [P.RG16F]: 4, [P.R16F]: 2, [P.R11F_G11F_B10F]: 4, [P.RGBA8]: 4, [P.RG8]: 2, [P.R8]: 1, [P.RGBA32UI]: 16, [P.RGBA16UI]: 8, [P.RG32UI]: 8, [P.R32UI]: 4 }; let odd = 0;
  const add = (gl: Any, on: number, n: number): void => { const t = gl.getParameter(on === P.TEXTURE_2D ? P.TEXTURE_BINDING_2D : on === P.TEXTURE_3D ? P.TEXTURE_BINDING_3D : P.TEXTURE_BINDING_2D_ARRAY); if (!t) return; w.__mem.now += n - (bytes.get(t) ?? 0); bytes.set(t, n); w.__mem.most = Math.max(w.__mem.most, w.__mem.now); };
  const of = (f: number): number => { if (!per[f] && !odd++) console.log('a format not known', f); return per[f] ?? 4; };
  const s2 = P.texStorage2D, s3 = P.texStorage3D, i2 = P.texImage2D, del = P.deleteTexture, lose = P.createTexture;
  P.texStorage2D = function (...a: Any[]) { s2.apply(this, a); add(this, a[0], a[3] * a[4] * of(a[2]) * (a[1] > 1 ? 4 / 3 : 1)); };
  P.texStorage3D = function (...a: Any[]) { s3.apply(this, a); add(this, a[0], a[3] * a[4] * a[5] * of(a[2]) * (a[1] > 1 ? 4 / 3 : 1)); };
  P.texImage2D = function (...a: Any[]) { i2.apply(this, a); if (a.length >= 9 && a[1] === 0) add(this, a[0], a[3] * a[4] * of(a[2])); };
  P.deleteTexture = function (t: Any) { w.__mem.now -= (t && bytes.get(t)) ?? 0; if (t) bytes.delete(t); del.call(this, t); }; void lose;
});
export const memory = (h: Harness): Promise<string> => h.page.evaluate(() => { const m = (window as Any).__mem; return `${Math.round(m.now / 1e6)} MB on the card, ${Math.round(m.most / 1e6)} at most`; });
/** All the pictures of the step: the first view (draft, then finished), from above, from the side, a turn, a zoom in. `on`: 'on' (the whole galaxy), 'tiny', 'off' (today's look). */
export async function all(h: Harness, on = 'on', quick = '0', only = 'above,side,turn,zoom', which = 'milkyway'): Promise<void> {
  const has = (k: string): boolean => only.split(',').includes(k), rest = async (name: string): Promise<void> => { await h.page.waitForTimeout(300); await until(h, name, (s) => !!s.drawn?.done, 240); await shot(h, name); };
  await h.page.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v === 'tiny' ? 'tiny' : v === 'on', q === '' ? undefined : Number(q)), [on, quick] as const);
  await countMemory(h); await openGalaxy(h, which); const t0 = Date.now(), at = (): string => `${((Date.now() - t0) / 1000).toFixed(0)} s after opening`;
  await until(h, 'first picture', (s) => s.drawn != null && s.drawn.ready !== false, 200); await h.page.waitForTimeout(400); await shot(h, '1-first'); console.log(at());
  if (on !== 'off') { await until(h, 'the draft at rest', (s) => s.drawn?.samples >= 1, 120); await h.page.waitForTimeout(500); await shot(h, '2-draft'); console.log(at()); }
  await rest('3-first-view'); console.log(at(), await memory(h));
  if (has('above')) { await camera(h, { lat: 89.9 }); await rest('4-above'); }
  if (has('side')) { await camera(h, { lat: 0 }); await rest('5-side'); }
  if (has('turn')) {
    await camera(h, { lat: 28 }); await h.page.waitForTimeout(1500); await move(h, 0.7, 0.05);
    for (const n of [1, 2, 3]) { await h.page.waitForTimeout(2500); await shot(h, `6-turn-${n}`); }
    console.log(`while it turns: ${frames(await stand(h))}`, JSON.stringify(await state(h))); await shot(h, '6-turn-4-stops'); await rest('6-turn-5-rest'); console.log(await memory(h));
  }
  if (has('zoom')) for (const z of [0.52, 1.5, 2.5]) { await camera(h, { lat: 50, lon: -60, zoom: z, target: [-14000, 9000, 0] }); await rest(`7-zoom-${z}`); }
}

// ---- What the engine does with today's galaxies and must go on doing (small galaxies) ----
const on6 = (h: Harness, on: string, quick = '0'): Promise<void> => h.page.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v === 'tiny' ? 'tiny' : v === 'on', q === '' ? undefined : Number(q)), [on, quick] as const);
/** The galaxy's look, or its map's, changed as the Look window does. */
export const looks = (h: Harness, patch: Record<string, number>): Promise<void> => h.page.evaluate((p) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setGalaxyAppearance(w, s.spaceId, p)); }, patch);
export const sky = (h: Harness, patch: Record<string, unknown>): Promise<void> => h.page.evaluate((p) => { const m = (window as any).__mapmaker, s = m.store, o = JSON.parse(s.world.get('map_space', s.spaceId).settings); s.execute((w: any) => m.bench.commands.setSkyLook(w, s.spaceId, { ...(o.space?.look ?? {}), ...p })); }, patch);
const done = (h: Harness, what: string, seconds = 100): Promise<Any> => until(h, what, (s) => !!s.drawn?.done, seconds);
/** Every dial of the look, one after the other: at once, nothing made again. */
export async function dials(h: Harness, on = 'tiny', which = 'exposure,background,glow,dust,gas,young,core,stars'): Promise<void> {
  await on6(h, on); await openGalaxy(h); const made = (await done(h, 'done', 400)).times; await shot(h, 'a-as-it-is');
  const first = { exposure: 1, background: 1, glow: 1, dust: 1, gas: 1, young: 1, core: 1, stars: 1 }, to: Record<string, number> = { exposure: 1.6, background: 2, glow: 2, dust: 0.3, gas: 2, young: 2, core: 2, stars: 0.3 };
  for (const k of which.split(',')) { await looks(h, { ...first, [k]: to[k] }); await h.page.waitForTimeout(250); await shot(h, `${k}-1-at-once`); await done(h, `${k} ${to[k]}`); await shot(h, `${k}-2`); }
  await looks(h, first); console.log('made again:', JSON.stringify((await done(h, 'as at first')).times) !== JSON.stringify(made));
}
/** The card lost while the map shows the finished galaxy; back by itself. */
export async function lost(h: Harness, on = 'tiny'): Promise<void> {
  await on6(h, on); await openGalaxy(h); await done(h, 'done', 400); await shot(h, 'a-before');
  console.log('lost:', await h.page.evaluate(() => (window as any).__mapmaker.loseGalaxyCard())); await h.page.waitForTimeout(120); await shot(h, 'b-lost');
  await until(h, 'the card back', (s) => s.ok === true, 60); await until(h, 'a picture again', (s) => s.ok && s.drawn?.ready === true, 100); await shot(h, 'c-first-again'); await done(h, 'done again', 200); await shot(h, 'd-again');
}
/** Over a light sky, and as a flat chart (turned too). */
export async function skies(h: Harness, on = 'tiny'): Promise<void> {
  await on6(h, on); await openGalaxy(h); await done(h, 'done', 400);
  await sky(h, { background: '#f4f1e8' }); await done(h, 'light'); await shot(h, 'a-light-sky');
  await sky(h, { chart: true }); await done(h, 'light chart'); await shot(h, 'b-light-chart');
  await sky(h, { background: '#05070d' }); await done(h, 'chart'); await shot(h, 'c-chart');
  await camera(h, { rotation: 30, zoom: 1 }); await done(h, 'chart turned'); await shot(h, 'd-chart-turned');
}
/** A new project's map of an own galaxy, from one of the studio's starting points (`again`: a further map in the open project). */
export async function openOwn(h: Harness, name: string, again = false): Promise<void> {
  const { newDesign, summaryOf } = await import('../../../../src/space/galaxy-design.ts'), { applyStart, startById } = await import('../../../../src/space/galaxy-starts.ts'), { page } = h;
  if (!again) { await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Own'); await page.getByTestId('project-create').click(); await page.getByTestId('map-gallery').waitFor(); }
  const st = startById(name)!, d = applyStart(newDesign({ radiusLy: st.values.size!, bar: !!st.values.bar, arms: st.values.arms ?? 2, pitch: 14, seed: st.values.seed!, systems: 60 } as any), st);
  await page.evaluate(([g, n]) => { const m = (window as any).__mapmaker, s = m.store; s.set({ dialog: null }); s.openMap(s.execute((w: any) => m.bench.commands.createSpaceMap(w, n, 'galaxy', undefined, g))); s.showMap(); }, [{ ...summaryOf(d), kind: 'invented', v: 2, design: d }, name] as const);
}
/** Own galaxies from the studio's starting points, one after the other (each let go of before the next). */
export async function own(h: Harness, on = 'tiny', which = 'm51,fleecy,sombrero,smooth'): Promise<void> {
  await on6(h, on); let n = 0;
  for (const name of which.split(',')) {
    const t0 = Date.now(); await openOwn(h, name, n++ > 0);
    await until(h, `${name}: begun`, (s) => s.done < 2, 20); await done(h, name, 200); console.log(`${name}: ${((Date.now() - t0) / 1000).toFixed(0)} s in all`); await shot(h, `own-${name}`);
  }
}
/** The studio opened over a map of an own galaxy, and closed again: the card is the studio's meanwhile. */
export async function studio(h: Harness, on = 'tiny', which = 'm51'): Promise<void> {
  await on6(h, on); await openOwn(h, which); await until(h, 'begun', (s) => s.done < 2, 20); await done(h, 'done', 400); await shot(h, 'a-map');
  await h.page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ dialog: 'galaxy-studio', studioSpaceId: s.spaceId, studioName: '' }); });
  await h.page.getByTestId('galaxy-studio').waitFor(); await h.page.waitForTimeout(6000); await shot(h, 'b-studio'); console.log('in the studio', JSON.stringify(await state(h)));
  await h.page.getByTestId('gs-close').click(); await h.page.getByTestId('galaxy-studio').waitFor({ state: 'detached' }); await h.page.waitForTimeout(300); await shot(h, 'c-back-at-once'); await done(h, 'back'); await shot(h, 'd-back');
}
/** (To find a fault by) what the moving pictures wait for: from a view at rest from `lat`, a turn, half a second at a time. */
export async function slow(h: Harness, on = 'tiny', lat = '0', seconds = '10'): Promise<void> {
  await on6(h, on); await openGalaxy(h); await done(h, 'done', 400); await camera(h, { lat: Number(lat) }); await done(h, 'at rest there', 200);
  await camera(h, { lat: 28 }); await h.page.waitForTimeout(1500); await move(h, 0.7, 0.05);
  for (let i = 0; i < Number(seconds) * 2; i++) { const s = await state(h), sl = await h.page.evaluate(() => (window as any).__mapmaker.galaxySlices().times.slice(-8).map(Math.round)); console.log((i / 2).toFixed(1), s.job, JSON.stringify(s.costs), JSON.stringify(sl)); await h.page.waitForTimeout(500); }
  console.log(`while it turns: ${frames(await stand(h))}`); await shot(h, 'slow');
}
