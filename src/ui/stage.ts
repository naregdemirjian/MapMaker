// The Looks studio's stage (S7, D249): the thing designed drawn alone, the other countries muted (their colours, looks,
// fills and names left out, through the shot-looks view of the world, D239), or on the map as it is; and framed far,
// middle or near. Pure, but for the world it reads.
import type { World } from '../world-model/world.ts';
import { disasterThings } from '../domain/disaster-things.ts';
import { shotWorld, type RestyleRow } from '../presentation/shot-looks.ts';
import * as cmd from '../domain/commands.ts';
import { groupStyle } from '../domain/group-looks.ts';
import { groupsOver, heldWithin } from '../domain/groups.ts';

/** The colour the things not designed are drawn in, alone: (D533, looks-94) pale, and see-through. */
export const MUTED = '#a3acb5';
/** How strongly the countries not designed are filled, alone. */
export const MUTED_FILL = 0.3;

const political = (t: string) => t === 'polity' || t === 'faction';

/**
 * The world as the stage draws it alone: every country but those kept pale and faint (its colour, look, fill and name
 * left out), every group none of them is in plain; (looks-147) the other people, cities and areas, lines and points
 * pale too. The kept ones as they are.
 */
export function aloneWorld(world: World, keep: ReadonlySet<string>): World {
  const entity: Record<string, RestyleRow> = {}, entity_group: Record<string, RestyleRow> = {}, feature: Record<string, RestyleRow> = {};
  const keptGroups = new Set<string>();
  for (const e of world.all('entity')) if (keep.has(e.id) && e.group_id && !keptGroups.has(e.group_id)) for (const g of groupsOver(world, e.group_id)) keptGroups.add(g.id);
  for (const e of world.all('entity')) {
    if (keep.has(e.id)) continue;
    const st = cmd.entityStyle(e);
    if (!political(e.type_id)) { entity[e.id] = { color: MUTED }; continue; }
    const { look: _look, fill: _fill, drawings: _drawings, ...rest } = st;
    entity[e.id] = { color: MUTED, style: JSON.stringify({ ...rest, look: { elevation: 0, opacity: MUTED_FILL, effects: [] }, label: { ...(st.label ?? {}), hidden: true } }) };
  }
  for (const g of world.all('entity_group')) {
    if (keptGroups.has(g.id) || keep.has(g.id)) continue;
    const gs = groupStyle(g);
    if (gs.colorMembers || gs.look || gs.fill || gs.label) entity_group[g.id] = { color: MUTED, style: '{}' };
  }
  for (const f of world.all('feature')) {
    if (keep.has(f.id)) continue;
    let st: Record<string, unknown> = {};
    try { st = JSON.parse(f.style || '{}'); } catch { /* a style that cannot be read: its colour alone */ }
    feature[f.id] = { style: JSON.stringify({ ...st, color: MUTED }) };
  }
  return shotWorld(world, { entity, entity_group, feature });
}

/** (D7010) Whether a strike or a condition (what lies on a layer of fields) is among some things. */
export function holdsField(world: World, ids: ReadonlySet<string>): boolean {
  const layers = new Set(world.rows('layer').filter((l) => l.kind === 'field').map((l) => l.id));
  for (const id of layers.size ? ids : []) if (layers.has(world.get('feature', id)?.layer_id ?? '')) return true;
  return false;
}

/**
 * Those a thing designed keeps on the stage (D533, looks-29): a country or a city or a person itself, a group's
 * members, a layer's countries (and areas, lines or points), an area, a line or a point itself, the countries and
 * places an event changes. Nothing chosen: null.
 */
export function keptBy(world: World, sel: { kind: string; id?: string | number } | null, engine?: { assignmentsOf(id: string): Array<{ value: string | null }> } | null, multi?: { kind: string; ids: string[] } | null, also?: { kind: string; ids: string[] } | null): Set<string> | null {
  if (!sel || typeof sel.id !== 'string') return null;
  // (D7009) And those of the other table with them.
  if (also) return new Set([...(keptBy(world, sel, engine, multi) ?? []), ...also.ids]);
  const id = sel.id;
  // (D7005) Several chosen together: each of them.
  if (multi && multi.kind === sel.kind && multi.ids.length > 1) {
    const out = new Set<string>();
    for (const x of multi.ids) for (const k of keptBy(world, { kind: sel.kind, id: x }, engine) ?? []) out.add(k);
    return out.size ? out : null;
  }
  if (sel.kind === 'entity') return world.get('entity', id) ? new Set([id]) : null;
  if (sel.kind === 'group') {
    // (D7009: everything in it, in the groups in it too.)
    const h = heldWithin(world, id), strikes = h.strikes.length ? disasterThings(world) : null;
    const ids = [...h.entities, ...h.features, ...h.strikes.flatMap((x) => strikes?.get(x)?.parts.map((q) => q.featureId) ?? [])];
    return ids.length ? new Set([id, ...ids]) : null;
  }
  if (sel.kind === 'layer') {
    const l = world.get('layer', id);
    if (!l) return null;
    if (l.kind === 'partition') return new Set(world.all('entity').filter((e) => political(e.type_id)).map((e) => e.id));
    return new Set(world.all('feature').filter((f) => f.layer_id === id).map((f) => f.id));
  }
  if (sel.kind === 'feature') return world.get('feature', id) ? new Set([id]) : null;
  if (sel.kind === 'event') {
    const out = new Set<string>();
    const ents = world.all('entity');
    for (const f of world.all('effect')) {
      if (f.event_id !== id) continue;
      for (const a of engine?.assignmentsOf(f.id) ?? []) if (a.value) out.add(a.value);
      for (const e of ents) if (f.intent.includes(`"${e.id}"`)) out.add(e.id);
      const m = /"feature"\s*:\s*"([^"]+)"/.exec(f.intent);
      if (m) out.add(m[1]);
    }
    return out.size ? out : null;
  }
  return null;
}

/** Whether a layer is one of borders that is shown. */
export function isDrawnWith(world: World, layerId: string): boolean { const l = world.get('layer', layerId); return !!l && l.kind === 'partition' && !!l.visible; }

export type Framing = 'far' | 'middle' | 'near';
/** How much of the view the thing takes, far and middle (near: closer than the whole of it, on its middle). */
export const FILL: Record<Framing, number> = { far: 0.3, middle: 0.75, near: 2.2 };

/** Longitude and latitude of a thing's outline as a box: west, south, east, north (west > east: across 180°). */
export function boxOf(polys: Array<Array<Array<[number, number] | number[]>>>): [number, number, number, number] | null {
  const pts: Array<[number, number]> = [];
  for (const p of polys) for (const ring of p) for (const q of ring) pts.push([q[0], q[1]]);
  if (!pts.length) return null;
  let s = Infinity, n = -Infinity;
  for (const [, lat] of pts) { s = Math.min(s, lat); n = Math.max(n, lat); }
  // The narrowest span of longitudes holding every point: the largest gap between them left out.
  const lons = [...new Set(pts.map(([lon]) => lon))].sort((a, b) => a - b);
  let gap = lons[0] + 360 - lons[lons.length - 1], west = lons[0], east = lons[lons.length - 1];
  for (let i = 1; i < lons.length; i++) {
    const g = lons[i] - lons[i - 1];
    if (g > gap) { gap = g; west = lons[i]; east = lons[i - 1]; }
  }
  return [west, s, east, n];
}

/** The middle of a box (its longitude across 180° when it lies across it). */
export function middleOf(box: [number, number, number, number]): [number, number] {
  const [w, s, e, n] = box;
  const width = e >= w ? e - w : e + 360 - w;
  let lon = w + width / 2;
  if (lon > 180) lon -= 360;
  return [lon, (s + n) / 2];
}
