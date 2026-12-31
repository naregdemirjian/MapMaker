// What a person draws on a galaxy's 2D map by hand (D3058): ground for a power, a place kept clear of all, a treaty line between
// two powers. Each is a dated change of the project (an effect of kind 'ground'), as who holds a system is: from its date on it
// is there, until it is ended. Ground is painted in strokes, set corner by corner, or given by whole sectors
// (galaxy-map-sectors.ts); what is drawn later lies over what was drawn before. Plain numbers in light-years from the galaxy's
// middle, y up. What the borders make of it: galaxy-map-laid.ts.
import { gridOf, outlinesOf, type Sector, type SectorGrid, sectorOf } from './galaxy-map-sectors.ts';

/** A piece of what is drawn: a stroke of the brush (its way, x, y, x, y …, and half its width); a shape's corners; whole sectors of a grid (i, j, i, j …), which it keeps, so that another grid laid later leaves it as it is. */
export type GroundPart = { p: number[]; r: number } | { ring: number[] } | { cells: number[]; of: SectorGrid };
/**
 * A change of what is drawn on a galaxy's map by hand (an effect of kind 'ground'). `id`: its own name within the map, by which
 * `end` says that it is no more from then on. Ground: `parts`, and whose (`entity`); `clear`: nobody's, and no border reaches
 * in; neither: what was drawn there before is taken away. A treaty line: `line`, and the two it is between.
 */
export interface GroundIntent { op: 'ground'; id: string; entity?: string; clear?: true; parts?: GroundPart[]; line?: { a: string; b: string; points: number[] }; end?: true }
/** Ground as it lies on the map: `who`: whose, or '' (`clear`: kept clear; not: taken away). */
export interface HandLayer { id: string; who: string; clear?: true; parts: readonly GroundPart[] }
export interface HandLine { id: string; a: string; b: string; points: readonly number[] }
/** All that is drawn by hand and there at a date, in the order it was drawn. */
export interface Hand { layers: readonly HandLayer[]; lines: readonly HandLine[] }

/** So many points one piece has at the most; so many numbers are read of one change (what is more is a fault of the file). */
const MOST = 4000;
const numbers = (v: unknown, least: number): number[] | null => (Array.isArray(v) && v.length >= least && v.length <= 2 * MOST && v.length % 2 === 0 && v.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (v as number[]) : null);
/** A change as kept, made whole; null: it is none. */
export function groundOf(o: unknown): GroundIntent | null {
  const q = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>, id = q.id; if (q.op !== 'ground' || typeof id !== 'string' || !id) return null; if (q.end === true) return { op: 'ground', id, end: true };
  const line = q.line as { a?: unknown; b?: unknown; points?: unknown } | undefined; if (line) { const points = numbers(line.points, 4); return points && typeof line.a === 'string' && typeof line.b === 'string' && line.a && line.b && line.a !== line.b ? { op: 'ground', id, line: { a: line.a, b: line.b, points } } : null; }
  const parts = (Array.isArray(q.parts) ? q.parts : []).flatMap((v: Record<string, unknown> | null): GroundPart[] => {
    const p = numbers(v?.p, 2), ring = numbers(v?.ring, 6), cells = numbers(v?.cells, 2), of = gridOf(v?.of), r = Number(v?.r); return p && r > 0 && Number.isFinite(r) ? [{ p, r }] : ring ? [{ ring }] : cells && of ? [{ cells, of }] : [];
  });
  return parts.length ? { op: 'ground', id, ...(typeof q.entity === 'string' && q.entity ? { entity: q.entity } : q.clear === true ? { clear: true as const } : {}), parts } : null;
}
/** Of changes in their order, those that are there: without what has ended, and without the ends. */
export function standing<T extends { ground: GroundIntent }>(steps: readonly T[]): T[] {
  const out: T[] = []; for (const s of steps) { if (!s.ground.end) { out.push(s); continue; } for (let i = out.length - 1; i >= 0; i--) if (out[i].ground.id === s.ground.id) out.splice(i, 1); } return out;
}
/** What is there as the borders and the map want it (undefined: nothing is). */
export function handOf(steps: ReadonlyArray<{ ground: GroundIntent }>): Hand | undefined {
  const layers = steps.flatMap(({ ground: { id, entity, clear, parts } }): HandLayer[] => (parts ? [{ id, who: entity ?? '', ...(clear ? { clear } : {}), parts }] : [])), lines = steps.flatMap(({ ground: { id, line } }): HandLine[] => (line ? [{ id, ...line }] : []));
  // (what is taken away before anything is drawn takes nothing)
  while (layers.length && !layers[0].who && !layers[0].clear) layers.shift(); return layers.length || lines.length ? { layers, lines } : undefined;
}
/** By what two are the same (each worked out once: a hand is never changed, only made anew). */
const keys = new WeakMap<Hand, string>();
export function handKey(h: Hand): string { let k = keys.get(h); if (k === undefined) keys.set(h, k = JSON.stringify(h)); return k; }

// ---- what lies where

/** The box a piece lies in (left, bottom, right, top). */
export function boxOf(q: GroundPart): [number, number, number, number] {
  const r = 'p' in q ? q.r : 0, all = 'p' in q ? [q.p] : 'ring' in q ? [q.ring] : cellsOf(q).flatMap((c) => outlinesOf(q.of, c)); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of all) for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } return [x0 - r, y0 - r, x1 + r, y1 + r];
}
export const cellsOf = (q: { cells: readonly number[] }): Sector[] => Array.from({ length: q.cells.length / 2 }, (_, k) => [q.cells[2 * k], q.cells[2 * k + 1]]);
/** How far a place is from a way (light-years). */
export function farFrom(p: readonly number[], x: number, y: number): number {
  let best = Infinity; for (let i = 0; i < p.length; i += 2) { const ax = p[i], ay = p[i + 1], dx = (p[i + 2] ?? ax) - ax, dy = (p[i + 3] ?? ay) - ay, l = dx * dx + dy * dy; let t = l ? ((x - ax) * dx + (y - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; best = Math.min(best, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2); } return Math.sqrt(best);
}
/** Whether a place lies in a piece. */
export function liesIn(q: GroundPart, x: number, y: number): boolean {
  if ('p' in q) return farFrom(q.p, x, y) < q.r;
  if ('cells' in q) { const [i, j] = sectorOf(q.of, x, y); for (let k = 0; k < q.cells.length; k += 2) if (q.cells[k] === i && q.cells[k + 1] === j) return true; return false; }
  const p = q.ring, n = p.length; let inside = false; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside; return inside;
}
/** What is drawn at a place: the last that was (undefined: nothing, or it was taken away). */
export function layerAt(hand: Hand | undefined, x: number, y: number): HandLayer | undefined {
  for (let i = (hand?.layers.length ?? 0) - 1; i >= 0; i--) { const l = hand!.layers[i]; if (l.parts.some((q) => liesIn(q, x, y))) return l.who || l.clear ? l : undefined; } return undefined;
}
/** The treaty line nearest to a place, if one passes within so many light-years. */
export function lineAt(hand: Hand | undefined, x: number, y: number, within: number): HandLine | undefined {
  let best = within, out: HandLine | undefined; for (const l of hand?.lines ?? []) { const d = farFrom(l.points, x, y); if (d <= best) { best = d; out = l; } } return out;
}
/** Whether a new piece touches what is drawn already (its strokes and shapes, not only their boxes). */
export function touches(a: GroundPart, all: readonly GroundPart[]): boolean {
  const [l, b, r, t] = boxOf(a), points = (q: GroundPart): number[][] => ('p' in q ? [q.p] : 'ring' in q ? [q.ring] : cellsOf(q).flatMap((c) => outlinesOf(q.of, c)));
  return all.some((q) => { const [l1, b1, r1, t1] = boxOf(q); if (l > r1 || r < l1 || b > t1 || t < b1) return false; const near = (one: GroundPart, other: GroundPart): boolean => points(one).some((p) => { const w = 'p' in one ? one.r : 0; for (let i = 0; i < p.length; i += 2) { if (liesIn(other, p[i], p[i + 1])) return true; if (w && 'p' in other && farFrom(other.p, p[i], p[i + 1]) < w + other.r) return true; if (w && 'ring' in other && farFrom([...other.ring, other.ring[0], other.ring[1]], p[i], p[i + 1]) < w) return true; } return false; }); return near(a, q) || near(q, a); });
}

// ---- made ready to be kept

/** A way without the points that hardly matter (it moves by no more than `tol`), in whole light-years or finer in a small galaxy. */
export function slim(p: readonly number[], tol: number): number[] {
  const n = p.length / 2, keep = new Uint8Array(n), todo: Array<[number, number]> = [[0, n - 1]]; keep[0] = keep[n - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop()!, ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, l = dx * dx + dy * dy; let far = tol * tol, at = -1;
    for (let i = a + 1; i < b; i++) { let t = l ? ((p[2 * i] - ax) * dx + (p[2 * i + 1] - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = (p[2 * i] - ax - t * dx) ** 2 + (p[2 * i + 1] - ay - t * dy) ** 2; if (d > far) { far = d; at = i; } }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  const by = tol >= 10 ? 1 : 10 ** Math.max(0, Math.ceil(1 - Math.log10(tol))), out: number[] = []; for (let i = 0; i < n; i++) if (keep[i]) { const x = Math.round(p[2 * i] * by) / by, y = Math.round(p[2 * i + 1] * by) / by, m = out.length; if (!m || out[m - 2] !== x || out[m - 1] !== y) out.push(x, y); } return out;
}
