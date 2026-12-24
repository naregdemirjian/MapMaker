// Giving placed conditions a look (D13009; what a look is: condition-looks.ts). Each change is one undo step.
import { run, type CommandResult } from './commands.ts';
import type { World } from '../world-model/world.ts';
import { CONDITION_LOOKS, conditionLookOf, conditionOf, conditionPatch, type ConditionShown, type ConditionThing } from './condition-looks.ts';
import { fieldSourceOf } from './fields.ts';
import { parseJSON } from '../temporal-engine/engine.ts';

/** A change to conditions' looks: how they are shown, the outline's colour (null: their type's own), their name on the map. */
export type ConditionChange = Partial<{ shown: ConditionShown; colour: string | null; name: boolean }>;

export function setConditionLooks(world: World, ids: string[], change: ConditionChange): CommandResult<number> {
  const things = ids.map((id) => conditionOf(world, id)).filter((c): c is ConditionThing => !!c);
  if (!things.length) throw new Error('Those conditions no longer exist.');
  const what = things.length === 1 ? `"${things[0].name}"` : `${things.length} conditions`;
  const label = change.shown ? `${what}: ${CONDITION_LOOKS.find((l) => l.id === change.shown)!.name.toLowerCase()}` : change.name !== undefined ? `${what}: ${change.name ? 'named on the map' : 'no name on the map'}` : `${what}: the outline's colour`;
  return run(world, label, (tx) => {
    for (const c of things) {
      const f = tx.world.get('feature', c.id)!, own = parseJSON<Record<string, unknown>>(f.style, {}) ?? {}, had = conditionLookOf(c.source, c.type);
      const colour = change.colour === undefined ? had.colour : change.colour ?? undefined;
      const source = fieldSourceOf({ ...c.source, ...conditionPatch(c.type, { shown: change.shown ?? had.shown, ...(colour ? { colour } : {}), ...((change.name ?? !!had.name) ? { name: true as const } : {}) }) }, c.type);
      tx.patch('feature', c.id, { style: JSON.stringify({ ...own, source }) });
    }
    return things.length;
  });
}
