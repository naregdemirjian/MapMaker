// The one way a change of looks is made from the Looks panel (D7001): it goes to what is chosen, all of it (D7005: made on
// the first and carried on to the others, look-carry.ts), or to the shot alone ("This shot only").
import { store } from './store.ts';
import { restyleDiffs, restyleOf, tracksOf, type PathStep, type Restyle } from '../presentation/shot-looks.ts';
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import type { CommandResult } from '../domain/commands.ts';
import { carried, madeAlike, partPaths, type Many } from './look-carry.ts';
import { PARTS, lookedKind, markedAs, tidied } from '../domain/part-looks.ts';
import { designedNow, onItself } from './look-itself.ts';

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

// (D7006) Where a look with a name is changed itself, the change is the look's (look-itself.ts); and a thing left with
// nothing of its own in a part wears no look there any more (`tidied`).
const all = <T>(fn: LookChange<T>, whole?: string, never = false): LookChange<T> => {
  const m = manyChosen(), its = never ? null : onItself(fn);
  return its ?? ((w, e) => tidied(w, m ? carried(w, e, fn, m, { whole: whole !== undefined, name: whole ?? setting.name }) : fn(w, e)) as CommandResult<T>);
};

/** A change of the looks of what is chosen: one undo step. */
export const editLook = <T>(fn: LookChange<T>): T | undefined => store.executeLooks(all(fn));

/** A look given whole (`name`: a ready-made one, an effect): each of those chosen has it, keeping what it does not say. */
export const giveLook = <T>(name: string, fn: LookChange<T>): T | undefined => store.executeLooks(all(fn, name));

/** A change of a look of the whole map or project (all names, all cities, an event's changes), or of what a thing is everywhere: never a shot's own. */
export const editAll = <T>(fn: LookChange<T>): T | undefined => store.execute(all(fn, undefined, true));
/** (D7006) A change of all names or all cities: theirs, or the look's they wear where that is what is changed. */
export const editWhole = <T>(fn: LookChange<T>): T | undefined => store.execute(onItself(fn) ?? ((w, e) => tidied(w, fn(w, e)) as CommandResult<T>));
/** The same, for what a look with a name can hold (D7006): the look itself, where that is what is changed. */
export const editUsual = <T>(fn: LookChange<T>): T | undefined => store.execute(all(fn));

/** The first one's value of a setting (or of a whole part) given to all chosen. */
export function makeAlike(paths: PathStep[][], name: string): void {
  const m = manyChosen();
  if (!m) return;
  const on = m.table, d = designedNow(store), at = m.ids.map((id) => ({ on, id }));
  // (A part made alike whole: in the look the first one wears there, too.)
  const whole = !!d && partPaths(d.kind, d.part === 'coast' ? 'border' : d.part, d.part === 'coast' ? 'coast' : 'border').every((p) => paths.some((x) => JSON.stringify(x) === JSON.stringify(p)));
  store.executeLooks((w) => { const r = madeAlike(w, m, paths, name), k = lookedKind(w, at[0]); return tidied(w, whole && k ? markedAs(w, at[0], at.slice(1), [d.part, ...(d.also ? [d.also] : [])].filter((p) => PARTS[k][p]), r) : r); });
}

/**
 * What a change would leave of the looks of the things it touches, for showing it before it is made: the change is
 * made on a copy of the rows that have looks, never on the project's own. Null where it would change nothing. `asIs`: a change that says itself what it goes to.
 */
export function wouldBe(change: LookChange, asIs = false): Restyle | null {
  const w = store.world, e = store.engine;
  if (!w || !e) return null;
  const fn = asIs ? change : all(change, '');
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
