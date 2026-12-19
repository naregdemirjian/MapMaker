// (D575, timeline-34; D580, feedback-19, -22) Land outlined on the map for a moment of attention: the places an event
// changes (the Timeline's small map), the land a History Health problem is about while its row is pointed at, the
// land a stroke left alone because it is locked. One piece: the outer edge of a set of the map's pieces of land, worked
// out once per set (edges shared by two pieces of the set are inside it and left out), drawn as a line on the map.
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import { lonLatToScreen, type View } from '../render-engine/camera.ts';

type Seg = [number, number, number, number];
const cache = new Map<string, Seg[]>();

/** The outer edge of a set of pieces of land (faces) of a map, as segments in longitude and latitude. */
export function outlineOf(world: World, spaceId: string, faces: Iterable<number>): Seg[] {
  const list = [...new Set(faces)].sort((a, b) => a - b);
  if (!list.length) return [];
  const key = `${spaceId}|${world.serial}|${list.length}|${list.slice(0, 50).join(',')}|${list[list.length - 1]}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const arr = world.arrangement(spaceId);
  const count = new Map<string, { n: number; s: Seg }>();
  const k = (x: number) => Math.round(x * 1e5);
  for (const f of list.slice(0, 20000)) {
    let rings: Array<Array<[number, number]>> = [];
    try { rings = arr.faceRingsLonLat(f); } catch { continue; }
    for (const ring of rings) for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      const ka = `${k(a[0])},${k(a[1])}`, kb = `${k(b[0])},${k(b[1])}`, id = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const c = count.get(id);
      if (c) c.n++; else count.set(id, { n: 1, s: [a[0], a[1], b[0], b[1]] });
    }
  }
  const out: Seg[] = [];
  for (const c of count.values()) if (c.n === 1) out.push(c.s);
  if (cache.size > 40) cache.clear();
  cache.set(key, out);
  return out;
}

/** The pieces of land an event's changes give or take on a map (its territory changes). */
export function eventFaces(world: World, engine: Engine, eventIds: string[], spaceId: string): number[] {
  const want = new Set(eventIds), out: number[] = [];
  for (const f of world.all('effect')) {
    if (!want.has(f.event_id) || (f.space_id && f.space_id !== spaceId) || (f.kind !== 'assign' && f.kind !== 'annex')) continue;
    try { for (const a of engine.assignmentsOf(f.id)) out.push(a.face); } catch { /* not worked out */ }
  }
  return out;
}

/** The pieces of land of some changes (by their ids). */
export function changeFaces(world: World, engine: Engine, effectIds: string[]): number[] {
  const out: number[] = [];
  for (const id of effectIds) {
    const f = world.get('effect', id);
    if (!f || (f.kind !== 'assign' && f.kind !== 'annex')) continue;
    try { for (const a of engine.assignmentsOf(f.id)) out.push(a.face); } catch { /* not worked out */ }
  }
  return out;
}

/** An outline drawn on the map: a dark under-line and a coloured line over it (dashed for `dashed`). */
export function drawOutline(ctx: CanvasRenderingContext2D, v: View, segs: Seg[], colour: string, dashed = false): void {
  if (!segs.length) return;
  ctx.save();
  const path = new Path2D();
  for (const s of segs) {
    const a = lonLatToScreen(v, s[0], s[1]), b = lonLatToScreen(v, s[2], s[3]);
    if (!a || !b || Math.abs(a[0] - b[0]) > v.width / 2) continue;
    path.moveTo(a[0], a[1]); path.lineTo(b[0], b[1]);
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)'; ctx.lineWidth = 3.5; ctx.stroke(path);
  ctx.strokeStyle = colour; ctx.lineWidth = 1.6; if (dashed) ctx.setLineDash([5, 3]); ctx.stroke(path);
  ctx.restore();
}
