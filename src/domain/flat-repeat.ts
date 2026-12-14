// Repeat (D397): a stamp, or several drawn by lot, placed again and again: along a line, in an area, round a ring,
// on things chosen; as often and as varied as the numbers say, kept off water and off what is built. What it
// places is ordinary things, in one step.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import { thingsIn, type NewThing, type Thing } from './flat.ts';
import { bboxOf, smoothRoad, pointInRing, type BBox } from './flat-things.ts';
import { roadClass } from './flat-kinds.ts';
import { layoutGround, wetAt } from './flat-layout.ts';
import { addMany, stampThings, type Stamp } from './flat-stamps.ts';

type Pt = [number, number];
export type RepeatWhere = 'line' | 'area' | 'ring' | 'chosen';
export const REPEAT_WHERE: Array<{ id: RepeatWhere; name: string }> = [
  { id: 'line', name: 'Along a line' }, { id: 'area', name: 'In an area' }, { id: 'ring', name: 'Round a ring' }, { id: 'chosen', name: 'On what I chose' },
];
export interface RepeatAsk {
  where: RepeatWhere;
  /** Metres from one to the next: along a line, along the rows of an area. */
  spacing: number;
  /** Metres between the rows of an area (0: as far as `spacing`). */
  rows: number;
  /** The rows' direction, degrees clockwise. */
  angle: number;
  /** How far each strays from its place, by lot: 0 (not at all) to 100 (anywhere up to half way to the next). */
  scatter: number;
  /** Metres to the side of a line (0: on it); on both sides. */
  side: number;
  both: boolean;
  /** Turned with the line or the rows, or to face out from a ring's centre. */
  follow: boolean;
  /** How many round a ring, and its radius in metres. */
  count: number;
  radius: number;
  /** Turned and sized by lot: up to so many degrees either way, so many per cent either way. */
  turnBy: number;
  sizeBy: number;
  offWater: boolean;
  offBuilt: boolean;
  seed: number;
}
export const REPEAT_DEFAULTS: RepeatAsk = { where: 'line', spacing: 30, rows: 0, angle: 0, scatter: 0, side: 0, both: false, follow: true, count: 12, radius: 100, turnBy: 0, sizeBy: 0, offWater: true, offBuilt: false, seed: 1 };
/** Where: the line, the area's outline, the ring's centre, or the places of the things chosen (x, y pairs). */
export interface RepeatPlace { line?: number[]; area?: number[]; centre?: Pt; at?: number[] }
/** One placing: where its middle is, turned (degrees clockwise), its size (1: as made), which of the stamps. */
export interface Placement { x: number; y: number; turn: number; scale: number; which: number }

function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** What of the map the placing keeps off: water, and what is built (lines and buildings) within a box. */
export interface RepeatGround { water(x: number, y: number): boolean; built(x: number, y: number, r: number): boolean }
const CELL = 64;
export function repeatGround(world: World, spaceId: string, box: BBox, o: { water: boolean; built: boolean; lines?: boolean; /** Things counted as not there. */ not?: (t: Thing) => boolean }): RepeatGround {
  const lg = o.water ? layoutGround(world, spaceId) : null;
  const cells = new Map<number, number[]>(), shapes: Array<{ ring: boolean; g: number[]; half: number; box: BBox }> = [];
  const key = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768);
  if (o.built) {
    const reach = 40;
    for (const t of thingsIn(world, spaceId, [box[0] - reach, box[1] - reach, box[2] + reach, box[3] + reach])) {
      if (t.kind !== 'building' && (t.kind !== 'road' || o.lines === false)) continue;
      if (o.not?.(t)) continue;
      const ring = t.kind === 'building', g = ring ? t.geom : smoothRoad(t as Thing), half = ring ? 0 : Number(t.props.width ?? roadClass(t.props.cls).width) / 2;
      const at = shapes.push({ ring, g, half, box: bboxOf(t as Thing) }) - 1;
      // (Indexed by the cells each of its sides passes, widened by the reach: a long line costs what it covers.)
      const seen = new Set<number>();
      for (let k = 0, n = g.length / 2; k < (ring ? n : n - 1); k++) {
        const ax = g[k * 2], ay = g[k * 2 + 1], bx = g[((k + 1) % n) * 2], by = g[((k + 1) % n) * 2 + 1], pad = half + reach;
        for (let i = Math.floor((Math.min(ax, bx) - pad) / CELL); i <= Math.floor((Math.max(ax, bx) + pad) / CELL); i++) for (let j = Math.floor((Math.min(ay, by) - pad) / CELL); j <= Math.floor((Math.max(ay, by) + pad) / CELL); j++) {
          const c = key(i, j); if (seen.has(c)) continue; seen.add(c);
          const l = cells.get(c); if (l) l.push(at); else cells.set(c, [at]);
        }
      }
    }
  }
  const segD = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
  return {
    water: (x, y) => !!lg && wetAt(lg, x, y),
    built: (x, y, r) => {
      const l = cells.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));
      if (!l) return false;
      const rr = Math.min(r, 40);
      for (const at of l) {
        const s = shapes[at], g = s.g, n = g.length / 2;
        if (x < s.box[0] - rr - s.half || x > s.box[2] + rr + s.half || y < s.box[1] - rr - s.half || y > s.box[3] + rr + s.half) continue;
        if (s.ring && pointInRing(g, x, y)) return true;
        for (let k = 0; k < (s.ring ? n : n - 1); k++) if (segD(x, y, g[k * 2], g[k * 2 + 1], g[((k + 1) % n) * 2], g[((k + 1) % n) * 2 + 1]) < s.half + rr) return true;
      }
      return false;
    },
  };
}

/** The most placings one Repeat makes (more: the first so many, and `cut` says so). */
export const REPEAT_MOST = 200_000;
/**
 * Where each one goes. `sizes`: for each stamp to draw from, how much room it needs round its middle (metres), for
 * keeping off what is built. The same numbers and seed give the same placings.
 */
export function repeatPlacements(place: RepeatPlace, ask: RepeatAsk, sizes: readonly number[], ground?: RepeatGround): { list: Placement[]; cut: boolean } {
  const rnd = mulberry(ask.seed * 7919 + 13), out: Placement[] = [], stray = Math.max(0, Math.min(100, ask.scatter)) / 100;
  let cut = false;
  if (!sizes.length) return { list: out, cut };
  const put = (x: number, y: number, turn: number): boolean => {
    // (Each placing draws its three lots, kept or not: taking one out by the water does not change the others.)
    const which = Math.min(sizes.length - 1, Math.floor(rnd() * sizes.length)), t = turn + (rnd() * 2 - 1) * ask.turnBy, k = Math.max(0.05, 1 + ((rnd() * 2 - 1) * ask.sizeBy) / 100);
    // (On things the user chose it goes where they are, whatever lies there.)
    if (ground && ask.where !== 'chosen' && ((ask.offWater && ground.water(x, y)) || (ask.offBuilt && ground.built(x, y, sizes[which] * k)))) return true;
    if (out.length >= REPEAT_MOST) { cut = true; return false; }
    out.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, turn: Math.round((((t % 360) + 360) % 360) * 10) / 10, scale: Math.round(k * 1000) / 1000, which });
    return true;
  };
  if (ask.where === 'line' && place.line && place.line.length >= 4) {
    const g = place.line, cum = [0];
    for (let i = 2; i < g.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]));
    const L = cum[cum.length - 1];
    if (L <= 0) return { list: out, cut };
    const n = Math.max(1, Math.round(L / Math.max(0.5, ask.spacing))), step = L / n, sides = ask.side && ask.both ? [1, -1] : [1];
    let seg = 0;
    for (let i = 0; i <= n; i++) {
      const d = Math.max(0, Math.min(L, i * step + (rnd() - 0.5) * stray * step));
      while (seg + 2 < cum.length && cum[seg + 1] < d) seg++;
      while (seg > 0 && cum[seg] > d) seg--;
      const ax = g[seg * 2], ay = g[seg * 2 + 1], bx = g[seg * 2 + 2], by = g[seg * 2 + 3], l = cum[seg + 1] - cum[seg] || 1, t = (d - cum[seg]) / l;
      const ux = (bx - ax) / l, uy = (by - ay) / l, px = ax + (bx - ax) * t, py = ay + (by - ay) * t, heading = (-Math.atan2(uy, ux) * 180) / Math.PI;
      for (const sd of sides) if (!put(px - uy * ask.side * sd, py + ux * ask.side * sd, ask.follow ? heading + (sd < 0 ? 180 : 0) : 0)) return { list: out, cut };
    }
  } else if (ask.where === 'area' && place.area && place.area.length >= 6) {
    const g = place.area, a = (-ask.angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const sx = Math.max(0.5, ask.spacing), sy = Math.max(0.5, ask.rows || ask.spacing);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < g.length; i += 2) { const u = g[i] * c + g[i + 1] * s, v = -g[i] * s + g[i + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    // (Rows centred in the area, so that it is filled alike at both edges.)
    const nu = Math.max(1, Math.floor((u1 - u0) / sx)), nv = Math.max(1, Math.floor((v1 - v0) / sy)), ou = (u0 + u1) / 2 - ((nu - 1) * sx) / 2, ov = (v0 + v1) / 2 - ((nv - 1) * sy) / 2;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const u = ou + i * sx + (rnd() - 0.5) * stray * sx, v = ov + j * sy + (rnd() - 0.5) * stray * sy, x = u * c - v * s, y = u * s + v * c;
      if (!pointInRing(g, x, y)) continue;
      if (!put(x, y, ask.follow ? ask.angle : 0)) return { list: out, cut };
    }
  } else if (ask.where === 'ring' && place.centre) {
    const n = Math.max(1, Math.min(10000, Math.round(ask.count))), r = Math.max(0, ask.radius);
    for (let i = 0; i < n; i++) {
      // (Round from the north, clockwise; turned so that each one's top points away from the centre.)
      const f = ((i + (rnd() - 0.5) * stray) / n) * Math.PI * 2;
      if (!put(place.centre[0] + r * Math.sin(f), place.centre[1] + r * Math.cos(f), ask.follow ? (f * 180) / Math.PI : 0)) break;
    }
  } else if (ask.where === 'chosen' && place.at) {
    for (let i = 0; i + 1 < place.at.length; i += 2) if (!put(place.at[i], place.at[i + 1], 0)) break;
  }
  return { list: out, cut };
}

/** A stamp's sides as they are seen: its box, and at least the size of a symbol in it (a symbol's box is a point). */
export function stampSides(s: Stamp): [number, number] {
  let sym = 0;
  for (const t of s.things) if (t.kind === 'symbol') sym = Math.max(sym, Number(t.props.size ?? 30) || 0);
  return [Math.max(s.w, sym), Math.max(s.h, sym)];
}
/** The room a stamp needs round its middle, for keeping off what is built: half its lesser side. */
export const stampRoom = (s: Stamp): number => { const [w, h] = stampSides(s); return Math.max(0.5, Math.min(w, h) / 2); };
/** The things the placings make. */
export function repeatThings(stamps: readonly Stamp[], list: readonly Placement[]): NewThing[] {
  const out: NewThing[] = [];
  for (const p of list) { const s = stamps[p.which]; if (s) for (const t of stampThings(s, p.x, p.y, p.turn, p.scale)) out.push(t); }
  return out;
}
/** The most things one Repeat puts on the map. */
export const REPEAT_MOST_THINGS = 600_000;
/** Put the placings on the map: one step. */
export function repeatOnMap(world: World, spaceId: string, stamps: readonly Stamp[], list: readonly Placement[], o: { onto?: (things: NewThing[]) => NewThing[]; name?: string } = {}): CommandResult<string[]> {
  if (!list.length) throw new Error('Nothing is placed there: make the distance smaller, or let it stand on water or on what is built.');
  let n = 0;
  for (const p of list) n += stamps[p.which]?.things.length ?? 0;
  if (n > REPEAT_MOST_THINGS) throw new Error(`That would be ${n.toLocaleString('en')} things at once: make the distance larger, or repeat it in parts.`);
  const things = repeatThings(stamps, list);
  return addMany(world, spaceId, o.onto ? o.onto(things) : things, `Repeat ${o.name || 'it'} ${list.length.toLocaleString('en')} time${list.length === 1 ? '' : 's'}`);
}
