// The Galaxy Studio's words and limits (D490): what differs between two designs, named as a person would; how many
// star systems a kept map must keep (until star systems ride the galaxy, the plan's step 3, a system is its number,
// so fewer would take held ones off the map); and what Apply does to the realms, said before it is pressed.
import type { GalaxySettings, HeldMoves } from '../space/galaxy.ts';
import { SYSTEM_ID_BASE, studioDesign } from '../space/galaxy.ts';
import { SUMMARY_OPTIONS } from '../space/galaxy-options.ts';

const num = (n: number) => Math.round(n).toLocaleString('en-GB');

/** How a value of each of the six settings is said. */
const SAY: Record<string, (g: GalaxySettings) => string> = {
  bar: (g) => (g.bar ? 'a bar' : 'none'),
  radiusLy: (g) => `${num(g.radiusLy * 2)} light-years`,
  arms: (g) => String(g.arms),
  pitch: (g) => `${Math.round(g.pitch)}°`,
  seed: (g) => String(g.seed),
  systems: (g) => num(g.systems),
};
/** The settings the studio sets, with their names (from the settings list, D901) and how a value is said. */
export const GALAXY_FIELDS: Array<{ key: keyof GalaxySettings & string; name: string; say: (g: GalaxySettings) => string }> =
  SUMMARY_OPTIONS.map((o) => ({ key: o.summary, name: o.name, say: SAY[o.summary] }));

/** Each setting that differs from `a` to `b`, in words ("Winding: 14° → 24°"). */
export function galaxyDifferences(a: GalaxySettings, b: GalaxySettings): string[] {
  return GALAXY_FIELDS.filter((f) => a[f.key] !== b[f.key]).map((f) => `${f.name}: ${f.say(a)} → ${f.say(b)}`);
}

/**
 * The star systems in What it is: the design's, which on a kept map is not the map's until applied (D491: "342 star
 * systems on the map" stood beside a map still showing 600).
 */
export const systemsLine = (design: number, onMap?: number): string =>
  onMap === undefined || design === onMap ? `${num(design)} star systems on the map` : `${num(design)} star systems (the map has ${num(onMap)} until you apply)`;

/** A step's name for the studio's undo: the differences, or "No change". */
export const galaxyLabel = (a: GalaxySettings, b: GalaxySettings): string => galaxyDifferences(a, b).join('; ') || 'No change';

/** What the studio's Undo steps through (D498): the galaxy's settings and its name (a typed name is a step too). */
export interface GalaxyDesign { g: GalaxySettings; name: string }
/** A step's name: the settings that differ, and the name when it does. */
export const designLabel = (a: GalaxyDesign, b: GalaxyDesign): string =>
  [...galaxyDifferences(a.g, b.g), ...(a.name.trim() !== b.name.trim() ? [b.name.trim() ? `Name: “${b.name.trim()}”` : 'Name: none'] : [])].join('; ') || 'No change';
/** A kept draft's steps: those kept before the name was a step are settings alone, and get the name as it is. */
export function designSteps<U extends { undo: Array<{ before: unknown; after: unknown }>; redo: Array<{ before: unknown; after: unknown }> }>(u: U | undefined, name: string): U | undefined {
  if (!u || !Array.isArray(u.undo) || !Array.isArray(u.redo)) return undefined;
  const whole = (v: unknown): GalaxyDesign => (v && typeof v === 'object' && 'g' in v ? v as GalaxyDesign : { g: v as GalaxySettings, name });
  const each = <E extends { before: unknown; after: unknown }>(e: E): E => ({ ...e, before: whole(e.before), after: whole(e.after) });
  return { ...u, undo: u.undo.map(each), redo: u.redo.map(each) };
}

/** What a kept galaxy map's star systems are to the project: the numbers ever held or joined by a lane. */
export interface HeldSystems {
  /** Star systems (of the galaxy's, ids from SYSTEM_ID_BASE) held at some time or touched by a lane. */
  kept: number[];
  /** Countries and factions that have held one at some time. */
  holders: number;
  /** The fewest star systems the map can have: one past the highest kept (0 when none is kept). */
  least: number;
}

/** The star systems a kept map must keep, from who held each and the lanes (engine-like: its history compiled). */
export function heldSystems(engine: { systemStars(s: string): number[]; systemSteps(s: string, star: number): Array<{ entity: string | null }>; laneStars(s: string): number[] }, spaceId: string): HeldSystems {
  const kept = new Set<number>(), holders = new Set<string>();
  for (const star of engine.systemStars(spaceId)) {
    const by = engine.systemSteps(spaceId, star).map((x) => x.entity).filter((e): e is string => !!e);
    if (!by.length) continue;
    by.forEach((e) => holders.add(e));
    if (star >= SYSTEM_ID_BASE) kept.add(star);
  }
  for (const star of engine.laneStars(spaceId)) if (star >= SYSTEM_ID_BASE) kept.add(star);
  const list = [...kept].sort((x, y) => x - y);
  return { kept: list, holders: holders.size, least: list.length ? list[list.length - 1] - SYSTEM_ID_BASE + 1 : 0 };
}

/** Whether a galaxy's star systems ride it (D902: made since step 3b), so that its arms, winding and pattern can change on a kept map. */
export const ridesGalaxy = (g: GalaxySettings | null | undefined): boolean => !!g && (studioDesign(g)?.gen.systems ?? 0) >= 1;

/** Why the star systems cannot go lower on this map (null when nothing holds them back). */
export function leastWhy(held: HeldSystems, nameOf: (id: number) => string | undefined): string | null {
  if (!held.least) return null;
  const top = held.kept[held.kept.length - 1], name = nameOf(top);
  return `At least ${num(held.least)} on this map: star system number ${num(held.least)}${name ? ` (${name})` : ''} is held or on a lane, and fewer would take it off the map. Later, when star systems follow the galaxy, fewer will leave out only systems nobody holds.`;
}

/**
 * What Apply does, said before it: the realms and lanes, which stay where they are in the galaxy (moved out or in with
 * its size), and how far the held systems move on average (`meanR`: their mean distance from the middle, light-years).
 */
export function applyLine(held: HeldSystems, from: GalaxySettings, to: GalaxySettings, meanR: number, moves?: HeldMoves | null): string {
  const diffs = galaxyDifferences(from, to);
  if (moves && diffs.length && held.kept.length) return rideLine(held, moves);
  if (!diffs.length) return 'Nothing to apply: the map already has this galaxy.';
  const n = held.kept.length;
  if (!n) return `Applies ${diffs.length === 1 ? 'one change' : `${diffs.length} changes`} as one step (Undo takes it back). No star system is held or on a lane yet.`;
  const k = to.radiusLy / from.radiusLy;
  const moved = Math.abs(k - 1) * meanR;
  const where = Math.abs(k - 1) < 1e-9 ? 'they stay where they are' : `they move ${k > 1 ? 'out' : 'in'} with the galaxy's size, about ${num(Math.round(moved / 100) * 100)} light-years on average, and stay whole`;
  return `${held.holders === 1 ? 'One holder holds' : `${num(held.holders)} holders hold`} ${n === 1 ? 'one star system' : `${num(n)} star systems`} (held at some time or on a lane): ${where}. One step: Undo takes it back.`;
}

/**
 * Apply's line for a galaxy whose star systems ride it (D902), from the result: how far the held systems move (half of
 * them less), whether every realm stays whole, and those kept past the count.
 */
export function rideLine(held: HeldSystems, moves: HeldMoves): string {
  const n = held.kept.length, mid = moves.moved.length ? moves.moved[moves.moved.length >> 1] : 0;
  const who = `${held.holders === 1 ? 'One holder holds' : held.holders ? `${num(held.holders)} holders hold` : 'Lanes join'} ${n === 1 ? 'one star system' : `${num(n)} star systems`} (held at some time or on a lane)`;
  const how = mid < 50 ? 'they stay where they are' : `they ride the galaxy, half of them moving less than about ${num(Math.max(100, Math.round(mid / 100) * 100))} light-years`;
  const whole = moves.apart ? `; ${moves.apart === 1 ? 'one of them would end' : `${num(moves.apart)} of them would end`} apart from its realm` : ', and every realm stays whole';
  const beyond = moves.beyond ? ` The map keeps the ${moves.beyond === 1 ? 'one' : num(moves.beyond)} held past its count of star systems.` : '';
  return `${who}: ${how}${whole}.${beyond} One step: Undo takes it back.`;
}
