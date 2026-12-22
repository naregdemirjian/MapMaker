// The one way a change of looks is made from the Looks panel (D7001): it goes to what is chosen, all of it (D7005: made on
// the first and carried on to the others, look-carry.ts), or to the shot alone ("This shot only").
import { store } from './store.ts';
import { restyleDiffs, restyleOf, tracksOf, type PathStep, type Restyle } from '../presentation/shot-looks.ts';
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import type { CommandResult } from '../domain/commands.ts';
import { carried, madeAlike, type Many } from './look-carry.ts';

export type LookChange<T = unknown> = (w: World, e: Engine) => CommandResult<T>;

/** The things chosen together whose looks a change goes to (null: one alone, or things without looks). The one shown is first. */
export function manyChosen(w: World | null = store.world): Many | null {
  const m = store.multi, sel = store.selection;
  if (!w || !m || m.ids.length < 2 || (m.kind !== 'entity' && m.kind !== 'feature') || sel?.kind !== m.kind) return null;
  const table = m.kind, ids = [sel.id, ...m.ids.filter((id) => id !== sel.id)].filter((id) => w.get(table, id));
  return ids.length > 1 && ids[0] === sel.id ? { table, ids, layerId: store.layerId } : null;
}

/** The setting being changed, for the undo step's name: said by the line of the panel that is pressed (LookFields.tsx). */
export const setting: { name: string | null } = { name: null };

const all = <T>(fn: LookChange<T>, whole?: string): LookChange<T> => {
  const m = manyChosen();
  return m ? (w, e) => carried(w, e, fn, m, { whole: whole !== undefined, name: whole ?? setting.name }) : fn;
};

/** A change of the looks of what is chosen: one undo step. */
export const editLook = <T>(fn: LookChange<T>): T | undefined => store.executeLooks(all(fn));

/** A look given whole (`name`: a ready-made one, an effect): each of those chosen has it, keeping what it does not say. */
export const giveLook = <T>(name: string, fn: LookChange<T>): T | undefined => store.executeLooks(all(fn, name));

/** A change of a look of the whole map or project (all names, all cities, an event's changes), or of what a thing is everywhere: never a shot's own. */
export const editAll = <T>(fn: LookChange<T>): T | undefined => store.execute(all(fn));

/** The first one's value of a setting (or of a whole part) given to all chosen. */
export function makeAlike(paths: PathStep[][], name: string): void {
  const m = manyChosen();
  if (m) store.executeLooks((w) => madeAlike(w, m, paths, name));
}

/**
 * What a change would leave of the looks of the things it touches, for showing it before it is made: the change is
 * made on a copy of the rows that have looks, never on the project's own. Null where it would change nothing.
 */
export function wouldBe(change: LookChange): Restyle | null {
  const w = store.world, e = store.engine;
  if (!w || !e) return null;
  const fn = all(change, '');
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
