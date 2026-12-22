// Saved views (D656, D682): a place on a map, a date, the room and the layers one looked at it with, kept in the project under a
// name. Going back to one (ui/saved-views.ts) moves the user, not the world.
import { fromJSONValue, toJSONValue, type Instant } from '../core-time/index.ts';
import type { Camera } from '../render-engine/camera.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { MAIN_BRANCH } from '../world-model/schema.ts';
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';

export interface SavedView {
  id: string;
  name: string;
  /** When it was saved (milliseconds since 1970). */
  made: number;
  space: string;
  t: Instant;
  branch: string;
  camera: Camera;
  /** The map's size in the window then: what was in view is in view again, whatever the window's shape. */
  size: [number, number];
  /** The room it was seen in. */
  page: string;
  /** On a star map: which of its rooms. */
  star?: string;
  /** How the map was seen (the View button's choice), and the globe's own camera. */
  seen?: string;
  globe?: unknown;
  /** The map's layers, shown or not. */
  layers?: Record<string, boolean>;
  chapter?: string;
  /** The years its timeline showed. */
  years?: [number, number];
  /** What was chosen, as the interface keeps it. */
  chosen?: unknown;
  /** In Presentation: the shot open, and its frame. */
  shot?: string;
  frame?: number;
}

const KEY = 'view:';
const nums = (x: unknown, n: number): x is number[] => Array.isArray(x) && x.length === n && x.every((v) => typeof v === 'number' && Number.isFinite(v));

/** A view as it was kept, without what makes no sense. */
function read(id: string, text: string): SavedView | null {
  const x = parseJSON<Record<string, unknown> | null>(text, null), c = x?.camera as Camera | undefined;
  if (!x || typeof x.name !== 'string' || typeof x.space !== 'string' || !x.t || !c || !nums([c.lon, c.lat, c.zoom, c.rotation], 4) || typeof c.projection !== 'string') return null;
  const said = (k: string) => (typeof x[k] === 'string' && x[k] ? x[k] as string : undefined);
  try {
    return {
      id, name: x.name, made: typeof x.made === 'number' ? x.made : 0, space: x.space, t: fromJSONValue(x.t as Parameters<typeof fromJSONValue>[0]), branch: said('branch') ?? MAIN_BRANCH,
      camera: c, size: nums(x.size, 2) && x.size.every((v) => v > 0) ? x.size as [number, number] : [1260, 810], page: said('page') ?? 'history',
      ...(said('star') ? { star: said('star') } : {}), ...(said('seen') ? { seen: said('seen') } : {}), ...(x.globe ? { globe: x.globe } : {}), ...(x.layers && typeof x.layers === 'object' ? { layers: x.layers as Record<string, boolean> } : {}),
      ...(said('chapter') ? { chapter: said('chapter') } : {}), ...(nums(x.years, 2) && x.years[1] > x.years[0] ? { years: x.years as [number, number] } : {}), ...(x.chosen ? { chosen: x.chosen } : {}),
      ...(said('shot') ? { shot: said('shot') } : {}), ...(typeof x.frame === 'number' ? { frame: x.frame } : {}),
    };
  } catch { return null; }
}

const kept = new WeakMap<World, { rev: string; all: SavedView[] }>();
/** The project's saved views whose map is there, the last saved first. */
export function savedViews(w: World): readonly SavedView[] {
  const rev = `${w.tableRevision('meta')}|${w.tableRevision('map_space')}`, had = kept.get(w);
  if (had?.rev === rev) return had.all;
  const all: SavedView[] = [];
  for (const r of w.rows('meta')) if (r.key.startsWith(KEY)) { const v = read(r.key.slice(KEY.length), r.value); if (v && w.get('map_space', v.space)) all.push(v); }
  all.sort((a, b) => b.made - a.made || a.name.localeCompare(b.name));
  kept.set(w, { rev, all });
  return all;
}
export const savedView = (w: World, id: string): SavedView | null => savedViews(w).find((v) => v.id === id) ?? null;

/** A view kept, or one there already kept anew (another name, or as it is seen now). */
export function keepView(world: World, v: SavedView, label?: string): CommandResult<string> {
  const name = v.name.trim(), had = savedView(world, v.id), { id, t, ...rest } = v;
  if (!name) throw new Error('A view needs a name.');
  const row = { key: KEY + id, value: JSON.stringify({ ...rest, name, t: toJSONValue(t) }) };
  return run(world, label ?? (had ? (had.name !== name ? `Rename the view “${had.name}” to “${name}”` : `Save the view “${name}” anew`) : `Save the view “${name}”`), (tx) => { if (had) tx.update('meta', row); else tx.insert('meta', row); return id; });
}
export function removeView(world: World, id: string): CommandResult<void> {
  const had = savedView(world, id);
  if (!had) throw new Error('That view is no longer there.');
  return run(world, `Delete the view “${had.name}”`, (tx) => { tx.remove('meta', KEY + id); });
}
