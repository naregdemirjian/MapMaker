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
  const P = WebGL2RenderingContext.prototype as Any, w = window as Any, bytes = new WeakMap<object, number>(), what = new Map<object, string>(); w.__mem = { now: 0, most: 0, list: [] as string[] }; let told = 0;
  const per: Record<number, number> = { [P.RGBA32F]: 16, [P.RG32F]: 8, [P.R32F]: 4, [P.RGBA16F]: 8, [P.RG16F]: 4, [P.R16F]: 2, [P.R11F_G11F_B10F]: 4, [P.RGBA8]: 4, [P.RG8]: 2, [P.R8]: 1, [P.RGBA32UI]: 16, [P.RGBA16UI]: 8, [P.RG32UI]: 8, [P.R32UI]: 4 }; let odd = 0;
  const add = (gl: Any, on: number, n: number, size: string): void => { const t = gl.getParameter(on === P.TEXTURE_2D ? P.TEXTURE_BINDING_2D : on === P.TEXTURE_3D ? P.TEXTURE_BINDING_3D : P.TEXTURE_BINDING_2D_ARRAY); if (!t) return; w.__mem.now += n - (bytes.get(t) ?? 0); bytes.set(t, n); what.set(t, `${(n / 1e6).toFixed(1)} MB ${size}`); w.__mem.most = Math.max(w.__mem.most, w.__mem.now); if (w.__mem.now > told + 5e6) { told = w.__mem.now; w.__mem.list = [...what.values()]; } };
  const of = (f: number): number => { if (!per[f] && !odd++) console.log('a format not known', f); return per[f] ?? 4; };
  const s2 = P.texStorage2D, s3 = P.texStorage3D, i2 = P.texImage2D, del = P.deleteTexture, lose = P.createTexture;
  P.texStorage2D = function (...a: Any[]) { s2.apply(this, a); add(this, a[0], a[3] * a[4] * of(a[2]) * (a[1] > 1 ? 4 / 3 : 1), `${a[3]} x ${a[4]}`); };
  P.texStorage3D = function (...a: Any[]) { s3.apply(this, a); add(this, a[0], a[3] * a[4] * a[5] * of(a[2]) * (a[1] > 1 ? 4 / 3 : 1), `${a[3]} x ${a[4]} x ${a[5]}`); };
  P.texImage2D = function (...a: Any[]) { i2.apply(this, a); if (a.length >= 9 && a[1] === 0) add(this, a[0], a[3] * a[4] * of(a[2]), `${a[3]} x ${a[4]}`); };
  P.deleteTexture = function (t: Any) { w.__mem.now -= (t && bytes.get(t)) ?? 0; if (t) { bytes.delete(t); what.delete(t); } del.call(this, t); }; void lose;
});
export const memory = (h: Harness): Promise<string> => h.page.evaluate(() => { const m = (window as Any).__mem; return `${Math.round(m.now / 1e6)} MB on the card, ${Math.round(m.most / 1e6)} at most`; });
/** What there was on the card when it held the most. */
export const peak = async (h: Harness): Promise<string> => { const l = await h.page.evaluate(() => (window as Any).__mem.list as string[]), n = new Map<string, number>(); for (const s of l) n.set(s, (n.get(s) ?? 0) + 1); return [...n].sort((a, b) => parseFloat(b[0]) * b[1] - parseFloat(a[0]) * a[1]).slice(0, 24).map(([s, k]) => (k > 1 ? `${k} times ${s}` : s)).join('; '); };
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
    await until(h, `${name}: begun`, (s) => s.done < 2, 20); await done(h, name, 400); console.log(`${name}: ${((Date.now() - t0) / 1000).toFixed(0)} s in all`); await shot(h, `own-${name}`);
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
/** What the hand does on such a map: a click on a star system, a drag, the wheel; then Plan's frame. */
export async function hand(h: Harness, on = 'tiny'): Promise<void> {
  const { page } = h, sel = (): Promise<string> => page.evaluate(() => JSON.stringify((window as any).__mapmaker.store.selection)), cam = (): Promise<Any> => page.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }));
  await on6(h, on); await openGalaxy(h); await done(h, 'done', 400);
  // (a star system with no other within 25 px)
  const find = (): Promise<Any> => page.evaluate(() => { const m = (window as any).__mapmaker, at: Any[] = []; for (let i = 1; i < 700; i++) { const p = m.starToPage(i); if (p) at.push([i, ...p]); } return at.find((a) => a[0] > 60 && a[1] > 700 && a[1] < 1200 && at.every((b) => b === a || Math.hypot(a[1] - b[1], a[2] - b[2]) > 25)) ?? at[0]; });
  const s = await find(); await page.mouse.click(s[1], s[2]); await page.waitForTimeout(300); console.log('clicked star', s[0], 'chosen', await sel()); await shot(h, 'a-chosen');
  const c0 = await cam(), [mx, my] = await page.evaluate(() => (window as any).__mapmaker.spaceMiddle());
  await page.mouse.move(mx + 150, my + 260); await page.mouse.down(); for (let i = 1; i <= 24; i++) { await page.mouse.move(mx + 150 - 8 * i, my + 260 + 2 * i); await page.waitForTimeout(60); } await shot(h, 'b-dragging'); await page.mouse.up();
  const c1 = await cam(); console.log('dragged 192 px and 48: turned', (c1.lon - c0.lon).toFixed(1), (c1.lat - c0.lat).toFixed(1)); await done(h, 'at rest after the drag'); await shot(h, 'c-dragged');
  const t = await page.evaluate((i) => (window as any).__mapmaker.starToPage(i), s[0]); await page.mouse.move(mx, my); for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(50); } console.log('the chosen star now at', t, 'the wheel: zoom', (await cam()).zoom); await shot(h, 'd-wheel-at-once'); await done(h, 'at rest after the wheel'); await shot(h, 'e-wheel');
  await page.getByText('Plan', { exact: true }).last().click(); await page.waitForTimeout(600); await done(h, 'Plan'); await shot(h, 'f-plan'); await page.getByText('Work', { exact: true }).last().click();
}
/** A shot of the map, in Presentation: its preview, played for a while, and at rest. */
export async function presentation(h: Harness, on = 'tiny'): Promise<void> {
  const { page } = h; await on6(h, on); await openGalaxy(h); await done(h, 'done', 400);
  await page.getByTestId('studio-present').click(); await page.getByTestId('new-shot').click(); await page.getByTestId('shot-editor').waitFor(); await page.waitForTimeout(600); await shot(h, 'a-shot-at-once');
  for (let i = 0; i < 6; i++) { const s = await state(h); console.log(i, s.job, JSON.stringify(s.drawn)); await page.waitForTimeout(2500); }
  await done(h, 'a shot of it', 60); await shot(h, 'b-shot');
}
/** The same view at rest, as a moving picture (the camera trembles by a thousandth of a degree: on this computer a real turn's pictures come too late to be compared), and at rest again. */
export async function same(h: Harness, on = 'on', views = '28:0,50:0.52,75:1.5'): Promise<void> {
  await on6(h, on); await openGalaxy(h); await done(h, 'done', 400);
  for (const v of views.split(',')) {
    const [lat, zoom] = v.split(':').map(Number), name = `same-${lat}-${zoom}`;
    await camera(h, { lat, zoom }); await h.page.waitForTimeout(400); await done(h, `${name} at rest`, 240); await shot(h, `${name}-rest`);
    await h.page.evaluate(() => { const m = (window as any).__mapmaker, w = window as any; w.__go = true; w.__frames = []; let n = 0; const step = (): void => { if (!w.__go) return; const k = m.store.camera; m.store.setCamera({ ...k, lon: k.lon + (n++ % 2 ? -0.001 : 0.001) }); requestAnimationFrame(step); }; requestAnimationFrame(step); });
    await until(h, `${name} moving`, (s) => s.drawn?.samples === 0 && !s.drawn?.done, 20); await h.page.waitForTimeout(9000); await shot(h, `${name}-moving`); await stand(h);
  }
}
/** The turn of `all` alone, soon after opening: a frame's time, in this look or today's. */
export async function turning(h: Harness, on = 'off', seconds = '10', lat = '28'): Promise<void> {
  await on6(h, on); await countMemory(h); await openGalaxy(h); await until(h, 'a picture', (s) => s.drawn?.samples >= (on === 'off' ? 8 : 1), 300);
  await camera(h, { lat: Number(lat) }); await h.page.waitForTimeout(1500); if (Number(lat) < 25) await done(h, 'at rest there', 400); await move(h, 0.7, Number(lat) < 25 ? 0 : 0.05); await h.page.waitForTimeout(500 * Number(seconds)); await shot(h, 'turning'); await h.page.waitForTimeout(500 * Number(seconds));
  console.log(`while it turns: ${frames(await stand(h))}`, await memory(h));
}
/** (To find a fault by) what the moving picture of one view waits for, half a second at a time: the draft is enough. */
export async function waits(h: Harness, on = 'on', lat = '75', zoom = '1.5', seconds = '20'): Promise<void> {
  await on6(h, on); await openGalaxy(h); await until(h, 'the draft at rest', (s) => s.drawn?.samples >= 1, 200);
  await camera(h, { lat: Number(lat), zoom: Number(zoom) }); await h.page.waitForTimeout(300); await until(h, 'at rest there', (s) => s.drawn?.samples >= 1, 200);
  await h.page.evaluate(() => { const m = (window as any).__mapmaker, w = window as any; w.__go = true; w.__frames = []; let n = 0; const step = (): void => { if (!w.__go) return; const k = m.store.camera; m.store.setCamera({ ...k, lon: k.lon + (n++ % 2 ? -0.001 : 0.001) }); requestAnimationFrame(step); }; requestAnimationFrame(step); });
  for (let i = 0; i < Number(seconds) * 2; i++) { const s = await state(h), sl = await h.page.evaluate(() => (window as any).__mapmaker.galaxySlices().times.slice(-6).map(Math.round)); console.log((i / 2).toFixed(1), s.job, JSON.stringify(s.costs), JSON.stringify(sl)); await h.page.waitForTimeout(500); }
  await shot(h, 'moving');
}
/** How many points (stars, pink clouds) a moving picture draws at several zooms (million), and how long one takes here. */
export async function points(h: Harness, on = 'on', zooms = '0,0.5,1,1.5,2,2.5,3.5', lat = '60'): Promise<void> {
  await on6(h, on); await openGalaxy(h); await until(h, 'the draft at rest', (s) => s.drawn?.samples >= 1, 200);
  for (const z of zooms.split(',').map(Number)) {
    const r = await h.page.evaluate(async ([zoom, up]) => {
      const m = (window as any).__mapmaker, s = m.store, seen = new Map<string, number>(); let n = 0, go = true, was = '', t0 = 0, took = 0;
      const step = (): void => { if (!go) return; s.setCamera({ ...s.camera, lat: up, zoom, target: [-14000, 9000, 0], lon: -60 + (n++ % 2 ? -0.001 : 0.001) });
        const j: string = m.look6State()?.job ?? '', [what, left, kind, at] = j.split(' '); if (what === 'quick' && kind === 'stars') seen.set(left, Number(at.split('/')[1]));
        if (what === 'quick' && kind === 'rays' && was !== left + kind) { if (t0) took = performance.now() - t0; t0 = performance.now(); if (took) { go = false; return; } } was = left + kind; requestAnimationFrame(step); };
      requestAnimationFrame(step); const end = performance.now() + 25000; while (go && performance.now() < end) await new Promise((f) => setTimeout(f, 50)); go = false;
      return { points: [...seen.values()].map((v) => +(v / 1e6).toFixed(2)), took: Math.round(took) };
    }, [z, Number(lat)] as const);
    console.log(`zoom ${z}: ${r.points.reduce((a: number, b: number) => a + b, 0).toFixed(2)} million (${r.points.join(' + ')}), a picture every ${r.took} ms`);
  }
}
/**
 * A turn as a card that keeps up shows it: three moments far apart, each while the view turns so slowly (`step`: degrees
 * a frame) that this computer's pictures keep up too; then it stands still.
 */
export async function turned(h: Harness, on = 'on', step = '0.04'): Promise<void> {
  await on6(h, on); await openGalaxy(h); await done(h, 'done', 400);
  let n = 0; for (const [lon, lat] of [[-20, 24], [30, 36], [80, 52]]) {
    await camera(h, { lon, lat }); await h.page.waitForTimeout(300); await until(h, 'at rest', (s) => s.drawn?.samples >= 1, 60);
    await move(h, Number(step), Number(step) / 6); await h.page.waitForTimeout(9000); await shot(h, `turned-${++n}`); console.log(`while it turns: ${frames(await stand(h))}`, JSON.stringify((await state(h)).drawn));
  }
  await done(h, 'at rest', 100); await shot(h, 'turned-4-rest');
}
/** Closer than the whole galaxy's cells reach (step 3b's pieces are not there yet): that nothing breaks, and how it looks. */
export async function close(h: Harness, on = 'on', zooms = '3.5,5,6'): Promise<void> {
  await on6(h, on); await openGalaxy(h); await done(h, 'done', 400);
  for (const z of zooms.split(',').map(Number)) { await camera(h, { lat: 45, lon: -60, zoom: z, target: [-22000, 9000, 0] }); await h.page.waitForTimeout(2500); await shot(h, `close-${z}-at-once`); await done(h, `zoom ${z}`, 300); await shot(h, `close-${z}`); console.log(await stateLine(h)); }
}
const stateLine = async (h: Harness): Promise<string> => { const s = await state(h); return `held ${s.held} MB, at most ${s.most}, ${s.error ?? 'no fault'}`; };

// ---- Every other picture (D3014) ----
const hook = <T>(h: Harness, name: string, ...a: unknown[]): Promise<T> => h.page.evaluate(([n, b]) => (window as any).__mapmaker[n as string](...(b as unknown[])), [name, a] as const);
/** Tells what goes on, second by second, until `test` holds: what the render's job says, or what `say` gives. */
async function telling<T>(h: Harness, say: () => Promise<T>, test: (v: T) => boolean, seconds: number): Promise<T> {
  const t0 = Date.now(); let was = '', v: T; do { v = await say(); const l = JSON.stringify(v); if (l !== was) console.log(((Date.now() - t0) / 1000).toFixed(1), l.slice(0, 260)); was = l; if (test(v)) return v; await h.page.waitForTimeout(500); } while (Date.now() - t0 < seconds * 1000);
  console.log('NOT within', seconds, 's'); return v;
}
/** A render of the map shown, held once its first tiles are there and taken up again, against the same made at once. */
export async function render(h: Harness, on = 'tiny', size = '2400x1400', tile = '256', zoom = '0'): Promise<void> {
  const [w, high] = size.split('x').map(Number), job = (): Promise<Any> => hook(h, 'galaxyRenderJob');
  await on6(h, on); await countMemory(h); await openGalaxy(h); await done(h, 'done', 500); if (zoom !== '0') { await camera(h, { zoom: Number(zoom), target: [-22000, 9000, 0] }); await done(h, 'closer', 500); }
  await shot(h, 'render-map'); const cam = await h.page.evaluate(() => (window as any).__mapmaker.store.camera), t0 = Date.now();
  await hook(h, 'galaxyRenderBegin', w, high, Number(tile)); const s = await telling(h, job, (j: Any) => !j || j.progress > 0.2, 1500);
  if (s && s.stage !== 'saving') { await h.page.getByTestId('jobs-stop').click(); await telling(h, job, (j: Any) => !j || (j.paused && !j.finalBusy), 60); await shot(h, 'render-held'); await h.page.getByTestId('jobs-resume').click(); }
  await telling(h, job, (j: Any) => !j, 1500); console.log(`made in ${((Date.now() - t0) / 1000).toFixed(0)} s`, await memory(h)); await h.page.waitForTimeout(1500); await shot(h, 'render-shown');
  console.log('against the same made at once:', JSON.stringify(await hook(h, 'galaxyRenderAgainstWhole', cam, w, high, 48, Number(tile))));
}
/**
 * A zoom towards one place, as a card that keeps up shows it: near each of some nearnesses a stretch so slow that this
 * computer's moving pictures keep up too (photographed while it goes on), the moment it stands still, and at rest.
 */
export async function zooming(h: Harness, on = 'on', zooms = '1.5,2.5,3.5', speed = '0.0006'): Promise<void> {
  const at = { lat: 28, lon: -60, target: [-9459, -23157, 0] }; await on6(h, on); await countMemory(h); await openGalaxy(h); await done(h, 'done', 600);
  for (const z of zooms.split(',').map(Number)) {
    await camera(h, { ...at, zoom: z - 0.05 }); await h.page.waitForTimeout(300); await done(h, `zoom ${z - 0.05} at rest`, 900);
    await move(h, 0, 0, Number(speed)); await h.page.waitForTimeout(9000); await shot(h, `zooming-${z}-1-moving`); const f = await stand(h), zoom = await h.page.evaluate(() => (window as any).__mapmaker.store.camera.zoom);
    await shot(h, `zooming-${z}-2-stops`); console.log(`zoom ${z}: stopped at ${zoom.toFixed(3)}, while it moved ${frames(f)}`, JSON.stringify((await state(h)).drawn)); await h.page.waitForTimeout(300); await done(h, 'at rest', 900); await shot(h, `zooming-${z}-3-rest`); console.log(await memory(h));
  }
  console.log('at the most:', await peak(h));
}

/** A map opens: what is there when, first from the whole galaxy's own cells, then from the pieces for whole views; how it turns with them; and passing over to the finer ones. */
export async function opening(h: Harness, on = 'on', zooms = '1.1,1.5', step = '0.25'): Promise<void> {
  await on6(h, on, '0'); await countMemory(h); await openGalaxy(h); const said = async (name: string, test: (s: Any) => boolean): Promise<void> => { await until(h, name, test, 1500); await h.page.waitForTimeout(700); await shot(h, `opening-${name.replaceAll(' ', '-')}`); console.log(await memory(h)); };
  await said('1 first picture', (s) => s.drawn?.ready !== false && s.drawn != null); await said('2 all its rays', (s) => s.done >= 2 && s.drawn?.samples >= 4); await said('3 done', (s) => !!s.drawn?.done);
  for (const lat of [50, 12, 90]) { await camera(h, { lat }); await h.page.waitForTimeout(300); await done(h, `${lat} degrees`, 300); await shot(h, `opening-at-${lat}`); }
  await camera(h, { lat: 28 }); await h.page.waitForTimeout(300); await done(h, 'back', 300); await move(h, Number(step)); await h.page.waitForTimeout(6000); await shot(h, 'opening-4-turning'); console.log(`while it turns: ${frames(await stand(h))}`); await done(h, 'at rest', 300);
  for (const z of zooms.split(',').map(Number)) { await camera(h, { zoom: z }); await h.page.waitForTimeout(300); await shot(h, `opening-zoom-${z}-1-at-once`); await done(h, `zoom ${z}`, 900); await shot(h, `opening-zoom-${z}-2-rest`); console.log(await memory(h)); }
  await camera(h, { zoom: 0.45 }); await h.page.waitForTimeout(400); await shot(h, 'opening-5-out-again'); await done(h, 'out again', 300); console.log(await memory(h), await stateLine(h), 'at the most:', await peak(h));
}

/** The small pictures of a galaxy map: the project's first page, a saved view's, the poster window's, the studio's gallery (`starts`: how long to wait for that, seconds). */
export async function small(h: Harness, on = 'tiny', starts = '100'): Promise<void> {
  const { page } = h, drawn = (sel: string): Promise<number> => page.evaluate((q) => [...document.querySelectorAll(q)].filter((c) => { const k = c as HTMLCanvasElement; if (!(k instanceof HTMLCanvasElement) || !k.width) return false; const d = k.getContext('2d')?.getImageData(0, 0, k.width, k.height).data; let lit = 0; if (d) for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] > 120) lit++; return lit > 40; }).length, sel);
  const wait = async (what: string, sel: string, n: number, seconds: number): Promise<void> => { const t = Date.now(); let k = 0; while ((k = await drawn(sel)) < n && Date.now() - t < seconds * 1000) await page.waitForTimeout(500); console.log(`${what}: ${k} pictures in ${((Date.now() - t) / 1000).toFixed(1)} s`, await stateLine(h)); };
  await on6(h, on); await openGalaxy(h); await done(h, 'done', 400);
  await page.getByTestId('studio-home').click(); await page.getByTestId('home-left').waitFor(); await wait('the first page', '[data-testid=home-left] canvas, .home-cover canvas', 1, 90); await shot(h, 'small-1-home');
  await page.getByTestId('home-continue').click(); await page.getByTestId('map-canvas').waitFor(); await page.waitForTimeout(1500);
  await page.getByTestId('menu-file').click(); await page.getByTestId('command-export').click(); await page.getByTestId('export-export-poster').click(); await page.getByTestId('poster-dialog').waitFor(); await wait('the poster window', '[data-testid=poster-preview]', 1, 120); await shot(h, 'small-2-poster');
  await page.getByTestId('poster-close').click().catch(() => page.keyboard.press('Escape')); await page.waitForTimeout(500);
  if (+starts) { await page.keyboard.press('Escape'); await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); }); await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Starts'); await page.getByTestId('project-create').click(); await page.getByTestId('map-gallery').waitFor(); await page.getByTestId('new-map-galaxies').check(); await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space'); await page.getByTestId('new-map-galaxy-studio').click(); await page.getByTestId('galaxy-studio').waitFor(); await wait('the studio', '.gs-start canvas', 3, +starts); await shot(h, 'small-3-studio'); }
}
