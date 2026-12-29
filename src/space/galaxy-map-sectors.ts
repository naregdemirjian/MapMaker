// The grid of sectors laid over a galaxy's 2D map (D3059): rings and wedges round its middle, squares, or hexagons. Kept with the
// map's look (sky-look.ts), and only when one is set. Which sector a place lies in, the outline of each, its code, and the lines
// of the whole grid; plain numbers in light-years, from the galaxy's middle, y up. How a design draws it: galaxy-map-grid.ts;
// borders that run along it: galaxy-map-laid.ts.

/** `size`: how wide a ring is, a square's side, or a hexagon from side to side (light-years). Of rings: how many wedges, and by how much they are turned (degrees, as bearings go: from the right round to the left). */
export interface SectorGrid { kind: 'rings' | 'squares' | 'hexes'; size: number; wedges?: number; turn?: number }
/** What is set for a map: its grid; whether its borders run along the sectors (`by`). */
export interface MapSectors extends SectorGrid { by?: true }
/** A sector: of rings the ring (0: the innermost) and the wedge; of squares the column and the row from the middle one; of hexagons the column, and the place along the slanting row. */
export type Sector = readonly [number, number];

export const SECTOR_KINDS: ReadonlyArray<{ id: SectorGrid['kind']; name: string }> = [{ id: 'rings', name: 'Rings and wedges' }, { id: 'squares', name: 'Squares' }, { id: 'hexes', name: 'Hexagons' }];
export const WEDGES = 12, MOST_WEDGES = 48;
/** The widest round number that a galaxy of this radius has five of: how wide its rings are, or how large its squares, at first. */
export function roundSize(radius: number): number { let best = 0; for (let p = 10 ** Math.floor(Math.log10(radius / 5)); p <= radius / 5; p *= 10) for (const m of [1, 2, 5]) if (m * p <= radius / 5) best = Math.max(best, m * p); return best || radius / 5; }
/** From how small to how large a sector may be in a galaxy (a grid finer than that could not be read, nor be drawn at speed). */
export const sizeLimits = (radius: number): readonly [number, number] => { const step = sizeStep(radius); return [Math.ceil(radius / 25 / step) * step, Math.ceil(radius / step) * step]; };
/** By what the size goes, in round numbers. */
export const sizeStep = (radius: number): number => { const p = 10 ** Math.floor(Math.log10(radius / 100)); return radius / 100 >= 5 * p ? 5 * p : p; };

/** A grid as kept, made whole (none: it is not one). */
export function gridOf(o: unknown): SectorGrid | undefined {
  const q = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>, size = Number(q.size), kind = SECTOR_KINDS.find((k) => k.id === q.kind)?.id; if (!kind || !(size > 0) || !Number.isFinite(size)) return undefined;
  if (kind !== 'rings') return { kind, size }; const wedges = Math.round(Number(q.wedges ?? WEDGES)), turn = Number(q.turn ?? 0);
  return { kind, size, wedges: wedges >= 1 && wedges <= MOST_WEDGES ? wedges : WEDGES, ...(Number.isFinite(turn) && turn % 360 ? { turn: ((turn % 360) + 360) % 360 } : {}) };
}
export function mapSectorsOf(o: unknown): MapSectors | undefined { const g = gridOf(o); return g && { ...g, ...((o as { by?: unknown }).by === true ? { by: true } : {}) }; }
/** By what two grids are the same. */
export const gridKey = (g: SectorGrid): string => `${g.kind}|${g.size}|${g.wedges ?? ''}|${g.turn ?? ''}`;

/** A hexagon stands on its side (its columns are upright): half its width, from its middle to a corner; half its height. */
const hexOf = (size: number): { s: number; up: number } => ({ s: size / Math.sqrt(3), up: size / 2 });
const turnOf = (g: SectorGrid): number => ((g.turn ?? 0) * Math.PI) / 180;
/** The sector a place lies in. */
export function sectorOf(g: SectorGrid, x: number, y: number): Sector {
  if (g.kind === 'squares') return [Math.round(x / g.size) + 0, Math.round(y / g.size) + 0];
  if (g.kind === 'rings') { const n = g.wedges ?? WEDGES, a = (Math.atan2(y, x) - turnOf(g)) / (2 * Math.PI); return [Math.floor(Math.hypot(x, y) / g.size), Math.min(n - 1, Math.floor((a - Math.floor(a)) * n))]; }
  const { s, up } = hexOf(g.size), q = x / (1.5 * s), r = y / (2 * up) - q / 2, t = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(t), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - t); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return [a + 0, b + 0];
}
/** Its middle (of a wedge: where its code stands). */
export function middleOf(g: SectorGrid, [i, j]: Sector): [number, number] {
  if (g.kind === 'squares') return [i * g.size, j * g.size];
  if (g.kind === 'rings') { const r = (i + (i ? 0.5 : 0.62)) * g.size, a = turnOf(g) + ((j + 0.5) * 2 * Math.PI) / (g.wedges ?? WEDGES); return [r * Math.cos(a), r * Math.sin(a)]; }
  const { s, up } = hexOf(g.size); return [1.5 * s * i, up * (2 * j + i)];
}
/** How finely a wedge's arcs are cut: a point every degree and a half or less, and the same ones for the sector beyond. */
const cutsOf = (wedges: number): number => Math.max(1, Math.ceil(360 / wedges / 1.5));
/** Its outline, anticlockwise (x, y, x, y …): to the last figure the same points as its neighbours' where they meet. */
export function outlineOf(g: SectorGrid, [i, j]: Sector): number[] {
  if (g.kind === 'squares') { const l = (i - 0.5) * g.size, b = (j - 0.5) * g.size, r = (i + 0.5) * g.size, t = (j + 0.5) * g.size; return [l, b, r, b, r, t, l, t]; }
  if (g.kind === 'rings') {
    const n = g.wedges ?? WEDGES, m = cutsOf(n), all = n * m, turn = turnOf(g), at = (r: number, k: number): [number, number] => { const a = turn + ((k % all) * 2 * Math.PI) / all; return [r * g.size * Math.cos(a), r * g.size * Math.sin(a)]; };
    // (all round in one: a ring, or the middle's disc, without a line of bearing)
    if (n === 1) return Array.from({ length: all }, (_, k) => at(i + 1, k)).flat();
    const out: number[] = []; for (let k = 0; k <= m; k++) out.push(...at(i + 1, j * m + k)); if (!i) return [...out, 0, 0]; for (let k = m; k >= 0; k--) out.push(...at(i, j * m + k)); return out;
  }
  const { s, up } = hexOf(g.size), x = 3 * i, y = 2 * j + i; return [[x + 2, y], [x + 1, y + 1], [x - 1, y + 1], [x - 2, y], [x - 1, y - 1], [x + 1, y - 1]].flatMap(([a, b]) => [(a * s) / 2, b * up]);
}
/** The outlines of a sector: of a whole ring two. */
export const outlinesOf = (g: SectorGrid, c: Sector): number[][] => (g.kind === 'rings' && g.wedges === 1 && c[0] ? [outlineOf(g, c), outlineOf(g, [c[0] - 1, 0])] : [outlineOf(g, c)]);

/** How far out a sector must begin at the least to be none of a galaxy's (of its radius): in one that only its last few light-years reach nothing would be seen. */
const REACHED = 0.97;
/** All sectors of a galaxy, the first row or ring first. */
export function sectorsOf(g: SectorGrid, radius: number): Sector[] {
  const far = REACHED * radius, out: Sector[] = [];
  if (g.kind === 'rings') { for (let i = 0; i * g.size < far; i++) for (let j = 0; j < (g.wedges ?? WEDGES); j++) out.push([i, j]); return out; }
  if (g.kind === 'squares') { const n = Math.ceil(far / g.size + 0.5), near = (v: number): number => Math.max(0, Math.abs(v) - 0.5) * g.size; for (let j = n; j >= -n; j--) for (let i = -n; i <= n; i++) if (Math.hypot(near(i), near(j)) < far) out.push([i, j]); return out; }
  const { s, up } = hexOf(g.size), n = Math.ceil(far / (1.5 * s)) + 1, m = Math.ceil(far / g.size) + 1;
  for (let i = -n; i <= n; i++) for (let row = m; row >= -m; row--) { const j = row - Math.floor(i / 2), [x, y] = middleOf(g, [i, j]), d = Math.hypot(x, y); if (d - reachIn(x, y, s, up) < far) out.push([i, j]); }
  return out;
}
/** How far a hexagon goes from its middle towards the galaxy's. */
function reachIn(x: number, y: number, s: number, up: number): number { const d = Math.hypot(x, y); if (!d) return s; const u = Math.abs(x) / d, v = Math.abs(y) / d; return Math.min(up / Math.max(v, 1e-9), up / Math.max((u * Math.sqrt(3) + v) / 2, 1e-9)); }

const letters = (n: number): string => { let out = '', k = n; do { out = String.fromCharCode(65 + (k % 26)) + out; k = Math.floor(k / 26) - 1; } while (k >= 0); return out; };
/** Its code: of rings the ring as a letter from the middle outwards and the wedge as a number from the right round to the left (C07); of squares and hexagons the column as a letter from the left and the row as a number from above (F4). '': it lies beyond the galaxy's. */
export function codeOf(g: SectorGrid, [i, j]: Sector, radius: number): string {
  if (g.kind === 'rings') return (g.wedges ?? WEDGES) === 1 ? letters(i) : `${letters(i)}${String(j + 1).padStart(2, '0')}`;
  const { columns, top } = boundsOf(g, radius), row = g.kind === 'squares' ? j : j + Math.floor(i / 2), a = i + columns, b = top - row + 1; return a < 0 || b < 1 ? '' : `${letters(a)}${b}`;
}
/** How many columns there are to the left of the middle one, and the topmost row. */
const bounds = new Map<string, { columns: number; top: number }>();
function boundsOf(g: SectorGrid, radius: number): { columns: number; top: number } {
  const key = `${gridKey(g)}|${radius}`; let b = bounds.get(key); if (b) return b; let columns = 0, top = 0; for (const [i, j] of sectorsOf(g, radius)) { columns = Math.max(columns, -i); top = Math.max(top, g.kind === 'squares' ? j : j + Math.floor(i / 2)); }
  if (bounds.size > 20) bounds.clear(); bounds.set(key, b = { columns, top }); return b;
}

/** The lines of a whole grid, each once: ways (x, y, x, y …); of rings the circles and the lines of bearing apart. */
export interface GridLines { ways: Float64Array[]; circles: number[]; spokes: Array<readonly [number, number, number, number]> }
export function linesOf(g: SectorGrid, radius: number): GridLines {
  const out: GridLines = { ways: [], circles: [], spokes: [] }, all = sectorsOf(g, radius);
  if (g.kind === 'rings') {
    const n = g.wedges ?? WEDGES, rings = all.length / n, far = rings * g.size; for (let i = 1; i <= rings; i++) out.circles.push(i * g.size);
    if (n > 1) for (let j = 0; j < n; j++) { const a = turnOf(g) + (j * 2 * Math.PI) / n; out.spokes.push([0, 0, far * Math.cos(a), far * Math.sin(a)]); } return out;
  }
  // (each edge once, and those that go on straight as one line)
  const edges = new Map<string, readonly [number, number, number, number]>(); for (const c of all) { const p = outlineOf(g, c), n = p.length; for (let k = 0; k < n; k += 2) { const q = (k + 2) % n, a = `${p[k]},${p[k + 1]}`, b = `${p[q]},${p[q + 1]}`; edges.set(a < b ? `${a};${b}` : `${b};${a}`, [p[k], p[k + 1], p[q], p[q + 1]]); } }
  if (g.kind === 'hexes') { for (const e of edges.values()) out.ways.push(Float64Array.from(e)); return out; }
  for (const o of [0, 1] as const) {
    const lines = new Map<number, Array<[number, number]>>(); for (const e of edges.values()) if (e[1 - o] === e[3 - o]) { const l = lines.get(e[1 - o]), run: [number, number] = [Math.min(e[o], e[2 + o]), Math.max(e[o], e[2 + o])]; if (l) l.push(run); else lines.set(e[1 - o], [run]); }
    for (const [at, runs] of lines) { runs.sort((a, b) => a[0] - b[0]); let [from, to] = runs[0]; const end = (): void => { out.ways.push(Float64Array.from(o ? [at, from, at, to] : [from, at, to, at])); }; for (const [a, b] of runs.slice(1)) if (a > to + 1e-6) { end(); from = a; to = b; } else to = Math.max(to, b); end(); }
  }
  return out;
}
