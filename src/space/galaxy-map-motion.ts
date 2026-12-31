// How the borders of a galaxy's 2D map go from one date to the next (D3056). Both states are there, each made as ever
// (galaxy-map-borders.ts); what lies between them is a mean of the two. Every field tells how far inside its border a place
// lies, so a border on its way is where the mean of before and after passes nought: it leaves the old line as the date is
// reached and comes to the new one everywhere at the same time, and two grounds never lie on each other (what holds before
// and after for how far inside both a place lies, holds for the mean). Beside the page: `flowOf`, what is to be meant, once
// for a movement. In the page: which movement is under way (`MapMotion`), and all that is drawn at a moment (`stateAt`).
import { contour, rasterInside, type Ring, signedDistance } from '../star-borders/grid.ts';
import type { Win } from '../star-borders/generate.ts';
import type { MapGrounds } from './galaxy-map-borders.ts';
import type { Bent, Beside, Names, RingWord } from './galaxy-map-names.ts';
import { BAND, eased, gridOf, linesBetween, type MapLine, type MapPart, over, type PartKind, pieces, regrid, spanOf, type Tie, type Told } from './galaxy-map-parts.ts';

/** Cells of a window: the first and the last column, the first and the last row. */
export type Cells = readonly [number, number, number, number];
/** What is on its way: how far inside it each cell lies, before (`a`) and after (`b`); which cells look otherwise for it, and which it takes in at some moment. */
export interface Moving { win: Win; a: Float32Array; b: Float32Array; box: Cells; lies: Cells }
/** A ground; `bloc`: how far inside itself and its allies together, before and after. */
export interface MovingGround extends Moving { id: string; bloc?: readonly [Float32Array, Float32Array] }
/** A part. `fades`: it is there before alone (-1) or after alone (1), as it is there; 0: it moves. `wide`: how far its two sides keep from each other, before and after (a neutral zone). `ground`: how far inside the ground it is a part of a cell lies, before or after, as it lies farther in. */
export interface MovingPart extends Moving { kind: PartKind; own: string; other: string; within: boolean; members?: string[]; fades: -1 | 0 | 1; wide?: readonly [number, number]; ground?: Float32Array }
/** All that is another after than before. What it does not name is the same. */
export interface MapFlow { h: number; grounds: MovingGround[]; parts: MovingPart[] }

type Ground = Pick<MapGrounds['grounds'][number], 'id' | 'win' | 'field' | 'bloc'>;
/** One of the two states, as the way between them is worked out of it: the grounds that change and those a change comes from; the parts that change. */
export interface FlowSide { h: number; grounds: Ground[]; parts: MapPart[] }
/** `grounds`: which of them change. */
export interface FlowAsked { before: FlowSide; after: FlowSide; grounds: string[] }

const same = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => { if (a === b) return true; if (a.length !== b.length) return false; for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false; return true; };
const sameWin = (a: Win, b: Win): boolean => a.i0 === b.i0 && a.j0 === b.j0 && a.nx === b.nx && a.ny === b.ny;
const partKey = (p: Pick<MapPart, 'kind' | 'own' | 'other' | 'members'>): string => `${p.kind}|${p.members ? p.members.join() : `${p.own}|${p.other}`}`;
const lineKey = (l: MapLine): string => `${l.kind}|${l.a}|${l.b}`;
/** What of two states is to be sent for the way between them; null: they look the same. */
export function flowAsked(before: MapGrounds | null, after: MapGrounds | null): FlowAsked | null {
  const a: MapGrounds = before ?? { unit: 1, h: after?.h ?? 1, grounds: [] }, b: MapGrounds = after ?? { unit: 1, h: a.h, grounds: [] }, A = new Map(a.grounds.map((t) => [t.id, t])), B = new Map(b.grounds.map((t) => [t.id, t]));
  const grounds = [...new Set([...A.keys(), ...B.keys()])].filter((id) => { const p = A.get(id), q = B.get(id); return !p || !q || a.h !== b.h || !sameWin(p.win, q.win) || !same(p.field, q.field) || !!p.bloc !== !!q.bloc || (!!p.bloc && !same(p.bloc, q.bloc!)); });
  // (a part of a ground that changes goes over the same cells as that, and a zone goes with its two sides)
  const goes = (p: MapPart): boolean => (p.within || p.kind === 'neutral') && (grounds.includes(p.own) || (p.kind === 'neutral' && grounds.includes(p.other))), pa = new Map((a.parts ?? []).map((p) => [partKey(p), p])), pb = new Map((b.parts ?? []).map((p) => [partKey(p), p]));
  const parts = new Set([...pa.keys(), ...pb.keys()].filter((k) => { const p = pa.get(k), q = pb.get(k); return !p || !q || a.h !== b.h || goes(p) || !sameWin(p.win, q.win) || !same(p.field, q.field); })), lines = (g: MapGrounds): string => (g.lines ?? []).map((l) => `${lineKey(l)}|${l.wide}|${l.ways.map((w) => w.join()).join(';')}`).join('\n');
  if (!grounds.length && !parts.size && lines(a) === lines(b)) return null;
  const need = new Set(grounds); for (const all of [pa, pb]) for (const [k, p] of all) if (parts.has(k) && (p.within || p.kind === 'neutral')) { need.add(p.own); need.add(p.other); }
  const side = (g: MapGrounds, of: Map<string, MapPart>): FlowSide => ({ h: g.h, grounds: g.grounds.flatMap(({ id, win, field, bloc }) => (need.has(id) ? [{ id, win, field, ...(bloc ? { bloc } : {}) }] : [])), parts: [...of].flatMap(([k, p]) => (parts.has(k) ? [p] : [])) });
  return { before: side(a, pa), after: side(b, pb), grounds };
}

// ---- beside the page

/** So far off that it is nowhere near (units); how far outside a ground a design may still draw something of its border. */
const FAR = 256, ROUND = 12;
/** What lies no farther apart than so many cells is reached from each other. How far from where it will be a piece that comes from nowhere is when it sets out (units, beside the gap): so its first trace is no dot of light. */
const NEAR = 2.5, SEED = 1.5;
/** A ground over a wider window: beyond its own, as far outside as its nearest cell and the way there. */
function wider(win: Win, h: number, t: Pick<Ground, 'win' | 'field'> | undefined): Float32Array {
  const out = new Float32Array(win.nx * win.ny); if (!t) return out.fill(-FAR); const { win: w, field } = t; if (sameWin(win, w)) return field.slice();
  for (let j = 0, k = 0; j < win.ny; j++) { const y = j + win.j0 - w.j0, v = Math.min(w.ny - 1, Math.max(0, y)); for (let i = 0; i < win.nx; i++, k++) { const x = i + win.i0 - w.i0, u = Math.min(w.nx - 1, Math.max(0, x)); out[k] = field[v * w.nx + u] - (x === u && y === v ? 0 : h * Math.hypot(x - u, y - v)); } } return out;
}
/** A piece that is there after (`to`) and touches nothing that was there before (`was`) does not wait until the movement is nearly over, and then come all at once: it swells from its own middle to its outline, evenly. `from`: how far inside before, changed for it. `near`: what lies so close to what was there is reached from it. `there`: told of each of its cells, and how far others may lie inside there before, for it to have room. */
function swell(win: Win, h: number, from: Float32Array, was: Float32Array, to: Float32Array, gap: number, near: number, there?: (k: number, most: number) => void): void {
  const p = pieces(win, (k) => to[k] > -NEAR * h), n = p.size.length, met = new Uint8Array(n), deep = new Float32Array(n).fill(-1);
  for (let k = 0; k < to.length; k++) { const q = p.of[k]; if (q < 0) continue; if (was[k] > -near) met[q] = 1; if (to[k] > deep[q]) deep[q] = to[k]; }
  if (met.every((v, q) => v || deep[q] <= 0)) return;
  // (round at first, whatever its shape: how far a place is from the middle is told by the shape with its corners taken off)
  const calm = eased(to.map((v, k) => { const q = p.of[k]; return q < 0 || met[q] ? -NEAR * h : v; }), win, 24), top = new Float32Array(n).fill(-FAR); for (let k = 0; k < to.length; k++) { const q = p.of[k]; if (q >= 0 && calm[k] > top[q]) top[q] = calm[k]; }
  for (let k = 0; k < to.length; k++) { const q = p.of[k]; if (q < 0 || met[q] || deep[q] <= 0) continue; const far = top[q] - calm[k] + SEED; if (-far - gap > from[k]) from[k] = -far - gap; there?.(k, far); }
}
/** The same of a hole that opens in a ground. */
function opens(win: Win, h: number, from: Float32Array, was: Float32Array, to: Float32Array): void {
  const f = from.map((v) => -v), had = f.slice(); swell(win, h, f, was.map((v) => -v), to.map((v) => -v), 0, NEAR * h); for (let k = 0; k < f.length; k++) if (f[k] !== had[k]) from[k] = -f[k];
}
/** The cells that look otherwise after than before; `all`: all that is seen of it. */
function boxOf(win: Win, pairs: ReadonlyArray<readonly [Float32Array, Float32Array]>, all = false, round = ROUND): Cells {
  let i0 = win.nx, i1 = -1, j0 = win.ny, j1 = -1; const [x, y] = pairs[0]; for (let j = 0, k = 0; j < win.ny; j++) for (let i = 0; i < win.nx; i++, k++) { if (x[k] < -round && y[k] < -round) continue; if (!all && pairs.every(([p, q]) => Math.abs(p[k] - q[k]) < 0.02)) continue; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; j1 = j; } return [i0, i1, j0, j1];
}
/** The cells that lie inside before or after. */
const inBoth = (win: Win, a: Float32Array, b: Float32Array): Cells => boxOf(win, [[a, b]], true, 0);
/** How far inside some outlines each cell of a window lies, however far that is. */
function truly(win: Win, h: number, rings: Ring[]): Float32Array { const g = gridOf(win, h), inside = rasterInside(g, rings); return signedDistance(g, rings, (k) => inside[k] === 1); }
/** How far inside itself and its allies together: as it is told where it has some, else as far as inside itself. */
const together = (own: Float32Array, t: Ground | undefined, win: Win, h: number): Float32Array => { if (!t?.bloc) return own; const f = wider(win, h, { win: t.win, field: t.bloc }); for (let k = 0; k < f.length; k++) if (own[k] > f[k]) f[k] = own[k]; return f; };
/** A part that is all of its ground (`f`: 'all'): of the line it has in the other state, the place farthest from there is reached last, or left first. */
function whole(f: Float32Array | 'all', other: Float32Array | 'all', ground: Float32Array, h: number): Float32Array {
  if (f !== 'all') return f; let far = 0; if (other !== 'all') for (let k = 0; k < ground.length; k++) if (ground[k] > 0 && -other[k] > far) far = -other[k];
  return other !== 'all' && far < FAR / 2 ? other.map((v) => v + far + h) : ground.map((v) => Math.max(0, v) + 4 * h);
}
const cut = (f: Float32Array, ground: Float32Array): Float32Array => f.map((v, k) => Math.min(v, ground[k]));
/** The strip between two grounds that keep `wide` from each other: how far inside it a place is that lies so far outside the one and the other. It ends where they part. */
const strip = (p: number, q: number, wide: number): number => Math.min(p, q, 1.5 * wide - p - q);

/** What lies between two states (plain numbers and lists: a worker makes it). `gap`: what two grounds keep between them (units). */
export function flowOf(asked: FlowAsked, gap = 0.6): MapFlow {
  const h = asked.after.grounds.length || asked.after.parts.length ? asked.after.h : asked.before.h, side = (s: FlowSide): { grounds: Map<string, Ground>; parts: Map<string, MapPart> } => ({ grounds: new Map(s.grounds.map((t) => [t.id, { ...regrid(t, s.h, h), ...(t.bloc ? { bloc: regrid({ id: t.id, win: t.win, field: t.bloc }, s.h, h).field } : {}) }])), parts: new Map(s.parts.map((p) => [partKey(p), s.h === h ? p : { ...p, ...regrid({ id: '', win: p.win, field: p.field }, s.h, h) }])) });
  const before = side(asked.before), after = side(asked.after), flow: MapFlow = { h, grounds: [], parts: [] };
  // ---- the grounds that change
  interface Way { id: string; win: Win; a: Float32Array; b: Float32Array; was: Float32Array; is: Float32Array }
  const ways: Way[] = asked.grounds.map((id) => { const p = before.grounds.get(id), q = after.grounds.get(id), win = spanOf([p, q].flatMap((t) => (t ? [t.win] : []))), was = wider(win, h, p), is = wider(win, h, q); return { id, win, was, is, a: was.slice(), b: is.slice() }; });
  /** Others give way to a piece that comes (or close over one that goes) from its middle, as it does itself. */
  const give = (me: Way, which: 'a' | 'b') => (k: number, most: number): void => { const i = (k % me.win.nx) + me.win.i0, j = Math.floor(k / me.win.nx) + me.win.j0; for (const o of ways) { if (o === me) continue; const x = i - o.win.i0, y = j - o.win.j0; if (x < 0 || y < 0 || x >= o.win.nx || y >= o.win.ny) continue; const q = y * o.win.nx + x; if (o[which][q] > most) o[which][q] = most; } };
  for (const w of ways) { swell(w.win, h, w.a, w.was, w.is, gap, NEAR * h, give(w, 'a')); swell(w.win, h, w.b, w.is, w.was, gap, NEAR * h, give(w, 'b')); }
  for (const w of ways) { opens(w.win, h, w.a, w.was, w.is); opens(w.win, h, w.b, w.is, w.was); }
  for (const { id, win, a, b } of ways) {
    const p = before.grounds.get(id), q = after.grounds.get(id), bloc = p?.bloc || q?.bloc ? [together(a, p, win, h), together(b, q, win, h)] as const : undefined, box = boxOf(win, [[a, b], ...(bloc ? [bloc] : [])]);
    // (told otherwise only where nobody sees it: it stands still)
    if (box[1] >= 0 || !q || !sameWin(win, q.win)) flow.grounds.push({ id, win, a, b, ...(bloc ? { bloc } : {}), box, lies: inBoth(win, a, b) });
  }

  // ---- the parts that change
  const goes = new Set(flow.grounds.map((g) => g.id)), moving = new Map(ways.filter((w) => goes.has(w.id)).map((w) => [w.id, w])), none = (win: Win): Float32Array => new Float32Array(win.nx * win.ny).fill(-FAR), had = (id: string, win: Win, s: 'was' | 'is'): Float32Array => { const w = moving.get(id); return wider(win, h, w ? { win: w.win, field: w[s] } : (s === 'was' ? before : after).grounds.get(id)); };
  for (const key of new Set([...before.parts.keys(), ...after.parts.keys()])) {
    const p = before.parts.get(key), q = after.parts.get(key), { kind, own, other, within, members } = (q ?? p)!, told = { kind, own, other, within, ...(members ? { members } : {}) };
    if (within) {
      if (p && q && !goes.has(own) && p.rings.length === q.rings.length && p.rings.every((r, i) => same(r, q.rings[i]))) continue;
      // (over the cells of the ground it lies in. Where it is not yet, or no more, it comes from the ground of whom it is with, or goes back there)
      const win = moving.get(own)?.win ?? (after.grounds.get(own) ?? before.grounds.get(own))?.win; if (!win) continue; const inA = had(own, win, 'was'), inB = had(own, win, 'is'), at = (s: MapPart | undefined, from: 'was' | 'is'): Float32Array | 'all' => (!s ? had(other, win, from) : s.rings.length ? truly(win, h, s.rings) : 'all'), x = at(p, 'was'), y = at(q, 'is');
      const a = whole(x, y, inA, h), b = whole(y, x, inB, h), near = p && q ? NEAR * h : gap + NEAR * h, a0 = a.slice(), b0 = b.slice(); swell(win, h, a, a0, cut(b0, inB), 0, near); swell(win, h, b, b0, cut(a0, inA), 0, near); if (p && q) { opens(win, h, a, a0, b0); opens(win, h, b, b0, a0); }
      const ground = inA.map((v, k) => Math.max(v, inB[k])); flow.parts.push({ ...told, win, a, b, fades: 0, box: boxOf(win, [[a, b]]), lies: inBoth(win, cut(a, ground), cut(b, ground)), ground }); continue;
    }
    if (kind === 'neutral') {
      // (between its two sides wherever those are: a zone goes with them. One that comes opens from the border between them)
      if (p && q && p.rings.length === q.rings.length && p.rings.every((r, i) => same(r, q.rings[i]))) continue;
      const s = spanOf([p, q].flatMap((t) => (t ? [t.win] : []))), win: Win = { i0: s.i0 - 8, j0: s.j0 - 8, nx: s.nx + 16, ny: s.ny + 16 }, at = (when: 'was' | 'is'): { u: Float32Array; v: Float32Array; wide: number } => { const u = had(own, win, when).map((d) => -d), v = had(other, win, when).map((d) => -d); let wide = FAR; for (let k = 0; k < u.length; k++) if (u[k] >= 0 && v[k] >= 0) wide = Math.min(wide, u[k] + v[k]); return { u, v, wide }; }, x = at('was'), y = at('is'), most = Math.max(p ? x.wide : 0, q ? y.wide : 0), wide = [Math.min(x.wide, most), Math.min(y.wide, most)] as const;
      const shape = (t: MapPart | undefined, { u, v }: typeof x, w: number): Float32Array => (t ? truly(win, h, t.rings) : u.map((d, k) => strip(d, v[k], w))); flow.parts.push({ ...told, win, a: shape(p, x, wide[0]), b: shape(q, y, wide[1]), wide, fades: p && q ? 0 : q ? 1 : -1, box: [0, win.nx - 1, 0, win.ny - 1], lies: [0, win.nx - 1, 0, win.ny - 1] }); continue;
    }
    // (a shape of its own goes from line to line; one that comes or goes fades)
    if (p && q) { const win = spanOf([p.win, q.win]); if (boxOf(win, [[over(win, p.win, p.field), over(win, q.win, q.field)]], false, 0.99 * BAND * h)[1] < 0) continue; const a = truly(win, h, p.rings), b = truly(win, h, q.rings), a0 = a.slice(), b0 = b.slice(); swell(win, h, a, a0, b0, 0, NEAR * h); swell(win, h, b, b0, a0, 0, NEAR * h); flow.parts.push({ ...told, win, a, b, fades: 0, box: boxOf(win, [[a, b]]), lies: inBoth(win, a, b) }); }
    else { const { win, field } = (p ?? q)!; flow.parts.push({ ...told, win, a: p ? field : none(win), b: q ? field : none(win), fades: p ? -1 : 1, box: boxOf(win, [[field, field]], true, 0.99 * BAND * h), lies: inBoth(win, field, field) }); }
  }
  return flow;
}

// ---- in the page

/** How far from a border something of it is seen (units): outside it, inside a ground, inside a part; and so far as the line round allies goes inside. */
export interface Seen { out: number; in: number; parts: number; line: number }
/** Where the map looks otherwise at some moment of a way, as boxes of cells (from the left, from below, to the right, upwards, on the grid all windows share). They may lie on each other. */
export function changesIn(flow: MapFlow, { out, in: deep, parts, line }: Seen): Array<[number, number, number, number]> {
  const T = 8, all = [...flow.grounds, ...flow.parts]; if (!all.length) return []; const s = spanOf(all.map((m) => m.win)), nx = Math.ceil(s.nx / T), ny = Math.ceil(s.ny / T), marked = new Uint8Array(nx * ny);
  for (const m of all) {
    const { win, a, b, box } = m, x0 = win.i0 - s.i0, y0 = win.j0 - s.j0, p = 'kind' in m ? m : null, bloc = 'bloc' in m ? m.bloc : undefined, ground = p?.ground, most = p?.kind === 'allied' ? line : p ? parts : deep, one = p?.fades && !p.wide ? (p.fades < 0 ? a : b) : null;
    for (let j = box[2]; j <= box[3]; j++) for (let i = box[0], k = j * win.nx + i; i <= box[1]; i++, k++) {
      const q = ((j + y0) >> 3) * nx + ((i + x0) >> 3); if (marked[q]) continue; if (p?.wide) { marked[q] = 1; continue; } if (ground && ground[k] < -out) continue;
      if (one ? one[k] > -out && (p!.kind !== 'allied' || one[k] < line) : (a[k] > -out || b[k] > -out) && (a[k] < most || b[k] < most) && (Math.abs(a[k] - b[k]) >= 0.02 || (!!bloc && Math.abs(bloc[0][k] - bloc[1][k]) >= 0.02))) marked[q] = 1;
    }
  }
  // (rows of tiles, one row after another as one box where they begin and end nearly alike)
  const out_: number[][] = []; let open: number[][] = [];
  for (let j = 0; j < ny; j++) { const now: number[][] = []; for (let i = 0; i < nx; i++) { if (!marked[j * nx + i]) continue; const from = i; while (i + 1 < nx && marked[j * nx + i + 1]) i++; const had = open.find((b) => Math.abs(b[0] - from) < 2 && Math.abs(b[2] - i - 1) < 2); if (had) { had[0] = Math.min(had[0], from); had[2] = Math.max(had[2], i + 1); had[3] = j + 1; now.push(had); } else { const b = [from, j, i + 1, j + 1]; out_.push(b); now.push(b); } } open = now; }
  return out_.map((b) => [s.i0 + b[0] * T, s.j0 + b[1] * T, s.i0 + b[2] * T, s.j0 + b[3] * T]);
}
/** How much is seen of what is there before alone, and of what is there after alone, so far on the way. */
export const leaving = (t: number): number => Math.max(0, 1 - t / 0.4), coming = (t: number): number => Math.max(0, (t - 0.6) / 0.4);
/** How much is seen of a part: one that comes, or goes, by its shape is there at once. */
const seenOf = (p: MovingPart, t: number): number => (!p.fades ? 1 : p.kind === 'neutral' ? Math.min(1, (p.fades > 0 ? t : 1 - t) / 0.3) : p.fades > 0 ? coming(t) : leaving(t));

/** All that is drawn at a moment, as `MapGrounds` tells it at rest. `at`: how far on the way it is told; `lies`: it is on its way, and these cells it takes in at some moment; `fade`: how much is seen of it (none: all). */
export interface MapState {
  unit: number; h: number; at: number;
  grounds: ReadonlyArray<Pick<MapGrounds['grounds'][number], 'id' | 'win' | 'field' | 'bloc' | 'rings'> & { lies?: Cells }>;
  parts: ReadonlyArray<MapPart & { lies?: Cells; fade?: number }>; lines: ReadonlyArray<MapLine & { fade?: number }>;
}
/** Where a movement's fields are worked out: each time in the same place. */
const rooms = new WeakMap<Moving, { field: Float32Array; bloc?: Float32Array }>();
function meant(m: Moving & { bloc?: MovingGround['bloc'] }, t: number): { field: Float32Array; bloc?: Float32Array } {
  let r = rooms.get(m); if (!r) rooms.set(m, r = { field: new Float32Array(m.a.length), ...(m.bloc ? { bloc: new Float32Array(m.a.length) } : {}) }); const s = 1 - t, mean = (a: Float32Array, b: Float32Array, into: Float32Array): void => { for (let k = 0; k < into.length; k++) into[k] = s * a[k] + t * b[k]; }; mean(m.a, m.b, r.field); if (m.bloc) mean(m.bloc[0], m.bloc[1], r.bloc!); return r;
}
/** The outline of a field on its way, on every other cell (it is seen for a moment, and drawn smooth). */
function outline(win: Win, h: number, f: Float32Array): Ring[] { const nx = win.nx >> 1, ny = win.ny >> 1, half = new Float32Array(nx * ny); for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) half[k] = f[2 * (j * win.nx + i)]; return contour({ x0: win.i0 * h, y0: win.j0 * h, h: 2 * h, nx, ny }, half); }
/** With its outlines, worked out when they are asked for: most designs need none, all being drawn by the card. */
const ringed = <T extends object>(o: T, make: () => Ring[]): T & { rings: Ring[] } => { let had: Ring[] | null = null; return Object.defineProperty(o, 'rings', { get: () => (had ??= make()), enumerable: true }) as T & { rings: Ring[] }; };

/** All that is drawn so far (0 to 1) on the way from one state to another: good until the next is asked for. A line between two powers is worked out where their borders are now, so a front goes with them. `reach`: how far a system reaches (units). */
export function stateAt(flow: MapFlow, before: MapGrounds | null, after: MapGrounds | null, t: number, reach = 4): MapState {
  const { h } = flow, unit = (after ?? before)!.unit, moving = new Set(flow.parts.map(partKey)), gone = new Set(flow.grounds.map((g) => g.id));
  const grounds: MapState['grounds'] = [...(after?.grounds ?? []).filter((g) => !gone.has(g.id)), ...flow.grounds.map((g) => { const f = meant(g, t); return ringed({ id: g.id, win: g.win, field: f.field, ...(f.bloc ? { bloc: f.bloc } : {}), lies: g.lies }, () => outline(g.win, h, f.field)); })], byId = new Map(grounds.map((g) => [g.id, g])), told = (o: { win: Win; field: Float32Array }): Told => ({ win: o.win, over: (win, none) => over(win, o.win, o.field, none) });
  const parts: MapState['parts'] = [...(after?.parts ?? []).filter((p) => !moving.has(partKey(p))), ...flow.parts.map((p) => {
    const { kind, own, other, within, members, win, wide } = p, f = p.fades && !wide ? (p.fades < 0 ? p.a : p.b) : meant(p, t).field, fade = seenOf(p, t);
    if (wide) {
      const [u, v] = [own, other].map((id) => { const g = byId.get(id); return g ? over(win, g.win, g.field) : null; }), w = (1 - t) * wide[0] + t * wide[1], much = Math.min(1, 4 * Math.min(t, 1 - t));
      // (where it moves by more than its own width, the mean of before and after has nothing of it: there it is what lies between the two)
      if (u && v) for (let k = 0; k < f.length; k++) { const s = strip(-u[k], -v[k], w) - 0.5 * w * (1 - much * Math.min(1, Math.abs(p.a[k] - p.b[k]) / w)); if (s > f[k]) f[k] = s; }
      for (const g of grounds) if (g.id !== own && g.id !== other && g.win.i0 < win.i0 + win.nx && g.win.j0 < win.j0 + win.ny && win.i0 < g.win.i0 + g.win.nx && win.j0 < g.win.j0 + g.win.ny) { const o = over(win, g.win, g.field); for (let k = 0; k < f.length; k++) if (-o[k] < f[k]) f[k] = -o[k]; }
    }
    return ringed({ kind, own, other, within, win, field: f, ...(members ? { members } : {}), lies: p.lies, ...(fade < 1 ? { fade } : {}) }, () => outline(win, h, f));
  })];
  // ---- lines
  const lines: Array<MapLine & { fade?: number }> = [], was = new Map((before?.lines ?? []).map((l) => [lineKey(l), l])), is = new Map((after?.lines ?? []).map((l) => [lineKey(l), l])), touched = new Set([...gone, ...flow.parts.filter((p) => p.kind === 'occupied').flatMap((p) => [p.own, p.other])]), occupied = parts.filter((p) => p.kind === 'occupied').map((p) => ({ own: p.own, other: p.other, ...told(p) }));
  for (const key of new Set([...was.keys(), ...is.keys()])) {
    const p = was.get(key), q = is.get(key), l = (q ?? p)!, fade = p && q ? 1 : q ? coming(t) : leaving(t); if (!fade) continue; const as = (one: MapLine): void => { lines.push(fade < 1 ? { ...one, fade } : one); }; if (!touched.has(l.a) && !touched.has(l.b)) { as(l); continue; }
    const pts = [p, q].flatMap((o) => o?.ways ?? []), low = (o: number): number => Math.floor(pts.reduce((m, w) => { for (let i = o; i < w.length; i += 2) if (w[i] < m) m = w[i]; return m; }, Infinity) / h) - 14, high = (o: number): number => Math.ceil(pts.reduce((m, w) => { for (let i = o; i < w.length; i += 2) if (w[i] > m) m = w[i]; return m; }, -Infinity) / h) + 14, i0 = low(0), j0 = low(1);
    linesBetween({ h, reach, within: { i0, j0, nx: high(0) - i0, ny: high(1) - j0 }, ties: [l as Tie], wide: () => (p && q ? (1 - t) * p.wide + t * q.wide : l.wide), ground: (id) => { const g = byId.get(id); return g ? told(g) : null; }, occupied }).forEach(as);
  }
  return { unit, h, at: t, grounds, parts, lines };
}

/** How much of a name is seen (none: all of it). */
type Faded<T> = T & { fade?: number };
export type NamesSeen = Omit<Names, 'bent' | 'beside' | 'rings'> & { bent: Array<Faded<Bent>>; beside: Array<Faded<Beside>>; rings: Array<Faded<RingWord>> };
/** The names on a map whose borders are on their way (0 to 1): a power's goes along with its ground, letter by letter; any other that has another place after, or none, goes out where it was and then comes in where it is. */
export function namesAt(was: Names, now: Names, t: number): NamesSeen {
  const mix = (a: number, b: number): number => a + (b - a) * t, turn = (a: number, b: number): number => b - a - 2 * Math.PI * Math.round((b - a) / (2 * Math.PI)), near = (a: number, b: number): boolean => Math.abs(a - b) < 0.01;
  /** Those of both, the ones that are the same as they are, of the others the ones of before or of after. */
  const both = <T>(a: readonly T[], b: readonly T[], key: (v: T) => string | number, alike: (p: T, q: T) => boolean): Array<Faded<T>> => {
    const A = new Map(a.map((v) => [key(v), v])), B = new Map(b.map((v) => [key(v), v])), stays = (v: T): boolean => { const p = A.get(key(v)), q = B.get(key(v)); return !!p && !!q && alike(p, q); }, [of, fade] = t < 0.5 ? [a, leaving(t)] : [b, coming(t)];
    return of.flatMap((v): Array<Faded<T>> => (stays(v) ? [v as Faded<T>] : fade > 0 ? [{ ...v, fade }] : []));
  };
  // (a power's name of before goes to the nearest of its names after, unless that runs another way: its letters would pass through each other)
  const free = new Set(was.bent.filter((b) => b.of === 'power')), gone = new Set<Bent>(), middle = (b: Bent): { x: number; y: number } => b.letters[b.letters.length >> 1], moving = now.bent.flatMap((b): Bent[] => {
    if (b.of !== 'power') return []; let a: Bent | null = null, d = Infinity; for (const q of free) { if (q.id !== b.id || q.text !== b.text || q.letters.length !== b.letters.length || q.letters.some((l, i) => Math.abs(turn(l.turn, b.letters[i].turn)) > 0.8)) continue; const e = Math.hypot(middle(q).x - middle(b).x, middle(q).y - middle(b).y); if (e < d) { d = e; a = q; } } if (!a) return [];
    free.delete(a); gone.add(a).add(b); const from = a; return [{ ...b, size: mix(from.size, b.size), letters: b.letters.map((q, i) => { const p = from.letters[i]; return { c: q.c, x: mix(p.x, q.x), y: mix(p.y, q.y), turn: p.turn + t * turn(p.turn, q.turn) }; }) }];
  }), rest = (l: readonly Bent[]): Bent[] => l.filter((b) => !gone.has(b)), spot = (p: { x: number; y: number }): string => `${Math.round(p.x)},${Math.round(p.y)}`;
  return {
    scale: now.scale, turn: now.turn, out: t < 0.5 ? was.out : now.out, bent: [...both(rest(was.bent), rest(now.bent), (b) => `${b.of}|${b.id}|${b.text}|${spot(b.letters[0])}`, (p, q) => p.size === q.size && p.letters.length === q.letters.length && spot(middle(p)) === spot(middle(q))), ...moving],
    beside: both(was.beside, now.beside, (n) => n.id, (p, q) => p.name === q.name && p.kind === q.kind && p.stop === q.stop && p.end === q.end && near(p.dx, q.dx) && near(p.dy, q.dy)),
    rings: both(was.rings, now.rings, (n) => `${n.text}|${spot(n)}`, (p, q) => near(p.dx, q.dx) && near(p.dy, q.dy)),
  };
}

/** How long a border is on its way (ms of the clock, whatever the date does meanwhile), and how long where the next change waits already. */
const LONG = 900, SHORT = 300;
/** A movement under way: from which state to which, what lies between, how far it is in its time and on its way (0 to 1). */
export interface MapWay { from: MapGrounds | null; to: MapGrounds | null; flow: MapFlow; time: number; at: number }
/** What a map shows now: the state its names and its key are of, and the movement to it, if one is under way. */
export interface MapNow { grounds: MapGrounds | null; way: MapWay | null }
/** The borders of one map as they are seen: at rest exactly those of its date; when the date is another, and they are too, on their way there. One movement at a time, and after it the way to the newest state, quicker where one waits. What the user changes at a date (a system given, a control dragged) is seen at once. */
export class MapMotion {
  private of: unknown; private shown: MapGrounds | null | undefined; private when = NaN; private last = -1; private chained = false;
  private way: MapWay | null = null; private next: { from: MapGrounds | null; to: MapGrounds | null; flow: MapFlow | null } | null = null;
  private readonly ask: (a: FlowAsked) => Promise<MapFlow>; private readonly told: () => void;
  constructor(ask: (a: FlowAsked) => Promise<MapFlow>, told: () => void) { this.ask = ask; this.told = told; }
  /** A frame. `of`: which map; `grounds`: the newest there are; `due`: those of `when` are still being made; `now`: the clock (ms); `held`: the movement stands still for now (a map that is moved itself where that is slow). Without `when`: all at once. */
  step(of: unknown, grounds: MapGrounds | null, due: boolean, when: number | undefined, now: number, held = false): MapNow {
    // (`this.when`: the date for which the state shown, or gone to, was last exactly right)
    const rest = (at: number): MapNow => { this.shown = grounds; this.way = this.next = null; this.chained = false; this.when = at; return { grounds, way: null }; };
    if (of !== this.of || when === undefined || this.shown === undefined) { this.of = of; if (due && !grounds) { this.shown = undefined; this.way = this.next = null; return { grounds, way: null }; } return rest(due ? NaN : when ?? NaN); }
    const target = this.next ? this.next.to : this.way ? this.way.to : this.shown;
    if (grounds !== target) {
      if (when === this.when) return rest(when); this.when = due ? NaN : when; const from = this.way ? this.way.to : this.shown, asked = grounds === from ? null : flowAsked(from, grounds);
      if (!asked) { this.next = null; if (this.way) this.way.to = grounds; else this.shown = grounds; }
      else {
        const next = this.next = { from, to: grounds, flow: null as MapFlow | null }; if (!asked.grounds.length && !asked.before.parts.length && !asked.after.parts.length) next.flow = { h: (grounds ?? from)!.h, grounds: [], parts: [] };
        else this.ask(asked).then((f) => { next.flow = f; }, (e) => { console.warn('The way of the borders could not be made:', e); if (this.next === next) { this.next = null; if (this.way) this.way.to = next.to; else this.shown = next.to; } }).finally(() => { this.told(); });
      }
    } else if (!due) this.when = when;
    if (this.way) {
      const w = this.way; if (this.last >= 0 && !held) w.time += Math.min(100, now - this.last) / (this.next ? SHORT : LONG); this.last = now;
      if (w.time >= 1) { this.shown = w.to; this.way = null; this.chained = true; } else w.at = this.chained ? (this.next ? w.time : 1 - (1 - w.time) ** 2) : w.time * w.time * (3 - 2 * w.time);
    }
    // (the clock of the first starts with the second picture: with the first one the names are laid out)
    if (!this.way) { if (this.next?.flow) { const { from, to, flow } = this.next; this.next = null; this.way = { from, to, flow, time: 0, at: 0 }; this.last = this.chained ? now : -1; } else this.chained = false; }
    return this.way ? { grounds: this.way.to, way: this.way } : { grounds: this.shown, way: null };
  }
}
