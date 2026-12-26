// (D1200) Each world's own look on the globe (its rings, ground, clouds, air: settings.ts WORLD_LOOK_KEYS), kept in the project:
// a planet's with its map (`globe.look` in the map's settings); that of a body of a solar system that has no map, or of a real
// planet, with the system's map (`globe.bodies`, by the body's number or the planet's name). Only what differs from the plain
// look is written. A change is a command like any other: one step of Undo. "Only new work": a map made from now on carries a mark
// (`own`) and starts plain; one made before, until it is given a look, wears the one look this computer had for every world
// (src/ui/globe-looks.ts). An app from before keeps all this as it is, unread.
import type { World } from '../world-model/world.ts';
import { TABLE_NAMES, type MapSpaceRow } from '../world-model/schema.ts';
import { worldSettings } from '../world-model/world-settings.ts';
import { cleanWorldLook, lookKept, WORLD_LOOK_KEYS, type WorldLook } from '../globe3d/settings.ts';
import { run, type CommandResult } from './commands.ts';

/** What a map's settings keep for the globe. */
export interface GlobeKept { own?: true; look?: Partial<WorldLook>; bodies?: Record<string, Partial<WorldLook>> }
type Settings = Pick<MapSpaceRow, 'settings'>;

const read = new WeakMap<Settings, { globe: GlobeKept; look: WorldLook | null; bodies: Map<string, WorldLook> }>();
/** (Rows are replaced, never changed: what is read of one is kept by it.) */
function of(space: Settings | null | undefined): { globe: GlobeKept; look: WorldLook | null; bodies: Map<string, WorldLook> } {
  if (!space) return { globe: {}, look: null, bodies: new Map() };
  let r = read.get(space);
  if (!r) {
    const raw = space.settings.includes('"globe"') ? worldSettings(space).globe : undefined, globe = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const isLook = (x: unknown): x is Partial<WorldLook> => !!x && typeof x === 'object' && !Array.isArray(x), bodies = isLook(globe.bodies) ? Object.entries(globe.bodies).filter((e) => isLook(e[1])) : [];
    read.set(space, (r = { globe, look: isLook(globe.look) ? cleanWorldLook(globe.look) : null, bodies: new Map(bodies.map(([k, l]) => [k, cleanWorldLook(l)])) }));
  }
  return r;
}
/** The look of a map's own world, where it was given one (null: not yet). */
export const lookOfMap = (space: Settings | null | undefined): WorldLook | null => of(space).look;
/** ...and of a world without a map of its own, by its system's map. */
export const lookOfBody = (system: Settings | null | undefined, body: number | string): WorldLook | null => of(system).bodies.get(String(body)) ?? null;
/** Whether a map was made since each world has a look of its own: plain until it is given one. */
export const startsPlain = (space: Settings | null | undefined): boolean => of(space).globe.own === true;

/** Where a world keeps its look: its own map, or (`body`) the map of the system it is in; and its name, for the step's. */
export interface LookPlace { map: string; body?: number | string; name: string }

const PARTS: Array<[name: string, keys: ReadonlyArray<keyof WorldLook>]> = [
  ['rings', ['rings', 'ringInner', 'ringOuter', 'ringOpacity', 'ringColour']], ['clouds', ['clouds', 'cloudAmount', 'cloudShadows']],
  ['air', ['air', 'airThickness', 'haze', 'skyColour', 'airglow']], ['glow', ['heatGlow']],
];
/** What a change is of, in a word: its rings, clouds, air or glow, its ground, or its look. */
export function partChanged(was: WorldLook, look: WorldLook): string {
  const other = WORLD_LOOK_KEYS.filter((k) => was[k] !== look[k]), names = new Set(other.map((k) => PARTS.find(([, keys]) => keys.includes(k))?.[0] ?? 'ground'));
  return names.size === 1 ? [...names][0] : 'look';
}

/** A world given a look (`was`: the one it was seen with, for the step's name). */
export function setWorldLook(world: World, at: LookPlace, look: WorldLook, was: WorldLook = look): CommandResult {
  const space = world.get('map_space', at.map);
  if (!space) throw new Error('That map no longer exists.');
  const globe = of(space).globe, now = lookKept(cleanWorldLook(look));
  const next: GlobeKept = at.body === undefined ? { ...globe, look: now } : { ...globe, bodies: { ...globe.bodies, [at.body]: now } };
  return run(world, `Change the ${partChanged(was, look)} of "${at.name}"`, (tx) => {
    const settings = JSON.stringify({ ...worldSettings(space), globe: next });
    if (settings !== space.settings) tx.update('map_space', { ...space, settings });
  });
}

const apart = new WeakMap<Settings, string>();
/** A map's settings but for its look on the globe: what everything else of it goes by, that a change of the look makes nothing anew. */
export function settingsButLook(space: Settings): string {
  if (!space.settings.includes('"globe"')) return space.settings;
  let s = apart.get(space);
  if (s === undefined) {
    try { const { globe: _look, ...rest } = JSON.parse(space.settings) as Record<string, unknown>; s = JSON.stringify(rest); } catch { s = space.settings; }
    apart.set(space, s);
  }
  return s;
}

interface Content { revision: number; tables: string; maps: Map<string, MapSpaceRow>; content: number }
const contents = new WeakMap<World, Content>();
/** The project's revision as it was at its last change that was not of looks alone: for what is drawn of the project and shows none of them. */
export function contentRevision(world: World): number {
  const had = contents.get(world);
  if (had?.revision === world.revision) return had.content;
  const tables = TABLE_NAMES.map((t) => (t === 'map_space' ? '' : world.tableRevision(t))).join() + [...world.arrangements].map(([id, a]) => `|${id}:${a.revision}`).join('');
  const maps = new Map(world.rows('map_space').map((m) => [m.id, m]));
  const same = !!had && had.tables === tables && had.maps.size === maps.size && [...maps].every(([id, m]) => {
    const w = had.maps.get(id);
    return w === m || (!!w && settingsButLook(w) === settingsButLook(m) && (Object.keys(m) as Array<keyof MapSpaceRow>).every((k) => k === 'settings' || w[k] === m[k]));
  });
  const content = same ? had!.content : world.revision;
  contents.set(world, { revision: world.revision, tables, maps, content });
  return content;
}
