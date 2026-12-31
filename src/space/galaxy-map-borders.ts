// The powers' grounds on a galaxy's 2D map (D3042): true shapes on the map, by the star maps' own border engine
// (star-borders/generate.ts), which knows no scale. A galaxy's systems are given to it in units of a quarter of what one
// system reaches, so that a galaxy of any size asks of it what a star map does, and what it gives is scaled back here. How they
// are shaped is the map's own (D3053, galaxy-map-settings.ts); what is drawn beside them (D3054): galaxy-map-parts.ts.
import { generateBorders, type BorderInput, type BorderResult, type Territory } from '../star-borders/generate.ts';
import { pairKey } from '../star-borders/settings.ts';
import { type MapLine, type MapPart, partsOf, pieces, regrid, type Tie } from './galaxy-map-parts.ts';
import { type MapBorders, pairOf, shapeOf } from './galaxy-map-settings.ts';
import { type Hand, handKey } from './galaxy-map-hand.ts';
import { handFields, keptOut, type Laid, sectorGrounds, sectorOwners, withHand, withTreaties } from './galaxy-map-laid.ts';
import { gridKey, type SectorGrid } from './galaxy-map-sectors.ts';

/** A system with a holder: where it stands (light-years from the galaxy's middle), and whose it is; (D3054) who occupies it, who claims it too, or whom it leans to. */
export interface HeldSystem { id: string; x: number; y: number; power: string; by?: string; rival?: string; sphere?: string }
/** (D3054) A system nobody holds that leans to a power. */
export interface LeaningSystem { id: string; x: number; y: number; sphere: string }
/** A power's ground. Lengths in light-years but where `unit` is named: `win`, `field`, `depth` and `anchor` are the engine's own, in units of `unit` light-years, `h` of them from cell to cell, for the names (star-look/name-path.ts) and the card. `bloc`: how far inside itself and its allies together each cell lies: where that is farther than inside itself, its border is one between allies, or an open one. `parts`, `lines`: what is drawn beside them, if anything is. */
export interface MapGrounds { unit: number; h: number; grounds: Array<Pick<Territory, 'id' | 'rings' | 'area' | 'anchor' | 'depth' | 'bbox' | 'win' | 'field'> & { bloc?: Float32Array }>; parts?: MapPart[]; lines?: MapLine[] }
/** What else the grounds hang on: how the map's borders are shaped; what is between two powers; the systems nobody holds that lean to one; what is laid by hand (D3058); the grid of sectors that the borders run along (D3059), and how large the galaxy is; whether a quick, coarser pass will do (a control is being dragged). */
export interface GroundsAsked { set?: MapBorders; ties?: readonly Tie[]; leans?: readonly LeaningSystem[]; hand?: Hand; sectors?: { grid: SectorGrid; radius: number }; coarse?: boolean }

/** What one system reaches, in the engine's units; how small a hole with no system in it may be before it goes (square units). */
const REACH = 4, TIDY = 1200;
/** The name of no power: the engine's pushes marked with it press on nobody's ground, and only keep the pocket they lie in from being filled. */
const NOBODY = '';
type Spot = { x: number; y: number };
/** The area (square units) of what is so many reaches across. */
const across = (reaches: number): number => (Math.PI / 4) * (reaches * REACH) ** 2;

/** What the engine is asked. `reach`: how far a system reaches (light-years: the one the 3D realms are drawn with, scene.ts); `free`: the systems nobody holds: a pocket with one in it stays open, however small. */
export function borderInput(held: readonly HeldSystem[], reach: number, free: readonly Spot[] = [], { set, ties, coarse }: GroundsAsked = {}): BorderInput {
  const by = REACH / reach, powers = [...new Set(held.map((s) => s.power))], shapes = new Map(powers.map((id) => [id, shapeOf(set, id)]));
  const zones = (ties ?? []).filter((t) => t.kind === 'neutral').map(({ a, b }) => [pairKey(a, b), { gap: REACH * pairOf(set, a, b).neutral, neutral: true }] as const);
  return {
    powers: powers.map((id) => { const s = shapes.get(id)!; return { id, reach: REACH * s.reach, roundness: 2 * s.roundness, bridging: s.bridging, strength: s.strength, tidy: Math.max(TIDY, across(s.hole)) }; }),
    stars: held.map((s) => ({ id: s.id, x: s.x * by, y: s.y * by, power: s.power, reach: REACH * shapes.get(s.power)!.reach, strength: 1, occupier: null, rival: null, sector: null })),
    handles: free.map((s) => ({ x: s.x * by, y: s.y * by, power: NOBODY, kind: 'push' as const, radius: 0 })), lines: [], areas: [], gap: REACH * pairOf(set).gap,
    pairs: new Map([...Object.keys(set?.pairs ?? {}).map((k) => { const [a, b] = k.split('|'); return [k, { gap: REACH * pairOf(set, a, b).gap }] as const; }), ...zones]), ...(coarse ? { coarse: 2 } : {}),
  };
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
/** The grounds of all powers that hold a system, or have ground by hand (plain numbers and lists: a worker makes them, galaxy6-view-work.ts). */
export function mapGrounds(held: readonly HeldSystem[], reach: number, free: readonly Spot[] = [], more: GroundsAsked = {}): MapGrounds {
  const unit = reach / REACH, { set, leans = [], ties = [], hand, sectors, coarse } = more; if (!held.length && !leans.length && !hand?.layers.some((l) => l.who)) return { unit, h: 1, grounds: [] };
  const zones = ties.flatMap((t) => (t.kind === 'neutral' ? [[t.a, t.b] as const] : [])), keep = new Set(zones.map(([a, b]) => pairKey(a, b))), gap = (a: string, b: string): number => { const q = pairOf(set, a, b); return REACH * (keep.has(pairKey(a, b)) ? q.neutral : q.gap); };
  const leant = leans.map(({ sphere, ...s }) => ({ ...s, power: sphere })), at = <T extends Spot>(s: T): T => ({ ...s, x: s.x / unit, y: s.y / unit }), { r, wider } = sectors ? along(sectors) : drawn();

  /** Along the sectors: no engine, no shapes of the powers' own. */
  function along({ grid, radius }: { grid: SectorGrid; radius: number }): { r: Laid; wider: Laid | null } {
    const h = coarse ? 1 : 0.5, room = Math.max(REACH * pairOf(set).gap, ...Object.keys(set?.pairs ?? {}).map((k) => { const [a, b] = k.split('|'); return gap(a, b); }), ...zones.map(([a, b]) => gap(a, b))), of = (l: readonly HeldSystem[]): Laid => sectorGrounds(sectorOwners(grid, radius, l, hand), grid, unit, h, room, gap, zones); return { r: of(held), wider: leans.length ? of([...held, ...leant]) : null };
  }
  /** As the systems have it, with what is laid by hand over that. */
  function drawn(): { r: Laid; wider: Laid | null } {
    // (the grounds as they would be if what leans to a power were its own: its sphere is what they have more)
    const spots = leans.length ? [...free, ...leans] : free, asked = (l: readonly HeldSystem[], f: readonly Spot[]): BorderInput => borderInput(l, reach, f, more), laid = (b: BorderResult): Laid => ({ h: b.h, grounds: b.territories, strips: b.strips });
    const wider = leans.length ? laid(generateBorders(asked([...held, ...leant], free), shapes)) : null, there = new Set(held.map((s) => s.power)), lines = (hand?.lines ?? []).flatMap(({ a, b, points }) => (there.has(a) && there.has(b) ? [{ a, b, points: points.map((v) => v / unit) }] : []));
    // (what a treaty line parts is parted from one ground of both: no gap between the two till then)
    const joined = (q: BorderInput): BorderInput => { if (lines.length) { q.pairs = new Map(q.pairs); for (const { a, b } of lines) q.pairs.set(pairKey(a, b), { gap: 0 }); } return q; };
    let b = generateBorders(joined(asked(held, spots)), shapes);
    if (set && (set.all?.island || set.all?.hole || Object.values(set.powers ?? {}).some((p) => p.island || p.hole))) {
      const small = tooSmall(b, held, spots, reach, set); if (small.held.size || small.free.size) b = generateBorders(joined(asked(held.filter((s) => !small.held.has(s)), spots.filter((s) => !small.free.has(s)))), shapes);
    }
    let r = laid(b); if (lines.length) r = withTreaties(r, lines, held.map(at), gap, zones, REACH);
    if (!hand?.layers.length) return { r, wider }; const h = held.length ? r.h : coarse ? 1 : 0.5, who = [...new Set([...there, ...hand.layers.map((l) => l.who)])].filter(Boolean), room = Math.max(0, ...who.flatMap((p) => who.map((q) => (p === q ? 0 : gap(p, q))))), f = handFields(hand, unit, h, room);
    return { r: withHand({ ...r, h }, f, held.map(at), gap, zones, TIDY), wider: wider && f?.of.has('') ? { ...wider, grounds: new Map([...wider.grounds].map(([id, t]) => [id, keptOut(t, wider.h, wider.h === h ? f : handFields(hand, unit, wider.h, room))])) } : wider };
  }

  const g: MapGrounds = { unit, h: r.h, grounds: [...r.grounds.values()].filter((t) => t.rings.length).map(({ id, rings, area, anchor, depth, bbox, win, field }) => ({ id, rings, area, anchor, depth, bbox, win, field })) };
  if (!leans.length && !ties.length && !held.some((s) => s.by || s.rival || s.sphere)) return g;
  const { parts, lines, blocs } = partsOf({ h: r.h, grounds: g.grounds, systems: held.map(at), reach: REACH, gap, ties, strips: r.strips, ...(wider ? { leaning: { systems: leans.map(at), grounds: [...wider.grounds.values()].filter((t) => t.rings.length).map((t) => regrid(t, wider.h, r.h)) } } : {}) });
  for (const t of g.grounds) { const bloc = blocs.get(t.id); if (bloc) t.bloc = bloc; } return { ...g, ...(parts.length ? { parts } : {}), ...(lines.length ? { lines } : {}) };
}
/** By what grounds are kept: the galaxy (where its systems stand), who holds which and what it is beside that, how far one reaches, what is between two powers, and what was set. */
export const groundsKey = (galaxy: string, held: readonly HeldSystem[], reach: number, { set, ties, leans, hand, sectors, coarse }: GroundsAsked = {}): string => `${galaxy}|${reach}|${held.map((s) => `${s.id}:${s.power}${s.by ? `>${s.by}` : s.rival ? `?${s.rival}` : s.sphere ? `~${s.sphere}` : ''}`).sort().join(',')}${leans?.length ? `|${leans.map((s) => `${s.id}~${s.sphere}`).sort().join(',')}` : ''}${ties?.length ? `|${ties.map((t) => `${t.kind}:${pairKey(t.a, t.b)}`).sort().join(',')}` : ''}${set ? `|${JSON.stringify(set)}` : ''}${hand ? `|${handKey(hand)}` : ''}${sectors ? `|${gridKey(sectors.grid)}` : ''}${coarse ? '|~' : ''}`;

// ---- read off the grounds as they are (D3060)

/** How deep a place lies in a power's ground (light-years; less than nothing: so far outside it; none: far off). */
function depthIn(g: Pick<MapGrounds, 'unit' | 'h'>, t: Pick<MapGrounds['grounds'][number], 'win' | 'field'>, x: number, y: number): number | null {
  const by = g.unit * g.h, i = Math.round(x / by) - t.win.i0, j = Math.round(y / by) - t.win.j0; return i >= 0 && j >= 0 && i < t.win.nx && j < t.win.ny ? t.field[j * t.win.nx + i] * g.unit : null;
}
/** Whose ground a place is (null: nobody's). */
export const powerAt = (g: MapGrounds | null, x: number, y: number): string | null => g?.grounds.find((t) => (depthIn(g, t, x, y) ?? -1) > 0)?.id ?? null;
/** The two powers that a line (x, y, x, y …) runs between: those whose ground it is in or nearest to along its way (null: there are not two on the map). */
export function twoBeside(g: MapGrounds | null, line: readonly number[]): [string, string] | null {
  if (!g || g.grounds.length < 2 || line.length < 2) return null; const spots: Array<[number, number]> = []; for (let i = 0; i + 1 < line.length; i += 2) { const [x, y, u = x, v = y] = line.slice(i, i + 4), n = i + 2 < line.length ? 8 : 1; for (let k = 0; k < n; k++) spots.push([x + ((u - x) * k) / n, y + ((v - y) * k) / n]); }
  // (how near at all, as each spot has it: a line along a border counts its two evenly, whichever side of it a point is on)
  const far = 12 * REACH * g.unit, near = g.grounds.map((t) => ({ id: t.id, off: spots.reduce((s, [x, y]) => { const d = depthIn(g, t, x, y); return s + (d === null ? far : Math.min(far, Math.max(0, -d))); }, 0) })).sort((a, b) => a.off - b.off || (a.id < b.id ? -1 : 1)); return [near[0].id, near[1].id];
}
