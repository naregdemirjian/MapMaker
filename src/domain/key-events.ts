// The key events of the story (D659, D685): those the user marks with a star. On the timeline they keep their names
// longest. Kept with the project, one row of the `meta` table for each ("key:event:<id>").
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';

const KEY = 'key:event:';
const kept = new WeakMap<World, { rev: number; ids: ReadonlySet<string> }>();
/** The key events (the same set while none is marked or let go). */
export function keyEvents(w: World): ReadonlySet<string> {
  const rev = w.tableRevision('meta'), was = kept.get(w);
  if (was?.rev === rev) return was.ids;
  const ids = new Set(w.rows('meta').filter((m) => m.key.startsWith(KEY)).map((m) => m.key.slice(KEY.length)));
  const same = was && was.ids.size === ids.size && [...ids].every((id) => was.ids.has(id));
  kept.set(w, { rev, ids: same ? was.ids : ids });
  return same ? was.ids : ids;
}

/** Events marked as key events, or no longer. */
export function setKeyEvents(world: World, ids: readonly string[], on: boolean): CommandResult<void> {
  const rows = ids.map((id) => world.get('event', id)).filter((e) => !!e), marked = keyEvents(world);
  if (!rows.length) throw new Error('That event no longer exists.');
  const what = rows.length === 1 ? `“${rows[0].name}”` : `${rows.length} events`;
  return run(world, on ? `${what}: key ${rows.length === 1 ? 'event' : 'events'}` : `${what}: no longer key`, (tx) => {
    for (const e of rows) if (marked.has(e.id) !== on) { if (on) tx.insert('meta', { key: KEY + e.id, value: '1' }); else tx.remove('meta', KEY + e.id); }
  });
}
