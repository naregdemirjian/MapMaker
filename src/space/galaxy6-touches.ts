// Look 6 of the galaxies (D3023): what the user paints by hand (galaxy-touches.ts keeps the strokes and says what each
// brush does). A stroke lies where it was painted, whatever else of the galaxy changes. Its dust is gas like all other:
// laid along the stroke and carried by the same flows, but only by those smaller than the brush is wide, so that they tear
// it and cannot take it away (galaxy6-touches-make.ts, on the graphics card). Its stars are clusters like all others, by the
// stroke's own lot, the newborn carried with their gas. This file is the arithmetic: where a stroke is, how much of it
// lies at a place, in which tiles of a map, and the stars born in it.
import type { StudioModel } from './galaxy-shape.ts';
import { packTint, TINTS, touchesKey, type TouchWhat } from './galaxy-touches.ts';
import { AGES, brushOf, thinnedIn, together, type Clusters6 } from './galaxy6-births.ts';
import { flowsOf, TABLE_N, TABLE_STEP, type Flows } from './galaxy6-flow.ts';
import { AGES_LIT, along, clusterLight } from './galaxy6-light.ts';
import { smooth } from './galaxy6-lines.ts';
import { gauss, hsh, pn, pnd, poisson, uni } from './galaxy6-lots.ts';
import { countedOf } from './galaxy6-rings.ts';
import { EXT, RADIUS, type Make6 } from './galaxy6-settings.ts';

/** A stroke in units of the plan. */
export interface Stroke6 {
  what: TouchWhat;
  /** Its course; how wide it is, how strong and how soft (0 to 1); its lot; the size of the largest structure in it, in brushes. */
  x: number[]; y: number[]; wide: number; strong: number; soft: number; lot: number; broad: number; /** A tint's colour (galaxy-touches.ts, `packTint`). */ tint?: number;
}
/** Strokes in the order they were painted, and a short name for them all. */
export interface Strokes6 { key: string; list: Stroke6[]; /** Old light on a smooth galaxy: how much of a disc's light that has (galaxy6-settings.ts, `discLeft`); the brush paints for a whole one. */ faded?: number }
/** A studio galaxy's of these kinds (none: undefined), where they were painted: those of its gas and births; Old light, and the tints, which change light alone. `unit`: true kiloparsecs a unit. */
export function strokesOf(m: StudioModel, unit: number, which: (what: TouchWhat) => boolean): Strokes6 | undefined {
  const on = (m.touches ?? []).filter((t) => which(t.what)); if (!on.length) return undefined;
  const f = RADIUS / m.radiusLy, course = (p: readonly number[], k: number): number[] => Array.from({ length: p.length / 2 }, (_, i) => p[2 * i + k] * f);
  return { key: touchesKey(on), list: on.map((t) => ({ what: t.what as Stroke6['what'], x: course(t.pts, 0), y: course(t.pts, 1), wide: t.size * f, strong: t.strength, soft: t.soft, lot: hsh(t.id, 0, 0, 7001) % 1000003, broad: Math.min(Math.max(0.9 * t.size * f, LEAST_LONG), LARGEST / unit) / (t.size * f), ...(t.what === 'tint' ? { tint: packTint(t.tint ?? TINTS[0].hex) } : {}) })) };
}

/** How far from its course a stroke reaches, in halves of the brush. */
export const REACH = 1.7;
/** How much of a stroke lies so far from its course (1: all of it): a hard one is an even band, a soft one fades out to the sides. (The card's `cover` is the same.) */
export function coverAt(off: number, wide: number, soft: number): number {
  const q = off / (0.5 * wide); if (q >= REACH) return 0;
  return (1 - soft) * (1 - smooth((q - 0.86) / 0.28)) + soft * Math.exp(-1.65 * q * q) * (1 - smooth((q - 1.25) / 0.45));
}
/** How the ends of a long stroke of gas or stars run out, as an arm's do: over so much of its course (in brushes: a hard one's little, a soft one's more), to so much of its amount and of its width; wholly so if it is so many times longer, not at all if hardly longer than its ends. */
export const ENDS = { long: [0.3, 1.9], much: 0.22, wide: 0.42, from: 2, whole: 9 } as const;
/** How far from both ends a place of its course is, 1 where they are not felt (`s` along it; `all`: its length, 0 for a stroke whose ends stay as they are). (The card's `laid` has the same.) */
export const endsAt = (s: number, all: number, wide: number, soft: number): number => { const t = ENDS.long[0] * wide + (ENDS.long[1] - ENDS.long[0]) * soft * wide, much = smooth((all / t - ENDS.from) / (ENDS.whole - ENDS.from)); return 1 - much * (1 - smooth(Math.min(s, all - s) / t)); };
/** How fine a brush is beside the galaxy's own threads: 1 far finer, 0 far broader. */
const fineOf = (wide: number): number => 1 / (1 + (wide / FINE) ** 2);
export const FINE = 0.15;
/**
 * No stroke shows the brush or the hand that drew it (in brushes, for a broad one and so much more for a fine one, which
 * would else lie on the galaxy like a hair): its course wanders to its sides, at two lengths, by twice so much at most; its
 * edge wavers, a soft one's more, at three. All by its own lot. (The card's `wander` and `waver` are the same.)
 */
export const WANDER = { by: [0.08, 0.14], long: [3.1, 1.2], less: 0.45 } as const, WAVER = { by: [0.06, 0.1], soft: 0.07, long: [0.55, 0.21, 0.08], less: [0.7, 0.5] } as const;
const wanderBy = (wide: number): number => WANDER.by[0] + WANDER.by[1] * fineOf(wide), waverBy = (wide: number, soft: number): number => WAVER.by[0] + WAVER.soft * soft + WAVER.by[1] * fineOf(wide);
/** Which place of the course as it was painted one of the wandering stroke belongs to (`out`). */
function wander(k: Pick<Stroke6, 'wide' | 'lot'>, x: number, y: number, out: Float64Array): void {
  const w = k.wide, u = x / w, v = y / w, [l, m] = WANDER.long, a = pn(u / l + 2.3, v / l + 8.9, 0.5, k.lot + 51) + WANDER.less * pn(u / m + 6.7, v / m + 1.3, 0.5, k.lot + 52), b = pn(u / l + 9.1, v / l + 3.7, 0.5, k.lot + 53) + WANDER.less * pn(u / m + 1.9, v / m + 5.3, 0.5, k.lot + 54), f = (w * wanderBy(w)) / Math.sqrt(1 + 0.25 * (a * a + b * b));
  out[0] = x + f * a; out[1] = y + f * b;
}
/** How much further from its course (or nearer) than it is a place of a stroke counts. */
function waver(k: Pick<Stroke6, 'wide' | 'soft' | 'lot'>, x: number, y: number): number {
  const w = k.wide, u = x / w, v = y / w, [l, m, n] = WAVER.long, a = pn(u / l + 3.7, v / l + 3.7, 0.5, k.lot + 41) + WAVER.less[0] * pn(u / m + 1.9, v / m + 1.9, 0.5, k.lot + 42) + WAVER.less[1] * pn(u / n + 6.1, v / n + 6.1, 0.5, k.lot + 43);
  return (w * waverBy(w, k.soft) * a) / Math.sqrt(1 + 0.25 * a * a);
}
/** How far from its painted course anything of a stroke lies (brushes). */
export const farthest = (k: Pick<Stroke6, 'wide' | 'soft'>): number => (k.soft > 0 ? REACH : 1.14) / 2 + 2 * (wanderBy(k.wide) + waverBy(k.wide, k.soft));
/** The length by which a stroke's ends run out: what grows in a galaxy does so, and a stream of its old stars. */
const runsOut = (k: Stroke6, all: number): number => (k.what === 'clear' || k.what === 'tint' ? 0 : all);
/** How much of a stroke lies so far off its course, so far along it (`all`: its length). (The card's `laid` is the same.) */
export function laidBy(off: number, at: number, all: number, wide: number, soft: number): number { const e = endsAt(at, all, wide, soft); return (ENDS.much + (1 - ENDS.much) * e) * coverAt(off / (ENDS.wide + (1 - ENDS.wide) * e), wide, soft); }
/** Only flows about so many times smaller than the brush is wide carry what it paints (the flow of this share of its width is half as strong). */
export const HELD = 1;
/** What the brushes paint at full strength: dust (Suns a square parsec); the gas about newborn stars; how much dust Clear takes away (an exponent; more than in proportion, so that at full strength none is left); old light, for one of the disc's; young light, for one of the ridge of an arm's in the Milky Way's kind. */
export const LEVEL6 = { dust: 40, gas: 12, clear: (v: number): number => 2.2 * v + 2.3 * v ** 4, old: 2, birth: 3.4, stars: 2.4 } as const;

/** A stroke as the card lays it: `much`: dust, or other gas, or what the job at hand asks for. */
export interface Laid6 { stroke: Stroke6; much: readonly [number, number] }
/** Tiles of a map with a stroke in each: three numbers of four a tile (its place in the rows of tiles, the first of its course's pieces, how many of them; how wide and how soft, how much of what; its lot, how wide the brush is truly, how long its course is (`runsOut`), the size of the largest structure in it, or a tint's colour); the pieces of the courses that come near them (two of four a piece: its ends; how far along the course these are). */
export interface Tiles6 { n: number; tiles: Float32Array; pieces: Float32Array }
/** Tiles, and pieces, to a row of the pictures they are kept in. */
export const TILES_ROW = 340, PIECES_ROW = 512;

/** A course with as few points as show it no further off than `far`. */
export function fewer(x: readonly number[], y: readonly number[], far: number): number[] {
  const n = x.length, keep = new Uint8Array(n), todo: Array<[number, number]> = [[0, n - 1]]; keep[0] = keep[n - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop()!; if (b - a < 2) continue;
    const u = x[b] - x[a], v = y[b] - y[a], l = u * u + v * v; let most = far * far, at = -1;
    for (let i = a + 1; i < b; i++) { const p = x[i] - x[a], q = y[i] - y[a], t = l > 0 ? Math.min(Math.max((p * u + q * v) / l, 0), 1) : 0, d = (p - t * u) ** 2 + (q - t * v) ** 2; if (d > most) { most = d; at = i; } }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return Array.from(keep.keys()).filter((i) => keep[i]);
}
/**
 * The tiles of a map that strokes come to, those within a box alone (units: x and y from, x and y to). `side`: how wide a
 * tile is; `cell`: how wide the map's cells are: a stroke narrower than two and a half of them is laid as wide as that, and so
 * much thinner. `far`: so much further round the box for a stroke.
 */
export function tilesOf(list: readonly Laid6[], side: number, cell: number, box: readonly [number, number, number, number] = [-EXT, -EXT, EXT, EXT], far: (k: Stroke6) => number = () => 0): Tiles6 {
  const rows = Math.round((2 * EXT) / side), tiles: number[] = [], pieces: number[] = [], at = (v: number): number => Math.floor((v + EXT) / side); let n = 0;
  for (const { stroke: k, much } of list) {
    const long = lengths(k.x, k.y), f = far(k), [i0, j0, i1, j1] = box.map((v, q) => Math.min(Math.max(q < 2 ? at(v - f) : Math.ceil((v + f + EXT) / side) - 1, 0), rows - 1));
    const wide = Math.max(k.wide, 2.5 * cell), thin = k.wide / wide, reach = farthest(k) * wide, on = fewer(k.x, k.y, Math.max(0.03 * wide, 0.15 * cell)), near = new Map<number, number[]>(), many = Math.max(on.length - 1, 1);
    for (let p = 0; p < many; p++) {
      const a = on[p], b = on[Math.min(p + 1, on.length - 1)], ax = k.x[a], ay = k.y[a], bx = k.x[b], by = k.y[b], u = bx - ax, v = by - ay, l = Math.sqrt(u * u + v * v), lo = Math.max(at(Math.min(ay, by) - reach), j0), hi = Math.min(at(Math.max(ay, by) + reach), j1);
      for (let j = lo; j <= hi; j++) for (let i = Math.max(at(Math.min(ax, bx) - reach), i0), to = Math.min(at(Math.max(ax, bx) + reach), i1); i <= to; i++) {
        // (a long slanting piece does not come to every tile of its box)
        const cx = -EXT + (i + 0.5) * side - ax, cy = -EXT + (j + 0.5) * side - ay, off = l > 0 ? Math.abs(cx * v - cy * u) / l : Math.sqrt(cx * cx + cy * cy); if (off > reach + 0.7072 * side) continue;
        const t = j * rows + i, had = near.get(t); if (had) had.push(p); else near.set(t, [p]);
      }
    }
    for (const [t, own] of near) {
      tiles.push(t % rows, Math.floor(t / rows), pieces.length / 8, own.length, wide, k.soft, much[0] * thin, much[1] * thin, k.lot, k.wide, runsOut(k, long[long.length - 1]), k.tint ?? k.broad); n++;
      for (const p of own) { const a = on[p], b = on[Math.min(p + 1, on.length - 1)]; pieces.push(k.x[a], k.y[a], k.x[b], k.y[b], long[a], long[b], 0, 0); }
    }
  }
  const whole = (v: number[], row: number): Float32Array => { const out = new Float32Array(row * 4 * Math.max(Math.ceil(v.length / (row * 4)), 1)); out.set(v); return out; };
  return { n, tiles: whole(tiles, 3 * TILES_ROW), pieces: whole(pieces, 2 * PIECES_ROW) };
}

/** How finely `coveredIn` looks (cells a side of the map). */
export const COVERED = 100;
/** How much of each place of the plane is lit by the galaxy's rings (0 to 1): the camera does not set itself by them. Null: it has none. */
export function coveredIn(s: Pick<Make6, 'rings'>): Float32Array | null {
  const list = (s.rings ?? []).map((g): Stroke6 => ({ what: 'old', x: g.x, y: g.y, wide: 3.3 * g.wide, strong: 0.4 * countedOf(g), soft: 1, lot: g.lot, broad: 1 })); if (!list.length) return null;
  const key = JSON.stringify(s.rings!.map((g) => [g.x[0], g.y[0], g.x[90], g.y[90], g.wide, g.births, g.old])); if (covered?.key === key) return covered.map;
  const few = 5, cell = (2 * EXT) / COVERED, t = tilesOf(list.map((stroke) => ({ stroke, much: [Math.min(2.5 * stroke.strong, 1), 0] })), few * cell, cell), map = new Float32Array(COVERED * COVERED), way = new Float64Array(3);
  for (let n = 0; n < t.n; n++) {
    const [i0, j0, from, many, wide, soft, much, , , , all] = t.tiles.subarray(12 * n, 12 * n + 12);
    for (let j = 0; j < few; j++) for (let i = 0; i < few; i++) {
      const x = -EXT + (i0 * few + i + 0.5) * cell, y = -EXT + (j0 * few + j + 0.5) * cell; let best = 1e30;
      for (let p = from; p < from + many; p++) { const o = 8 * p, ax = t.pieces[o], ay = t.pieces[o + 1], u = t.pieces[o + 2] - ax, v = t.pieces[o + 3] - ay, l = u * u + v * v, f = l > 0 ? Math.min(Math.max(((x - ax) * u + (y - ay) * v) / l, 0), 1) : 0, d = Math.hypot(x - ax - f * u, y - ay - f * v); if (d < best) { best = d; way[2] = t.pieces[o + 4] + (t.pieces[o + 5] - t.pieces[o + 4]) * f; } }
      const c = (j0 * few + j) * COVERED + i0 * few + i; map[c] = 1 - (1 - map[c]) * (1 - Math.min(much * laidBy(best, way[2], all, wide, soft), 1));
    }
  }
  covered = { key, map }; return map;
}
let covered: { key: string; map: Float32Array } | null = null;
/** How far along a course each of its points lies. */
function lengths(x: readonly number[], y: readonly number[]): number[] { let all = 0; return x.map((v, i) => (i ? (all += Math.hypot(v - x[i - 1], y[i] - y[i - 1])) : 0)); }
/** The way from the nearest place of a course to a place, squared; the way itself, and how far along that place is (`out`). */
function besides(x: readonly number[], y: readonly number[], long: readonly number[], some: readonly number[], px: number, py: number, out: Float64Array): number {
  let best = 1e30;
  for (const i of some) {
    const j = Math.min(i + 1, x.length - 1), u = x[j] - x[i], v = y[j] - y[i], a = px - x[i], b = py - y[i], l = u * u + v * v, t = l > 0 ? Math.min(Math.max((a * u + b * v) / l, 0), 1) : 0, ox = a - t * u, oy = b - t * v, d = ox * ox + oy * oy;
    if (d < best) { best = d; out[0] = ox; out[1] = oy; out[2] = long[i] + (long[j] - long[i]) * t; }
  }
  return best;
}

/** How far a stroke's gas is drawn to its course, before the small flows tear it: here a dense lane, there none (the card's is the same). */
export const DRAWN = 0.2;
const drawnAt = (lot: number, wide: number, x: number, y: number): number => DRAWN * Math.min(Math.max(0.5 + 0.8 * pn(x / (1.4 * wide) + 2.7, y / (1.4 * wide) + 8.3, 0.5, lot + 31), 0), 1);
/** Where the flows carry a place of a stroke: as the card carries its gas (galaxy6-touches-glsl.ts, `carried`). `to`: the way from its course. */
function carriedIn(s: Make6, f: Flows, k: Stroke6, to: (x: number, y: number) => ArrayLike<number>, x: number, y: number): [number, number] {
  const n = f.L.length, l = s.flow, seed = s.lot, g = new Float64Array(4); let drawn = false;
  for (let o = 0; o <= n; o++) {
    if (!drawn && (o === n || f.L[o] < 0.5 * k.wide)) { drawn = true; const a = drawnAt(k.lot, k.wide, x, y), w = to(x, y); x -= a * w[0]; y -= a * w[1]; }
    if (o === n) break;
    const L = f.L[o], held = 1 / (1 + (L / (HELD * k.wide)) ** 2); if (held < 0.02) continue;
    const bx = s.bend * pn(x / 1.7 + 3.3, y / 1.7 + 6.1, 0.5, s.lot + 910), by = s.bend * pn((x + 8.8) / 1.7 + 3.3, (y - 13.3) / 1.7 + 6.1, 0.5, s.lot + 911), r = Math.hypot(x, y) + 1e-6, t = r / TABLE_STEP, it = Math.min(Math.trunc(t), TABLE_N - 2), ft = Math.min(t - it, 1), at = (o * TABLE_N + it) * 4, tab = f.table;
    const ph = tab[at] + (tab[at + 4] - tab[at]) * ft, strain = tab[at + 1], am = (tab[at + 2] + (tab[at + 6] - tab[at + 2]) * ft) * held, c = Math.cos(ph), sn = Math.sin(ph), px = x + bx, py = y + by, qx = c * px + sn * py, qy = -sn * px + c * py, R = f.rot[o], off = f.off[o];
    pnd((R[0] * qx + R[1] * qy) / L + off[0], (R[3] * qx + R[4] * qy) / L + off[1], (R[6] * qx + R[7] * qy) / L + off[2], seed + o, g);
    const lw = Math.max(5 * L, 0.35), mm = Math.max(0, 1 + l.wand * pn(qx / lw + off[1], qy / lw + off[2], 0.5 + off[0], seed + 500 + o)), gx = R[0] * g[1] + R[3] * g[2] + R[6] * g[3], gy = R[1] * g[1] + R[4] * g[2] + R[7] * g[3];
    const tx = ((gx * qy - gy * qx) * strain) / (r * r), dx = c * gx - sn * gy + tx * x, dy = sn * gx + c * gy + tx * y, e = (am * L * mm) / (1 + strain * strain), w3 = o & 1 ? l.swirl : -l.swirl;
    x += e * (dx - w3 * dy); y += e * (dy + w3 * dx);
  }
  return [x, y];
}

/** How much is born in each group of ages under the two brushes that paint stars, for one as in an arm: Star birth is of late; Stars are those of some ten to a hundred million years, without gas (older ones were smoke). */
const OF_LATE: readonly number[] = [1.4, 1.35, 1.2, 1, 0.85, 0.65, 0.4, 0.2, 0.08, 0], GROWN: readonly number[] = [0, 0, 0.35, 0.9, 1, 1, 0.7, 0.3, 0.06, 0];
/** The two brushes' rates by group of ages, for one as bright as the ridge of an arm (`brushOf`: all ages alike) in the light of the young; what they are for one of it in numbers. */
export function ratesOf(what: 'birth' | 'stars'): number[] {
  const light = lightOf(), rate = what === 'birth' ? OF_LATE : GROWN, f = light.reduce((a, v) => a + v, 0) / rate.reduce((a, v, g) => a + v * light[g], 0); return rate.map((v) => v * f);
}
/** How many clusters of a group of ages the two brushes' strokes hold where they lie at full strength, for one of the galaxy's own there were these strewn evenly over the map (a soft picture's births: galaxy6-soft.ts). */
export const bornIn = (s: Make6, what: 'birth' | 'stars', group: number, own: number): number => (brushOf(s) * (2 * EXT) ** 2 * ratesOf(what)[group] * (AGES[group + 1] - AGES[group])) / AGES[AGES.length - 1] / own;
/** How much of the map a stroke covers (units squared, times how much of it lies there). */
export function areaOf(k: Stroke6): number {
  let across = 0, about = 0; for (let q = 0.01; q < REACH; q += 0.02) { const c = coverAt(0.5 * q * k.wide, k.wide, k.soft); across += 0.02 * c; about += 0.02 * q * c; }
  const l = lengths(k.x, k.y), all = l[l.length - 1], disc = (Math.PI * k.wide * k.wide * about) / 2, n = 40, at = (s: number, by: number): number => { const e = endsAt(s, runsOut(k, all), k.wide, k.soft); return (ENDS.much + (1 - ENDS.much) * e) * (ENDS.wide + (1 - ENDS.wide) * e) ** by; };
  let sum = 0; for (let i = 0; i < n; i++) sum += at(((i + 0.5) / n) * all, 1) / n;
  return sum * all * k.wide * across + at(0, 2) * disc;
}
/** The light of the young born at one rate in each group (they fade), and in all of them. */
const lightOf = (): number[] => { const t = clusterLight(-2).total; return AGES.slice(0, -1).map((a, g) => [0.17, 0.5, 0.83].reduce((v, u) => { const x = a + (AGES[g + 1] - a) * u; return v + (along(x, AGES_LIT, t) * (0.35 + 0.65 * Math.min(x / 4, 1)) * (AGES[g + 1] - a)) / 3; }, 0) / AGES[AGES.length - 1]); };
/** The most clusters of one stroke, and of all: broad ones have fewer, and heavier; and the least of them in each of its brushes' widths: a fine one has more, and lighter, or it would be a dot here and there. */
const MOST = 150000, MOST_ALL = 500000, LEAST_EACH = 4;
/** Structure within a stroke is no larger than this (true kiloparsecs): a broad brush paints many complexes, not one great one. Nor is it shorter than so many units along a fine one, or that would be a string of beads. */
const LARGEST = 0.9, LEAST_LONG = 0.45;
/** How unevenly their stars were born. */
export const WILD = { birth: 1.05, stars: 1.15 } as const;
/** How many of the stars of Stars stand in loose groups, and up to what age (million years). */
const LOOSE = { share: 0.75, under: 130, heavy: 150 } as const;

/** Whether stars are painted. */
export const starry = (s: Make6): boolean => !!s.strokes?.list.some((k) => k.what === 'birth' || k.what === 'stars');
/** How a cluster's age is kept where its stars may not stray (galaxy6-glsl.ts, `ageOf`): a thousand million years more for each eighth of a halving of `held` (units), how far they may at most. */
const heldBy = (held: number): number => 1000 * Math.min(Math.max(Math.round(-8 * Math.log2(held)), 1), 99);

/**
 * The stars painted: clusters by each stroke's own lot, so that nothing else of the galaxy changes them; the newborn in
 * complexes (galaxy6-births.ts), where the flows have carried their gas. `height`: of the cold sheet. The young first.
 * `held`: what is to be added to each one's age (`heldBy`) once nothing asks for the age any more.
 */
export function paintedClusters(s: Make6, height: (x: number, y: number) => number): Clusters6 & { held: Float32Array } {
  const list = (s.strokes?.list ?? []).filter((k) => k.what === 'birth' || k.what === 'stars'), all: Array<{ c: Clusters6; held: number }> = [];
  const flows = list.some((k) => k.what === 'birth') ? flowsOf(s.flow, 0.02, s.lot) : null, share = Math.min(1, MOST_ALL / Math.max(list.reduce((a, k) => a + wantedOf(s, k), 0), 1));
  for (const k of list) {
    const late = k.what === 'birth', rate = ratesOf(late ? 'birth' : 'stars'), bright = LEVEL6[late ? 'birth' : 'stars'] * k.strong, W = k.wide, on = fewer(k.x, k.y, 0.03 * W), x = on.map((i) => k.x[i]), y = on.map((i) => k.y[i]), long = lengths(x, y), all_ = long[long.length - 1], few = (share * wantedOf(s, k)) / roughly(s, k);
    // (its own rows of cells, by the brush: so its stars are the same however large the galaxy is made; the finest brushes' strokes, thousands of times longer than wide, have larger ones)
    const broad = k.broad, h = Math.min(Math.max(1 / 5, Math.min(0.004 / W, 0.6)), broad / 5), reach = farthest(k), near = new Map<number, number[]>(), far = 2 ** 22, at = (v: number): number => Math.floor(v / W / h);
    for (let p = 0; p < Math.max(x.length - 1, 1); p++) {
      // (of each row what is near the piece: a long slanting one's whole box is millions of cells)
      const q = Math.min(p + 1, x.length - 1), R = reach * W, u = x[q] - x[p], v = y[q] - y[p], on_ = (e: number): number => x[p] + u * (v ? Math.min(Math.max((e - y[p]) / v, 0), 1) : e < y[p] ? 0 : 1);
      for (let j = at(Math.min(y[p], y[q]) - R); j <= at(Math.max(y[p], y[q]) + R); j++) {
        const a = on_(j * h * W - R), b = on_((j + 1) * h * W + R);
        for (let i = at(Math.min(a, b) - R); i <= at(Math.max(a, b) + R); i++) { const c = (j + far) * 2 * far + i + far, had = near.get(c); if (had) had.push(p); else near.set(c, [p]); }
      }
    }
    const out: number[][] = rate.map(() => []), way = new Float64Array(3), at_ = new Float64Array(2), beside = (px: number, py: number, some: readonly number[]): number => { wander(k, px, py, at_); return Math.sqrt(besides(x, y, long, some, at_[0], at_[1], way)); }, laidAt = (px: number, py: number, some: readonly number[], less = 0): number => { const off = beside(px, py, some); return off - less > reach * W ? 0 : laidBy(Math.max(off + waver(k, px, py) - less, 0), way[2], all_, W, k.soft); }, wild = WILD[late ? 'birth' : 'stars'], base = brushOf(s) * (h * W) ** 2 * bright * few, n1 = 1 / broad, n2 = 2.7 / broad, n3 = 7 / broad;
    for (const [c, some] of near) {
      const i = (c % (2 * far)) - far, j = Math.floor(c / (2 * far)) - far, X = (i + 0.5) * h, Y = (j + 0.5) * h, most = Math.min(1.3 * laidAt(X * W, Y * W, some, 1.1 * h * W), 1); if (!(most > 0)) continue;
      // (some of its stretches shine, others are quiet; the older, the more they have mixed)
      const un = 0.75 * pn(X * n1 + 1.3, Y * n1 + 4.1, 0.5, k.lot + 11) + 0.65 * pn(X * n2 + 7.7, Y * n2 + 2.9, 0.5, k.lot + 12) + 0.35 * pn(X * n3 + 3.1, Y * n3 + 9.3, 0.5, k.lot + 13);
      for (let g = 0; g < rate.length; g++) {
        if (!(rate[g] > 0)) continue;
        const a = wild * Math.max(1 - (AGES[g] + AGES[g + 1]) / 500, 0.5), e = base * rate[g] * ((AGES[g + 1] - AGES[g]) / AGES[AGES.length - 1]) * most * Math.min(Math.exp(a * un - 0.55 * a * a), 6), many = poisson(e, uni(i, j, g, k.lot + 21));
        for (let q = 0; q < many; q++) {
          const key = hsh(i, j, g * 512 + q, k.lot + 22), u = (m: number): number => uni(key | 0, m, 0, k.lot + 23); let px = (i + u(0)) * h * W, py = (j + u(1)) * h * W;
          if (u(2) * most > laidAt(px, py, some)) continue;
          const age = Math.max(AGES[g] + (AGES[g + 1] - AGES[g]) * u(3), 0.05);
          if (late && flows && age < 30) [px, py] = carriedIn(s, flows, k, (v, w) => { beside(v, w, some); return way; }, px, py);
          out[g].push(px, py, height(px, py) * Math.exp(-age / 60) + (s.births.deeper ?? 1) * (0.012 + 0.0003 * age) * gauss(key | 0, 4, 0, k.lot + 24), 1 / (1 - u(5) * (1 - 1 / (late ? s.births.heavy : Math.min(s.births.heavy, LOOSE.heavy)))), age, key);
        }
      }
    }
    const n = out.reduce((a, v) => a + v.length / 6, 0), one: Clusters6 = { n, young: 0, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), mass: new Float32Array(n), age: new Float32Array(n), key: new Uint32Array(n) }; let q = 0; const ends: number[] = [];
    for (const v of out) { for (let i = 0; i < v.length; i += 6, q++) { one.x[q] = v[i]; one.y[q] = v[i + 1]; one.z[q] = v[i + 2]; one.mass[q] = v[i + 3]; one.age[q] = v[i + 4]; one.key[q] = v[i + 5]; } ends.push(q); }
    // (complexes no larger than the brush paints; Stars' are loose groups)
    const b = s.births, own = { ...s, lot: k.lot, births: { ...b, size: Math.min(b.size, 0.2 * W), sub: Math.min(b.sub, 0.04 * W), clusters: n, ...(late ? {} : { complexes: LOOSE.share, heavy: Math.min(b.heavy, LOOSE.heavy) }) } };
    const c = together(own, one, late ? ends[2] : 0, late ? ends[3] : 0, 2 * n + 1000, late ? 0 : LOOSE.under); if (few !== 1) for (let i = 0; i < c.n; i++) c.mass[i] /= few;
    all.push({ c, held: heldBy(Math.min(0.28 * W, 0.9)) });
  }
  const n = all.reduce((a, o) => a + o.c.n, 0), out = { n, young: 0, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), mass: new Float32Array(n), age: new Float32Array(n), key: new Uint32Array(n), held: new Float32Array(n) }; let q = 0;
  const put = (o: { c: Clusters6; held: number }, from: number, to: number): void => { for (const f of ['x', 'y', 'z', 'mass', 'age', 'key'] as const) out[f].set(o.c[f].subarray(from, to), q); out.held.fill(o.held, q, q + to - from); q += to - from; };
  for (const o of all) put(o, 0, o.c.young); out.young = q; for (const o of all) put(o, o.c.young, o.c.n);
  return out;
}
/** How long a stroke is, in its own widths. */
const widthsOf = (k: Stroke6): number => lengths(k.x, k.y)[k.x.length - 1] / k.wide + 1;
/** About how many clusters a stroke would hold were they as heavy as the galaxy's own; and how many it is given. */
const roughly = (s: Make6, k: Stroke6): number => brushOf(s) * widthsOf(k) * k.wide * k.wide * k.strong * (k.what === 'birth' ? 0.27 * LEVEL6.birth : 0.7 * LEVEL6.stars), wantedOf = (s: Make6, k: Stroke6): number => Math.min(Math.max(roughly(s, k) / thinnedIn(s), LEAST_EACH * widthsOf(k)), MOST);          // (in the tiniest galaxies as many, but fainter)
/** A galaxy's own clusters and the painted ones, as one list: the young first, and of these as of the others its own first (`mine`: so many of the young, so many in all). */
export function withPainted(own: Clusters6, more: Clusters6 & { held: Float32Array }): Clusters6 & { held: Float32Array; mine: { young: number; n: number } } {
  const n = own.n + more.n, a = own.young, b = more.young, out = { n, young: a + b, mine: { young: a, n: own.n }, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), mass: new Float32Array(n), age: new Float32Array(n), key: new Uint32Array(n), held: new Float32Array(n) };
  for (const f of ['x', 'y', 'z', 'mass', 'age', 'key'] as const) { out[f].set(own[f].subarray(0, a), 0); out[f].set(more[f].subarray(0, b), a); out[f].set(own[f].subarray(a), a + b); out[f].set(more[f].subarray(b), own.n + b); }
  out.held.set(more.held.subarray(0, b), a); out.held.set(more.held.subarray(b), own.n + b); return out;
}
