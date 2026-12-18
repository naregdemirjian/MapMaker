// A layout for a whole city (D394; the plan's "A whole city: its layout", D389): the main roads of a city, or of a
// part of one, laid inside an outline the user drew, in one of six ways real cities' main roads run. A layout is
// geometry from a few numbers (a grid, rings and spokes, old roads out of a centre, lines along a shore, a mesh of
// motorways, sectors), cut to the outline and the water and kept off steep ground. It lays ordinary lines of the
// user's kinds and nothing else: no district, no centre, no name. What it makes is the user's to bend and delete.
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { flatOf, thingsOf, thingsIn, addThings, removeThings, seaNow, type NewThing, type Thing } from './flat.ts';
import { heightsOf, heightAt, noise, contourLines, smoothLine, simplify, type Heights } from './flat-ground.ts';
import { pointInRing, bboxOf, smoothRoad, riverOutline, lineLength, snapToRoad, type BBox } from './flat-things.ts';

export type LayoutId = 'grid' | 'rings' | 'grown' | 'shore' | 'mesh' | 'sectors';
/** A number of a layout as its panel shows it (`check`: a yes or no). */
export interface LayoutField { key: string; label: string; unit?: 'm' | '°' | '%'; min: number; max: number; step?: number; check?: boolean; hint: string }
export interface LayoutKind { id: LayoutId; name: string; hint: string; cities: string; centre: boolean; fields: LayoutField[] }

const TURN: LayoutField = { key: 'turn', label: 'Turned', unit: '°', min: -180, max: 180, hint: 'How the whole layout is turned' };
const BENDS: LayoutField = { key: 'bends', label: 'Bends', unit: '%', min: 0, max: 100, hint: 'How far the roads wander from the ruler: 0, straight' };
export const LAYOUTS: LayoutKind[] = [
  { id: 'grid', name: 'Grid of main roads', hint: 'A main road every so far, both ways; some wider; a few roads cut across.', cities: 'Chicago, Phoenix, Toronto', centre: true, fields: [
    { key: 'apart', label: 'Roads every', unit: 'm', min: 20, max: 50000, hint: 'How far apart the main roads are (Chicago and Phoenix: 1,600 m; Toronto: 2,000 m)' }, TURN,
    { key: 'wideEvery', label: 'One road in so many wide', min: 0, max: 20, hint: 'Every so many roads one is of the wide kind (0: none)' },
    { key: 'across', label: 'Roads across', min: 0, max: 6, hint: 'Roads that cut across the grid from the centre' }, BENDS] },
  { id: 'rings', name: 'Rings and spokes', hint: 'Roads out of a centre, and rings round it; the outer ring wide.', cities: 'Moscow, Paris, Beijing, Houston', centre: true, fields: [
    { key: 'spokes', label: 'Roads out', min: 3, max: 24, hint: 'How many roads leave the centre' },
    { key: 'more', label: 'More farther out', min: 0, max: 1, check: true, hint: 'Between each two, one more starts at the second ring' },
    { key: 'rings', label: 'Rings', min: 0, max: 8, hint: 'How many rings; the outermost is of the wide kind' },
    { key: 'apart', label: 'Rings every', unit: 'm', min: 20, max: 50000, hint: 'How far out the first ring lies, and each from the one before (a little more each time)' },
    { key: 'half', label: 'Outer ring: half', min: 0, max: 1, check: true, hint: 'A half ring; "Turned" says which side' }, TURN, BENDS] },
  { id: 'grown', name: 'Grown along old roads', hint: 'Old roads winding out of a centre, joined here and there; a bypass.', cities: 'London, Tokyo, São Paulo, Rome', centre: true, fields: [
    { key: 'roads', label: 'Old roads', min: 3, max: 24, hint: 'How many old roads leave the centre (real cities: 5 to 24)' },
    { key: 'apart', label: 'Joined every', unit: 'm', min: 20, max: 50000, hint: 'How often two neighbouring old roads are joined by a road between them (0 in the box: never)' },
    { key: 'bypass', label: 'A bypass', min: 0, max: 1, check: true, hint: 'A wide road that passes the centre by' }, TURN, BENDS] },
  { id: 'shore', name: 'Along the shore', hint: 'Roads that follow the sea, a lake or a river, and cross streets inland.', cities: 'Rio de Janeiro, Hong Kong, Dubai', centre: false, fields: [
    { key: 'follow', label: 'Roads along', min: 1, max: 20, hint: 'How many roads follow the shore' },
    { key: 'apart', label: 'Apart', unit: 'm', min: 20, max: 50000, hint: 'How far each lies inland of the one before' },
    { key: 'wideAt', label: 'Wide one', min: 0, max: 20, hint: 'Which of them is of the wide kind, counted from the shore (0: none)' },
    { key: 'cross', label: 'Cross every', unit: 'm', min: 0, max: 50000, hint: 'How far apart the streets inland from the shore are (0: none)' }] },
  { id: 'mesh', name: 'Mesh of motorways', hint: 'Wide roads both ways, far apart, and main roads between them: a city of many centres.', cities: 'Los Angeles, Houston', centre: true, fields: [
    { key: 'motorways', label: 'Wide roads every', unit: 'm', min: 100, max: 100000, hint: 'How far apart the wide roads are (real cities: 3 to 17 km, usually 6)' },
    { key: 'apart', label: 'Main roads every', unit: 'm', min: 0, max: 50000, hint: 'How far apart the main roads between them are (0: none)' }, TURN, BENDS] },
  { id: 'sectors', name: 'Sectors', hint: 'Squares of one size between main roads, each with a green middle.', cities: 'Islamabad', centre: true, fields: [
    { key: 'apart', label: 'Sector', unit: 'm', min: 20, max: 50000, hint: 'The side of a sector (Islamabad: 1,800 to 1,900 m)' },
    { key: 'green', label: 'Green middle', unit: 'm', min: 0, max: 50000, hint: 'The side of the green in the middle of each whole sector (0: none)' }, TURN,
    { key: 'wideEvery', label: 'Wide: every', min: 0, max: 20, hint: 'Every so many roads one is of the wide kind (0: none)' }] },
];
export const layoutKind = (id: unknown): LayoutKind => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];

export type LayoutNumbers = Record<string, number>;
const round = (v: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1); return Math.max(1, Math.round(v / p) * p); };
/**
 * A layout's numbers to start from, for an outline `long` metres across: the measured ones of real cities
 * (`real/README.md`) at 16 km and more; in a smaller outline the distances are smaller in proportion.
 */
export function layoutDefaults(id: LayoutId, long: number): LayoutNumbers {
  const s = Math.min(1, Math.max(0.002, long / 16000)), m = (v: number) => round(v * s);
  switch (id) {
    case 'grid': return { apart: m(1600), turn: 0, wideEvery: 4, across: 2, bends: 0 };
    case 'rings': return { spokes: 8, more: 1, rings: 3, apart: m(1700), half: 0, turn: 0, bends: 50 };
    case 'grown': return { roads: 9, apart: m(2200), bypass: 1, turn: 0, bends: 50 };
    case 'shore': return { follow: 5, apart: m(1000), wideAt: 3, cross: m(1300) };
    case 'mesh': return { motorways: m(5000), apart: m(1250), turn: 0, bends: 30 };
    case 'sectors': return { apart: m(1900), green: m(650), turn: 20, wideEvery: 0 };
  }
}

/** What a layout is asked: which one, its numbers, the kinds of line it lays, and the lot it draws by. */
export interface LayoutAsk {
  id: LayoutId; numbers: LayoutNumbers;
  /** The kinds of the main and the wide roads (kinds of line), and of the greens (a kind of land). */
  main: string; wide: string; cover: string;
  /** Main roads keep off ground steeper than this, % (0: they go anywhere); wide roads go anywhere. */
  steep: number;
  seed: number;
}
/** Where: the outline (a ring, plan metres) and the centre. */
export interface LayoutPlace { outline: number[]; centre: [number, number] }
export interface LayoutMade { roads: Array<{ line: number[]; wide: boolean }>; greens: number[][]; note: string }

/** What of the map a layout is fitted to: its heights and sea, its lakes (roads stop at both), its rivers (bridged). */
export interface LayoutGround { hs: Heights | null; sea: number; lakes: Array<{ ring: number[]; box: BBox }>; rivers: Array<{ ring: number[]; box: BBox }> }
export function layoutGround(world: World, spaceId: string): LayoutGround {
  const f = flatOf(world.get('map_space', spaceId));
  const g: LayoutGround = { hs: f?.ground ? heightsOf(world, spaceId) : null, sea: f?.ground ? seaNow(f.ground) : 0, lakes: [], rivers: [] };
  for (const t of thingsOf(world, spaceId)) {
    if (t.kind === 'lake' && t.geom.length >= 6) g.lakes.push({ ring: t.geom, box: bboxOf(t) });
    else if (t.kind === 'river' && t.geom.length >= 4) g.rivers.push({ ring: riverOutline(t), box: bboxOf(t) });
  }
  return g;
}
const inRings = (rs: LayoutGround['lakes'], x: number, y: number) => { for (const r of rs) if (x >= r.box[0] && x <= r.box[2] && y >= r.box[1] && y <= r.box[3] && pointInRing(r.ring, x, y)) return true; return false; };
const isSea = (g: LayoutGround, x: number, y: number) => !!g.hs && heightAt(g.hs, x, y) < g.sea;

/** Whether a place is water: the sea, a lake, a river. */
export const wetAt = (g: LayoutGround, x: number, y: number): boolean => isSea(g, x, y) || inRings(g.lakes, x, y) || inRings(g.rivers, x, y);

type Pt = [number, number];
function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const boxOfRing = (g: number[]): BBox => { const b: BBox = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < g.length; i += 2) { b[0] = Math.min(b[0], g[i]); b[1] = Math.min(b[1], g[i + 1]); b[2] = Math.max(b[2], g[i]); b[3] = Math.max(b[3], g[i + 1]); } return b; };
/** The middle of an outline (of its area). */
export function ringCentre(g: number[]): Pt {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) { const k = g[j] * g[i + 1] - g[i] * g[j + 1]; a += k; cx += (g[j] + g[i]) * k; cy += (g[j + 1] + g[i + 1]) * k; }
  if (Math.abs(a) < 1e-9) { const b = boxOfRing(g); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
  return [cx / (3 * a), cy / (3 * a)];
}
/** A smooth line through points (Catmull-Rom), a point about every `step` metres. */
function spline(p: Pt[], step: number): number[] {
  const out: number[] = [], at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push(0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3),
        0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3));
    }
  }
  out.push(p[p.length - 1][0], p[p.length - 1][1]);
  return out;
}
/** The place a fraction `t` of the way along a line. */
function along(g: number[], t: number): Pt {
  let left = lineLength(g) * Math.max(0, Math.min(1, t));
  for (let i = 2; i < g.length; i += 2) { const d = Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); if (left <= d) { const k = d ? left / d : 0; return [g[i - 2] + (g[i] - g[i - 2]) * k, g[i - 1] + (g[i + 1] - g[i - 1]) * k]; } left -= d; }
  return [g[g.length - 2], g[g.length - 1]];
}

/**
 * The lines of a layout in a place: each cut to the outline, the sea and the lakes (rivers are crossed), main roads
 * kept off steep ground, pieces too short to be a road left out. Nothing is read but the ground given: the same
 * asking gives the same lines.
 */
export function layoutLines(ground: LayoutGround, place: LayoutPlace, ask: LayoutAsk): LayoutMade {
  const made: LayoutMade = { roads: [], greens: [], note: '' };
  const outline = place.outline;
  if (outline.length < 6) return made;
  const ob = boxOfRing(outline), long = Math.max(ob[2] - ob[0], ob[3] - ob[1]);
  if (!(long > 0)) return made;
  const kind = layoutKind(ask.id), N = { ...layoutDefaults(kind.id, long), ...ask.numbers };
  for (const f of kind.fields) N[f.key] = Math.max(f.min, Math.min(f.max, Number.isFinite(N[f.key]) ? N[f.key] : f.min));
  const [cx, cy] = place.centre;
  // Far enough from the centre to pass the whole outline.
  const R = Math.max(Math.hypot(ob[0] - cx, ob[1] - cy), Math.hypot(ob[2] - cx, ob[1] - cy), Math.hypot(ob[0] - cx, ob[3] - cy), Math.hypot(ob[2] - cx, ob[3] - cy)) * 1.05;
  // (Never more lines than a map can hold: a distance far too small for the outline is taken larger.)
  const apart = Math.max(N.apart ?? 0, long / 150), least = Math.max(apart * 0.25, long / 400), step = Math.max(long / 1200, Math.min(60, apart / 8));
  const th = ((N.turn ?? 0) * Math.PI) / 180, ux = Math.cos(th), uy = Math.sin(th), vx = -uy, vy = ux;
  const rnd = mulberry(ask.seed * 7919 + 13);
  const hs = ground.hs, hd = hs ? Math.max(hs.cell, step) : 0, steep = ask.steep > 0 && hs ? ask.steep / 100 : 0;

  /** 0: a road can lie here; 1: too steep for a main road; 2: outside the outline, or in the sea or a lake. */
  const state = (x: number, y: number, wide: boolean): number => {
    if (x < ob[0] || x > ob[2] || y < ob[1] || y > ob[3] || !pointInRing(outline, x, y)) return 2;
    if (isSea(ground, x, y) || inRings(ground.lakes, x, y)) return 2;
    if (steep && !wide && Math.hypot(heightAt(hs!, x + hd, y) - heightAt(hs!, x - hd, y), heightAt(hs!, x, y + hd) - heightAt(hs!, x, y - hd)) / (2 * hd) > steep) return 1;
    return 0;
  };
  /** A line cut to where a road can lie; a short steep stretch between two good ones is crossed. */
  const lay = (line: number[], wide: boolean, o: { least?: number; closed?: boolean } = {}): void => {
    const d: number[] = [];
    for (let i = 0; i + 2 < line.length; i += 2) {
      const ax = line[i], ay = line[i + 1], bx = line[i + 2], by = line[i + 3], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 0; k < n; k++) d.push(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
    }
    d.push(line[line.length - 2], line[line.length - 1]);
    const n = d.length / 2, st = new Uint8Array(n);
    for (let i = 0; i < n; i++) st[i] = state(d[i * 2], d[i * 2 + 1], wide);
    const gap = Math.ceil((o.least ?? least) / step);
    for (let i = 0; i < n; i++) {
      if (st[i] !== 1) continue;
      let j = i; while (j < n && st[j] === 1) j++;
      if (i > 0 && j < n && st[i - 1] === 0 && st[j] === 0 && j - i <= gap) st.fill(0, i, j);
      i = j;
    }
    // Where the line leaves or meets the edge, the very place is found between the two samples.
    const edge = (a: number, b: number): Pt => {
      let gx = d[a * 2], gy = d[a * 2 + 1], bx = d[b * 2], by = d[b * 2 + 1];
      for (let k = 0; k < 7; k++) { const mx = (gx + bx) / 2, my = (gy + by) / 2; if (state(mx, my, wide) === 0 || (st[a] === 0 && state(mx, my, wide) === 1 && st[b] === 2)) { gx = mx; gy = my; } else { bx = mx; by = my; } }
      return [gx, gy];
    };
    const pieces: number[][] = [];
    let cur: number[] | null = null;
    for (let i = 0; i < n; i++) {
      if (st[i] === 0) {
        if (!cur) { cur = []; pieces.push(cur); if (i > 0) cur.push(...edge(i, i - 1)); }
        cur.push(d[i * 2], d[i * 2 + 1]);
      } else if (cur) { cur.push(...edge(i - 1, i)); cur = null; }
    }
    // (A ring cut open somewhere else than at its seam: its last piece runs on into its first.)
    if (o.closed && pieces.length > 1 && st[0] === 0 && st[n - 1] === 0) { const first = pieces.shift()!; pieces[pieces.length - 1].push(...first.slice(2)); }
    for (const p of pieces) {
      if (p.length < 4 || lineLength(p) < (o.least ?? least)) continue;
      made.roads.push({ line: simplify(p, Math.max(0.5, step / 12)), wide });
    }
  };
  const bendAmp = ((N.bends ?? 0) / 100) * apart * 0.3, wave = Math.max(apart * 3, long / 8);
  const warp = (x: number, y: number, amp = bendAmp, wv = wave): Pt => (amp > 0 ? [x + amp * (noise(x, y, wv, ask.seed * 3 + 1) * 2 - 1), y + amp * (noise(x, y, wv, ask.seed * 3 + 2) * 2 - 1)] : [x, y]);
  const straight = (ax: number, ay: number, bx: number, by: number, amp = bendAmp, wv = wave): number[] => {
    if (!(amp > 0)) return [ax, ay, bx, by];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / Math.max(step * 2, wv / 20))), l: number[] = [];
    for (let k = 0; k <= n; k++) l.push(...warp(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, amp, wv));
    return l;
  };
  /** The lines of a grid through the centre: `every` apart, both ways; `wideOf` says which are wide (null: leave out). */
  const grid = (every: number, wideOf: (k: number, family: 0 | 1) => boolean | null, shift = 0, amp = bendAmp) => {
    const K = Math.min(300, Math.ceil(R / every) + 1);
    for (let k = -K; k <= K; k++) for (const fam of [0, 1] as const) {
      const wide = wideOf(k, fam);
      if (wide === null) continue;
      const o = (k + shift) * every, [px, py, dx, dy] = fam === 0 ? [cx + vx * o, cy + vy * o, ux, uy] : [cx + ux * o, cy + uy * o, vx, vy];
      lay(straight(px - dx * R, py - dy * R, px + dx * R, py + dy * R, amp), wide);
    }
  };
  const everyNth = (n: number) => (k: number) => n >= 1 && (((k + Math.floor(n / 2)) % n) + n) % n === 0;

  switch (kind.id) {
    case 'grid': {
      const wide = everyNth(Math.round(N.wideEvery));
      grid(apart, (k) => wide(k));
      // Roads across: old roads that keep their own way out of the centre, between the grid's two directions.
      const angles = [35, 150, 250, 320, 95, 200];
      for (let i = 0; i < Math.round(N.across); i++) { const a = th + (angles[i] * Math.PI) / 180; lay(straight(cx + Math.cos(a) * apart * 0.4, cy + Math.sin(a) * apart * 0.4, cx + Math.cos(a) * R, cy + Math.sin(a) * R, Math.max(bendAmp, apart * 0.12), Math.max(apart * 4, long / 6)), false); }
      break;
    }
    case 'rings': {
      const n = Math.round(N.spokes), rings = Math.round(N.rings), b = N.bends / 50;
      const radius = (i: number) => apart * i * (1 + 0.12 * (i - 1));
      const spoke = (a: number, from: number, k: number) => { const l: number[] = []; for (let r = from; r <= R; r += Math.max(step * 2, apart / 8)) { const aa = a + 0.05 * b * Math.sin(r / (apart * 1.4) + k * 1.7 + ask.seed); l.push(cx + r * Math.cos(aa), cy + r * Math.sin(aa)); } if (l.length >= 4) lay(l, false); };
      for (let k = 0; k < n; k++) spoke(th + ((k + 0.5) / n) * Math.PI * 2, apart * 0.25, k);
      if (N.more) for (let k = 0; k < n; k++) spoke(th + (k / n) * Math.PI * 2, rings >= 2 ? radius(2) : apart * 1.5, k + n);
      for (let i = 1; i <= rings; i++) {
        const r = radius(i), outer = i === rings, half = outer && !!N.half, a0 = half ? th - Math.PI / 2 : 0, a1 = half ? th + Math.PI / 2 : Math.PI * 2, wob = 0.035 * b, ph = ask.seed + i, l: number[] = [];
        const da = Math.max(0.01, Math.min(0.06, (step * 2) / r));
        for (let k = 0, m = Math.ceil((a1 - a0) / da); k <= m; k++) { const a = a0 + ((a1 - a0) * k) / m, rr = r * (1 + wob * Math.sin(3 * a + ph) + wob * 0.6 * Math.sin(5 * a + 2 * ph)); l.push(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); }
        lay(l, outer, { closed: !half, least: least * 2 });
      }
      break;
    }
    case 'grown': {
      const n = Math.round(N.roads), b = N.bends / 50, old: number[][] = [];
      for (let k = 0; k < n; k++) {
        const a = th + ((k + (rnd() - 0.5) * 0.5) / n) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), j = () => (rnd() - 0.5) * 2 * b;
        const p = (r: number, side: number): Pt => [cx + dx * r - dy * side, cy + dy * r + dx * side];
        const l = spline([[cx, cy], p(R * 0.33, j() * R * 0.07), p(R * 0.68, j() * R * 0.09), p(R * 1.02, j() * R * 0.05)], Math.max(step * 2, apart / 10));
        old.push(l); lay(l, false);
      }
      // Joined here and there: a road between two neighbours, bowed a little away from the centre.
      if ((ask.numbers.apart ?? N.apart) > 0) for (let i = 0; i < n; i++) {
        const A = old[i], B = old[(i + 1) % n], L = Math.min(lineLength(A), lineLength(B));
        for (let s = apart * (0.7 + rnd() * 0.5); s < L * 0.98; s += apart * (0.8 + rnd() * 0.5)) {
          const pa = along(A, s / lineLength(A) + (rnd() - 0.5) * 0.04), pb = along(B, s / lineLength(B) + (rnd() - 0.5) * 0.04), mx = (pa[0] + pb[0]) / 2, my = (pa[1] + pb[1]) / 2;
          const d = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), r = Math.hypot(mx - cx, my - cy) || 1, bow = d * (0.06 + rnd() * 0.1);
          if (state(pa[0], pa[1], true) || state(pb[0], pb[1], true)) continue;
          lay(spline([pa, [mx + ((mx - cx) / r) * bow, my + ((my - cy) / r) * bow], pb], Math.max(step * 2, apart / 10)), false, { least: Math.min(least, d * 0.5) });
        }
      }
      if (N.bypass) {
        const a = th + rnd() * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), d = R * 0.3, p = (u: number, v: number): Pt => [cx + dx * u - dy * v, cy + dy * u + dx * v];
        lay(spline([p(-R * 1.1, d * 0.5), p(-R * 0.55, d * 0.92), p(0, d * 1.08), p(R * 0.55, d * 0.92), p(R * 1.1, d * 0.5)], Math.max(step * 2, apart / 10)), true);
      }
      break;
    }
    case 'shore': {
      const f = shoreField(ground, ob, long);
      if (!f) { made.note = 'No sea, lake or river in or near the outline: this layout follows a shore.'; break; }
      const follow = Math.round(N.follow), top = (follow + 0.5) * apart, hh = new Float32Array(f.d.length);
      for (let i = 0; i < hh.length; i++) hh[i] = Math.min(f.d[i] + 0.55 * apart, top);
      const field: Heights = { cols: f.cols, rows: f.rows, cell: f.cell, x0: f.x0, y0: f.y0, h: hh, key: '', min: 0.55 * apart, max: top, year: null };
      const firsts: number[][] = [];
      for (const c of contourLines(field, apart)) {
        const k = Math.round(c.level / apart);
        if (k < 1 || k > follow) continue;
        for (const l of c.lines) { if (l.length < 8) continue; const s = smoothLine(l, 4); if (k === 1) firsts.push(s); lay(s, k === Math.round(N.wideAt), { least: least * 2 }); }
      }
      // Cross streets: from the first road inland, straight up the slope of "how far from the water".
      const cross = N.cross > 0 ? Math.max(N.cross, long / 150) : 0, far = (follow - 0.55) * apart, dAt = (x: number, y: number) => heightAt({ ...field, h: f.d }, x, y);
      let run = cross * rnd();
      if (cross && follow > 1) for (const l of firsts) for (let i = 2; i < l.length; i += 2) {
        run += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]);
        if (run < cross) continue;
        run = 0;
        let x = l[i], y = l[i + 1];
        const st: number[] = [x, y], h = f.cell * 1.5;
        for (let k = 0; k < 600 && dAt(x, y) < far; k++) {
          const gx = dAt(x + h, y) - dAt(x - h, y), gy = dAt(x, y + h) - dAt(x, y - h), g = Math.hypot(gx, gy);
          if (g < 1e-6) break;
          x += (gx / g) * f.cell * 0.8; y += (gy / g) * f.cell * 0.8; st.push(x, y);
        }
        if (st.length >= 6) lay(smoothLine(st, 3), false, { least: Math.min(least, apart * 0.6) });
      }
      break;
    }
    case 'mesh': {
      const mw = Math.max(N.motorways, long / 60), between = (ask.numbers.apart ?? N.apart) > 0;
      grid(mw, () => true, 0.5, Math.max(bendAmp, 0) * (mw / apart) * 0.5);
      // Main roads between them, but for the ones a wide road already runs along.
      if (between) grid(apart, (k) => { const o = Math.abs((((k * apart) / mw - 0.5) % 1 + 1) % 1); return Math.min(o, 1 - o) * mw < apart * 0.35 ? null : false; });
      break;
    }
    case 'sectors': {
      const wide = everyNth(Math.round(N.wideEvery));
      grid(apart, (k) => wide(k), 0, 0);
      const side = Math.min(N.green, apart * 0.8), K = Math.min(300, Math.ceil(R / apart) + 1);
      if (side > 0) for (let a = -K; a < K; a++) for (let b = -K; b < K; b++) {
        const at = (i: number, j: number, s: number): Pt => [cx + ux * ((a + 0.5) * apart + i * s) + vx * ((b + 0.5) * apart + j * s), cy + uy * ((a + 0.5) * apart + i * s) + vy * ((b + 0.5) * apart + j * s)];
        const corners: Array<[number, number]> = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        // A green only in a sector that lies whole inside the outline and on dry land.
        if (![...corners, [0, 0] as [number, number]].every(([i, j]) => { const q = at(i, j, apart * 0.47); return state(q[0], q[1], true) === 0 && !inRings(ground.rivers, q[0], q[1]); })) continue;
        made.greens.push(corners.flatMap(([i, j]) => at(i, j, side / 2)));
      }
      break;
    }
  }
  return made;
}

/** How far each place of a box is from water (sea, lakes, rivers), on a coarse grid; null: no water near. */
function shoreField(g: LayoutGround, ob: BBox, long: number): { cols: number; rows: number; cell: number; x0: number; y0: number; d: Float32Array } | null {
  const cell = Math.max(long / 220, 2), pad = cell * 6, x0 = ob[0] - pad, y0 = ob[3] + pad;
  const cols = Math.ceil((ob[2] - ob[0] + pad * 2) / cell), rows = Math.ceil((ob[3] - ob[1] + pad * 2) / cell), n = cols * rows;
  const d = new Float32Array(n).fill(1e9);
  let any = false;
  const all = [...g.lakes, ...g.rivers];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = x0 + (c + 0.5) * cell, y = y0 - (r + 0.5) * cell;
    if (isSea(g, x, y) || inRings(all, x, y)) { d[r * cols + c] = 0; any = true; }
  }
  // (A river thinner than a cell is still a shore to follow: its line is stamped in.)
  for (const rv of g.rivers) for (let i = 0; i + 1 < rv.ring.length; i += 2) {
    const c = Math.floor((rv.ring[i] - x0) / cell), r = Math.floor((y0 - rv.ring[i + 1]) / cell);
    if (c >= 0 && c < cols && r >= 0 && r < rows) { d[r * cols + c] = 0; any = true; }
  }
  if (!any) return null;
  // Distance by two sweeps (straight and diagonal steps), then smoothed a little so that the roads run evenly.
  const A = cell, B = cell * Math.SQRT2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c; let v = d[i];
    if (c > 0) v = Math.min(v, d[i - 1] + A);
    if (r > 0) { v = Math.min(v, d[i - cols] + A); if (c > 0) v = Math.min(v, d[i - cols - 1] + B); if (c < cols - 1) v = Math.min(v, d[i - cols + 1] + B); }
    d[i] = v;
  }
  for (let r = rows - 1; r >= 0; r--) for (let c = cols - 1; c >= 0; c--) {
    const i = r * cols + c; let v = d[i];
    if (c < cols - 1) v = Math.min(v, d[i + 1] + A);
    if (r < rows - 1) { v = Math.min(v, d[i + cols] + A); if (c < cols - 1) v = Math.min(v, d[i + cols + 1] + B); if (c > 0) v = Math.min(v, d[i + cols - 1] + B); }
    d[i] = v;
  }
  for (let pass = 0; pass < 4; pass++) {
    const s = d.slice();
    for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) { const i = r * cols + c; if (s[i] > 0) d[i] = (s[i] * 4 + s[i - 1] + s[i + 1] + s[i - cols] + s[i + cols]) / 8; }
  }
  return { cols, rows, cell, x0, y0, d };
}

/** The lines of a layout as things to put on the map: roads of the two kinds (bridging water), greens of the land kind. */
export function layoutThings(made: LayoutMade, ask: Pick<LayoutAsk, 'main' | 'wide' | 'cover'>): NewThing[] {
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return [
    ...made.greens.map((g): NewThing => ({ kind: 'area', props: { cover: ask.cover }, geom: g.map(r2) })),
    ...made.roads.map((r): NewThing => ({ kind: 'road', props: { cls: r.wide ? ask.wide : ask.main, bridges: true, ...(r.line.length === 4 ? { straight: true } : {}) }, geom: r.line.map(r2) })),
  ];
}

/** The parts of a line outside a ring (for the roads a new layout of a part takes the place of). */
export function outsideRing(line: number[], ring: number[], step: number): number[][] {
  const out: number[][] = [];
  let cur: number[] | null = null;
  const cut = (ax: number, ay: number, bx: number, by: number, aIn: boolean): Pt => { for (let k = 0; k < 10; k++) { const mx = (ax + bx) / 2, my = (ay + by) / 2; if (pointInRing(ring, mx, my) === aIn) { ax = mx; ay = my; } else { bx = mx; by = my; } } return [(ax + bx) / 2, (ay + by) / 2]; };
  let px = line[0], py = line[1], pin = pointInRing(ring, px, py);
  if (!pin) { cur = [px, py]; out.push(cur); }
  for (let i = 2; i < line.length; i += 2) {
    const bx = line[i], by = line[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - line[i - 2], by - line[i - 1]) / step));
    for (let k = 1; k <= n; k++) {
      const x = line[i - 2] + ((bx - line[i - 2]) * k) / n, y = line[i - 1] + ((by - line[i - 1]) * k) / n, inside = pointInRing(ring, x, y);
      if (inside !== pin) { const e = cut(px, py, x, y, pin); if (inside) { cur!.push(...e); cur = null; } else { cur = [...e]; out.push(cur); } }
      if (!inside && k === n) cur!.push(x, y);
      px = x; py = y; pin = inside;
    }
  }
  return out.filter((l) => l.length >= 4 && lineLength(l) > 0.5);
}

/**
 * Lay a layout on the map: its roads and greens added as ordinary things, in one step. A road's end that stops
 * close to a road already there is joined to it. `replace`: the roads inside the outline are taken away first
 * (what of them lies outside stays), so that a part of a city can be given another layout.
 */
export function layOut(world: World, spaceId: string, place: LayoutPlace, ask: LayoutAsk, o: { replace?: boolean; onto?: (things: NewThing[]) => NewThing[] } = {}): CommandResult<{ ids: string[]; roads: number; greens: number; note: string }> {
  const kind = layoutKind(ask.id), made = layoutLines(layoutGround(world, spaceId), place, ask);
  const ob = boxOfRing(place.outline), long = Math.max(ob[2] - ob[0], ob[3] - ob[1]);
  const gone: string[] = [], kept: NewThing[] = [];
  if (o.replace) for (const t of thingsIn(world, spaceId, ob)) {
    if (t.kind !== 'road' || t.props.locked === true) continue;
    const b = bboxOf(t);
    if (b[2] < ob[0] || b[0] > ob[2] || b[3] < ob[1] || b[1] > ob[3]) continue;
    const g = t.props.straight ? t.geom : smoothRoad(t), parts = outsideRing(g, place.outline, Math.max(1, long / 2000));
    if (parts.length === 1 && parts[0].length === g.length && lineLength(parts[0]) >= lineLength(g) - 0.01) continue;
    gone.push(t.id);
    for (const p of parts) kept.push({ kind: 'road', layer: t.layer, name: t.name, props: { ...t.props, straight: true }, geom: simplify(p, 0.3) });
  }
  let things = layoutThings(made, ask);
  // Joined to what is there: an end that stops within reach of a road lands on it.
  const reach = Math.max(5, Math.min(150, long / 200)), skip = new Set(gone);
  if (!o.replace || gone.length < 2000) for (const t of things) {
    if (t.kind !== 'road') continue;
    const g = t.geom, n = g.length;
    if (Math.hypot(g[0] - g[n - 2], g[1] - g[n - 1]) < 0.01) continue;
    for (const e of [0, n - 2]) { const p = snapEnd(world, spaceId, g[e], g[e + 1], reach, skip); if (p) { g[e] = p[0]; g[e + 1] = p[1]; } }
  }
  if (o.onto) things = o.onto(things);
  const all = [...things, ...kept];
  if (!all.length) return { label: '', diffs: [], result: { ids: [], roads: 0, greens: 0, note: made.note || 'Nothing fits in that outline: draw it larger, or make the distances smaller.' } };
  const label = `Lay out ${kind.name.toLowerCase()}`;
  const rm = gone.length ? removeThings(world, gone, label) : null;
  const add = addThings(world, spaceId, all, label);
  return { label, diffs: [...(rm?.diffs ?? []), ...add.diffs], result: { ids: add.result.slice(0, things.length), roads: made.roads.length, greens: made.greens.length, note: made.note } };
}
function snapEnd(world: World, spaceId: string, x: number, y: number, reach: number, skip: Set<string>): Pt | null {
  // (Roads about to be taken away are not joined to.)
  return skip.size ? nearestKept(world, spaceId, x, y, reach, skip) : snapToRoad(world, spaceId, x, y, reach);
}
function nearestKept(world: World, spaceId: string, x: number, y: number, reach: number, skip: Set<string>): Pt | null {
  let best: { d: number; p: Pt } | null = null;
  for (const t of thingsIn(world, spaceId, [x - reach, y - reach, x + reach, y + reach]) as Thing[]) {
    if (t.kind !== 'road' || skip.has(t.id)) continue;
    const g = smoothRoad(t);
    for (let i = 0; i + 2 < g.length; i += 2) {
      const ax = g[i], ay = g[i + 1], dx = g[i + 2] - ax, dy = g[i + 3] - ay, L2 = dx * dx + dy * dy || 1e-12, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), qx = ax + k * dx, qy = ay + k * dy, d = Math.hypot(x - qx, y - qy);
      if (d <= reach * 0.6 && (!best || d < best.d)) best = { d, p: [qx, qy] };
    }
  }
  return best ? best.p : null;
}

// ------------------------------------------------------------------------------------------------ layouts of your own

/** A layout kept under a name ("Save as my layout…"): which one, its numbers, its kinds. It belongs to the project. */
export interface MyLayout { id: string; name: string; ask: LayoutAsk }
const LAYOUT_BLOCK = 'layout';
export function myLayouts(world: World): MyLayout[] {
  const out: MyLayout[] = [];
  for (const r of [...world.rows('flat_kind')].sort((a, b) => a.created_seq - b.created_seq)) {
    if (r.block !== LAYOUT_BLOCK || r.gone) continue;
    try {
      const p = JSON.parse(r.props) as Partial<LayoutAsk>;
      if (!LAYOUTS.some((l) => l.id === p.id)) continue;
      const numbers: LayoutNumbers = {};
      for (const [k, v] of Object.entries(p.numbers ?? {})) if (typeof v === 'number' && Number.isFinite(v)) numbers[k] = v;
      out.push({ id: r.kind_id, name: r.name, ask: { id: p.id!, numbers, main: String(p.main ?? 'road'), wide: String(p.wide ?? 'main'), cover: String(p.cover ?? 'park'), steep: Number(p.steep) || 0, seed: Number(p.seed) || 1 } });
    } catch { /* a row that cannot be read is left out */ }
  }
  return out;
}
export function saveLayout(world: World, name: string, ask: LayoutAsk): CommandResult<string> {
  const n = name.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!n) throw new Error('A layout needs a name.');
  return run(world, `Save the layout ${n}`, (tx) => {
    const was = tx.world.rows('flat_kind').find((r) => r.block === LAYOUT_BLOCK && !r.gone && r.name.toLowerCase() === n.toLowerCase());
    const props = JSON.stringify({ id: ask.id, numbers: ask.numbers, main: ask.main, wide: ask.wide, cover: ask.cover, steep: ask.steep, seed: ask.seed });
    // (The same name again: that layout is written over.)
    if (was) { tx.update('flat_kind', { ...was, props }); return was.kind_id; }
    let id = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'layout';
    for (let k = 2; tx.world.get('flat_kind', `${LAYOUT_BLOCK}:${id}`); k++) id = `${id.replace(/-\d+$/, '')}-${k}`;
    tx.insert('flat_kind', { id: `${LAYOUT_BLOCK}:${id}`, block: LAYOUT_BLOCK, kind_id: id, name: n, props, gone: 0, into_id: '', created_seq: tx.world.rows('flat_kind').reduce((m, r) => Math.max(m, r.created_seq), 0) + 1 });
    return id;
  });
}
export function deleteLayout(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${LAYOUT_BLOCK}:${id}`);
  if (!row) throw new Error('That layout is no longer there.');
  return run(world, `Delete the layout ${row.name}`, (tx) => { tx.remove('flat_kind', row.id); });
}
