// The examples the Looks page's stage plays (D7003): small lands of their own, made with the app's own commands in a
// world of their own, on which one takes the other's; and an event's own change, in the project's own world. All are
// drawn by the map's own renderer, so that the stage shows what a film shows.
import { World } from '../world-model/world.ts';
import type { Rows, TableName } from '../world-model/schema.ts';
import { Engine, type FaceState } from '../temporal-engine/engine.ts';
import * as cmd from '../domain/commands.ts';
import { eventLookIn } from '../domain/change-look-commands.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import { gregorian, compare, NEG_INF, type Instant } from '../core-time/index.ts';
import { eventScreenSeconds, DEFAULT_TRANSITIONS } from '../presentation/sequence.ts';
import { eventChangeLook, fullLook, projectChangeLook, type ChangeLook } from '../presentation/change-look.ts';
import { shotWorld, type RestyleRow } from '../presentation/shot-looks.ts';
import type { ShotTransitionOptions } from '../render-engine/map-renderer.ts';
import type { ElevationGrid } from '../terrain/grid.ts';
import { isDrawnWith } from './stage.ts';

type P = [number, number];
export type SampleId = 'line' | 'ragged' | 'bay' | 'mountains';
export const SAMPLES: Array<{ id: SampleId; name: string }> = [
  { id: 'line', name: 'A straight line' }, { id: 'ragged', name: 'A ragged border' }, { id: 'bay', name: 'A bay and an island' }, { id: 'mountains', name: 'Over mountains' },
];
/** The two countries of the examples, as first given. */
export const SAMPLE_COLOURS: [string, string] = ['#b5473a', '#2f6f9a'];

/** A change ready to be drawn: its world, its stages (the dates land changes hands), who gains, and where it lies. */
export interface Scene {
  world: World; engine: Engine; spaceId: string; layerIds: string[]; dates: Instant[]; gainers: Set<string>;
  /** Longitudes and latitudes to frame: the whole of an example, or the land an event changes. */
  points: P[];
  /** Mountains to draw as signs, and the heights that slow a front there. */
  peaks?: P[]; ground?: { grid: ElevationGrid; key: string; seaLevel: number };
  own?: { eventId: string };
}

/** How long a scene's stages last on screen: each its look's time, all of them twelve seconds at most. */
export function scenePace(sc: Scene, seconds: number): { each: number; total: number } {
  const total = Math.max(0.05, Math.min(Math.max(12, seconds), seconds * sc.dates.length));
  return { each: total / sc.dates.length, total };
}

/** A scene at a moment of its play: the date shown, and how its changes are shown under way. */
export function sceneAt(sc: Scene, look: ChangeLook | null, seconds: number, at: number): { t: Instant; transitions: ShotTransitionOptions } {
  const { each, total } = scenePace(sc, seconds), i = Math.min(sc.dates.length - 1, Math.floor(Math.max(0, Math.min(at, total)) / each)), t = sc.dates[i];
  const since = at >= total ? Infinity : ((at - i * each) / each) * seconds;
  const { seconds: _s, ...f } = fullLook(look);
  return { t, transitions: { ...DEFAULT_TRANSITIONS, ...f, mode: 'all', restyleRecorded: true, timing: 'seconds', seconds, lookOwn: true,
    secondsSince: (x) => { const c = compare(x, t); return c === 0 ? since : c < 0 ? Infinity : -Infinity; } } };
}

// ---- The made-up examples: twelve degrees by eight, small enough that a straight line stays one on the round Earth

const X = 6, Y = 4, FROM = -2.7, TO = 3.4;
/** A line through the points, rounded between them. */
function rounded(pts: P[], closed = false): P[] {
  const n = pts.length, at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]), out: P[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 8; k++) {
      const t = k / 8, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
/** A border from south to north round `x`, as far off it at each step as given. */
const border = (x: number, off: number[]): P[] => rounded(off.map((o, i) => [x + o, -Y + (2 * Y * i) / (off.length - 1)] as P));
const straight = (x: number): P[] => [[x, -Y], [x, Y]];

function landsOf(id: SampleId): { west: P[]; taken: P[][]; rest: P[] | null } {
  const west = (b: P[]): P[] => [[-X, -Y], ...b, [-X, Y]];
  const between = (a: P[], b: P[]): P[] => [...a, ...[...b].reverse()];
  if (id === 'bay') {
    const b = straight(FROM);
    // (A land with a bay cut deep into its east coast, and an island beyond.)
    const coast = rounded([[2.2, -Y], [2.9, -3.1], [3.3, -2.3], [2.6, -1.6], [1.0, -1.35], [-0.6, -0.9], [-0.9, 0], [-0.4, 0.9], [1.1, 1.2], [2.7, 1.5], [3.2, 2.3], [2.7, 3.2], [2.3, Y]]);
    return { west: west(b), taken: [between(b, coast), rounded([[2.6, -0.5], [3.7, -0.95], [4.9, -0.6], [5.2, 0.2], [4.3, 0.85], [3.1, 0.6]], true)], rest: null };
  }
  const a = id === 'ragged' ? border(FROM, [0.1, -0.35, 0.3, 0.55, -0.25, -0.6, 0.15, 0.6, 0.2, -0.45, -0.15, 0.4, 0]) : straight(FROM);
  const b = id === 'ragged' ? border(TO, [-0.2, 0.3, 0.6, 0.05, -0.55, -0.2, 0.45, 0.25, -0.4, -0.6, 0.1, 0.45, 0.1]) : straight(TO);
  return { west: west(a), taken: [between(a, b)], rest: [...b, [X, Y], [X, -Y]] };
}

/** The mountains of the last example: a range from the middle to the north. */
const RANGE = { lon: 0.3, south: -0.9, half: 0.62, height: 3200 };
let ground: Scene['ground'];
function groundOf(): NonNullable<Scene['ground']> {
  if (ground) return ground;
  const width = 2880, height = 1440, data = new Int16Array(width * height).fill(150);
  for (let j = 0; j < height; j++) {
    const lat = 90 - (j + 0.5) / 8;
    if (Math.abs(lat) > 7) continue;
    for (let lon = -4; lon < 5; lon += 0.125) {
      const i = Math.round((lon + 180) * 8), end = lat < RANGE.south ? (lat - RANGE.south) / 0.45 : 0;
      data[j * width + i] = Math.round(150 + RANGE.height * Math.exp(-(((lon + 0.0625 - RANGE.lon) / RANGE.half) ** 2) - end * end));
    }
  }
  return (ground = { grid: { width, height, step: 1, data }, key: 'stage-ground', seaLevel: 0 });
}

const made = new Map<SampleId, Scene & { west: string; east: string }>();
function sampleOf(id: SampleId): Scene & { west: string; east: string } {
  const had = made.get(id);
  if (had) return had;
  const world = new World();
  const spaceId = cmd.seedProject(world, 'Example').result.spaceId as string, layer = world.all('layer')[0];
  // (Full colours: nothing lies under these lands to be seen through them.)
  world.applyDiffs([{ table: 'layer', before: layer, after: { ...layer, style: JSON.stringify({ fillOpacity: 1, borderWidth: 1.4 }) } }]);
  const engine = new Engine(world);
  const west = cmd.createEntity(world, { type_id: 'polity', name: 'One', color: SAMPLE_COLOURS[0] }).result as string;
  const east = cmd.createEntity(world, { type_id: 'polity', name: 'Other', color: SAMPLE_COLOURS[1] }).result as string;
  // (Against the clock: the other way round, a ring on a globe holds everything but itself.)
  const ring = (pts: P[]) => {
    const area = pts.reduce((sum, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return sum + x * v - u * y; }, 0);
    return (area < 0 ? [...pts].reverse() : pts).map(([lon, lat]) => lonLatToVec(lon, lat));
  };
  const base = { spaceId, layerId: layer.id, snap: 1e-7 }, always = { kind: 'correct' as const, t: NEG_INF };
  const lands = landsOf(id), start = gregorian.fromCivil({ year: 2000 });
  cmd.paintTerritory(world, engine, { ...base, ring: ring(lands.west), value: west, mode: always });
  cmd.paintTerritory(world, engine, { ...base, rings: [...lands.taken, ...(lands.rest ? [lands.rest] : [])].map(ring), value: east, mode: always });
  const ev = cmd.createEvent(world, { name: 'One takes land of the other', start }).result as string;
  cmd.paintTerritory(world, engine, { ...base, rings: lands.taken.map(ring), value: west, mode: { kind: 'new', eventId: ev } });
  // (A front's ragged pattern comes from its change's id: always the same one, so that an example looks the same at every visit.)
  for (const [i, f] of world.all('effect').filter((x) => x.event_id === ev).entries()) world.applyDiffs([{ table: 'effect', before: f, after: null }, { table: 'effect', before: null, after: { ...f, id: `example-${id}-${i}` } }]);
  const sc: Scene & { west: string; east: string } = {
    world, engine, spaceId, layerIds: [layer.id], dates: [start], gainers: new Set([west]), points: [[-X, -Y], [X, -Y], [X, Y], [-X, Y]], west, east,
    ...(id === 'mountains' ? { ground: groundOf(), peaks: [[0.05, -0.55], [0.6, 0.15], [0.05, 0.85], [0.6, 1.55], [0.05, 2.25], [0.6, 2.95]] as P[] } : {}),
  };
  made.set(id, sc);
  return sc;
}

/** One of the examples, in two colours. */
export function sampleScene(id: SampleId, colours: [string, string] = SAMPLE_COLOURS): Scene {
  const sc = sampleOf(id);
  if (colours[0] === SAMPLE_COLOURS[0] && colours[1] === SAMPLE_COLOURS[1]) return sc;
  return { ...sc, world: shotWorld(sc.world, { entity: { [sc.west]: { color: colours[0] }, [sc.east]: { color: colours[1] } } }) };
}

// ---- An event's own change

/** The engine as seen by those a change is between: everyone else's land is nobody's and not drawn. (Never derived from: the engine keeps its own state.) */
function engineFor(engine: Engine, kept: ReadonlySet<string>): Engine {
  const seen = new WeakMap<Map<number, FaceState>, Map<number, FaceState>>();
  const states = (...a: Parameters<Engine['partitionState']>) => {
    const all = engine.partitionState(...a);
    let own = seen.get(all);
    if (!own) seen.set(all, (own = new Map([...all].filter(([, s]) => (s.value && kept.has(s.value)) || (s.transition?.from && kept.has(s.transition.from))))));
    return own;
  };
  const changing = (...a: Parameters<Engine['partitionChanging']>) => { const own = states(...a); return engine.partitionChanging(...a).filter((f) => own.has(f)); };
  return new Proxy(engine, { get: (e, k) => { if (k === 'partitionState') return states; if (k === 'partitionChanging') return changing; const v = Reflect.get(e, k, e) as unknown; return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(e) : v; } });
}

interface EventChange { layerIds: string[]; dates: Instant[]; gainers: Set<string>; kept: Set<string>; points: P[] }
let changes: { key: string; of: Map<string, EventChange | null> } = { key: '', of: new Map() };

/** What an event changes of the borders of a map (null: nothing). */
export function eventChange(world: World, engine: Engine, spaceId: string, eventId: string): EventChange | null {
  const key = `${world.serial}|${engine.revision}|${world.tableRevision('layer')}|${spaceId}|${world.branch}`;
  if (changes.key !== key) changes = { key, of: new Map() };
  const had = changes.of.get(eventId);
  if (had !== undefined) return had;
  const layers = new Set<string>(), dates: Instant[] = [], gainers = new Set<string>(), kept = new Set<string>(), points: P[] = [], faces = new Set<number>();
  const days = new Map<string, Instant[]>();
  for (const f of world.all('effect')) {
    if (f.event_id !== eventId || f.space_id !== spaceId || !f.layer_id || !isDrawnWith(world, f.layer_id)) continue;
    const list = days.get(f.layer_id) ?? days.set(f.layer_id, []).get(f.layer_id)!;
    for (const a of engine.assignmentsOf(f.id)) if (Number.isFinite(a.t.day) && !list.some((d) => compare(d, a.t) === 0)) list.push(a.t);
  }
  // (Asked of the map as it stands on the day, not of the event's own list: that names parcels later borders have cut.)
  for (const [layer, list] of days) for (const t of list) for (const [face, { assignment: a }] of engine.partitionState(spaceId, layer, t)) {
    if (!a || a.eventId !== eventId || compare(a.t, t) !== 0) continue;
    const was = engine.latest(spaceId, layer, face, t, a)?.value ?? null;
    if (was === a.value) continue;
    layers.add(layer);
    if (a.value) { gainers.add(a.value); kept.add(a.value); }
    if (was) kept.add(was);
    if (!dates.some((d) => compare(d, t) === 0)) dates.push(t);
    faces.add(face);
  }
  const arr = faces.size ? world.arrangement(spaceId) : null, step = Math.max(1, Math.ceil(faces.size / 1500));
  [...faces].forEach((face, i) => { if (i % step === 0) for (const ring of arr!.faceRingsLonLat(face)) for (let k = 0; k < ring.length; k += Math.max(1, Math.floor(ring.length / 24))) points.push([ring[k][0], ring[k][1]]); });
  dates.sort(compare);
  const out = dates.length && points.length ? { layerIds: [...layers], dates, gainers, kept, points } : null;
  changes.of.set(eventId, out);
  return out;
}

/** The world with another look given to an event for as long as it is only looked at. */
export function worldWithLook(world: World, eventId: string, look: ChangeLook): World {
  if (!world.get('event', eventId)) return world;
  // (A view over the world, itself perhaps one over another (shotWorld): only this event's row is other.)
  const over = (e: Rows['event']) => (e.id === eventId ? { ...e, presentation: eventLookIn(e.presentation, look) } : e), view = Object.create(world) as World, tag = ((++looked % 1000) + 1) / 4096;
  view.get = ((table: TableName, k: string | number) => { const r = world.get(table, k); return r && table === 'event' ? over(r as Rows['event']) : r; }) as World['get'];
  view.all = ((table: TableName) => (table === 'event' ? world.all('event').map(over) : world.all(table))) as World['all'];
  view.rows = ((table: TableName) => (table === 'event' ? view.all('event') : world.rows(table))) as World['rows'];
  Object.defineProperty(view, 'revision', { get: () => world.revision + tag, enumerable: true, configurable: true });
  return view;
}
let looked = 0;

let alone: { key: string; scene: Scene } | null = null;
/** An event's change with only the countries it is between (null: it changes no border of this map). */
export function eventScene(world: World, engine: Engine, spaceId: string, eventId: string): Scene | null {
  const ch = eventChange(world, engine, spaceId, eventId);
  if (!ch) return null;
  const key = `${changes.key}|${eventId}|${world.revision}`;
  if (alone?.key === key) return alone.scene;
  const layer: Record<string, RestyleRow> = {};
  for (const id of ch.layerIds) { let st: Record<string, unknown> = {}; try { st = JSON.parse(world.get('layer', id)?.style || '{}'); } catch { /* drawn plainly */ } layer[id] = { style: JSON.stringify({ ...st, fillOpacity: 1, fronts: undefined }) }; }
  const scene: Scene = { world: shotWorld(world, { layer }), engine: engineFor(engine, ch.kept), spaceId, layerIds: ch.layerIds, dates: ch.dates, gainers: ch.gainers, points: ch.points, own: { eventId } };
  alone = { key, scene };
  return scene;
}

/** How a change looks now: an event's own look or the project's, and how long it takes on screen. */
export function lookNow(world: World, eventId: string | null): { look: ChangeLook | null; own: boolean; seconds: number } {
  const p = eventId ? world.get('event', eventId)?.presentation : null, mine = p ? eventChangeLook(p) : null, look = mine ? { look: mine.look, set: mine.set } : projectChangeLook(world);
  return { look, own: !!mine, seconds: (p ? eventScreenSeconds(p) : null) ?? fullLook(projectChangeLook(world)).seconds };
}

/** The scene in black and white: those who gain white, nothing round the front. For telling what lies under the pointer. */
export function maskOf(sc: Scene, look: ChangeLook | null): { scene: Scene; look: ChangeLook } {
  const bare: ChangeLook = { look: look?.look ?? 'clean', set: { ...look?.set, soft: 0, wake: 0, front: { ...look?.set.front, show: false } } };
  const entity: Record<string, RestyleRow> = {}, style = '{}';
  for (const e of sc.world.all('entity')) entity[e.id] = { color: sc.gainers.has(e.id) ? '#ffffff' : '#000000', style };
  const groups = Object.fromEntries(sc.world.all('entity_group').map((g) => [g.id, { style }]));
  const world = shotWorld(sc.own ? worldWithLook(sc.world, sc.own.eventId, bare) : sc.world, { entity, ...(Object.keys(groups).length ? { entity_group: groups } : {}) });
  return { scene: { ...sc, world }, look: bare };
}
