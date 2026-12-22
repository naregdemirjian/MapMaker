// (D676) What is on the map in view at the date viewed: the countries with land there, the cities and
// people, the areas, and the events that change something there. The lists narrow to it; History's timeline
// takes its rows from it. Worked out again once the map has come to rest, only while somebody asks.
import { useEffect, useSyncExternalStore } from 'react';
import type { Instant } from '../core-time/index.ts';
import type { Arrangement } from '../geo-kernel/arrangement.ts';
import { lonLatToVec, type Vec3 } from '../geo-kernel/vec.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import type { EffectRow } from '../world-model/schema.ts';
import { isStarMap } from '../world-model/star-map.ts';
import type { World } from '../world-model/world.ts';
import { shownMapView } from './components/MapView.tsx';
import { globeSeenNow, hearGlobe } from './globe-state.ts';
import { globePicture, mapPicture, type Picture } from './plan/picture.ts';
import { momentInView } from './shot-actions.ts';
import { store } from './store.ts';

export interface InView {
  key: string;
  /** The countries with land in view. */
  countries: Set<string>;
  /** The cities and people on it, and the areas, lines and points. */
  entities: Set<string>;
  features: Set<string>;
  /** Whether an event changes something in view. */
  event(id: string): boolean;
  /** (D677) Whether a parcel of the ground is in view; the same one while the map stays where it is, whatever the date. */
  parcel(face: number): boolean;
}

/** Whether the map viewed is one that is looked at in parts (not the stars, nor the small map of the Timeline). */
export function canBeInView(): boolean {
  const s = store, space = s.world?.get('map_space', s.spaceId);
  return !!space && !!s.engine && space.kind !== 'space' && !isStarMap(space) && s.pageNow() !== 'timeline';
}
function pictureNow(): Picture | null {
  if (!canBeInView()) return null;
  if (store.globeShown()) { const g = globeSeenNow(); return g && globePicture(g.at, g.W, g.H, g.k, g.at.key); }
  const v = shownMapView()?.view;
  return v && v.camera.projection !== 'starPlane' ? mapPicture(v) : null;
}

type At = [number, number];
/** The outline of a parcel: a cap of the sphere round it, and its corners (a break where one ring ends). */
interface Outline { stamp: number; mid: Vec3; reach: number; corners: Array<At | null> }
const outlines = new WeakMap<Arrangement, Map<number, Outline>>();
function outlineOf(arr: Arrangement, face: number): Outline {
  let all = outlines.get(arr);
  if (!all) outlines.set(arr, (all = new Map()));
  const stamp = arr.faceStamp(face), was = all.get(face);
  if (was?.stamp === stamp) return was;
  const corners: Array<At | null> = [], top = arr.topology(), vs: Vec3[] = [];
  let x = 0, y = 0, z = 0;
  for (const c of arr.faceCycleIds(face)) {
    const edges = top.cycles.get(c)!;
    for (let i = 0; i <= edges.length; i++) { const id = arr.halfEdgeFrom(edges[i % edges.length]), v = arr.vertices.get(id)!, p = arr.v(id); corners.push([v.lon / 1e7, v.lat / 1e7]); vs.push(p); x += p[0]; y += p[1]; z += p[2]; }
    corners.push(null);
  }
  const n = Math.hypot(x, y, z) || 1, mid: Vec3 = [x / n, y / n, z / n];
  let least = 1;
  for (const p of vs) least = Math.min(least, mid[0] * p[0] + mid[1] * p[1] + mid[2] * p[2]);
  const out = { stamp, mid, reach: Math.acos(Math.max(-1, Math.min(1, least))), corners };
  if (all.size > 40_000) all.clear();
  all.set(face, out);
  return out;
}

/** The ground in view: which places and which parcels of it. */
interface Ground { key: string; seen(p: At): boolean; places: At[]; parcel(f: number): boolean }
let ground: Ground | null = null;
function groundIn(world: World, spaceId: string, pic: Picture): Ground {
  const arr = world.arrangement(spaceId), { width: w, height: h } = pic, key = `${world.serial}|${spaceId}|${arr.revision}|${w}x${h}|${pic.key}`;
  if (ground?.key === key) return ground;
  const seen = (p: At): boolean => { const q = pic.on(p); return !!q && q[0] >= 0 && q[1] >= 0 && q[0] <= w && q[1] <= h; };
  // Some places all over the view, and a cap of the sphere round them all: what lies outside it need not be looked at.
  const places: At[] = [];
  for (let i = 0; i <= 10; i++) for (let k = 0; k <= 6; k++) { const p = pic.at(0.5 + ((w - 1) * i) / 10, 0.5 + ((h - 1) * k) / 6); if (p && Math.abs(p[1]) <= 90) places.push([p[0], p[1]]); }
  const vs = places.map((p) => lonLatToVec(p[0], p[1])), sum = vs.reduce<Vec3>((m, v) => [m[0] + v[0], m[1] + v[1], m[2] + v[2]], [0, 0, 0]), n = Math.hypot(...sum) || 1, mid: Vec3 = [sum[0] / n, sum[1] / n, sum[2] / n];
  const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), reach = vs.reduce((m, v) => Math.max(m, angle(mid, v)), 0) * 1.1 + 1e-4;
  const east = pic.at(w / 2, h / 2)?.[0] ?? 0, side = (lon: number) => ((((lon - east + 540) % 360) + 360) % 360) - 180;
  /** Whether an outline is in view: a corner of it, or a side of it between two that are not. */
  const crosses = (o: Outline): boolean => {
    if (reach < 1.2 && angle(mid, o.mid) > reach + o.reach) return false;
    const c = o.corners, step = Math.max(1, Math.floor(c.length / 12));
    for (let i = 0; i < c.length; i += step) if (c[i] && seen(c[i]!)) return true;
    let was: [number, number] | null = null, lon = 0;
    for (const p of c) {
      const q = p && pic.on(p) as [number, number] | null;
      if (q && q[0] >= 0 && q[1] >= 0 && q[0] <= w && q[1] <= h) return true;
      // (Not one that goes round the back of the map, from its one side to the other.)
      if (q && was && Math.abs(side(p![0]) - side(lon)) < 90 && cuts(was, q, w, h)) return true;
      was = q; lon = p ? p[0] : 0;
    }
    return false;
  };
  const parcels = new Map<number, boolean>(), inside = new Map<number, number[]>();
  const parcel = (f: number): boolean => { let is = parcels.get(f); if (is === undefined) parcels.set(f, (is = arr.faces.get(f)?.is_leaf ? crosses(outlineOf(arr, f)) : (inside.get(f) ?? []).some(parcel))); return is; };
  for (const f of arr.faces.values()) if (f.parent_id !== null) { const l = inside.get(f.parent_id); if (l) l.push(f.id); else inside.set(f.parent_id, [f.id]); }
  // (No outline is in view where a single parcel fills it.)
  const middle = pic.at(w / 2, h / 2);
  if (middle && Math.abs(middle[1]) <= 90) parcels.set(arr.locate(lonLatToVec(middle[0], middle[1])), true);
  return (ground = { key, seen, places, parcel });
}

function lookAt(world: World, spaceId: string, t: Instant, pic: Picture, key: string): InView {
  const engine = store.engine!, layers = world.rows('layer').filter((l) => l.space_id === spaceId && !!l.visible), { seen, places, parcel } = groundIn(world, spaceId, pic);
  const countries = new Set<string>(), entities = new Set<string>(), features = new Set<string>();
  for (const l of layers) {
    if (l.kind === 'partition') { for (const [f, st] of engine.partitionState(spaceId, l.id, t)) if (st.value && !countries.has(st.value) && parcel(f)) countries.add(st.value); }
    else for (const f of engine.featuresAt(l.id, t)) if (f.parts.some((p) => touches(p, seen, places))) features.add(f.feature);
  }
  for (const c of engine.charactersAt(spaceId, t)) if (seen([c.lon, c.lat])) entities.add(c.entity);
  const events = new Map<string, boolean>();
  return { key, countries, entities, features, parcel, event: (id) => { let is = events.get(id); if (is === undefined) events.set(id, (is = changes(world, spaceId, id, parcel, seen, places))); return is; } };
}
/** Whether a line from one point to another goes through a picture `w` by `h`, neither end being on it. */
function cuts(a: readonly [number, number], b: readonly [number, number], w: number, h: number): boolean {
  let from = 0, to = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [[-d[0], a[0]], [d[0], w - a[0]], [-d[1], a[1]], [d[1], h - a[1]]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) from = Math.max(from, r); else to = Math.min(to, r);
    if (from > to) return false;
  }
  return true;
}
/** Whether a line or an area of longitudes and latitudes is in view: a corner of it is, or it lies round what is looked at. */
function touches(p: number[], seen: (at: At) => boolean, places: At[]): boolean {
  for (let i = 0, step = Math.max(2, 2 * Math.floor(p.length / 120)); i + 1 < p.length; i += step) if (seen([p[i], p[i + 1]])) return true;
  const n = p.length, closed = n >= 8 && p[0] === p[n - 2] && p[1] === p[n - 1];
  if (!closed) return false;
  const around = ([x, y]: At) => { let is = false; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) is = !is; return is; };
  for (let i = 0; i < places.length; i += Math.max(1, Math.floor(places.length / 24))) if (around(places[i])) return true;
  return false;
}
/** The changes of each event. */
const effects = new WeakMap<World, { at: number; of: Map<string, EffectRow[]> }>();
function changesOf(world: World): Map<string, EffectRow[]> {
  const at = world.tableRevision('effect'), was = effects.get(world);
  if (was?.at === at) return was.of;
  const of = new Map<string, EffectRow[]>();
  for (const f of world.rows('effect')) { const l = of.get(f.event_id); if (l) l.push(f); else of.set(f.event_id, [f]); }
  effects.set(world, { at, of });
  return of;
}
/** Whether an event changes land, an area or a place in view. */
function changes(world: World, spaceId: string, event: string, parcel: (f: number) => boolean, seen: (at: At) => boolean, places: At[]): boolean {
  const engine = store.engine!;
  for (const f of changesOf(world).get(event) ?? []) {
    if (f.space_id && f.space_id !== spaceId) continue;
    if (f.kind === 'assign' || f.kind === 'annex') {
      if (engine.assignmentsOf(f.id).some((a) => parcel(a.face))) return true;
    } else if (f.kind === 'shape') {
      const feature = parseJSON<{ feature?: string }>(f.intent, {}).feature;
      if (feature && engine.featureHistory(feature).some((st) => st.effectId === f.id && st.parts?.some((p) => touches(p, seen, places)))) return true;
    } else if (f.kind === 'place') {
      const at = parseJSON<{ lon?: number; lat?: number }>(f.intent, {});
      if (typeof at.lon === 'number' && typeof at.lat === 'number' && seen([at.lon, at.lat])) return true;
    }
  }
  return false;
}

// ---- asked for
let now: InView | null = null, timer = 0, asked = 0, stop: (() => void) | null = null;
const listeners = new Set<() => void>();
/** How long the map must have been at rest (milliseconds). */
const REST = 160;
function work(): void {
  timer = 0;
  const w = store.world, pic = pictureNow(), t = momentInView();
  const key = w && pic ? `${w.serial}|${w.revision}|${store.branch}|${store.spaceId}|${t.day}:${t.ms}|${pic.width}x${pic.height}|${pic.key}` : '';
  if (key === (now?.key ?? '')) return;
  try { now = key ? lookAt(w!, store.spaceId, t, pic!, key) : null; } catch (e) { console.error(e); now = null; }
  for (const f of listeners) f();
}
const later = (): void => { window.clearTimeout(timer); timer = window.setTimeout(work, REST); };
/** What is in view (null while it is not known, or nothing is asked: `on`). */
export function useInView(on: boolean): InView | null {
  useEffect(() => {
    if (!on) return;
    if (!asked++) { const a = store.subscribe(later), b = hearGlobe(later); stop = () => { a(); b(); window.clearTimeout(timer); timer = 0; now = null; }; later(); }
    return () => { if (!--asked) { stop?.(); stop = null; } };
  }, [on]);
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => (on ? now : null));
}
