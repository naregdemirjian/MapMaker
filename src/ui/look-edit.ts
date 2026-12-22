// The one way a change of looks is made from the Looks panel (D7001). Today it goes to what is chosen, or to the shot
// alone ("This shot only"); a change carried on to many things is to be added here (step 4 of the plan).
import { store } from './store.ts';
import { restyleDiffs, restyleOf, tracksOf, type Restyle } from '../presentation/shot-looks.ts';
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import type { CommandResult } from '../domain/commands.ts';

export type LookChange<T = unknown> = (w: World, e: Engine) => CommandResult<T>;

/** A change of the looks of what is chosen: one undo step. */
export const editLook = <T>(fn: LookChange<T>): T | undefined => store.executeLooks(fn);

/** A change of a look of the whole map or project (all names, all cities, an event's changes): never a shot's own. */
export const editAll = <T>(fn: LookChange<T>): T | undefined => store.execute(fn);

/**
 * What a change would leave of the looks of the things it touches, for showing it before it is made: the change is
 * made on a copy of the rows that have looks, never on the project's own. Null where it would change nothing.
 */
export function wouldBe(fn: LookChange): Restyle | null {
  const w = store.world, e = store.engine;
  if (!w || !e) return null;
  try {
    const at = w.lookCopy(), sh = store.looksShot();
    if (sh) at.applyDiffs(restyleDiffs(w, restyleOf(sh.settings.restyle), tracksOf(sh.settings.keys), store.shotFrame).apply);
    const over: Restyle = {};
    let any = false;
    for (const d of fn(at, e).diffs) {
      if (!d.after || (d.table !== 'entity' && d.table !== 'entity_group' && d.table !== 'layer' && d.table !== 'feature')) continue;
      const row = d.after as unknown as { id: string; color?: string; style?: string };
      (over[d.table] ??= {})[row.id] = { ...(row.color !== undefined && (d.table === 'entity' || d.table === 'entity_group') ? { color: row.color } : {}), ...(row.style !== undefined ? { style: row.style } : {}) };
      any = true;
    }
    return any ? over : null;
  } catch { return null; }
}
