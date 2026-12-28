// What is not built yet of the map's great cities (D8042), for the look from afar: each quarter that waits, as a tint
// by how built up its part's way of building will be, so that a city is whole from the moment Build is pressed.
import type { World } from '../world-model/world.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import { quartersRow, townsOf, wishOf, type Town } from './flat-town-plan.ts';
import { wayById, type Way } from './flat-town-ways.ts';
import { keptDone, keptFrame } from './flat-town-line.ts';

/** How much of its ground a way of building covers from afar, 0 to 1 (read from cities of the app's own ways). */
const COVER: Record<string, number> = { towers: 0.6, courts: 0.46, rows: 0.36, lots: 0.17, closes: 0.14, lanes: 0.44, slabs: 0.2, old: 0.52, walled: 0.55 };
export interface Unbuilt { cover: number; /** (D8089) Its part's way of building. */ way: Way | null; rings: number[][] }
interface Kept { frame: FlatChunkRow; done: FlatChunkRow | undefined; plan: Town; kinds: number; is: Unbuilt[] }
const kept = new Map<string, Kept>();
/** The quarters of the map's cities that are not built yet, by how built up they will be. */
export function unbuiltOf(world: World, spaceId: string): Unbuilt[] {
  const out: Unbuilt[] = [], kinds = world.tableRevision('flat_kind');
  for (const t of townsOf(world, spaceId)) {
    const id = quartersRow(spaceId, t.id, 'frame'), frame = world.get('flat_chunk', id), done = world.get('flat_chunk', quartersRow(spaceId, t.id, 'done'));
    if (!frame) { kept.delete(id); continue; }
    let k = kept.get(id);
    if (!k || k.frame !== frame || k.done !== done || k.plan !== t || k.kinds !== kinds) {
      const by = new Map<string, Unbuilt>(), has = keptDone(world, spaceId, t.id).done;
      for (const q of keptFrame(world, spaceId, t.id)?.quarters ?? []) {
        if (has[q.id]) continue;
        const w = wishOf(t, q.part), base = COVER[wayById(world, w.way) ? w.way : t.rest.way] ?? 0.35, cover = Math.round(100 * Math.max(0.08, Math.min(0.7, base * (1 + 0.5 * ((w.dials.dense - 50) / 50))))) / 100;
        const way = wayById(world, w.way) ?? wayById(world, t.rest.way), l = by.get(`${way?.id} ${cover}`);
        if (l) l.rings.push(q.ring); else by.set(`${way?.id} ${cover}`, { cover, way, rings: [q.ring] });
      }
      kept.set(id, (k = { frame, done, plan: t, kinds, is: [...by.values()] }));
    }
    out.push(...k.is);
  }
  return out;
}
