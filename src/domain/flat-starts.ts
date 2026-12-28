// Starts of plain land for a new flat map (D635): Landscape, Island, Coast, Valley, Open ground (with woods and a river
// crossing). Each is a recipe of the Ground tool with a seed, made in the same step as the map, and all of it can be
// changed afterwards (the Ground tool, the river, the woods are ordinary things). No towns, roads or buildings.
import { World, Tx } from '../world-model/world.ts';
import { createFlatPlan, addThings, flatOf, type FlatUnit, type NewThing } from './flat.ts';
import { worldSettings } from '../world-model/world-settings.ts';
import { gridAt, heightsOf, recipeHeights, writeTiles, downhill, carveAlong, heightAt, type GroundRecipe } from './flat-ground.ts';
import type { CommandResult } from './flat-kinds.ts';

export type StartId = 'blank' | 'landscape' | 'island' | 'coast' | 'valley' | 'open';
export const FLAT_STARTS: Array<{ id: StartId; name: string; hint: string }> = [
  { id: 'blank', name: 'Empty', hint: 'Even ground: you shape it' },
  { id: 'landscape', name: 'Landscape', hint: 'Hills and ridges over the whole map' },
  { id: 'island', name: 'Island', hint: 'Land in the middle, sea all round' },
  { id: 'coast', name: 'Coast', hint: 'Land falling to the sea along one edge (which one follows the variant)' },
  { id: 'valley', name: 'Valley', hint: 'Hills either side of a broad valley across the map' },
  { id: 'open', name: 'Open ground', hint: 'Gentle open ground with a river crossing it and a few woods' },
];

/** The ground recipe of a start (the Ground tool's own): `open` is made by its own rule, from gentle hills. */
export function startRecipe(id: StartId, seed: number): GroundRecipe {
  switch (id) {
    case 'landscape': return 'mountains';
    case 'island': return 'island';
    case 'coast': return (['coast-south', 'coast-east', 'coast-north', 'coast-west'] as const)[Math.abs(Math.round(seed)) % 4];
    case 'valley': return 'valley';
    case 'open': return 'hills';
    default: return 'even';
  }
}
/** The relief the Ground tool offers first for a map of this size, metres (its own rule, D619). */
// (D8014) By the root of the map's size (30 m times the root of its km: 60 m at 4 km, 190 m at 40 km, 670 m at
// 500 km), as real land goes: before, 60 m for every map up to 60 km and a metre a kilometre above, so that a start
// was steep hills on a small map and nearly even ground on a middling one.
export const startRelief = (width: number, height: number) => Math.max(20, Math.min(3000, Math.round((30 * Math.sqrt(Math.max(width, height) / 1000)) / 10) * 10));

function rng(seed: number) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * A new flat map with the start's ground (and, for Open ground, its river and woods), all in one undo step. `seed`
 * makes the same land again. The start `blank` is the plain map as before.
 */
export function createFlatStart(world: World, o: { name: string; width: number; height: number; unit?: FlatUnit; link?: Parameters<typeof createFlatPlan>[1]['link'] }, start: StartId, seed: number): CommandResult<string> {
  if (start === 'blank') return createFlatPlan(world, { ...o, ground: true });
  const made = createFlatPlan(world, { ...o, ground: true });
  const id = made.result, diffs = [...made.diffs];
  const hs = heightsOf(world, id), f = flatOf(world.get('map_space', id));
  if (!hs || !f?.ground) return made;
  const relief = startRelief(o.width, o.height) * (start === 'open' ? 0.4 : 1);
  const h = recipeHeights(hs, startRecipe(start, seed), seed, relief, f.ground.base, f.ground.sea);
  // Open ground leans a little from one side to the other, so that a river crosses it.
  if (start === 'open') for (let r = 0; r < hs.rows; r++) for (let c = 0; c < hs.cols; c++) h[r * hs.cols + c] += relief * 2.2 * (1 - c / (hs.cols - 1));
  const tx = new Tx(world), sp = tx.world.get('map_space', id)!, st = worldSettings(sp) as { flat: { ground: object } };
  writeTiles(tx, id, hs, h, [0, 0, hs.cols - 1, hs.rows - 1], null);
  // (D8068) How the land was made is kept with the map: when it grows, its land goes on.
  const maker = { v: 1, recipe: startRecipe(start, seed), seed, relief, base: f.ground.base, sea: f.ground.sea, ...gridAt(hs), ...(start === 'open' ? { lean: relief * 2.2 } : {}) };
  tx.update('map_space', { ...sp, settings: JSON.stringify({ ...st, flat: { ...st.flat, ground: { ...st.flat.ground, maker } } }) });
  diffs.push(...tx.finish());
  let label = `Create flat map "${o.name}": ${FLAT_STARTS.find((s) => s.id === start)!.name}`;
  if (start === 'open') {
    const hs2 = heightsOf(world, id)!, rand = rng(seed + 11);
    // The river rises on the high side, in the middle third of the map's height, and runs downhill to the far edge.
    let line: number[] = [];
    for (let k = 0; k < 8 && line.length < 8; k++) {
      const x = -o.width * (0.36 - 0.1 * rand()), y = (rand() - 0.5) * o.height * 0.5;
      const l = downhill(hs2, x, y, f.ground.sea);
      if (l.length > line.length) line = l;
    }
    const things: NewThing[] = [];
    let carve: ReturnType<typeof carveAlong> = null;
    if (line.length >= 8) {
      const mouth = Math.max(8, Math.round(o.width / 400)), depth = Math.max(2, relief * 0.05);
      carve = carveAlong(world, id, line, depth, mouth * 4);
      things.push({ kind: 'river', props: { source: Math.max(2, Math.round(mouth / 10)), mouth, carve: depth }, geom: line });
    }
    if (carve) { const t2 = new Tx(world); writeTiles(t2, id, carve.hs, carve.h, carve.box, null); diffs.push(...t2.finish()); }
    // A few woods on land well away from the river and the sea.
    const hs3 = heightsOf(world, id)!, near = (x: number, y: number) => { let d = Infinity; for (let i = 0; i + 1 < line.length; i += 2) d = Math.min(d, Math.hypot(line[i] - x, line[i + 1] - y)); return d; };
    const rad = Math.min(o.width, o.height) * 0.07;
    let placed = 0;
    for (let k = 0; k < 60 && placed < 4; k++) {
      const x = (rand() - 0.5) * o.width * 0.8, y = (rand() - 0.5) * o.height * 0.8;
      if (heightAt(hs3, x, y) < f.ground.sea + 1 || near(x, y) < rad * 1.6) continue;
      const ring: number[] = [], n = 11, ph = rand() * 6.28, rr = rad * (0.6 + 0.6 * rand());
      for (let i = 0; i < n; i++) { const a = ph + (i / n) * 6.2832, q = rr * (0.75 + 0.5 * rand()); ring.push(x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q); }
      if (ring.some((v, i) => (i % 2 === 0 ? Math.abs(v) > o.width / 2 * 0.97 : Math.abs(v) > o.height / 2 * 0.97))) continue;
      things.push({ kind: 'area', props: { cover: k % 3 === 0 ? 'pine' : 'wood' }, geom: ring });
      placed++;
    }
    if (things.length) diffs.push(...addThings(world, id, things, 'Open ground: river and woods').diffs);
    label = `Create flat map "${o.name}": Open ground`;
  }
  return { label, diffs, result: id };
}
