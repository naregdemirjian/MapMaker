// The powers' grounds on a galaxy's 2D map (D3042): true shapes on the map, by the star maps' own border engine
// (star-borders/generate.ts), which knows no scale. A galaxy's systems are given to it in units of a quarter of what one
// system reaches, so that a galaxy of any size asks of it what a star map does, and what it gives is scaled back here. How they
// are shaped is the map's own (D3053, galaxy-map-settings.ts).
import { generateBorders, type BorderInput, type BorderResult, type Territory, type Win } from '../star-borders/generate.ts';
import { type MapBorders, pairOf, shapeOf } from './galaxy-map-settings.ts';

/** A held system: where it stands (light-years from the galaxy's middle), and whose it is. */
export interface HeldSystem { id: string; x: number; y: number; power: string }
/** A power's ground. Lengths in light-years but where `unit` is named: `win`, `field`, `depth` and `anchor` are the engine's own, in units of `unit` light-years, `h` of them from cell to cell, for the names (star-look/name-path.ts) and the card. */
export interface MapGrounds { unit: number; h: number; grounds: Array<Pick<Territory, 'id' | 'rings' | 'area' | 'anchor' | 'depth' | 'bbox' | 'win' | 'field'>> }
/** What else the grounds hang on: how the map's borders are shaped; whether a quick, coarser pass will do (a control is being dragged). */
export interface GroundsAsked { set?: MapBorders; coarse?: boolean }

/** What one system reaches, in the engine's units; how small a hole with no system in it may be before it goes (square units). */
const REACH = 4, TIDY = 1200;
/** The name of no power: the engine's pushes marked with it press on nobody's ground, and only keep the pocket they lie in from being filled. */
const NOBODY = '';
type Spot = { x: number; y: number };
/** The area (square units) of what is so many reaches across. */
const across = (reaches: number): number => (Math.PI / 4) * (reaches * REACH) ** 2;

/** What the engine is asked. `reach`: how far a system reaches (light-years: the one the 3D realms are drawn with, scene.ts); `free`: the systems nobody holds: a pocket with one in it stays open, however small. */
export function borderInput(held: readonly HeldSystem[], reach: number, free: readonly Spot[] = [], { set, coarse }: GroundsAsked = {}): BorderInput {
  const by = REACH / reach, powers = [...new Set(held.map((s) => s.power))], shapes = new Map(powers.map((id) => [id, shapeOf(set, id)]));
  return {
    powers: powers.map((id) => { const s = shapes.get(id)!; return { id, reach: REACH * s.reach, roundness: 2 * s.roundness, bridging: s.bridging, strength: s.strength, tidy: Math.max(TIDY, across(s.hole)) }; }),
    stars: held.map((s) => ({ id: s.id, x: s.x * by, y: s.y * by, power: s.power, reach: REACH * shapes.get(s.power)!.reach, strength: 1, occupier: null, rival: null, sector: null })),
    handles: free.map((s) => ({ x: s.x * by, y: s.y * by, power: NOBODY, kind: 'push' as const, radius: 0 })), lines: [], areas: [], gap: REACH * pairOf(set).gap,
    pairs: new Map(Object.keys(set?.pairs ?? {}).map((k) => { const [a, b] = k.split('|'); return [k, { gap: REACH * pairOf(set, a, b).gap }]; })), ...(coarse ? { coarse: 2 } : {}),
  };
}

/** The pieces a window's cells fall into where `is` holds: each cell's piece (-1: none), how many cells each has, whether it goes to the window's edge. */
function pieces(win: Win, is: (k: number) => boolean): { of: Int32Array; size: number[]; open: boolean[] } {
  const { nx, ny } = win, of = new Int32Array(nx * ny).fill(-1), size: number[] = [], open: boolean[] = [], todo: number[] = [];
  for (let first = 0; first < of.length; first++) {
    if (of[first] >= 0 || !is(first)) continue; const id = size.length; size.push(0); open.push(false); of[first] = id; todo.push(first);
    while (todo.length) {
      const k = todo.pop()!, i = k % nx, j = (k - i) / nx; size[id]++; if (!i || !j || i === nx - 1 || j === ny - 1) open[id] = true;
      for (const [q, there] of [[k - 1, i > 0], [k + 1, i < nx - 1], [k - nx, j > 0], [k + nx, j < ny - 1]] as const) if (there && of[q] < 0 && is(q)) { of[q] = id; todo.push(q); }
    }
  }
  return { of, size, open };
}
/** (D3053) The systems whose ground is too small an island for the map's settings (a power's largest piece is none), and the systems nobody holds whose hole is too small: the grounds are made again without them. */
function tooSmall(r: BorderResult, held: readonly HeldSystem[], free: readonly Spot[], reach: number, set: MapBorders): { held: Set<HeldSystem>; free: Set<Spot> } {
  const by = REACH / reach / r.h, out = { held: new Set<HeldSystem>(), free: new Set<Spot>() };
  for (const t of r.territories.values()) {
    const { island, hole } = shapeOf(set, t.id), { win, field } = t, at = (s: Spot): number => { const i = Math.round(s.x * by) - win.i0, j = Math.round(s.y * by) - win.j0; return i < 0 || j < 0 || i >= win.nx || j >= win.ny ? -1 : j * win.nx + i; };
    if (island) { const p = pieces(win, (k) => field[k] > 0), main = p.size.indexOf(Math.max(...p.size)); for (const s of held) if (s.power === t.id) { const k = at(s), q = k < 0 ? -1 : p.of[k]; if (q >= 0 && q !== main && p.size[q] * r.h ** 2 <= across(island)) out.held.add(s); } }
    if (hole) { const p = pieces(win, (k) => field[k] <= 0); for (const s of free) { const k = at(s), q = k < 0 ? -1 : p.of[k]; if (q >= 0 && !p.open[q] && p.size[q] * r.h ** 2 <= across(hole)) out.free.add(s); } }
  }
  return out;
}

/** The natural shapes made last, by what each is made of (the engine's own memory): what a change leaves alone is not worked out again. */
const shapes = new Map<string, Float32Array>();
/** The grounds of all powers that hold a system (plain numbers and lists: a worker makes them, galaxy6-view-work.ts). */
export function mapGrounds(held: readonly HeldSystem[], reach: number, free: readonly Spot[] = [], more: GroundsAsked = {}): MapGrounds {
  const unit = reach / REACH, { set } = more; if (!held.length) return { unit, h: 1, grounds: [] };
  let r = generateBorders(borderInput(held, reach, free, more), shapes);
  if (set && (set.all?.island || set.all?.hole || Object.values(set.powers ?? {}).some((p) => p.island || p.hole))) {
    const small = tooSmall(r, held, free, reach, set); if (small.held.size || small.free.size) r = generateBorders(borderInput(held.filter((s) => !small.held.has(s)), reach, free.filter((s) => !small.free.has(s)), more), shapes);
  }
  return { unit, h: r.h, grounds: [...r.territories.values()].filter((t) => t.rings.length).map(({ id, rings, area, anchor, depth, bbox, win, field }) => ({ id, rings, area, anchor, depth, bbox, win, field })) };
}
/** By what grounds are kept: the galaxy (where its systems stand), who holds which, how far one reaches, and what was set. */
export const groundsKey = (galaxy: string, held: readonly HeldSystem[], reach: number, { set, coarse }: GroundsAsked = {}): string => `${galaxy}|${reach}|${held.map((s) => `${s.id}:${s.power}`).sort().join(',')}${set ? `|${JSON.stringify(set)}` : ''}${coarse ? '|~' : ''}`;
