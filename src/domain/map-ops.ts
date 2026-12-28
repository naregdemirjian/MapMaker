// A whole map deleted or copied (D451). A map is more than its row: its parcels and borders, its layers and what is
// drawn on them, the changes of history made on it, a flat map's things and ground, its shots. Deleting takes all of
// that and nothing else (countries, cities, events and the other maps stay; maps linked to it stand alone again);
// copying makes all of it again under new numbers, so that the two maps go their own ways from then on. One undo step
// each.
import { World, Tx, newId } from '../world-model/world.ts';
import type { MapSpaceRow, EffectRow } from '../world-model/schema.ts';
import type { VertexRow, SegmentRow, FaceRow } from '../geo-kernel/arrangement.ts';
import { worldSettings } from '../world-model/world-settings.ts';
import { hashFaces } from '../temporal-engine/engine.ts';
import { run, type CommandResult } from './commands.ts';

/** The year part of a ground of years' space (`#ground@1850`). */
const yearPart = (space: string): string => space.slice(space.lastIndexOf('#ground@'));
/** (D8036) What a map remembers of its fills (D407) and its towns: rows of the same table, under the map's name and a word. */
const remembered = (space: string, map: string): boolean => space === `${map}#fill` || space === `${map}#town`;
const parse = <T>(text: string, or: T): T => { try { return (JSON.parse(text) as T) ?? or; } catch { return or; } };

/** What a map holds besides itself, counted (for saying what goes with it). */
export function mapHoldings(world: World, spaceId: string): { layers: number; changes: number; things: number; shots: number; linked: number } {
  const layers = new Set(world.all('layer').filter((l) => l.space_id === spaceId).map((l) => l.id));
  return {
    layers: layers.size,
    changes: world.all('effect').filter((e) => e.space_id === spaceId || (e.layer_id !== null && layers.has(e.layer_id))).length,
    things: world.all('feature').filter((f) => layers.has(f.layer_id)).length + world.all('flat_thing').filter((t) => t.space_id === spaceId).length,
    shots: world.all('sequence').filter((q) => parse<{ spaceId?: string }>(q.settings, {}).spaceId === spaceId).length,
    linked: world.all('map_space').filter((m) => m.parent_space_id === spaceId).length,
  };
}

/**
 * Delete a map with all that is on it: its changes of history, what is drawn on its layers, its layers, a flat map's
 * things and ground, its shots, its parcels, and the body that carried its name. Maps linked to it lose that link and
 * stand alone. Countries, cities, people and events stay (an event keeps its changes on other maps).
 */
export function deleteMap(world: World, spaceId: string): CommandResult<true> {
  const sp = world.get('map_space', spaceId);
  if (!sp) throw new Error('That map no longer exists.');
  return run(world, `Delete the map "${sp.name}"`, (tx) => {
    const w = tx.world;
    const layers = new Set(w.all('layer').filter((l) => l.space_id === spaceId).map((l) => l.id));
    for (const m of w.all('map_space')) {
      if (m.parent_space_id !== spaceId) continue;
      const settings = { ...worldSettings(m) };
      delete settings.link;
      tx.update('map_space', { ...m, parent_space_id: null, settings: JSON.stringify(settings) });
    }
    for (const e of w.all('effect')) if (e.space_id === spaceId || (e.layer_id !== null && layers.has(e.layer_id))) tx.remove('effect', e.id);
    for (const f of w.all('feature')) if (layers.has(f.layer_id)) tx.remove('feature', f.id);
    for (const id of layers) tx.remove('layer', id);
    for (const t of w.all('flat_thing')) if (t.space_id === spaceId) tx.remove('flat_thing', t.id);
    // (D646) Its ground of years (D426) and the things kept by the square kilometre (D391) go too.
    for (const t of w.all('flat_tile')) if (t.space_id === spaceId || t.space_id.startsWith(`${spaceId}#ground@`) || remembered(t.space_id, spaceId)) tx.remove('flat_tile', t.id);
    for (const t of w.all('flat_chunk')) if (t.space_id === spaceId || remembered(t.space_id, spaceId)) tx.remove('flat_chunk', t.id);
    for (const q of w.all('sequence')) if (parse<{ spaceId?: string }>(q.settings, {}).spaceId === spaceId) tx.remove('sequence', q.id);
    // Its parcels: borders first, then parcels, then points (brought back in the opposite order by undo). Recorded,
    // not taken one by one: the parcel map goes whole with the map's row.
    const rows = w.arrangement(spaceId).rows();
    tx.recordKernel([
      ...rows.segments.map((r) => ({ table: 'segment' as const, before: { ...r }, after: null })),
      ...rows.faces.slice().sort((a, b) => b.id - a.id).map((r) => ({ table: 'face' as const, before: { ...r }, after: null })),
      ...rows.vertices.map((r) => ({ table: 'vertex' as const, before: { ...r }, after: null })),
    ]);
    const now = w.get('map_space', spaceId)!;
    tx.remove('map_space', spaceId);
    // The body that stood for the map, where nothing else speaks of it.
    const body = now.body_id ? w.get('entity', now.body_id) : undefined;
    if (body && body.type_id === 'body' && !w.all('map_space').some((m) => m.body_id === body.id) && !w.all('relation').some((r) => r.a === body.id || r.b === body.id) && !w.all('feature').some((f) => f.entity_id === body.id)) tx.remove('entity', body.id);
    return true as const;
  });
}

/** A name for a copy that no map has yet: "Earth copy", "Earth copy 2". */
export function copyName(world: World, name: string): string {
  const taken = new Set(world.all('map_space').map((m) => m.name));
  const base = `${name.replace(/ copy( \d+)?$/, '')} copy`;
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base} ${n}`)) return `${base} ${n}`;
}

/**
 * Copy a map with all that is on it, under new numbers: the two go their own ways from then on. Its changes of
 * history are made again in the same events (an event that changed the map changes the copy alike); its link, if it
 * has one, is the copy's too (a thing may have several maps). Its shots are not copied (they film the first map).
 * Returns the new map.
 */
export function copyMap(world: World, spaceId: string, name?: string): CommandResult<string> {
  const sp = world.get('map_space', spaceId);
  if (!sp) throw new Error('That map no longer exists.');
  const to = (name ?? copyName(world, sp.name)).trim().slice(0, 120);
  if (!to) throw new Error('Give the copy a name.');
  return run(world, `Copy the map "${sp.name}" as "${to}"`, (tx) => {
    const w = tx.world, id = newId('space');
    // Its parcels under new numbers, in the order they were made (a parcel's parent before it).
    const rows = w.arrangement(spaceId).rows();
    const vertex = new Map<number, number>(), face = new Map<number, number>();
    for (const r of rows.vertices.slice().sort((a, b) => a.id - b.id)) vertex.set(r.id, w.ids.next('vertex'));
    for (const r of rows.faces.slice().sort((a, b) => a.id - b.id)) face.set(r.id, w.ids.next('face'));
    const f = (old: number): number => face.get(old) ?? old;
    const body = sp.body_id ? w.get('entity', sp.body_id) : undefined, bodyId = body ? newId('ent') : sp.body_id;
    if (body) tx.insert('entity', { ...body, id: bodyId!, name: body.name === sp.name ? to : body.name, created_seq: w.nextSeq('entity') });
    tx.insert('map_space', { ...sp, id, name: to, body_id: bodyId, root_face: f(sp.root_face), sort_order: w.all('map_space').reduce((m, x) => Math.max(m, x.sort_order), -1) + 1 });
    for (const r of rows.vertices) tx.insert('vertex', { ...r, id: vertex.get(r.id)!, space_id: id } satisfies VertexRow);
    for (const r of rows.faces.slice().sort((a, b) => a.id - b.id)) tx.insert('face', { ...r, id: f(r.id), space_id: id, parent_id: r.parent_id === null ? null : f(r.parent_id) } satisfies FaceRow);
    for (const r of rows.segments.slice().sort((a, b) => a.id - b.id)) tx.insert('segment', { ...r, id: w.ids.next('segment'), space_id: id, a: vertex.get(r.a)!, b: vertex.get(r.b)!, left_face: f(r.left_face), right_face: f(r.right_face) } satisfies SegmentRow);
    // Its layers and what is drawn on them.
    const layer = new Map<string, string>(), feature = new Map<string, string>();
    for (const l of w.all('layer').filter((x) => x.space_id === spaceId)) {
      layer.set(l.id, newId('layer'));
      tx.insert('layer', { ...l, id: layer.get(l.id)!, space_id: id });
    }
    for (const x of w.all('feature').filter((y) => layer.has(y.layer_id))) {
      feature.set(x.id, newId('feat'));
      tx.insert('feature', { ...x, id: feature.get(x.id)!, layer_id: layer.get(x.layer_id)!, created_seq: w.nextSeq('feature') });
    }
    // A flat map's things and ground.
    for (const t of w.all('flat_thing').filter((x) => x.space_id === spaceId)) tx.insert('flat_thing', { ...t, id: newId('thing'), space_id: id, created_seq: w.nextSeq('flat_thing') });
    for (const t of w.all('flat_tile').filter((x) => x.space_id === spaceId)) tx.insert('flat_tile', { ...t, id: `${id}:${t.i}:${t.j}`, space_id: id });
    // (D646) Its ground of years (D426), and the things kept by the square kilometre (D391): a city's houses, streets
    // and land were left behind before.
    for (const t of w.all('flat_tile').filter((x) => x.space_id.startsWith(`${spaceId}#ground@`))) { const sid = id + yearPart(t.space_id); tx.insert('flat_tile', { ...t, id: `${sid}:${t.i}:${t.j}`, space_id: sid }); }
    for (const t of w.all('flat_tile').filter((x) => remembered(x.space_id, spaceId))) tx.insert('flat_tile', { ...t, id: id + t.id.slice(spaceId.length), space_id: id + t.space_id.slice(spaceId.length) });
    for (const t of w.all('flat_chunk').filter((y) => y.space_id === spaceId)) tx.insert('flat_chunk', { ...t, id: `${id}:${t.i}:${t.j}`, space_id: id });
    for (const t of w.all('flat_chunk').filter((y) => remembered(y.space_id, spaceId))) tx.insert('flat_chunk', { ...t, id: id + t.id.slice(spaceId.length), space_id: id + t.space_id.slice(spaceId.length) });
    // Its changes of history, in the same events, after those the events have: the parcels, areas and changes they
    // speak of under their new numbers.
    const mine = w.all('effect').filter((e) => e.space_id === spaceId || (e.layer_id !== null && layer.has(e.layer_id)))
      .sort((a, b) => a.event_id.localeCompare(b.event_id) || a.ordinal - b.ordinal);
    const effect = new Map<string, string>(mine.map((e) => [e.id, newId('eff')]));
    const last = new Map<string, number>();
    for (const e of w.all('effect')) last.set(e.event_id, Math.max(last.get(e.event_id) ?? 0, e.ordinal));
    for (const e of mine) {
      const ordinal = (last.get(e.event_id) ?? 0) + 1;
      last.set(e.event_id, ordinal);
      const res = parse<{ set?: Array<[number[], string | null]> } & Record<string, unknown>>(e.resolution, {});
      if (Array.isArray(res.set)) res.set = res.set.map(([faces, value]) => [Array.isArray(faces) ? faces.map(f) : faces, value] as [number[], string | null]);
      const intent = parse<Record<string, unknown>>(e.intent, {});
      if (typeof intent.feature === 'string' && feature.has(intent.feature)) intent.feature = feature.get(intent.feature);
      if (typeof intent.of === 'string' && effect.has(intent.of)) intent.of = effect.get(intent.of);
      const basis = e.basis_hash && Array.isArray(res.set) && res.set[0] ? hashFaces(res.set[0][0]) : e.basis_hash;
      tx.insert('effect', {
        ...e, id: effect.get(e.id)!, ordinal, space_id: e.space_id === spaceId ? id : e.space_id, layer_id: e.layer_id !== null ? layer.get(e.layer_id) ?? e.layer_id : null,
        intent: e.intent ? JSON.stringify(intent) : e.intent, resolution: e.resolution ? JSON.stringify(res) : e.resolution, basis_hash: basis,
      } satisfies EffectRow);
    }
    return id;
  });
}

/** Whether a row is a map of the project (for the interface: a deleted map's id may linger a moment). */
export const mapThere = (world: World, id: string): MapSpaceRow | undefined => world.get('map_space', id);

/** (D530, mapstudio-4) What is on a layer of a map: its changes of history and what is drawn on it. */
export function layerHoldings(world: World, layerId: string): { changes: number; things: number } {
  return { changes: world.all('effect').filter((e) => e.layer_id === layerId).length, things: world.all('feature').filter((f) => f.layer_id === layerId).length };
}

/**
 * (D530, mapstudio-4) A layer of a globe, a planet or a map of space deleted with what is on it: its changes of history
 * and what is drawn on it. The map keeps at least one layer. One undo step.
 */
export function deleteWorldLayer(world: World, layerId: string): CommandResult<true> {
  const layer = world.get('layer', layerId);
  if (!layer) throw new Error('That layer no longer exists.');
  if (world.all('layer').filter((l) => l.space_id === layer.space_id).length < 2) throw new Error('A map keeps at least one layer.');
  return run(world, `Delete the layer "${layer.name}"`, (tx) => {
    const w = tx.world;
    for (const e of w.all('effect')) if (e.layer_id === layerId) tx.remove('effect', e.id);
    for (const f of w.all('feature')) if (f.layer_id === layerId) tx.remove('feature', f.id);
    tx.remove('layer', layerId);
    return true as const;
  });
}

/** (D530, mapstudio-4) A layer moved one place up or down in its map's list. One undo step. */
export function moveWorldLayer(world: World, layerId: string, by: -1 | 1): CommandResult<true> {
  const layer = world.get('layer', layerId);
  if (!layer) throw new Error('That layer no longer exists.');
  const list = world.all('layer').filter((l) => l.space_id === layer.space_id).sort((a, b) => a.sort_order - b.sort_order);
  const i = list.findIndex((l) => l.id === layerId), j = i + by;
  if (j < 0 || j >= list.length) throw new Error(by < 0 ? 'The layer is the first already.' : 'The layer is the last already.');
  [list[i], list[j]] = [list[j], list[i]];
  return run(world, `Move the layer "${layer.name}" ${by < 0 ? 'up' : 'down'}`, (tx) => {
    list.forEach((l, k) => { if (l.sort_order !== k) tx.patch('layer', l.id, { sort_order: k }); });
    return true as const;
  });
}

/** (D530, mapstudio-41) The project's maps put in an order of the user's own (the map chooser and the first opened follow it). */
export function orderMaps(world: World, ids: string[]): CommandResult<true> {
  const all = world.all('map_space');
  const order = [...ids.filter((id) => all.some((m) => m.id === id)), ...all.filter((m) => !ids.includes(m.id)).sort((a, b) => a.sort_order - b.sort_order).map((m) => m.id)];
  return run(world, 'Put the maps in a new order', (tx) => {
    order.forEach((id, k) => { const m = tx.world.get('map_space', id)!; if (m.sort_order !== k) tx.update('map_space', { ...m, sort_order: k }); });
    return true as const;
  });
}

/** (D530, mapstudio-48) Layers shown or hidden at once (one step of undo): a layer alone, or the others back. */
export function showLayers(world: World, shown: Record<string, boolean>, label = 'Show or hide layers'): CommandResult<true> {
  return run(world, label, (tx) => {
    for (const [id, on] of Object.entries(shown)) { const l = tx.world.get('layer', id); if (l && !!l.visible !== on) tx.patch('layer', id, { visible: on ? 1 : 0 }); }
    return true as const;
  });
}
