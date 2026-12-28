// Disasters on flat maps (D647). A disaster on a flat map is the round maps' disaster (D361–D367: conditions on field
// layers, one thing, in an event), placed on the flat map's hidden sphere and sized in metres. What spreads over the
// ground reads the flat map's own heights: a fire stops at the sea and at lakes, a flood rises to a height on the map
// and fills what lies lower that it reaches. Only when the user asks does it change the map: what it burnt, ruined or
// flooded is marked gone from its year (the lifespans of D393, D422), in one undo.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import { calendarOfSpace } from '../world-model/world-settings.ts';
import { heightAt as flatHeightAt, heightsOf, type Heights } from './flat-ground.ts';
import { planOf, lonLatOfPlan, flatOf, frameOf, radiusOf, seaIn, standsIn, eachThing, thingsOf } from './flat.ts';
import { pointInRing } from './flat-things.ts';
import { goneFrom } from './flat-years.ts';
import { distanceBearing, sourceValue, sizeAt, strengthAt } from './fields.ts';
import { spreadRaster, levelRaster, rasterAt, floodLevel, NEVER, type SpreadRaster } from './spread.ts';
import { disasterThings, type DisasterThing } from './disaster-things.ts';

/** A flat map's ground as the fields read it (D647): heights above its sea at a place of its hidden sphere, NaN off the map. */
export interface FlatFieldGround {
  key: string; radiusM: number; heights: Heights | null; sea: number;
  at: (lon: number, lat: number) => number;
  /** The map's box on its hidden sphere (west, south, east, north, degrees). */
  box: [number, number, number, number];
}

/**
 * A flat map's ground for the fields: its heights less its sea (none: even land a metre up), its lakes as water (a fire
 * stops there), nothing off the map.
 */
export function flatFieldGround(key: string, radiusM: number, width: number, height: number, hs: Heights | null, sea: number, lakes: number[][] = [], middle?: [number, number]): FlatFieldGround {
  const [fw, fs, fe, fn] = frameOf({ width, height, at: middle });
  const boxes = lakes.map((g) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i + 1 < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); y0 = Math.min(y0, g[i + 1]); y1 = Math.max(y1, g[i + 1]); } return [x0, y0, x1, y1]; });
  const at = (lon: number, lat: number) => {
    const [x, y] = planOf(lon, lat, radiusM);
    if (!(x >= fw && x <= fe && y >= fs && y <= fn)) return NaN;
    for (let i = 0; i < lakes.length; i++) { const b = boxes[i]; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && pointInRing(lakes[i], x, y)) return -1; }
    return hs ? flatHeightAt(hs, x, y) - sea : 1;
  };
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  // (The middles of the upper and lower edge too: and the plan's own middle line where the frame spans it, whose edge reaches the farthest north and south.)
  const mid = Math.max(fw, Math.min(fe, 0));
  for (const [x, y] of [[fw, fs], [fe, fs], [fe, fn], [fw, fn], [mid, fn], [mid, fs]]) { const [lon, lat] = lonLatOfPlan(x, y, radiusM); w = Math.min(w, lon); e = Math.max(e, lon); s = Math.min(s, lat); n = Math.max(n, lat); }
  return { key, radiusM, heights: hs, sea, at, box: [w, s, e, n] };
}

/** A flat map's ground in a year, for working out what a disaster took (as the drawing reads it). */
export function groundOfFlat(world: World, spaceId: string, year: number | null): FlatFieldGround {
  const sp = world.get('map_space', spaceId), f = flatOf(sp), hs = heightsOf(world, spaceId, year);
  const lakes = thingsOf(world, spaceId).filter((t) => t.kind === 'lake' && t.geom.length >= 6 && standsIn(t, year)).map((t) => t.geom);
  return flatFieldGround(`${spaceId}|${hs?.key ?? 'even'}|${year}`, radiusOf(sp), f?.width ?? 1, f?.height ?? 1, hs, f?.ground ? seaIn(f.ground, year) : 0, lakes, f?.at);
}

/** Destruction at least this much (of 100) counts as ruined: heavy damage. */
export const RUINED = 30;

/** What a disaster can take from the map (D647): its ruins, its fire's reach, its floodwater (none: it takes nothing). */
export const takesSomething = (th: DisasterThing) => th.parts.some((p) => !p.source.hidden && (p.type === 'flood' || (p.type === 'fire' && p.source.shape === 'spread') || (p.type === 'damage' && p.source.shape !== 'spread' && p.source.shape !== 'ring')));

/**
 * Whether a disaster took a place of its flat map (plan metres) by its height: ruined (destruction of RUINED or more),
 * reached by its fire, or under its water deeper than `deep` metres when the water stood highest. Hidden conditions
 * take nothing. A function of the place, the rasters worked out once.
 */
export function takenBy(th: DisasterThing, g: FlatFieldGround, deep = 1): (x: number, y: number) => boolean {
  const R = g.radiusM / 1000;
  const tests: Array<(lon: number, lat: number) => boolean> = [];
  for (const p of th.parts) {
    const s = p.source;
    if (s.hidden) continue;
    if (p.type === 'flood' && s.shape === 'spread') {
      const r: SpreadRaster = s.level ? levelRaster(s, th.at, g.at, g.sea, g.box, g.key) : spreadRaster('flood', s, th.at, g.at, g.key, R);
      const level = floodLevel(r, s, 1);
      tests.push((lon, lat) => { const [spill, ground] = rasterAt(r, lon, lat); return spill < NEVER / 2 && spill <= level && level - ground > deep; });
    } else if (p.type === 'fire' && s.shape === 'spread') {
      const r = spreadRaster(s.spread, s, th.at, g.at, g.key, R);
      tests.push((lon, lat) => rasterAt(r, lon, lat)[0] < NEVER / 2);
    } else if (p.type === 'damage' && s.shape !== 'spread' && s.shape !== 'ring') {
      // (At its height: grown, at full strength.)
      const age = Math.max(s.rise, s.grow) + 1e-6;
      if (!(strengthAt(s, age) > 0) || !(sizeAt(s, age) > 0)) continue;
      tests.push((lon, lat) => { const [d, b] = distanceBearing(th.at, [lon, lat], R); return sourceValue(s, d, b, age) >= RUINED; });
    }
  }
  return (x, y) => { if (!tests.length) return false; const [lon, lat] = lonLatOfPlan(x, y, g.radiusM); return tests.some((t) => t(lon, lat)); };
}

/** The year a disaster strikes, on its flat map's calendar. */
export function disasterYear(world: World, th: DisasterThing): number | null {
  if (!th.t) return null;
  return calendarOfSpace(world.get('map_space', th.spaceId)).toCivil(th.t).year;
}

/**
 * The buildings a disaster took (D647): those standing in its year, not locked, whose middle it ruined, burnt or
 * flooded deeper than `deep` metres.
 */
export function buildingsTaken(world: World, id: string, deep = 1): string[] {
  const th = disasterThings(world).get(id);
  const year = th ? disasterYear(world, th) : null;
  if (!th || year === null || world.get('map_space', th.spaceId)?.kind !== 'plane') return [];
  const took = takenBy(th, groundOfFlat(world, th.spaceId, year), deep), out: string[] = [];
  eachThing(world, th.spaceId, (t) => {
    if (t.kind !== 'building' || t.geom.length < 6 || t.props.locked === true || !standsIn(t, year)) return;
    let x = 0, y = 0;
    for (let i = 0; i + 1 < t.geom.length; i += 2) { x += t.geom[i]; y += t.geom[i + 1]; }
    if (took(x / (t.geom.length / 2), y / (t.geom.length / 2))) out.push(t.id);
  });
  return out;
}

/**
 * What a disaster took, marked gone from its year (D647: only when the user asks), in one step: its buildings stand in
 * the years before and are gone from that year on (one built that very year is erased, D422).
 */
export function markTakenGone(world: World, id: string, deep = 1): CommandResult<{ gone: number; erased: number }> {
  const th = disasterThings(world).get(id);
  if (!th) throw new Error('That disaster no longer exists.');
  const year = disasterYear(world, th);
  if (year === null) throw new Error('That disaster has no moment.');
  const ids = buildingsTaken(world, id, deep);
  if (!ids.length) throw new Error('It took no buildings standing then.');
  return goneFrom(world, th.spaceId, ids, year, `Gone from ${year}: ${ids.length.toLocaleString('en')} building${ids.length === 1 ? '' : 's'} the ${th.kind === 'flood' ? 'flood' : th.kind === 'wildfire' ? 'fire' : th.kind === 'bombardment' ? 'bombardment' : 'disaster'} took`);
}
