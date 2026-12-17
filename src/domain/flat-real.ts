// Make real (D418): the close-up of chosen streets and areas (D416, D417) turned into ordinary things of the map,
// kept and the user's: every tree and lamp a thing to move, take out or give years; the pavement an area; the hedge
// a line. The street or area is marked `real` and no longer shows these from its kind (its lane lines stay drawn;
// a roof is no thing). Trees and lamps that would stand on another road are left out, as the close-up hides them.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import { addThings, thingsIn, flatOf, type Thing, type NewThing } from './flat.ts';
import { roadClass, coverOf, useKinds } from './flat-kinds.ts';
import { smoothRoad } from './flat-things.ts';
import { changeThings, thingsByIds } from './flat-stamps.ts';
import { closeUpOf, closePlaces, closeSpots, edgeSpots, insetRing } from './flat-close.ts';

/** How many things one Make real may add (each tree and lamp is a row of the map). */
export const REAL_MOST = 20_000;
/** How wide a lamp's post is drawn, m. */
export const POST_SIZE = 0.6;

export interface RealMade { things: NewThing[]; ids: string[]; trees: number; lamps: number; paves: number; hedges: number }

/** Whether a thing has a close-up that can be made real: a street's pavement, trees or lamps, an area's hedge or trees. */
export function canMakeReal(t: Thing, version: number): boolean {
  if (t.props.real === true || t.props.close === false || t.props.locked === true || version < 1) return false;
  if (t.kind === 'road') { const cu = closeUpOf(roadClass(t.props.cls)); return !!cu && (cu.pave > 0 || cu.trees > 0 || cu.lamps > 0); }
  if (t.kind === 'area' && version >= 2) { const c = coverOf(t.props.cover); return Number(c.hedge) > 0 || Number(c.edgeTrees) > 0; }
  return false;
}

/** A line moved sideways by d (to its left for d > 0), corner by corner. */
function sideLine(g: readonly number[], d: number): number[] {
  const n = g.length >> 1, out: number[] = [];
  for (let i = 0; i < n; i++) {
    const h = Math.max(0, i - 1), j = Math.min(n - 1, i + 1);
    let ax = g[2 * i] - g[2 * h], ay = g[2 * i + 1] - g[2 * h + 1], bx = g[2 * j] - g[2 * i], by = g[2 * j + 1] - g[2 * i + 1];
    const al = Math.hypot(ax, ay), bl = Math.hypot(bx, by);
    if (al < 1e-9 && bl < 1e-9) continue;
    if (al < 1e-9) { ax = bx; ay = by; } else { ax /= al; ay /= al; }
    if (bl < 1e-9) { bx = ax; by = ay; } else { bx /= bl; by /= bl; }
    const n1x = -ay, n1y = ax, n2x = -by, n2y = bx, k = d / Math.max(0.3, 1 + n1x * n2x + n1y * n2y);
    out.push(g[2 * i] + (n1x + n2x) * k, g[2 * i + 1] + (n1y + n2y) * k);
  }
  return out;
}
const r2 = (v: number) => Math.round(v * 100) / 100;

/** How far a point is from a line (x, y…). */
function farFrom(g: readonly number[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < g.length; i += 2) {
    const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - g[i]) * dx + (y - g[i + 1]) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - g[i] - dx * t, y - g[i + 1] - dy * t));
  }
  return best;
}

/**
 * What the close-up of these things becomes (nothing is changed): trees and lamps as symbols drawn in plan, true to
 * size; a street's pavement as one paved area under it; an area's hedge as a line. Each carries the level and the
 * years of what it stood along. `version` is the close-up's the map shows.
 */
export function closeAsThings(world: World, spaceId: string, chosen: readonly Thing[], version: number): RealMade {
  const made: RealMade = { things: [], ids: [], trees: 0, lamps: 0, paves: 0, hedges: 0 };
  useKinds(world);
  const from = chosen.filter((t) => canMakeReal(t, version));
  if (!from.length) return made;
  // The carriageways and tracks round them: nothing is planted on those (the close-up draws them over such trees).
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of from) for (let i = 0; i < t.geom.length; i += 2) { box[0] = Math.min(box[0], t.geom[i]); box[1] = Math.min(box[1], t.geom[i + 1]); box[2] = Math.max(box[2], t.geom[i]); box[3] = Math.max(box[3], t.geom[i + 1]); }
  const pad = 60; box[0] -= pad; box[1] -= pad; box[2] += pad; box[3] += pad;
  const CELL = 100, cells = new Map<string, Array<{ id: string; g: number[]; half: number }>>();
  for (const t of thingsIn(world, spaceId, box)) {
    if (t.kind !== 'road') continue;
    const k = roadClass(t.props.cls);
    if (k.style !== 'road' && k.style !== 'rail' && k.style !== 'dash') continue;
    const g = smoothRoad(t), half = Number(t.props.width ?? k.width) / 2, b = { id: t.id, g, half };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); y0 = Math.min(y0, g[i + 1]); x1 = Math.max(x1, g[i]); y1 = Math.max(y1, g[i + 1]); }
    for (let cx = Math.floor((x0 - half - 2) / CELL); cx <= Math.floor((x1 + half + 2) / CELL); cx++) for (let cy = Math.floor((y0 - half - 2) / CELL); cy <= Math.floor((y1 + half + 2) / CELL); cy++) {
      const key = `${cx},${cy}`; let a = cells.get(key);
      if (!a) cells.set(key, (a = []));
      a.push(b);
    }
  }
  const onRoad = (x: number, y: number, self: string): boolean => {
    for (const b of cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []) if (b.id !== self && farFrom(b.g, x, y) < b.half + 0.3) return true;
    return false;
  };
  const standing = (t: Thing): Record<string, unknown> => { const p: Record<string, unknown> = {}; for (const key of ['level', 'built', 'gone']) if (t.props[key] !== undefined) p[key] = t.props[key]; return p; };
  const points = (t: Thing, spots: readonly number[], props: Record<string, unknown>): number => {
    let n = 0;
    for (let i = 0; i < spots.length; i += 2) {
      if (onRoad(spots[i], spots[i + 1], t.id)) continue;
      made.things.push({ kind: 'symbol', props: { ...props, ...standing(t) }, geom: [r2(spots[i]), r2(spots[i + 1])] }); n++;
    }
    return n;
  };
  for (const t of from) {
    made.ids.push(t.id);
    if (t.kind === 'road') {
      const k = roadClass(t.props.cls), cu = closeUpOf(k)!, width = Number(t.props.width ?? k.width), g = smoothRoad(t);
      if (cu.pave > 0 && g.length >= 4) {
        const left = sideLine(g, width / 2 + cu.pave), right = sideLine(g, -(width / 2 + cu.pave)), ring = left.slice();
        for (let i = right.length - 2; i >= 0; i -= 2) ring.push(right[i], right[i + 1]);
        if (ring.length >= 6) { made.things.push({ kind: 'area', props: { cover: 'yard', ...standing(t) }, geom: ring.map(r2) }); made.paves++; }
      }
      if (cu.trees || cu.lamps) {
        const sp = closeSpots(g, width, cu), pl = closePlaces(width, cu);
        made.trees += points(t, sp.trees, { sym: 'tree', plan: 'crown', size: r2(pl.treeR * 2) });
        made.lamps += points(t, sp.lamps, { sym: 'marker', plan: 'post', size: POST_SIZE });
      }
    } else {
      const c = coverOf(t.props.cover), hedge = Math.min(50, Number(c.hedge) || 0), every = Math.min(1000, Number(c.edgeTrees) || 0);
      if (hedge > 0 && t.geom.length >= 6) {
        // (The hedge's middle half its width inside the edge; the ring closed.)
        const line = insetRing(t.geom, hedge / 2);
        made.things.push({ kind: 'road', props: { cls: 'hedge', width: r2(hedge), straight: true, ...standing(t) }, geom: line.map(r2) }); made.hedges++;
      }
      if (every > 0) made.trees += points(t, edgeSpots(t.geom, every, hedge + 2.2), { sym: 'tree', plan: 'crown', size: 4 });
    }
  }
  return made;
}

/** In words: "124 trees, 38 lamps, 2 pavements". */
export function realWords(m: Pick<RealMade, 'trees' | 'lamps' | 'paves' | 'hedges'>): string {
  const part = (n: number, one: string, many: string) => (n ? `${n.toLocaleString('en')} ${n === 1 ? one : many}` : '');
  return [part(m.trees, 'tree', 'trees'), part(m.lamps, 'lamp', 'lamps'), part(m.paves, 'pavement', 'pavements'), part(m.hedges, 'hedge', 'hedges')].filter(Boolean).join(', ');
}

/** Make the close-up of these things real, in one step: the new things added, the old marked. */
export function makeReal(world: World, spaceId: string, ids: readonly string[]): CommandResult<RealMade> {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  const chosen = thingsByIds(world, ids).filter((t): t is Thing => !!t);
  const made = closeAsThings(world, spaceId, chosen, f.close);
  if (!made.ids.length) throw new Error('Nothing chosen has a close-up to make real (or it is locked, or made real already).');
  if (made.things.length > REAL_MOST) throw new Error(`That would add ${made.things.length.toLocaleString('en')} things at once (at most ${REAL_MOST.toLocaleString('en')}): choose a smaller part.`);
  const label = `Make real: ${realWords(made) || 'nothing to add'}`;
  const marks = changeThings(world, made.ids, { real: true }, label);
  const added = made.things.length ? addThings(world, spaceId, made.things, label, { symmetry: false }) : null;
  return { label, diffs: [...marks.diffs, ...(added?.diffs ?? [])], result: made };
}
