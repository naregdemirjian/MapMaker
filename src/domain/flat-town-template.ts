// A whole city from a template (D8086, step T7 of `docs/research/flat-maps/land-and-towns/BUILD-PLAN.md`): the user
// says where and how wide, and a plan is proposed that reads the land: named parts, their ways, main roads, a centre,
// all as if painted by hand. How: the land round the place is read on a grid; the city grows out of its centre by the
// cheapest way (water closes it, steep ground is dear, some directions go faster, by the roll) until it is as wide as
// asked; it falls into districts, and each is given a way by where it lies. So no part lies in the sea, and none is a
// ring. Pure: a map's land in, a plan out; the last function puts it on the map as one step.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import { flatOf, frameOf, thingsOf } from './flat.ts';
import { heightAt, type Heights } from './flat-ground.ts';
import { noise } from './flat-noise.ts';
import { layoutGround, type LayoutId, type LayoutNumbers } from './flat-layout.ts';
import { cityAsk, layCity, layoutForCity, TOWN_AT_ONCE } from './flat-town-city.ts';
import { ringsArea, traced, type Rings } from './flat-town-parts.ts';
import { changeTown, hashNumber, newTown, partedOf, townsOf, type CityLayout, type Town, type TownPart, type TownWish } from './flat-town-plan.ts';
import { APP_WAYS, MIDDLE } from './flat-town-ways.ts';

type Pt = readonly [number, number];
type Box = [number, number, number, number];

export type TemplateId = 'round' | 'port' | 'grid' | 'centres' | 'river' | 'village' | 'port-town' | 'hill-town';
export interface TownTemplate {
  id: string; name: string; /** One plain line. */ hint: string;
  /** How wide it usually is, at least, and at most (metres). */
  usual: number; least: number; most: number;
  /** An old town: after the modern ones in the list. */
  old?: boolean;
}
/** The app's own: common real kinds, as starting points (D387, D388); the modern ones first (the user, 28 December). */
export const TEMPLATES: ReadonlyArray<TownTemplate & { id: TemplateId }> = [
  { id: 'round', name: 'City round a centre', hint: 'Towers, courtyard blocks, row houses, gardens', usual: 24000, least: 3000, most: 100000 },
  { id: 'port', name: 'Port city', hint: 'A harbour on the nearest water, the centre behind', usual: 20000, least: 3000, most: 100000 },
  { id: 'grid', name: 'City on a grid', hint: 'Straight main roads, towers in the middle', usual: 24000, least: 3000, most: 100000 },
  { id: 'centres', name: 'City of several centres', hint: 'One great, four to six small, motorways between', usual: 40000, least: 25000, most: 120000 },
  { id: 'river', name: 'City along a river', hint: 'Long, on both banks of the nearest river', usual: 20000, least: 3000, most: 100000 },
  { id: 'village', name: 'Village', hint: 'Small houses on lanes, gardens round them', usual: 700, least: 250, most: 3000, old: true },
  { id: 'port-town', name: 'Port town', hint: 'An old town at the water\'s edge', usual: 1800, least: 600, most: 8000, old: true },
  { id: 'hill-town', name: 'Hill town', hint: 'An old town on the nearest height', usual: 1000, least: 400, most: 5000, old: true },
];
export const templateById = (id: string): TownTemplate | null => TEMPLATES.find((t) => t.id === id) ?? null;

/** What of a map a proposal goes by. */
export interface TemplateLand {
  hs: Heights | null; sea: number; frame: Box;
  lakes: Array<{ ring: number[]; box: Box }>; rivers: Array<{ ring: number[]; box: Box }>;
  /** The rivers' own lines. */
  courses: number[][];
  /** The ground of the map's other cities: none of it is taken. */
  taken: Rings;
}
export function templateLand(world: World, spaceId: string, but = ''): TemplateLand | null {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) return null;
  const g = layoutGround(world, spaceId);
  return { hs: g.hs, sea: g.sea, frame: frameOf(f), lakes: g.lakes as TemplateLand['lakes'], rivers: g.rivers as TemplateLand['rivers'], courses: thingsOf(world, spaceId).filter((t) => t.kind === 'river' && t.geom.length >= 4).map((t) => t.geom), taken: townsOf(world, spaceId).filter((t) => t.id !== but).flatMap((t) => t.rings) };
}
/** How wide a template is where a place is only clicked: as wide as such cities are, or as the map has room for (null: the map is too small for it). */
export function usualAcross(t: TownTemplate, frame: Box): number | null {
  const room = 0.8 * Math.min(frame[2] - frame[0], frame[3] - frame[1]), most = 0.95 * Math.max(frame[2] - frame[0], frame[3] - frame[1]);
  return most < t.least ? null : Math.round(Math.max(t.least, Math.min(t.usual, room)));
}

/** A plan proposed: what a town is asked to be. */
export interface Proposal {
  name: string; rings: Rings; rest: TownWish; parts: TownPart[]; centre: [number, number] | null; clear: Rings;
  mains: Town['mains']; layout?: CityLayout; every: number; edge: boolean;
  /** How wide it came out (metres). */
  across: number;
  /** What is to be said of it. */
  said: string;
}
export interface Refused { no: string }

// ------------------------------------------------------------------------------------------------ the land on a grid

function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
type Rnd = () => number;

/** The land round a place, square cells (row 0 the southernmost, as `traced` has them). */
export class Lay {
  readonly n: number; readonly N: number; readonly x0: number; readonly y0: number; readonly cell: number;
  /** The sea or a lake; a river; no ground for a city (off the map, another city's). */
  readonly wet: Uint8Array; readonly stream: Uint8Array; readonly off: Uint8Array;
  readonly z: Float32Array; /** Per cent. */ readonly slope: Float32Array;
  constructor(land: TemplateLand, mid: Pt, half: number, cell: number) {
    const n = (this.n = Math.ceil((2 * half) / cell)), N = (this.N = n * n);
    this.cell = cell; this.x0 = mid[0] - (n / 2) * cell; this.y0 = mid[1] - (n / 2) * cell;
    this.wet = new Uint8Array(N); this.stream = new Uint8Array(N); this.off = new Uint8Array(N); this.z = new Float32Array(N); this.slope = new Float32Array(N);
    const [fx0, fy0, fx1, fy1] = land.frame, { hs, sea } = land;
    for (let i = 0; i < N; i++) {
      const x = this.x(i), y = this.y(i);
      if (x < fx0 + cell || y < fy0 + cell || x > fx1 - cell || y > fy1 - cell) { this.off[i] = 1; if (x < fx0 || y < fy0 || x > fx1 || y > fy1) continue; }
      if (hs) { const h = heightAt(hs, x, y); this.z[i] = Math.max(sea, h); if (h < sea) this.wet[i] = 1; }
    }
    for (const w of land.lakes) this.fill(w.ring, (i) => { this.wet[i] = 1; });
    for (const w of land.rivers) this.fill(w.ring, (i) => { this.stream[i] = 1; });
    // (A river thinner than a cell too, by its line.)
    this.along(land.courses, (i) => { this.stream[i] = 1; });
    for (const g of land.taken) this.fill(g, (i) => { this.off[i] = 1; });
    if (hs) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c, a = c > 0 && !this.edge(i - 1) ? i - 1 : i, b = c < n - 1 && !this.edge(i + 1) ? i + 1 : i, d = r > 0 && !this.edge(i - n) ? i - n : i, e = r < n - 1 && !this.edge(i + n) ? i + n : i;
      this.slope[i] = 100 * Math.hypot(b > a ? (this.z[b] - this.z[a]) / ((b - a) * cell) : 0, e > d ? (this.z[e] - this.z[d]) / (((e - d) / n) * cell) : 0);
    }
  }
  /** Off the map: no height is known there. */
  private edge(i: number): boolean { return this.off[i] === 1 && this.z[i] === 0; }
  x(i: number): number { return this.x0 + ((i % this.n) + 0.5) * this.cell; }
  y(i: number): number { return this.y0 + (Math.floor(i / this.n) + 0.5) * this.cell; }
  at(x: number, y: number): number { const c = Math.floor((x - this.x0) / this.cell), r = Math.floor((y - this.y0) / this.cell); return c < 0 || r < 0 || c >= this.n || r >= this.n ? -1 : r * this.n + c; }
  /** The cells whose middle lies in a ring. */
  fill(g: readonly number[], put: (i: number) => void): void {
    const { n, cell, x0, y0 } = this;
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < g.length; i += 2) { lo = Math.min(lo, g[i]); hi = Math.max(hi, g[i]); }
    for (let r = Math.max(0, Math.floor((lo - y0) / cell - 0.5)); r <= Math.min(n - 1, Math.ceil((hi - y0) / cell - 0.5)); r++) {
      const y = y0 + (r + 0.5) * cell, xs: number[] = [];
      for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if (g[i + 1] > y !== g[j + 1] > y) xs.push(g[i] + ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]));
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.max(0, Math.ceil((xs[k] - x0) / cell - 0.5)); c < n && x0 + (c + 0.5) * cell < xs[k + 1]; c++) put(r * n + c);
    }
  }
  /** The cells some lines run through. */
  along(lines: ReadonlyArray<readonly number[]>, put: (i: number) => void): void {
    for (const g of lines) for (let i = 0; i + 3 < g.length; i += 2) { const m = Math.max(1, Math.ceil(Math.hypot(g[i + 2] - g[i], g[i + 3] - g[i + 1]) / (0.7 * this.cell))); for (let k = 0; k <= m; k++) { const j = this.at(g[i] + ((g[i + 2] - g[i]) * k) / m, g[i + 1] + ((g[i + 3] - g[i + 1]) * k) / m); if (j >= 0) put(j); } }
  }
  /** How far each cell is from the cells said, metres (straight and slanting steps). */
  from(on: (i: number) => boolean): Float32Array {
    const { n, N, cell } = this, d = new Float32Array(N), B = cell * Math.SQRT2;
    for (let i = 0; i < N; i++) d[i] = on(i) ? 0 : 1e9;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const i = r * n + c; let v = d[i]; if (c) v = Math.min(v, d[i - 1] + cell); if (r) { v = Math.min(v, d[i - n] + cell); if (c) v = Math.min(v, d[i - n - 1] + B); if (c < n - 1) v = Math.min(v, d[i - n + 1] + B); } d[i] = v; }
    for (let r = n - 1; r >= 0; r--) for (let c = n - 1; c >= 0; c--) { const i = r * n + c; let v = d[i]; if (c < n - 1) v = Math.min(v, d[i + 1] + cell); if (r < n - 1) { v = Math.min(v, d[i + n] + cell); if (c < n - 1) v = Math.min(v, d[i + n + 1] + B); if (c) v = Math.min(v, d[i + n - 1] + B); } d[i] = v; }
    return d;
  }
  /** The mean of a value in a square round each cell, `r` cells to each side. */
  mean(v: ArrayLike<number>, r: number): Float32Array {
    const { n, N } = this, W = n + 1, s = new Float64Array(W * W), out = new Float32Array(N);
    for (let y = 0; y < n; y++) for (let x = 0, row = 0; x < n; x++) { row += v[y * n + x]; s[(y + 1) * W + x + 1] = s[y * W + x + 1] + row; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.max(0, x - r), b = Math.min(n, x + r + 1), c = Math.max(0, y - r), d = Math.min(n, y + r + 1); out[y * n + x] = (s[d * W + b] - s[c * W + b] - s[d * W + a] + s[c * W + a]) / ((b - a) * (d - c)); }
    return out;
  }
  /** Cells that hang together: each one's patch (−1: none), and how many cells each patch has. */
  patches(on: (i: number) => boolean, same: (i: number, j: number) => boolean = () => true): { of: Int32Array; size: number[] } {
    const { n, N } = this, of = new Int32Array(N).fill(-1), size: number[] = [], list: number[] = [];
    for (let s = 0; s < N; s++) {
      if (of[s] >= 0 || !on(s)) continue;
      const p = size.length; list.length = 0; list.push(s); of[s] = p;
      for (let k = 0; k < list.length; k++) { const i = list[k], c = i % n; for (const j of [c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < N && of[j] < 0 && on(j) && same(i, j)) { of[j] = p; list.push(j); } }
      size.push(list.length);
    }
    return { of, size };
  }
  /** The cheapest way to every cell from the places given, each with what it starts at: metres, times what the ground costs (0: closed). */
  spread(from: ReadonlyArray<readonly [number, number]>, cost: Float32Array): Float64Array {
    const { n, N, cell } = this, d = new Float64Array(N).fill(Infinity), hk: number[] = [], hi: number[] = [];
    const push = (k: number, i: number) => { let a = hk.length; hk.push(k); hi.push(i); while (a > 0) { const p = (a - 1) >> 1; if (hk[p] <= k) break; hk[a] = hk[p]; hi[a] = hi[p]; a = p; } hk[a] = k; hi[a] = i; };
    const pop = (): number => { const top = hi[0], k = hk.pop()!, i = hi.pop()!, m = hk.length; if (m) { let a = 0; for (;;) { let b = 2 * a + 1; if (b >= m) break; if (b + 1 < m && hk[b + 1] < hk[b]) b++; if (hk[b] >= k) break; hk[a] = hk[b]; hi[a] = hi[b]; a = b; } hk[a] = k; hi[a] = i; } return top; };
    for (const [i, k] of from) if (i >= 0 && cost[i] > 0 && k < d[i]) { d[i] = k; push(k, i); }
    const done = new Uint8Array(N);
    while (hk.length) {
      const i = pop();
      if (done[i]) continue;
      done[i] = 1;
      const c = i % n, r = (i - c) / n;
      for (const [dc, dr, len, a, b] of STEPS) {
        const x = c + dc, y = r + dr;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const j = y * n + x;
        if (done[j] || !(cost[j] > 0) || (a !== null && (!(cost[(r + a[1]) * n + c + a[0]] > 0) || !(cost[(r + b![1]) * n + c + b![0]] > 0)))) continue;
        const v = d[i] + len * cell * 0.5 * (cost[i] + cost[j]);
        if (v < d[j]) { d[j] = v; push(v, j); }
      }
    }
    return d;
  }
}
/** Steps to the sixteen cells round one (the long ones only where the two cells between are open): ways as nearly round as may be. */
const STEPS: Array<[number, number, number, [number, number] | null, [number, number] | null]> = [];
for (const [c, r] of [[1, 0], [1, 1], [2, 1], [1, 2]] as const) for (const [sc, sr] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
  const far = c + r === 3;
  STEPS.push([c * sc, r * sr, Math.hypot(c, r), far ? [c === 2 ? sc : 0, r === 2 ? sr : 0] : null, far ? [sc, sr] : null]);
}
for (const s of [[0, 1], [0, -1]] as const) STEPS.push([s[0], s[1], 1, null, null]);

// ------------------------------------------------------------------------------------------------ where it goes

/** Water a harbour can lie on: the sea or a lake at least so many square metres; the land beside it nearest a place (null: there is none). A wide river does where there is no other. */
export function shoreNear(land: TemplateLand, at: Pt, least: number): [number, number] | null {
  const [x0, y0, x1, y1] = land.frame, half = Math.max(x1 - x0, y1 - y0) / 2, cell = half / 150, L = new Lay({ ...land, rivers: [], taken: [] }, [(x0 + x1) / 2, (y0 + y1) / 2], half, cell), { n, N } = L;
  const inside = (i: number) => { const x = L.x(i), y = L.y(i); return x > x0 && y > y0 && x < x1 && y < y1; }, p = L.patches((i) => L.wet[i] === 1 && inside(i));
  let best = Infinity, out: [number, number] | null = null;
  for (let i = 0; i < N; i++) {
    if (L.wet[i] || L.off[i]) continue;
    const c = i % n, wet = [c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1, i - n, i + n].some((j) => j >= 0 && j < N && p.of[j] >= 0 && p.size[p.of[j]] * cell * cell >= least);
    if (!wet) continue;
    const d = Math.hypot(L.x(i) - at[0], L.y(i) - at[1]);
    if (d < best) { best = d; out = [L.x(i), L.y(i)]; }
  }
  return out;
}
/** The place on some lines nearest to one. */
function nearestOn(lines: ReadonlyArray<readonly number[]>, at: Pt): { p: [number, number]; d: number } | null {
  let best: { p: [number, number]; d: number } | null = null;
  for (const g of lines) for (let i = 0; i + 3 < g.length; i += 2) {
    const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((at[0] - g[i]) * dx + (at[1] - g[i + 1]) * dy) / l2)), x = g[i] + t * dx, y = g[i + 1] + t * dy, d = Math.hypot(x - at[0], y - at[1]);
    if (!best || d < best.d) best = { p: [x, y], d };
  }
  return best;
}
/** Something that goes up and down round a centre, −1 to 1, by lot. */
const wave = (rnd: Rnd) => { const k = [2, 3, 5], a = k.map(() => 0.4 + 0.6 * rnd()), ph = k.map(() => rnd() * Math.PI * 2), t = a[0] + a[1] + a[2]; return (th: number) => (a[0] * Math.cos(k[0] * th + ph[0]) + a[1] * Math.cos(k[1] * th + ph[1]) + a[2] * Math.cos(k[2] * th + ph[2])) / t; };

// ------------------------------------------------------------------------------------------------ the parts' kinds

/** What a district can be; the ground left over is the city's own way. */
type Kind = 'rest' | 'towers' | 'courts' | 'rows' | 'slabs' | 'closes' | 'lanes' | 'old' | 'walled' | 'lots' | 'harbour';
const KINDS: Kind[] = ['rest', 'towers', 'courts', 'rows', 'slabs', 'closes', 'lanes', 'old', 'walled', 'lots', 'harbour'];
/** What a part of a kind is called where there is one of it, and with where it lies before it ("North estate"): each name calls its way. */
const CALLED: Record<Exclude<Kind, 'rest'>, [string, string]> = {
  towers: ['Downtown', 'centre'], courts: ['Inner city', 'blocks'], rows: ['Row houses', 'row houses'], slabs: ['Estate', 'estate'], closes: ['Closes', 'closes'], lanes: ['Lanes', 'lanes'],
  old: ['Old quarter', 'old quarter'], walled: ['Old town', 'old town'], lots: ['Gardens', 'gardens'], harbour: ['Harbour', 'harbour'],
};
export const DIRECTIONS = ['East', 'North-east', 'North', 'North-west', 'West', 'South-west', 'South', 'South-east'];
/** A harbour's sheds: large flat buildings of one to three storeys standing free, as the way for estates has them stand. */
function sheds(): TownWish['own'] {
  const w = APP_WAYS.find((x) => x.id === 'slabs')!;
  return { recipe: { ...w.recipe, short: 150, long: 320, street: 'road', kind: 'warehouse', width: 95, depth: 42, gap: 18, unequal: 5, askew: 0, cover: 34, joined: 15 }, numbers: { ...w.numbers, floors: [1, 3] } };
}
interface District { x: number; y: number; g: number; /** How far out: 0 the centre, 1 the edge. */ u: number; th: number; lot: number; kind: Kind; cells: number; /** The square of a grid it is. */ sq?: [number, number]; /** One of several centres. */ of?: number }

// ------------------------------------------------------------------------------------------------ the proposal

/** Cells across the city. */
const FINE = 170;
/**
 * A city of a template's kind proposed at a place, so many metres across, by a roll: the same asking gives the same
 * plan. Where it cannot be (no land, no water for a harbour), why.
 */
export function propose(land: TemplateLand, t: TownTemplate, at: Pt, across: number, roll = 1): Proposal | Refused {
  const id = t.id as TemplateId, rnd = mulberry(hashNumber(`${id}|${roll}|${Math.round(at[0] / 10)}|${Math.round(at[1] / 10)}`)), port = id === 'port' || id === 'port-town', old = !!t.old;
  let mid: Pt = at, said = '';
  const away = (p: Pt, what: string) => { const d = Math.hypot(p[0] - at[0], p[1] - at[1]); if (d > 0.35 * across) said = `${what}, ${d >= 10000 ? `${Math.round(d / 1000)} km` : d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`} from where you clicked.`; };
  let onRiver = false;
  if (port) {
    const s = shoreNear(land, at, (0.12 * across) ** 2);
    if (s) { mid = s; away(s, 'Its harbour lies on the nearest water'); }
    else {
      const r = nearestOn(land.courses, at);
      if (!r) return { no: `${t.name}: there is no water on this map for a harbour (the sea, a lake or a river).` };
      mid = r.p; onRiver = true; away(r.p, 'Its harbour lies on the nearest river');
    }
  }
  const course = id === 'river' ? nearestOn(land.courses, at) : null;
  if (course) { mid = course.p; away(course.p, 'It lies on the nearest river'); }
  const cell = across / FINE, L = new Lay(land, mid, 0.92 * across, cell), { n, N } = L;

  // What the ground costs: steep ground dear, too steep closed; a river is crossed by bridges.
  const [easy, dear, most] = id === 'hill-town' ? [25, 45, 70] : old ? [12, 25, 45] : [6, 15, 30], cost = new Float32Array(N);
  for (let i = 0; i < N; i++) { const s = L.slope[i]; cost[i] = L.wet[i] || L.off[i] || s > most ? 0 : (s <= easy ? 1 : s <= dear ? 1 + (0.8 * (s - easy)) / (dear - easy) : 1.8 + (3.2 * (s - dear)) / (most - dear)) * (L.stream[i] ? 2.2 : 1); }
  const lands = L.patches((i) => cost[i] > 0), needs = Math.min(0.1 * (across / cell) ** 2, lands.size.reduce((a, b) => Math.max(a, b), 0)), open = (i: number) => lands.of[i] >= 0 && lands.size[lands.of[i]] >= needs;
  if (!lands.size.length || needs * cell * cell < 0.004 * across * across) return { no: 'There is no land here for it: click on land, or drag it smaller.' };

  // Where the wide water is, and the harbour: on the shore nearest, rather in a bay, level ground behind it.
  const pools = L.patches((i) => (onRiver ? L.stream[i] === 1 || L.wet[i] === 1 : L.wet[i] === 1)), wide = (i: number) => pools.of[i] >= 0 && (onRiver || pools.size[pools.of[i]] >= Math.min(200, 0.006 * (across / cell) ** 2));
  const shore = L.from(wide), rough = L.mean(L.slope, Math.max(1, Math.round(0.02 * across / cell))), dist = (i: number, p: Pt) => Math.hypot(L.x(i) - p[0], L.y(i) - p[1]);
  const least = (score: (i: number) => number): number => { let best = Infinity, k = -1; for (let i = 0; i < N; i++) { if (!open(i)) continue; const s = score(i); if (s < best) { best = s; k = i; } } return k; };
  const lot = rnd() * 1000, by = (i: number, size: number, s: number) => 2 * noise(L.x(i) + lot * size, L.y(i), size, s) - 1;
  let quay = -1, centre = -1;
  /** How far the harbour reaches along the water, both ways, and inland. */
  const len = (old ? 0.22 : 0.15 + 0.07 * rnd()) * across, depth = (old ? 0.05 : 0.042 + 0.018 * rnd()) * across;
  if (port) {
    const dry = L.mean(Float32Array.from(L.wet, (v, i) => (v || L.stream[i] ? 0 : 1)), Math.round((0.07 * across) / cell));
    quay = least((i) => (shore[i] > 1.6 * cell ? Infinity : dist(i, mid) / (0.2 * across) - 1.1 * dry[i] + rough[i] / 12 + 0.25 * by(i, 0.1 * across, 5)));
    if (quay < 0) return { no: `${t.name}: no shore here that a harbour could lie on.` };
    // (The centre behind it: level ground, not at the very edge of the water.)
    const reach = L.spread([[quay, 0]], cost), back = 1.35 * depth + (0.045 + 0.03 * rnd()) * across;
    centre = least((i) => (reach[i] > 0.25 * across || shore[i] < 1.2 * depth + 0.02 * across ? Infinity : (4 * Math.abs(reach[i] - back)) / back + rough[i] / 4));
    if (centre < 0) centre = quay;
  } else if (id === 'hill-town') {
    // (The height: above the land round it, not too far away.)
    const round = L.mean(L.z, Math.round((0.45 * across) / cell)), top = L.mean(L.z, Math.max(1, Math.round((0.05 * across) / cell)));
    let up = 1; for (let i = 0; i < N; i++) if (open(i)) up = Math.max(up, top[i] - round[i]);
    centre = least((i) => (dist(i, at) > 0.75 * across ? Infinity : (-3 * (top[i] - round[i])) / up + dist(i, at) / (0.6 * across)));
  } else if (course) {
    const bank = L.from((i) => L.stream[i] === 1 || L.wet[i] === 1), line = stamped(L, land.courses);
    centre = least((i) => (dist(i, mid) > 0.25 * across || Math.min(bank[i], line[i]) < Math.max(cell, 0.012 * across) ? Infinity : line[i] / (0.03 * across) + rough[i] / 4 + dist(i, mid) / (0.12 * across)));
  }
  if (centre < 0) centre = least((i) => dist(i, at) / (0.1 * across) + rough[i] / 5 + (shore[i] < 0.03 * across ? 1 : 0));
  if (centre < 0) return { no: 'There is no land here for it: click on land, or drag it smaller.' };
  if (!port && !course) away([L.x(centre), L.y(centre)], id === 'hill-town' ? 'It takes the nearest height' : 'It lies on the nearest land');
  const cx = L.x(centre), cy = L.y(centre);

  // Growing: some directions faster than others, no two alike; along the shore, along the river, down the hill.
  const lobes = wave(rnd), lobe = id === 'grid' ? 0.18 : old ? 0.25 : 0.38, bumps = id === 'grid' ? 0.2 : 0.42, grown = new Float32Array(N), line = course ? stamped(L, land.courses) : null;
  let deep = 1; if (id === 'hill-town') for (let i = 0; i < N; i++) if (cost[i] > 0 && dist(i, [cx, cy]) < 0.5 * across) deep = Math.max(deep, L.z[centre] - L.z[i]);
  for (let i = 0; i < N; i++) {
    if (!(cost[i] > 0)) continue;
    let m = Math.exp(bumps * (0.7 * by(i, 0.4 * across, 11) + 0.3 * by(i, 0.16 * across, 12)) * 1.6) / (1 + lobe * lobes(Math.atan2(L.y(i) - cy, L.x(i) - cx)));
    if (port) m *= 1 - 0.38 * Math.exp(-((shore[i] / (0.08 * across)) ** 2));
    if (id === 'river') m *= 1 + 2.4 * Math.min(1.4, line ? line[i] / (0.2 * across) : Math.abs(L.z[i] - L.z[centre]) / 40);
    if (id === 'hill-town') m *= 1 + 5 * Math.max(0, (L.z[centre] - L.z[i]) / deep - 0.25);
    grown[i] = cost[i] * m;
  }
  // (Several centres: the small ones first, spread over the ground round the great one; each grows a city of its own that meets the great one's.)
  const wideAt = (D: Float64Array, T: number) => { const lo = new Array<number>(8).fill(Infinity), hi = new Array<number>(8).fill(-Infinity); for (let i = 0; i < N; i++) if (D[i] <= T) { const c = i % n, r = (i - c) / n; for (let k = 0; k < 8; k++) { const v = c * COS[k] + r * SIN[k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } } let w = 0; for (let k = 0; k < 8; k++) w = Math.max(w, hi[k] - lo[k] + 1); return w * cell; };
  /** How far it grows till it is so wide. */
  const reachOf = (D: Float64Array): number => { let T = 0, far = 0; for (let i = 0; i < N; i++) if (D[i] < Infinity) far = Math.max(far, D[i]); for (let step = far / 2, k = 0; k < 18; k++, step /= 2) if (wideAt(D, T + step) <= across) T += step; return T; };
  const small: number[] = [], alone = L.spread([[centre, 0]], grown);
  if (id === 'centres') {
    const R = 0.5 * across, T0 = reachOf(alone), list: Array<{ i: number; s: number }> = [], many = 4 + Math.floor(3 * rnd());
    for (let k = 0; k < 9000; k++) { const i = Math.floor(rnd() * N); if (open(i) && alone[i] > 0.46 * T0 && alone[i] < 0.84 * T0 && dist(i, [cx, cy]) > 0.4 * R) list.push({ i, s: rough[i] / 5 + rnd() }); }
    list.sort((a, b) => a.s - b.s);
    for (const apart of [0.66 * R, 0.55 * R, 0.45 * R, 0.36 * R]) for (const { i } of list) if (small.length < many && small.every((j) => dist(i, [L.x(j), L.y(j)]) > apart)) small.push(i);
  }
  const cores = [centre, ...small], own = [alone, ...small.map((c) => L.spread([[c, 0]], grown))], D = L.spread(cores.map((c, k): [number, number] => [c, k ? 0.62 * own[0][c] : 0]), grown);

  const T = reachOf(D);
  const city = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (D[i] <= T) city[i] = 1;
  const long = Math.min(across, wideAt(D, T)), numbers = roads(id, long, rnd, L, cx, cy, shore, city);
  /** (On a grid: the square between main roads a cell lies in.) */
  const G = id === 'grid' ? { a: numbers!.numbers.apart, c: Math.cos((numbers!.numbers.turn * Math.PI) / 180), s: Math.sin((numbers!.numbers.turn * Math.PI) / 180) } : null;
  const square = (i: number): [number, number] => { const x = L.x(i) - cx, y = L.y(i) - cy; return [Math.floor((x * G!.c + y * G!.s) / G!.a), Math.floor((y * G!.c - x * G!.s) / G!.a)]; };
  if (G) {
    // (A city on a grid ends along its main roads: a square is in or out as most of it is.)
    const has = new Map<string, [number, number]>();
    for (let i = 0; i < N; i++) if (cost[i] > 0) { const q = square(i).join(), h = has.get(q) ?? has.set(q, [0, 0]).get(q)!; h[1]++; if (city[i]) h[0]++; }
    for (let i = 0; i < N; i++) if (cost[i] > 0) { const h = has.get(square(i).join())!; city[i] = h[0] >= 0.5 * h[1] && D[i] < 1.5 * T ? 1 : 0; }
  }
  // Necks and tails thinner than a district go; what then hangs on the centre stays. Ground it runs round is its own; steep hills in it are kept clear.
  const inner = L.from((i) => !city[i]), core = L.from((i) => inner[i] > 2.4 * cell);
  for (let i = 0; i < N; i++) if (city[i] && core[i] > 2.6 * cell) city[i] = 0;
  city[centre] = 1;
  const pieces = L.patches((i) => city[i] === 1); for (let i = 0; i < N; i++) if (city[i] && pieces.of[i] !== pieces.of[centre]) city[i] = 0;
  let all = 0; for (let i = 0; i < N; i++) all += city[i];
  const gaps = L.patches((i) => !city[i]), side = new Set<number>(), clear = new Uint8Array(N);
  for (let k = 0; k < n; k++) for (const i of [k, (n - 1) * n + k, k * n, k * n + n - 1]) if (!city[i]) side.add(gaps.of[i]);
  for (let i = 0; i < N; i++) if (!city[i] && !side.has(gaps.of[i]) && !L.wet[i] && !L.off[i]) { if (gaps.size[gaps.of[i]] > 0.004 * all) clear[i] = 1; city[i] = 1; }

  // Its districts, small near the centre and larger farther out, and each one's way.
  const U = new Float32Array(N), near = new Int8Array(N);
  for (let i = 0; i < N; i++) if (city[i]) { let best = Infinity; own.forEach((d, k) => { const v = d[i] / (k ? 0.36 : 1); if (v < best) { best = v; near[i] = k; } }); U[i] = Math.min(1.3, own[0][i] / T); }
  const districts = G ? squares(L, city, square, U, rnd, cx, cy) : scattered(L, city, U, rnd, cores, across, cx, cy), of = districts.of, list = districts.list;
  ways(id, list, rnd, across, cores, L, shore, own.map((d) => d), T);
  const kind = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (city[i]) kind[i] = KINDS.indexOf(list[of[i]].kind);
  // (A village has too few houses for districts: its middle has one smooth edge.)
  if (id === 'village') { const w = wave(rnd); for (let i = 0; i < N; i++) if (city[i]) kind[i] = KINDS.indexOf(U[i] < 0.56 + 0.1 * w(Math.atan2(L.y(i) - cy, L.x(i) - cx)) ? 'lanes' : 'rest'); }
  if (port) {
    // The harbour: along the water both ways from the quay, some way inland.
    const along = L.spread([[quay, 0]], cost), town = new Set([KINDS.indexOf('towers'), KINDS.indexOf('old')]);
    for (let i = 0; i < N; i++) if (city[i] && along[i] < len && shore[i] < depth * (1 + 0.35 * by(i, 0.12 * across, 21)) * (1 - 0.5 * (along[i] / len) ** 3) * (town.has(kind[i]) ? 0.75 : 1)) kind[i] = KINDS.indexOf('harbour');
  }
  // Patches too small to be a part go to the way beside them.
  for (let round = 0; round < 3; round++) {
    const p = L.patches((i) => city[i] === 1, (i, j) => kind[i] === kind[j]), beside = p.size.map(() => new Map<number, number>()), first = new Map<number, number>();
    for (let i = 0; i < N; i++) { if (p.of[i] < 0) continue; if (!first.has(p.of[i])) first.set(p.of[i], kind[i]); for (const j of [i + 1, i + n]) if (j < N && p.of[j] >= 0 && p.of[j] !== p.of[i]) { beside[p.of[i]].set(p.of[j], (beside[p.of[i]].get(p.of[j]) ?? 0) + 1); beside[p.of[j]].set(p.of[i], (beside[p.of[j]].get(p.of[i]) ?? 0) + 1); } }
    const to = p.size.map((s, k) => { const v = KINDS[first.get(k)!], few = v === 'towers' ? 0.0015 : v === 'harbour' || v === 'slabs' ? 0.005 : v === 'lots' ? 0.04 : id === 'centres' ? 0.02 : 0.012; if (s >= few * all || !beside[k].size) return -1; const b = [...beside[k]].sort((a, c) => c[1] - a[1])[0][0]; return p.size[b] > s ? first.get(b)! : -1; });
    if (to.every((v) => v < 0)) break;
    for (let i = 0; i < N; i++) if (p.of[i] >= 0 && to[p.of[i]] >= 0) kind[i] = to[p.of[i]];
  }

  // The outlines: the city's to just past the shore (its road along the water lies in it), each part's a little past the city's edge.
  const patch = L.patches((i) => city[i] === 1 && kind[i] > 0, (i, j) => kind[i] === kind[j]), grid = cell >= 20 ? 1 : cell >= 2 ? 10 : 100, tidy = (rings: Rings): Rings => rings.map((g) => g.map((v) => Math.round(v * grid) / grid)), biggest = (rings: Rings): Rings => { const m = rings.reduce((a, g) => Math.max(a, ringsArea([g])), 0); return tidy(rings.filter((g) => ringsArea([g]) >= 0.02 * m)); };
  const on = city.slice(), step = (v: Uint8Array | Int32Array, i: number) => { const c = i % n; for (const j of [c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < N && v[j] > 0) return v[j]; return 0; };
  for (let i = 0; i < N; i++) if (!city[i] && L.wet[i] && step(city, i)) on[i] = 1;
  const rings = biggest(traced(on, n, n, L.x0, L.y0, cell)), parts: Array<{ kind: Kind; rings: Rings; cells: number; x: number; y: number; near: number }> = [];
  let label = Int32Array.from(patch.of, (v) => v + 1);
  for (let k = 0; k < 3; k++) { const was = label.slice(); for (let i = 0; i < N; i++) if (!was[i] && !city[i]) label[i] = step(was, i); }
  for (let k = 0; k < patch.size.length; k++) {
    const mine = new Uint8Array(N);
    let x = 0, y = 0, m = 0, what = 0, by = Infinity;
    for (let i = 0; i < N; i++) if (label[i] === k + 1) { mine[i] = 1; if (city[i]) { what = kind[i]; x += L.x(i); y += L.y(i); m++; by = Math.min(by, dist(i, [cx, cy])); } }
    const g = biggest(traced(mine, n, n, L.x0, L.y0, cell));
    if (g.length && m) parts.push({ kind: KINDS[what], rings: g, cells: m, x: x / m, y: y / m, near: by });
  }
  label = new Int32Array(0);
  // (Painted from the largest to the smallest, so that one inside another lies over it; the centre and the harbour last.)
  const last = (k: Kind) => (k === 'towers' ? 2 : k === 'harbour' ? 1 : 0);
  parts.sort((a, b) => last(a.kind) - last(b.kind) || ringsArea(b.rings) - ringsArea(a.rings));
  const names = called(parts, cx, cy), hill = id === 'hill-town';
  const wish = (way: string, k?: Kind): TownWish => ({ way, dials: { ...MIDDLE }, seed: 1, ...(k === 'harbour' && !old ? { own: sheds() } : {}) });
  return {
    name: { round: 'City', port: 'Port city', grid: 'City', centres: 'City', river: 'River city', village: 'Village', 'port-town': 'Port town', 'hill-town': 'Hill town' }[id],
    rings, centre: [Math.round(cx), Math.round(cy)], clear: biggest(traced(clear, n, n, L.x0, L.y0, cell)),
    rest: { ...wish(hill ? 'lanes' : 'lots'), ground: hill ? { way: 'ease', steep: 18 } : { way: 'ease' } },
    parts: parts.map((p, k) => ({ id: `p${k + 1}`, name: names[k], rings: p.rings, ...wish(p.kind === 'harbour' ? (old ? 'rows' : 'slabs') : p.kind, p.kind) })),
    mains: numbers ? 'layout' : 'middle', ...(numbers ? { layout: { id: numbers.id, numbers: numbers.numbers, seed: 1 + Math.floor(rnd() * 900) } } : {}), every: id === 'village' ? Math.max(300, Math.min(900, Math.round(across / 18) * 10)) : old ? Math.max(200, Math.min(600, Math.round(across / 40) * 10)) : 800, edge: false, across: long, said,
  };
}
const COS = Array.from({ length: 8 }, (_, k) => Math.cos((k * Math.PI) / 8)), SIN = Array.from({ length: 8 }, (_, k) => Math.sin((k * Math.PI) / 8));

/** How far each cell is from some lines, metres. */
function stamped(L: Lay, lines: ReadonlyArray<readonly number[]>): Float32Array { const on = new Uint8Array(L.N); L.along(lines, (i) => { on[i] = 1; }); return L.from((i) => on[i] === 1); }

/** Districts scattered over the city, small near a centre and larger farther out: the cells nearest each, the lines between them a little bent. */
function scattered(L: Lay, city: Uint8Array, U: Float32Array, rnd: Rnd, cores: number[], across: number, cx: number, cy: number): { of: Int32Array; list: District[] } {
  const list: District[] = [], cells: number[] = [], of = new Int32Array(L.N).fill(-1);
  for (let i = 0; i < L.N; i++) if (city[i]) cells.push(i);
  const put = (i: number, g: number, core?: number) => list.push({ x: L.x(i), y: L.y(i), g, u: U[i], th: Math.atan2(L.y(i) - cy, L.x(i) - cx), lot: rnd(), kind: 'rest', cells: 0, ...(core !== undefined ? { of: core } : {}) });
  cores.forEach((i, k) => put(i, (k ? 0.045 : 0.06) * across, k));
  for (let k = 0; k < 6000 && cells.length; k++) { const i = cells[Math.floor(rnd() * cells.length)], g = across * (0.055 + 0.06 * Math.min(1, U[i])), x = L.x(i), y = L.y(i); if (list.every((d) => Math.hypot(d.x - x, d.y - y) > 0.42 * (g + d.g))) put(i, g); }
  const s = Math.floor(rnd() * 9000), size = 0.12 * across, bend = 0.05 * across;
  for (const i of cells) {
    const x = L.x(i) + bend * (noise(L.x(i), L.y(i), size, s) - 0.5) * 2, y = L.y(i) + bend * (noise(L.x(i), L.y(i), size, s + 1) - 0.5) * 2;
    let best = Infinity, k = 0;
    for (let j = 0; j < list.length; j++) { const d = list[j], v = ((d.x - x) ** 2 + (d.y - y) ** 2) / (d.g * d.g); if (v < best) { best = v; k = j; } }
    of[i] = k; list[k].cells++;
  }
  return { of, list };
}
/** The squares between a grid's main roads as districts. */
function squares(L: Lay, city: Uint8Array, square: (i: number) => [number, number], U: Float32Array, rnd: Rnd, cx: number, cy: number): { of: Int32Array; list: District[] } {
  const by = new Map<string, number>(), list: District[] = [], of = new Int32Array(L.N).fill(-1);
  for (let i = 0; i < L.N; i++) {
    if (!city[i]) continue;
    const sq = square(i), key = sq.join();
    let k = by.get(key);
    if (k === undefined) { k = list.length; by.set(key, k); list.push({ x: 0, y: 0, g: 1, u: 0, th: 0, lot: rnd(), kind: 'rest', cells: 0, sq }); }
    const d = list[k]; of[i] = k; d.cells++; d.x += L.x(i); d.y += L.y(i); d.u += U[i];
  }
  for (const d of list) { d.x /= d.cells; d.y /= d.cells; d.u /= d.cells; d.th = Math.atan2(d.y - cy, d.x - cx); }
  return { of, list };
}

/** Each district's way, by the template: how far out it lies, on which side, and the roll. */
function ways(id: TemplateId, list: District[], rnd: Rnd, across: number, cores: number[], L: Lay, shore: Float32Array, own: Float64Array[], T: number): void {
  const A = wave(rnd), B = wave(rnd), C = wave(rnd), dist = (a: District, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y), first = list.reduce((a, b) => (b.u < a.u ? b : a), list[0]);
  // (How far each reaches is moved by the roll, by the side, and a little by each district's own lot.)
  const k1 = 0.33 + 0.08 * rnd(), k2 = 0.6 + 0.1 * rnd(), side = (d: District, w: (th: number) => number, by: number, lot = 0.1) => by * w(d.th) + lot * (d.lot - 0.5);
  if (id === 'village' || id === 'port-town' || id === 'hill-town') {
    const in1 = id === 'village' ? 0.52 : id === 'hill-town' ? 0.5 : 0.42;
    for (const d of list) {
      const u = d.u;
      if (id === 'village') d.kind = d === first || u < in1 + side(d, A, 0.12) ? 'lanes' : 'rest';
      else if (id === 'hill-town') d.kind = d === first || u < in1 + side(d, A, 0.08) ? 'walled' : B(d.th) > 0.25 && u > 0.62 ? 'lots' : 'rest';
      else d.kind = d === first || u < in1 + side(d, A, 0.1) ? 'old' : u < 0.72 + side(d, B, 0.25) ? 'lanes' : 'rest';
    }
    return;
  }
  for (const d of list) {
    const u = d.u;
    d.kind = u < k1 + side(d, A, 0.13) ? 'courts' : B(d.th) > -0.2 && u < k2 + side(d, B, 0.12) ? 'rows' : u > 0.62 && C(d.th) > 0.4 ? 'closes' : 'rest';
  }
  if (id === 'grid') {
    // (Downtown: some squares at the crossing in the middle.)
    const reach = Math.max(1, Math.round(0.05 * across / Math.max(1, Math.sqrt(list[0].cells) * L.cell)));
    for (const d of list) { const [a, b] = d.sq!; if (a >= -reach && a < reach && b >= -reach && b < reach && (reach > 1 ? d.lot > 0.18 || (Math.abs(a + 0.5) < 1 && Math.abs(b + 0.5) < 1) : true)) d.kind = 'towers'; }
  } else {
    first.kind = 'towers';
    // (And one or two beside it, where they are near.)
    for (const d of list) if (d !== first && dist(d, first) < 0.09 * across && d.lot > 0.45) d.kind = 'towers';
  }
  if (id === 'centres') cores.slice(1).forEach((c, k) => {
    // (Each small centre: its own towers, blocks round them, row houses on one side.)
    const at = { x: L.x(c), y: L.y(c) }, th = rnd() * Math.PI * 2, near = own[k + 1];
    for (const d of list) {
      if (d.kind === 'towers') continue;
      const i = L.at(d.x, d.y), r = dist(d, at), v = i >= 0 ? near[i] : Infinity;
      if (d.of === k + 1) d.kind = 'towers';
      else if (r < 0.085 * across && v < 0.5 * T) d.kind = 'courts';
      else if (r < 0.15 * across && v < 0.6 * T && d.kind === 'rest' && Math.cos(Math.atan2(d.y - at.y, d.x - at.x) - th) > 0.1) d.kind = 'rows';
    }
  });
  if (id === 'river') for (const d of list) { const i = L.at(d.x, d.y); if (d.kind === 'rows' && i >= 0 && shore[i] < 0.05 * across && d.lot > 0.5) d.kind = 'courts'; }
  // An estate or two (in a city of many centres more), well apart, not by the centre.
  const many = id === 'centres' ? 3 + Math.floor(2 * rnd()) : 1 + Math.floor(2 * rnd()), picked: District[] = [], free = list.filter((d) => d.u > 0.45 && d.u < 0.92 && (d.kind === 'rest' || d.kind === 'rows' || d.kind === 'closes') && d.cells > 60).sort((a, b) => a.lot - b.lot);
  for (const d of free) if (picked.length < many && picked.every((q) => dist(q, d) > 0.3 * across)) { picked.push(d); d.kind = 'slabs'; }
}

/** The main roads for a city so long: the layout its template has, its numbers moved by the roll (null: an old town has none). */
function roads(id: TemplateId, long: number, rnd: Rnd, L: Lay, cx: number, cy: number, shore: Float32Array, city: Uint8Array): { id: LayoutId; numbers: LayoutNumbers } | null {
  const turn = (most: number) => Math.round((2 * rnd() - 1) * most), whole = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1)), near = (v: number, by: number) => { const p = v >= 1000 ? 100 : 10; return Math.max(p, Math.round((v * (1 + by * (2 * rnd() - 1))) / p) * p); };
  if (id === 'village' || id === 'port-town' || id === 'hill-town') return null;
  if (id === 'grid') { const n = layoutForCity('grid', long); return { id: 'grid', numbers: { ...n, apart: near(n.apart, 0.12), turn: rnd() < 0.5 ? 0 : turn(40), wideEvery: whole(3, 5), across: whole(0, 3) } }; }
  if (id === 'centres') { const n = layoutForCity('mesh', long); return { id: 'mesh', numbers: { ...n, motorways: near(n.motorways, 0.2), apart: near(n.apart, 0.15), turn: turn(45), bends: 10 * whole(1, 4) } }; }
  if (id === 'port' || id === 'river') {
    // (Roads along the water as far inland as the city goes, no more than its middle needs.)
    const n = layoutForCity('shore', long), far: number[] = [];
    for (let i = 0; i < L.N; i++) if (city[i]) far.push(shore[i]);
    far.sort((a, b) => a - b);
    const deep = far[Math.floor(0.9 * far.length)] ?? 0;
    // (All of them main roads, farther apart: with one wide one alone the borders of the centre and the harbour, wide too, were what was seen from afar.)
    if (deep < 1e8) { const apart = near(Math.max(1.7 * n.apart, deep / 7), 0.1); return { id: 'shore', numbers: { ...n, apart, follow: Math.max(2, Math.min(8, Math.round(deep / apart))), wideAt: 0, cross: near(1.25 * apart, 0.15) } }; }
  }
  if (rnd() < 0.65 && id === 'round') { const n = layoutForCity('rings', long); return { id: 'rings', numbers: { ...n, spokes: whole(6, 10), apart: near(n.apart, 0.12), turn: turn(180), bends: 10 * whole(3, 8) } }; }
  const n = layoutForCity('grown', long);
  return { id: 'grown', numbers: { ...n, roads: Math.max(6, n.roads + whole(-2, 3)), apart: near(n.apart, 0.15), turn: turn(180), bends: 10 * whole(4, 8) } };
}

/** The parts' names: what each kind is called; where there are more of a kind, by where they lie from the centre. */
function called(parts: ReadonlyArray<{ kind: Kind; x: number; y: number; /** How near it comes to the centre. */ near: number }>, cx: number, cy: number): string[] {
  const used = new Set<string>(), first = new Map<Kind, number>(), many = new Map<Kind, number>();
  parts.forEach((p, k) => {
    many.set(p.kind, (many.get(p.kind) ?? 0) + 1);
    const f = first.get(p.kind);
    if (f === undefined || p.near < parts[f].near) first.set(p.kind, k);
  });
  return parts.map((p, k) => {
    if (p.kind === 'rest') return '';
    const [one, more] = CALLED[p.kind], main = first.get(p.kind) === k && (many.get(p.kind) === 1 || p.kind === 'towers' || p.kind === 'courts');
    const where = DIRECTIONS[((Math.round(Math.atan2(p.y - cy, p.x - cx) / (Math.PI / 4)) % 8) + 8) % 8], base = main ? one : `${where} ${more}`;
    let name = base;
    for (let i = 2; used.has(name); i++) name = `${base} ${i}`;
    used.add(name);
    return name;
  });
}

// ------------------------------------------------------------------------------------------------ on the map

/**
 * A small city's parts can be finer than the ground between its main roads, and a part with no quarter of its own would
 * be built as its neighbour. Such a city gets its main streets the way a town does, found over the land, and each part is
 * built on its very own ground.
 */
function eachStands(world: World, spaceId: string, t: Town): Town {
  const all = ringsArea(t.rings), apart = t.layout?.numbers.apart ?? 0;
  if (t.mains !== 'layout' || !t.layout || all > TOWN_AT_ONCE) return t;
  const parted = partedOf(t), size = (p: TownPart) => parted.parts.get(p.id)?.area ?? 0, small = t.parts.filter((p) => size(p) >= 400 && size(p) < 1.6 * apart * apart), got = new Map<string, number>();
  if (!small.length) return t;
  for (const q of layCity(cityAsk(world, spaceId, t, { laid: null })).quarters) got.set(q.part, (got.get(q.part) ?? 0) + q.area);
  if (small.every((p) => (got.get(p.id) ?? 0) >= 0.25 * size(p))) return t;
  const { layout, ...rest } = t;
  return { ...rest, mains: layout.id === 'grid' ? 'grid' : 'middle', every: Math.max(400, Math.min(900, Math.round(Math.sqrt(all) / 80) * 10)) };
}
/**
 * A proposal put on the map as a city's plan: one step, nothing built. `instead`: the city whose plan it takes the
 * place of (another roll, another size).
 */
export function proposeTown(world: World, spaceId: string, p: Proposal, instead = '', label = ''): CommandResult<string> {
  const others = new Set(townsOf(world, spaceId).filter((t) => t.id !== instead).map((t) => t.name));
  let name = p.name;
  for (let k = 2; others.has(name); k++) name = `${p.name} ${k}`;
  const planned = (t: Town): Town => {
    const { layout: _l, laid: _a, laidAs: _s, quarters: _q, ...rest } = t as Town & { quarters?: unknown };
    void _l; void _a; void _s; void _q;
    return eachStands(world, spaceId, { ...rest, name, rings: p.rings, rest: p.rest, parts: p.parts, centre: p.centre, clear: p.clear, mains: p.mains, ...(p.layout ? { layout: p.layout } : {}), every: p.every, edge: p.edge });
  };
  if (instead) { const r = changeTown(world, spaceId, instead, planned, label || `Another ${name}`); return { ...r, result: instead }; }
  const made = newTown(world, spaceId, p.rings), more = changeTown(world, spaceId, made.result, planned, label || `Propose ${name}`);
  return { label: more.label, diffs: [...made.diffs, ...more.diffs], result: made.result };
}
