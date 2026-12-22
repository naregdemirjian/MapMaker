// Where events change the map (D518): the land, areas, lines and places their changes touch, as a box of longitude
// and latitude, and a camera that frames it. The Timeline's small map follows the chosen event with it, and "Draw in
// History ↗" and "Make a shot ↗" frame what an event changes when it is out of view.
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import { keptOnMap, type Camera, makeView, viewBounds } from '../render-engine/camera.ts';

export interface PlaceBox { west: number; south: number; east: number; north: number }

/** The points an event's changes touch on a map (at most a few thousand: faces are sampled). */
function eventPoints(world: World, engine: Engine, ids: string[], spaceId: string): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const want = new Set(ids);
  let arr: ReturnType<World['arrangement']> | null = null;
  const effects = world.all('effect').filter((f) => want.has(f.event_id) && (!f.space_id || f.space_id === spaceId));
  // (About 3,000 faces in all, however many changes: a long story is framed as quickly as one event.)
  const each = Math.max(4, Math.floor(3000 / Math.max(1, effects.length)));
  for (const f of effects) {
    try {
      if (f.kind === 'assign' || f.kind === 'annex') {
        arr ??= world.arrangement(spaceId);
        const list = engine.assignmentsOf(f.id);
        const step = Math.max(1, Math.ceil(list.length / each));
        for (let i = 0; i < list.length; i += step) for (const ring of arr.faceRingsLonLat(list[i].face)) for (let k = 0; k < ring.length; k += Math.max(1, Math.floor(ring.length / 12))) pts.push(ring[k]);
      } else if (f.kind === 'shape') {
        const intent = JSON.parse(f.intent) as { feature?: string };
        if (!intent.feature) continue;
        for (const st of engine.featureHistory(intent.feature)) {
          if (st.effectId !== f.id || !st.parts) continue;
          for (const p of st.parts) for (let i = 0; i + 1 < p.length; i += Math.max(2, 2 * Math.floor(p.length / 40))) pts.push([p[i], p[i + 1]]);
        }
      } else if (f.kind === 'place') {
        const intent = JSON.parse(f.intent) as { lon?: number; lat?: number };
        if (typeof intent.lon === 'number' && typeof intent.lat === 'number') pts.push([intent.lon, intent.lat]);
      }
    } catch { /* a change that cannot be read adds no place */ }
    if (pts.length > 20000) break;
  }
  return pts;
}

/** The box round some longitudes and latitudes, the narrower way round the globe. */
export function boxOf(pts: Array<[number, number]>): PlaceBox | null {
  if (!pts.length) return null;
  let s = 90, n = -90, w1 = 180, e1 = -180, w2 = 360, e2 = 0;
  for (const [lon, lat] of pts) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    s = Math.min(s, lat); n = Math.max(n, lat);
    w1 = Math.min(w1, lon); e1 = Math.max(e1, lon);
    const l2 = lon < 0 ? lon + 360 : lon;
    w2 = Math.min(w2, l2); e2 = Math.max(e2, l2);
  }
  if (s > n) return null;
  // (Across the date line, the other way round is narrower: east past 180.)
  return e2 - w2 < e1 - w1 - 1 ? { west: w2, south: s, east: e2, north: n } : { west: w1, south: s, east: e1, north: n };
}

/** Where some events change a map (null: nowhere there). */
export function eventsBox(world: World, engine: Engine, ids: string[], spaceId: string): PlaceBox | null {
  return boxOf(eventPoints(world, engine, ids, spaceId));
}

/** A camera that frames a box on a round map, with some room round it (flat, star and space maps: null). */
export function cameraOn(cam: Camera, box: PlaceBox, width: number, height: number, room = 0.7): Camera | null {
  if (cam.projection === 'flat' || cam.projection === 'starPlane' || cam.target) return null;
  const lon = (((box.west + box.east) / 2 + 540) % 360) - 180, lat = (box.south + box.north) / 2;
  // (At least some 12 degrees across: an event at one place is shown with its land round it.)
  const dLon = Math.max(12, box.east - box.west), dLat = Math.max(8, box.north - box.south);
  if (cam.projection === 'globe') return { ...cam, lon, lat, zoom: Math.max(0, Math.min(4, Math.log2(70 / Math.max(dLon, dLat)))) };
  // (At zoom 0 the whole world is 96 % of the width; a degree of latitude is about one of longitude.)
  const k = Math.min((room * 360) / (0.96 * dLon), (room * height * 360) / (0.96 * width * dLat));
  return keptOnMap({ ...cam, lon, lat, zoom: Math.max(-0.5, Math.min(8, Math.log2(k))), meridian: undefined }, width, height);
}

/** Whether a box lies in a camera's view as it is. */
export function boxInView(cam: Camera, box: PlaceBox, width: number, height: number): boolean {
  try {
    const b = viewBounds(makeView(cam, width, height));
    if (!b) return false;
    // (The view's longitudes run on from its west edge, perhaps past 180: each of the box's taken the same way round.)
    const inLon = (x: number) => { const y = b.west + ((((x - b.west) % 360) + 360) % 360); return y <= b.east; };
    return box.south >= b.south && box.north <= b.north && inLon(box.west) && inLon(box.east);
  } catch { return true; }
}

/**
 * (D537, history-22, history-47) Where land is held on a map at a date: by the countries given, or (none given) by
 * any country. About 3,000 faces are sampled, however many there are.
 */
export function landBox(world: World, engine: Engine, spaceId: string, layerId: string, t: Parameters<Engine['partitionState']>[2], ids?: Set<string>): PlaceBox | null {
  const faces: number[] = [];
  for (const [f, st] of engine.partitionState(spaceId, layerId, t)) {
    if (!st.value || (ids && !ids.has(st.value))) continue;
    if (!ids) { const ty = world.get('entity', st.value)?.type_id; if (ty !== 'polity' && ty !== 'faction') continue; }
    faces.push(f);
  }
  return facesBox(world, spaceId, faces);
}
/** Where some parcels lie (some 3,000 of them looked at). */
export function facesBox(world: World, spaceId: string, faces: readonly number[]): PlaceBox | null {
  if (!faces.length) return null;
  const arr = world.arrangement(spaceId), pts: Array<[number, number]> = [];
  const step = Math.max(1, Math.ceil(faces.length / 3000));
  for (let i = 0; i < faces.length; i += step) for (const ring of arr.faceRingsLonLat(faces[i])) for (let k = 0; k < ring.length; k += Math.max(1, Math.floor(ring.length / 8))) pts.push(ring[k]);
  return boxOf(pts);
}
