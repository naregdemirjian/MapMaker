// Example cities made with the app's own makers (road layouts, the town builder of step T1, sites, skyline), saved as projects (D8025).
//   export EX=<scratch folder>; node c1.mts (… c6.mts; c3 is the metropolis, by four helpers: 90 s)
//   node e1.mts A|B|C|D   a real edit on the harbour city, with a count of what stays; node e3.mts the same on the metropolis
//   node strokes.mts c1 c3 (the coast roads as strokes); node shoot.mjs $EX/projects/c1 built 5361 $EX/out/f '[["c1w",0,0,11.5]]' '' 2 (needs dist/); python3 make.py (the sheets)
import { rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
const S = '../../../../../../src/';
const { ProjectRegistry } = await import(S + 'server/projects.ts');
const { World } = await import(S + 'world-model/world.ts');
const flat = await import(S + 'domain/flat.ts');
const G = await import(S + 'domain/flat-ground.ts');
const T = await import(S + 'domain/flat-things.ts');
const K = await import(S + 'domain/flat-kinds.ts');
const F = await import(S + 'domain/flat-fill.ts');
const TM = await import(S + 'domain/flat-town-map.ts');
const TB = await import(S + 'domain/flat-town.ts');
const L = await import(S + 'domain/flat-layout.ts');
const N = await import(S + 'domain/flat-net.ts');
const SK = await import(S + 'domain/flat-skyline.ts');
const SI = await import(S + 'domain/flat-site.ts');
const PA = await import(S + 'domain/flat-paint.ts');
const LK = await import(S + 'domain/flat-town-look.ts');
export { flat, G, T, K, F, TM, TB, L, N, SK, SI, LK };
export type Ring = number[];
export interface Part { name: string; ring: Ring; way: string; recipe?: Record<string, unknown>; numbers?: Record<string, unknown>; park?: string; seed?: number; colour?: string }
export const box = (x0: number, y0: number, x1: number, y1: number): Ring => [x0, y0, x1, y0, x1, y1, x0, y1];
/** A hand's blob round a place: radius rx, ry, a little uneven. */
export const blob = (cx: number, cy: number, rx: number, ry: number, k = 1, turn = 0, rough = 0.08): Ring => {
  const g: number[] = [], n = 48, ct = Math.cos(turn), st = Math.sin(turn);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 1 + rough * (Math.sin(3 * a + k) + 0.6 * Math.sin(5 * a + 2.3 * k)); const x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r; g.push(cx + x * ct - y * st, cy + x * st + y * ct); }
  return g;
};
export const areaOf = (g: Ring) => { let s = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; return Math.abs(s) / 2; };

export class City {
  reg: any; db: any; w: any; id = ''; dir: string; made: any = { parts: {}, ms: {} };
  constructor(root: string, name: string) {
    rmSync(join(root, `${name}.mapmaker`), { recursive: true, force: true }); mkdirSync(root, { recursive: true });
    this.reg = new ProjectRegistry(root); const info = this.reg.create(name); this.db = this.reg.get(info.id); this.w = World.fromSnapshot(this.db.snapshot()); this.dir = root;
  }
  save<X>(r: any): X { this.db.commit(r.label, r.diffs, this.db.journalState().head); return r.result; }
  plan(name: string, width: number, height: number) { this.id = this.save(flat.createFlatPlan(this.w, { name, width, height, ground: true })); return this; }
  get f() { return flat.flatOf(this.w.get('map_space', this.id)); }
  /** The ground of one of the app's recipes, then changed by `fn(x, y, h)` as a brush would. */
  ground(recipe: string, seed: number, relief: number, fn?: (x: number, y: number, h: number) => number) {
    const hs = G.heightsOf(this.w, this.id), f = this.f.ground, h = G.recipeHeights(hs, recipe, seed, relief, f.base, f.sea);
    if (fn) for (let r = 0; r < hs.rows; r++) for (let c = 0; c < hs.cols; c++) { const k = r * hs.cols + c; h[k] = fn(hs.x0 + (c + 0.5) * hs.cell, hs.y0 - (r + 0.5) * hs.cell, h[k]); }
    const { Tx } = { Tx: (World as any).Tx ?? TxOf }; const tx = new Tx(this.w); G.writeTiles(tx, this.id, hs, h, [0, 0, hs.cols - 1, hs.rows - 1], null);
    this.save({ label: 'Ground', diffs: tx.finish(), result: null }); return this;
  }
  add(things: any[], label = 'Draw', packed = false): string[] { return this.save(flat.addThings(this.w, this.id, things, label, { packed, symmetry: false })); }
  h(x: number, y: number) { return G.heightAt(G.heightsOf(this.w, this.id), x, y); }
  sea(x: number, y: number) { return this.h(x, y) < this.f.ground.sea; }
  layout(id: string, outline: Ring, centre: [number, number], numbers: Record<string, number>, o: { main?: string; wide?: string; steep?: number; seed?: number; cover?: string } = {}) {
    const ask = { id, numbers, main: o.main ?? 'road', wide: o.wide ?? 'main', cover: o.cover ?? 'park', steep: o.steep ?? 12, seed: o.seed ?? 1 }, t = performance.now();
    const r = this.save<any>(L.layOut(this.w, this.id, { outline, centre }, ask)); console.log(`layout ${id}: ${r.roads} roads ${r.note} ${Math.round(performance.now() - t)} ms`); return r;
  }
  /** The nearest place on a main road, as the pen's own joining does. */
  snap(x: number, y: number, reach = 400): [number, number] {
    let d = reach, px = x, py = y;
    for (const t of flat.thingsOf(this.w, this.id)) { if (t.kind !== 'road') continue; const g = T.smoothRoad(t); for (let i = 0; i + 3 < g.length; i += 2) { const ax = g[i], ay = g[i + 1], dx = g[i + 2] - ax, dy = g[i + 3] - ay, l2 = dx * dx + dy * dy, k = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0, q = Math.hypot(x - ax - dx * k, y - ay - dy * k); if (q < d) { d = q; px = ax + dx * k; py = ay + dy * k; } } }
    return [px, py];
  }
  /** A road drawn by hand from road to road (its ends join; bridges water). */
  road(pts: number[], cls = 'main', width?: number) { const a = this.snap(pts[0], pts[1]), z = this.snap(pts[pts.length - 2], pts[pts.length - 1]); this.add([{ kind: 'road', props: { cls, bridges: true, straight: true, ...(width ? { width } : {}) }, geom: [...a, ...pts.slice(2, -2), ...z] }], 'Road'); return this; }
  /** The blocks between the main roads inside the city's outline. */
  blocks(outline: Ring, least = 20000): Array<{ ring: Ring; area: number; cx: number; cy: number }> {
    const lines: any[] = [{ geom: [...outline, outline[0], outline[1]] }];
    for (const t of flat.thingsOf(this.w, this.id)) { if (t.kind !== 'road') continue; const k = K.roadClass(t.props.cls); if (k.rank < 5 || k.style !== 'road') continue; for (const p of TB.clipLine(outline, T.smoothRoad(t))) lines.push({ geom: p }); }
    const net = N.netOf(lines, { reach: 3 }), out: any[] = [];
    for (const b of net.blocks) { if (b.area < least) continue; const c = L.ringCentre(b.ring); out.push({ ring: b.ring, area: b.area, cx: c[0], cy: c[1] }); }
    return out;
  }
  /** Which painted part covers most of a block (later parts lie over earlier ones); null: none, the town's own way. */
  partOf(b: { ring: Ring }, parts: Part[]): Part | null {
    const bx = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < b.ring.length; i += 2) { bx[0] = Math.min(bx[0], b.ring[i]); bx[1] = Math.min(bx[1], b.ring[i + 1]); bx[2] = Math.max(bx[2], b.ring[i]); bx[3] = Math.max(bx[3], b.ring[i + 1]); }
    const n = new Map<Part | null, number>();
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const x = bx[0] + ((bx[2] - bx[0]) * i) / 12, y = bx[1] + ((bx[3] - bx[1]) * j) / 12; if (!T.pointInRing(b.ring, x, y)) continue; let p: Part | null = null; for (const q of parts) if (T.pointInRing(q.ring, x, y)) p = q; n.set(p, (n.get(p) ?? 0) + 1); }
    let best: Part | null = null, m = -1; for (const [p, k] of n) if (k > m) { m = k; best = p; }
    return best;
  }
  /** Build every block by its part's way; each block is a remembered fill. */
  build(blocks: any[], parts: Part[], dflt: Part, seed = 1, quiet = false) {
    if (process.env.MOST) blocks = blocks.slice(0, +process.env.MOST); const t0 = performance.now(); let nb = 0, ns = 0, km = 0, over = 0, drop = 0, k = 0; const per: any = {};
    const diffs: any[] = [];
    for (const b of blocks) {
      const p = this.partOf(b, parts) ?? dflt; b.part = p; k++; if (k % 25 === 0 && blocks.length > 200) console.log('...', k, 'of', blocks.length, ((performance.now() - t0) / 1000).toFixed(1), 's', nb);
      const w = per[p.name] ??= { blocks: 0, km2: 0, buildings: 0, streets: 0, ms: 0 }; w.blocks++; w.km2 += b.area / 1e6;
      if (p.park) { this.park(b, p.park, seed + k); continue; }
      const t1 = performance.now(), turn = TB.townDefaults(p.way), recipe = { ...F.fillTemplate(p.way).recipe, ...(p.recipe ?? {}) }, numbers = { ...turn, mainEvery: 0, ...(p.numbers ?? {}) };
      const ring = inset(b.ring, 1); if (!ring) { console.log('no ring', p.name, b.area); continue; } const sd = (p.seed ?? seed) + (p.numbers?.pattern === 'rings' ? 0 : 0);
      let made: any; try { made = TM.townTried(this.w, this.id, ring, recipe, numbers, sd); } catch (e) { console.log('block failed', p.name, String(e).slice(0, 200)); continue; }
      if (!made.streets.length && !made.buildings.length) { console.log('empty', p.name, (b.area / 1e6).toFixed(2), Math.round(b.cx), Math.round(b.cy)); continue; }
      const r = F.fillOnMap(this.w, this.id, made, p.name, undefined, { template: p.way, outline: ring, inset: 0, recipe, seed: sd, town: { v: TB.TOWN_VERSION, numbers } });
      b.fill = F.fillsOf(this.w, this.id)[0].id; diffs.push(...r.diffs);
      if (diffs.length > 400) { this.save({ label: 'Build', diffs: diffs.splice(0), result: null }); }
      nb += made.buildings.length; ns += made.streets.length; w.buildings += made.buildings.length; w.streets += made.streets.length; w.ms += performance.now() - t1;
      for (const s of made.streets) for (let i = 2; i < s.geom.length; i += 2) km += Math.hypot(s.geom[i] - s.geom[i - 2], s.geom[i + 1] - s.geom[i - 1]) / 1000;
    }
    if (diffs.length) this.save({ label: 'Build', diffs, result: null });
    const s = (performance.now() - t0) / 1000;
    Object.assign(this.made, { buildings: (this.made.buildings ?? 0) + nb, streets: (this.made.streets ?? 0) + ns, km: (this.made.km ?? 0) + km, buildS: (this.made.buildS ?? 0) + s, km2: (this.made.km2 ?? 0) + blocks.reduce((q, b) => q + b.area / 1e6, 0) });
    for (const q in per) this.made.parts[q] = per[q];
    if (!quiet) { console.log(`built ${blocks.length} quarters, ${nb} buildings, ${ns} streets, ${km.toFixed(0)} km in ${s.toFixed(1)} s`); for (const q in per) console.log('  ', q, JSON.stringify({ ...per[q], km2: +per[q].km2.toFixed(2), ms: Math.round(per[q].ms) })); }
    return this;
  }
  /** One quarter made, not kept (what a helper does). */
  make(b: any, p: Part, seed: number) {
    const recipe = { ...F.fillTemplate(p.way).recipe, ...(p.recipe ?? {}) }, numbers = { ...TB.townDefaults(p.way), mainEvery: 0, ...(p.numbers ?? {}) }, ring = inset(b.ring, 1); if (!ring) return null;
    try { const made = TM.townTried(this.w, this.id, ring, recipe, numbers, seed); return made.streets.length || made.buildings.length ? { made, ring, recipe, numbers } : null; } catch (e) { return null; }
  }
  /** The same as `build`, the quarters made by `n` helpers at once and kept here as they come. */
  async buildWide(blocks: any[], parts: Part[], dflt: Part, seed: number, file: string, n: number) {
    const t0 = performance.now(), per: any = {}; let nb = 0, ns = 0, km = 0, done = 0, keep = 0, diffs: any[] = [];
    blocks.forEach((b, k) => { const p = this.partOf(b, parts) ?? dflt, w = per[p.name] ??= { blocks: 0, km2: 0, buildings: 0, streets: 0 }; b.part = p; w.blocks++; w.km2 += b.area / 1e6; if (p.park) this.park(b, p.park, seed + k); });
    await Promise.all(Array.from({ length: n }, (_, me) => new Promise<void>((ok, no) => {
      const wk = new Worker(file, { workerData: { me, n }, resourceLimits: { maxOldGenerationSizeMb: 3000 } });
      wk.on('error', no); wk.on('exit', () => ok());
      wk.on('message', (m: any) => {
        const t = performance.now(), b = blocks[m.k], p = b.part, x = m.x; done++; if (done % 60 === 0) console.log('...', done, 'quarters', ((performance.now() - t0) / 1000).toFixed(1), 's', nb);
        if (!x) return; const r = F.fillOnMap(this.w, this.id, x.made, p.name, undefined, { template: p.way, outline: x.ring, inset: 0, recipe: x.recipe, seed, town: { v: TB.TOWN_VERSION, numbers: x.numbers } }); diffs.push(...r.diffs); if (diffs.length > 1500) this.save({ label: 'Build', diffs: diffs.splice(0), result: null });
        nb += x.made.buildings.length; ns += x.made.streets.length; per[p.name].buildings += x.made.buildings.length; per[p.name].streets += x.made.streets.length;
        for (const s of x.made.streets) for (let i = 2; i < s.geom.length; i += 2) km += Math.hypot(s.geom[i] - s.geom[i - 2], s.geom[i + 1] - s.geom[i - 1]) / 1000; keep += performance.now() - t;
      });
    })));
    if (diffs.length) this.save({ label: 'Build', diffs, result: null });
    const s = (performance.now() - t0) / 1000; Object.assign(this.made, { buildings: nb, streets: ns, km, buildS: s, km2: blocks.reduce((q, b) => q + b.area / 1e6, 0), parts: per });
    console.log(`built ${blocks.length} quarters by ${n} helpers, ${nb} buildings, ${ns} streets, ${km.toFixed(0)} km in ${s.toFixed(1)} s (keeping ${(keep / 1000).toFixed(1)} s)`); for (const q in per) console.log('  ', q, JSON.stringify({ ...per[q], km2: +per[q].km2.toFixed(1) }));
  }
  park(b: any, id: string, seed: number) {
    const ring = inset(b.ring, 9) ?? b.ring, r = SI.siteFrom({ ...SI.siteTemplate(id).recipe, paths: b.area > 1e6 ? 22 : b.area > 2e5 ? 45 : 140, trees: 26 }), made = SI.siteIn(ring, r, seed);
    try { this.save(SI.siteOnMap(this.w, this.id, made, 'Park')); } catch (e) { console.log('park', String(e).slice(0, 160)); }
  }
  /** How dense, painted along a line (per cent). */
  dense(points: number[], radius: number, value: number) { const pts: Array<[number, number]> = []; for (let i = 0; i < points.length; i += 2) pts.push([points[i], points[i + 1]]); this.save(PA.paintDense(this.w, this.id, pts, radius, value)); return this; }
  skyline(peaks: any[], ask: any = {}) { const t = performance.now(), made = SK.skylineOf(this.w, this.id, peaks, { ...SK.SKYLINE_ASK, ...ask }); this.save(SK.skylineOnMap(this.w, made)); console.log(`skyline: ${made.inside} inside, ${made.rises.length} rise, tallest ${made.tallest} in ${Math.round(performance.now() - t)} ms`); return this; }
  name(text: string, x: number, y: number, cls = 'district', size?: number) { this.add([{ kind: 'label', name: text, geom: [x, y], props: { cls, ...(size ? { size } : {}) } }], 'Name'); return this; }
  /** What a hand paints, kept for the picture of the plan. */
  sketch(o: any) { writeFileSync(join(this.dir, '..', `${o.id}.json`), JSON.stringify(o)); return this; }
  done(extra: any = {}) {
    try { this.db.settleHistory(); } catch {}
    this.reg.closeAll(); console.log('TOTAL', JSON.stringify({ ...this.made, parts: undefined, km2: +(this.made.km2 ?? 0).toFixed(1), km: Math.round(this.made.km ?? 0), buildS: +(this.made.buildS ?? 0).toFixed(1), things: flat.thingCount(this.w, this.id), ...extra }));
  }
}
const { Tx: TxOf } = await import(S + 'world-model/world.ts');
/** A block's ring cleaned (no two points on one spot) and drawn in by d metres. */
export function inset(ring: Ring, d: number): Ring | null {
  let g: number[] = [];
  for (let i = 0; i < ring.length; i += 2) { const n = g.length; if (n && Math.hypot(ring[i] - g[n - 2], ring[i + 1] - g[n - 1]) < 2.5) continue; g.push(ring[i], ring[i + 1]); }
  while (g.length > 6 && Math.hypot(g[0] - g[g.length - 2], g[1] - g[g.length - 1]) < 2.5) g = g.slice(0, -2);
  // (Spikes out and back go.)
  for (let again = true; again && g.length > 8; ) { again = false; const n = g.length / 2; for (let i = 0; i < n; i++) { const h = (i + n - 1) % n, j = (i + 1) % n, ax = g[2 * i] - g[2 * h], ay = g[2 * i + 1] - g[2 * h + 1], bx = g[2 * j] - g[2 * i], by = g[2 * j + 1] - g[2 * i + 1]; if ((ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1) < -0.985) { g.splice(2 * i, 2); again = true; break; } } }
  for (const q of [d, d * 0.6, d * 0.3]) { const r = LK.insetBy(g, q, sign(g)); if (r) return r; }
  // (Where a corner folds, the points that fold go, one after the other.)
  for (let k = 0; k < 60 && g.length > 8; k++) {
    const n = g.length / 2; let worst = -1, wl = Infinity;
    for (let i = 0; i < n; i++) { const h = (i + n - 1) % n, j = (i + 1) % n, l = Math.min(Math.hypot(g[2 * i] - g[2 * h], g[2 * i + 1] - g[2 * h + 1]), Math.hypot(g[2 * j] - g[2 * i], g[2 * j + 1] - g[2 * i + 1])); if (l < wl) { wl = l; worst = i; } }
    g.splice(2 * worst, 2); const r = LK.insetBy(g, d, sign(g)); if (r) return r;
  }
  return null;
}
export const ss = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const smin = (a: number, b: number, k: number) => { const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k)); return b * (1 - h) + a * h - k * h * (1 - h); };
/** A road that follows the water, `off` metres inland, from a place on; `on` says how long it goes on. */
export function along(shore: (x: number, y: number) => number, x: number, y: number, off: number, step: number, on: (x: number, y: number) => boolean, dir = 1): number[] {
  const out: number[] = [];
  for (let k = 0; k < 4000; k++) { const e = step / 3, gx = (shore(x + e, y) - shore(x - e, y)) / (2 * e), gy = (shore(x, y + e) - shore(x, y - e)) / (2 * e), g = Math.hypot(gx, gy) || 1, o = shore(x, y) - off; x -= (gx / g) * o * 0.6; y -= (gy / g) * o * 0.6; if (k > 8 && !on(x, y)) break; if (k % 3 === 0) out.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10); x += dir * (gy / g) * step; y -= dir * (gx / g) * step; }
  return out;
}
export const ROOT = process.env.EX + '/projects';
/** A design: its land and main roads alone in one project (the plan's picture), and the built city in another. */
export function design(id: string, title: string, start: (c: City) => void, build: (c: City) => void) {
  const t = performance.now(), a = new City(join(ROOT, id), 'plan'); console.log = ((l) => (...x: any[]) => l(`[${id}]`, ...x))(console.log);
  start(a); a.done(); const b = new City(join(ROOT, id), 'built'); start(b); build(b); b.done(); console.log(title, 'all in', ((performance.now() - t) / 1000).toFixed(1), 's');
}
export const sign = (g: Ring): 1 | -1 => { let s = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; return s >= 0 ? 1 : -1; };
