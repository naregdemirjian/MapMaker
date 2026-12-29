// (D637) The sheet's index: every street and place with a name, with the squares of the sheet's grid it lies in
// ("C4", "B2–B5"), alphabetical, for the sheet itself and as a CSV. Pure: the grid is the one the sheet draws (letters
// across from the west, numbers down from the north, squares of an eighth of the longer side rounded down to a round
// length), so a reference reads off the printed sheet.
import { roundLength, flatOf, frameOf, eachThing, shownThing, type FlatSettings, type Thing } from './flat.ts';
import type { World } from '../world-model/world.ts';

export interface Grid { step: number; cols: number; rows: number; west: number; north: number }

/** The sheet's grid for a map: the squares' side in metres, how many across and down. */
export function gridOf(f: Pick<FlatSettings, 'width' | 'height' | 'unit' | 'at'>): Grid {
  const long = Math.max(f.width, f.height), step = roundLength(long / 8, f.unit).metres;
  return { step, cols: Math.max(1, Math.ceil(f.width / step - 1e-9)), rows: Math.max(1, Math.ceil(f.height / step - 1e-9)), west: frameOf(f)[0], north: frameOf(f)[3] };
}

/** The letter of a column (A to Z, then AA…). */
export const colLetter = (k: number): string => (k < 26 ? String.fromCharCode(65 + k) : colLetter(Math.floor(k / 26) - 1) + String.fromCharCode(65 + (k % 26)));

/** The square a point lies in, as [column, row] from 0; null when it is off the map. */
export function cellOf(g: Grid, x: number, y: number): [number, number] | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const c = Math.floor((x - g.west) / g.step + 1e-9), r = Math.floor((g.north - y) / g.step + 1e-9);
  return c < 0 || r < 0 || c >= g.cols || r >= g.rows ? null : [c, r];
}
export const refOf = (c: number, r: number) => `${colLetter(c)}${r + 1}`;

/** The squares a line passes through (a ring: its closing side too), as a set of "c,r" keys. */
export function cellsAlong(g: Grid, geom: readonly number[], closed = false): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>();
  const add = (x: number, y: number) => { const c = cellOf(g, x, y); if (c) out.set(`${c[0]},${c[1]}`, c); };
  const n = geom.length >> 1;
  if (!n) return out;
  add(geom[0], geom[1]);
  const seg = (ax: number, ay: number, bx: number, by: number) => {
    const len = Math.hypot(bx - ax, by - ay), k = Math.max(1, Math.ceil(len / (g.step / 6)));
    for (let i = 1; i <= k; i++) add(ax + ((bx - ax) * i) / k, ay + ((by - ay) * i) / k);
  };
  for (let i = 1; i < n; i++) seg(geom[2 * i - 2], geom[2 * i - 1], geom[2 * i], geom[2 * i + 1]);
  if (closed && n > 2) seg(geom[2 * n - 2], geom[2 * n - 1], geom[0], geom[1]);
  return out;
}

/** References as printed: up to three squares as they are; more, the range they span ("B2–B5", "A3–D3", "B2–D4"). */
export function refText(cells: Iterable<[number, number]>): string {
  const all = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  if (!all.length) return '';
  if (all.length <= 3) return all.map(([c, r]) => refOf(c, r)).join(', ');
  const c0 = Math.min(...all.map((q) => q[0])), c1 = Math.max(...all.map((q) => q[0])), r0 = Math.min(...all.map((q) => q[1])), r1 = Math.max(...all.map((q) => q[1]));
  return `${refOf(c0, r0)}–${refOf(c1, r1)}`;
}

export type IndexSection = 'Streets' | 'Places';
export interface IndexEntry { name: string; section: IndexSection; cells: Array<[number, number]>; ref: string }

/** The things that carry a name for the index, and whether a thing is one point or a line or outline (null: not indexed). */
function shapeOf(t: Thing): 'point' | 'line' | 'ring' | null {
  switch (t.kind) {
    case 'road': case 'river': return 'line';
    case 'symbol': case 'building': return 'point';
    case 'name': return t.geom.length >= 4 ? 'line' : 'point';
    case 'area': case 'lake': return 'ring';
    default: return null;
  }
}

/**
 * The index of the things given: roads under "Streets"; every other named thing (places, buildings, rivers, lakes,
 * land) under "Places". One name once (its squares joined); each section alphabetical; only what lies on the map.
 */
export function indexOf(things: Iterable<Thing>, f: Pick<FlatSettings, 'width' | 'height' | 'unit'>): IndexEntry[] {
  const g = gridOf(f), by = new Map<string, { name: string; section: IndexSection; cells: Map<string, [number, number]> }>();
  for (const t of things) {
    const name = t.name.trim();
    if (!name) continue;
    const shape = shapeOf(t);
    if (!shape) continue;
    const cells = shape === 'point' ? (() => { const m = new Map<string, [number, number]>(), c = cellOf(g, t.geom[0], t.geom[1]); if (c) m.set(`${c[0]},${c[1]}`, c); return m; })() : cellsAlong(g, t.geom, shape === 'ring');
    if (!cells.size) continue;
    const section: IndexSection = t.kind === 'road' ? 'Streets' : 'Places', key = `${section}|${name.toLowerCase()}`;
    const e = by.get(key) ?? { name, section, cells: new Map() };
    for (const [k, v] of cells) e.cells.set(k, v);
    by.set(key, e);
  }
  const out = [...by.values()].map((e) => { const cells = [...e.cells.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]); return { name: e.name, section: e.section, cells, ref: refText(cells) }; });
  const sec = (s: IndexSection) => (s === 'Streets' ? 0 : 1);
  return out.sort((a, b) => sec(a.section) - sec(b.section) || a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true }));
}

const csvCell = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
/** The index as a CSV file's text: name, kind, the grid reference as printed, and every square it touches. */
export function indexCsv(entries: readonly IndexEntry[]): string {
  const rows = [['Name', 'Kind', 'Grid reference', 'All squares'], ...entries.map((e) => [e.name, e.section === 'Streets' ? 'Street' : 'Place', e.ref, e.cells.map(([c, r]) => refOf(c, r)).join(' ')])];
  return `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

/** The index of a whole flat map as it is now (everything shown, whatever its year), for the index file. */
export function indexOfMap(world: World, spaceId: string): IndexEntry[] {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) return [];
  const all: Thing[] = [];
  eachThing(world, spaceId, (t) => { if (t.name && shownThing(f, t)) all.push(t); });
  return indexOf(all, f);
}
