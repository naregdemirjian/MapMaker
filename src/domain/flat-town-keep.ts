// What of a built city no build touches (D8048): a part or a quarter the user keeps as it is (`kept`, until they let
// it go), or one they made their own (`yours`: its things are plain things, the city builds nothing on its ground).
// Its things are known by what they carry (the part or the quarter that made them) and never go; its ground is held:
// nothing is laid or built on it, and the main roads in it and along it stay where they are when the others are laid anew.
import type { World } from '../world-model/world.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import type { Town } from './flat-town-plan.ts';
import type { CityLaid } from './flat-town-city.ts';
import { pointInRing } from './flat-things.ts';
import { lineLen, Lines, runsOf, spaced } from './flat-town-lines.ts';
import { ringsBox, type Parted, type Rings } from './flat-town-parts.ts';

export type Keep = 'kept' | 'yours';
/** A quarter of a great city that is kept, with its ground as it was then (its name changes with the main roads round it). */
export interface KeptQuarter { id: string; rings: Rings; keep: Keep; /** The part it belongs to, where the whole part is kept. */ part?: string }
export const keepFrom = (v: unknown): Keep | null => (v === 'kept' || v === 'yours' ? v : null);
/** Whether a part is kept, and how. */
export const keepOf = (t: Pick<Town, 'parts'>, part: string): Keep | null => t.parts.find((p) => p.id === part)?.keep ?? null;
export const anyKept = (t: Pick<Town, 'parts' | 'quarters'>): boolean => !!t.quarters?.length || t.parts.some((p) => p.keep);

/** Which of the city's own things are kept, by what they carry. */
export interface KeptMarks { /** All of it as one word. */ key: string; /** `<town>.`: what all things of the city carry. */ mine: string; parts: ReadonlySet<string>; quarters: ReadonlySet<string>; /** What a square's text has where one of them stands in it. */ said: string[] }
const marked = new WeakMap<Town, KeptMarks>();
export function keptMarks(t: Town): KeptMarks | null {
  if (!anyKept(t)) return null;
  let k = marked.get(t);
  if (!k) {
    const parts = t.parts.filter((p) => p.keep).map((p) => p.id), quarters = [...new Set((t.quarters ?? []).filter((q) => !q.part).map((q) => q.id))], text = (key: string, v: string) => `\\"${key}\\":\\"${v}\\"`;
    marked.set(t, (k = { key: JSON.stringify([t.id, parts, quarters]), mine: `${t.id}.`, parts: new Set(parts), quarters: new Set(quarters), said: [...parts.map((p) => text('fill', `${t.id}.${p}`)), ...quarters.map((q) => text('q', q))] }));
  }
  return k;
}
export const isKept = (k: Pick<KeptMarks, 'mine' | 'parts' | 'quarters'>, p: Readonly<Record<string, unknown>>): boolean => typeof p.fill === 'string' && p.fill.startsWith(k.mine) && (k.parts.has(p.fill.slice(k.mine.length)) || (k.quarters.size > 0 && k.quarters.has(String(p.q ?? ''))));

// ------------------------------------------------------------------------------------------------ a city's quarters, as remembered

/** The city as its main roads were laid last, and the quarters they cut (thinned outlines, for looking at from far). */
export interface KeptFrame { on: CityLaid; quarters: Array<{ id: string; part: string; ring: number[] }> }
/** The quarters that stand, each with what it was built from; other rolls asked for; squares still to be cleared. `run`: the build that wrote it. */
export interface KeptDone { run: string; done: Record<string, string>; rolls: Record<string, number>; sweep: string[]; /** (D8046) Quarters that stand though they were not built as such: a main road beside them was moved or taken away and the blocks along it fitted. What stands there carries the names of the quarters before. */ over?: string[] }
/** (D8040) Where a city built in quarters remembers them: beside the squares, not with its plan (`flat-town-line.ts`). */
export const quartersRow = (spaceId: string, town: string, what: 'frame' | 'done') => `${spaceId}#town#${town}#${what}`;
const parsed = new WeakMap<FlatChunkRow, unknown>();
function read<T>(world: World, id: string): T | null {
  const row = world.get('flat_chunk', id);
  if (!row) return null;
  if (!parsed.has(row)) { try { parsed.set(row, JSON.parse(row.data)); } catch { parsed.set(row, null); } }
  return parsed.get(row) as T | null;
}
export const keptFrame = (world: World, spaceId: string, town: string): KeptFrame | null => read<KeptFrame>(world, quartersRow(spaceId, town, 'frame'));
export const keptDone = (world: World, spaceId: string, town: string): KeptDone => read<KeptDone>(world, quartersRow(spaceId, town, 'done')) ?? { run: '', done: {}, rolls: {}, sweep: [] };

// ------------------------------------------------------------------------------------------------ the ground

/** Whether a place lies in a piece of ground: its outlines and the holes in them. */
export const inGround = (rings: Rings, x: number, y: number): boolean => { let odd = false; for (const r of rings) if (pointInRing(r, x, y)) odd = !odd; return odd; };
/** Pieces of ground, to be asked of any place. */
export class Ground {
  private readonly cells = new Map<number, number[]>();
  private readonly list: Array<{ rings: Rings; b: readonly number[] }>;
  constructor(pieces: ReadonlyArray<Rings>) {
    this.list = pieces.filter((r) => r.length).map((rings) => ({ rings, b: ringsBox(rings) }));
    this.list.forEach(({ b }, i) => { for (let x = Math.floor(b[0] / 500); x <= Math.floor(b[2] / 500); x++) for (let y = Math.floor(b[1] / 500); y <= Math.floor(b[3] / 500); y++) { const k = (x + 32768) * 65536 + (y + 32768), l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]); } });
  }
  get any(): boolean { return this.list.length > 0; }
  at(x: number, y: number): boolean {
    for (const i of this.cells.get((Math.floor(x / 500) + 32768) * 65536 + (Math.floor(y / 500) + 32768)) ?? []) {
      const { rings, b } = this.list[i];
      if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inGround(rings, x, y)) return true;
    }
    return false;
  }
}
/** A few places in a ring, evenly over it. */
export function placesIn(ring: number[], n = 9): Array<[number, number]> {
  const b = ringsBox([ring]), out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = b[0] + ((b[2] - b[0]) * (i + 0.5)) / n, y = b[1] + ((b[3] - b[1]) * (j + 0.5)) / n; if (pointInRing(ring, x, y)) out.push([x, y]); }
  return out;
}
/** Whether most of a ring lies where `at` says so. */
export const mostly = (ring: number[], at: (x: number, y: number) => boolean): boolean => { const p = placesIn(ring); return p.length > 0 && p.filter(([x, y]) => at(x, y)).length * 2 > p.length; };

/** The ground of a city that is held: the quarters that are, as they were when they were kept; a part kept in a city built in one go: its own ground. */
export function heldGround(t: Town, parted: () => Parted): Rings[] {
  const list = t.quarters ?? [], had = new Set(list.map((q) => q.part)), out = list.map((q) => q.rings);
  for (const p of t.parts) if (p.keep && !had.has(p.id)) { const g = parted().parts.get(p.id)?.rings; if (g?.length) out.push(g); }
  return out;
}
const beside = (at: (x: number, y: number) => boolean, off: number) => (x: number, y: number, ux: number, uy: number) => (at(x, y) || at(x - uy * off, y + ux * off) || at(x + uy * off, y - ux * off) ? 1 : 0);
/** Whether a road runs in held ground, or along it no farther than `off`. */
export const alongHeld = (geom: readonly number[], at: (x: number, y: number) => boolean, off: number): boolean => runsOf(geom, 5, 24, beside(at, off)).some((r) => r.said && lineLen(r.geom) > 20);
/** A line from one place along it to another, metres from its start. */
function between(g: readonly number[], a: number, b: number): number[] {
  const out: number[] = [];
  let s = 0;
  for (let i = 0; i + 3 < g.length; i += 2) {
    const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], L = Math.hypot(dx, dy), e = s + L;
    if (L > 1e-9 && e > a && s < b) { const p = Math.max(0, a - s) / L, q = Math.min(L, b - s) / L; if (!out.length) out.push(g[i] + dx * p, g[i + 1] + dy * p); out.push(g[i] + dx * q, g[i + 1] + dy * q); }
    s = e;
  }
  return out;
}
/**
 * What of the city's main roads stays with held ground when the others are laid anew: where one runs in it, or along it
 * no farther than `off`. Each piece ends on the road it meets where it leaves that ground (a piece of another, or one of
 * the `others`, which stay anyway). For each road its pieces.
 */
export function heldRoads(roads: ReadonlyArray<readonly number[]>, others: ReadonlyArray<readonly number[]>, at: (x: number, y: number) => boolean, off: number): number[][][] {
  const say = beside(at, off), all = new Lines(), whose: number[] = [], put = (g: readonly number[], who: number) => all.add(g, whose.push(who) - 1);
  for (const g of others) put(g, -1);
  const cut = roads.map((g, k) => {
    const L = lineLen(g), list: Array<{ a: number; b: number; a0: number; b0: number }> = [];
    let s = 0;
    for (const r of runsOf(g, 5, 24, say)) { const l = lineLen(r.geom), e = s + l; if (r.said && l > 20) list.push({ a0: s, b0: e, a: s < 0.5 ? 0 : Math.max(0, s - off), b: e > L - 0.5 ? L : Math.min(L, e + off) }); s = e; }
    for (const p of list) put(between(g, p.a, p.b), k);
    return { L, list };
  });
  return roads.map((g, k) => cut[k].list.map((p) => {
    /** (From a cut end inwards to the first road it meets; none near: where it leaves the ground.) */
    const end = (from: number, back: number, step: number): { s: number; on: { x: number; y: number } | null } => { for (let d = 0; d <= 2 * off + 10; d++) { const s = from + step * d, q = between(g, Math.max(0, s - 0.01), s + 0.01), n = q.length && all.near(q[0], q[1], 1.2, (i) => whose[i] !== k); if (n) return { s, on: n }; } return { s: back, on: null }; };
    const a = p.a > 0 ? end(p.a, p.a0, 1) : { s: 0, on: null }, b = p.b < cut[k].L ? end(p.b, p.b0, -1) : { s: cut[k].L, on: null }, out = b.s - a.s > 8 ? between(g, a.s, b.s) : [];
    if (out.length && a.on) { out[0] = a.on.x; out[1] = a.on.y; }
    if (out.length && b.on) { out[out.length - 2] = b.on.x; out[out.length - 1] = b.on.y; }
    return out.length ? spaced(out).map((v) => Math.round(v * 100) / 100 + 0) : out;
  }).filter((o) => o.length >= 4));
}
