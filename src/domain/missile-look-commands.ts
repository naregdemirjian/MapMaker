// Giving missiles a look (D13009; what a look is: missile-looks.ts). Each change is one undo step.
import { run, type CommandResult } from './commands.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import type { World } from '../world-model/world.ts';
import { MISSILE_LOOKS, missileOf, missileStyleAfter, type MissileChange, type MissileThing } from './missile-looks.ts';

const obj = (json: string | undefined): Record<string, unknown> => parseJSON<Record<string, unknown> | null>(json || '{}', null) ?? {};
/**
 * Gives missiles a look or a setting, in one undo step. `layers`: also their layers (what the next missile drawn on
 * them gets), when the change is for all of the map.
 */
export function setMissileLooks(world: World, ids: string[], change: MissileChange, layers = false): CommandResult<number> {
  const things = ids.map((id) => missileOf(world, id)).filter((m): m is MissileThing => !!m);
  if (!things.length) throw new Error('Those missiles no longer exist.');
  const label = change.missile ? `Missiles: the ${MISSILE_LOOKS.find((l) => l.id === change.missile)!.name} look` : change.missile === null ? 'Missiles: the look before' : "Missiles: a look's setting";
  return run(world, things.length === 1 ? label.replace('Missiles', `"${things[0].name}"`) : label, (tx) => {
    for (const m of things) { const f = tx.world.get('feature', m.id)!; tx.patch('feature', m.id, { style: JSON.stringify(missileStyleAfter(obj(f.style), change)) }); }
    if (layers) for (const id of new Set(things.map((m) => m.layerId))) { const l = tx.world.get('layer', id)!; tx.patch('layer', id, { style: JSON.stringify(missileStyleAfter(obj(l.style), change)) }); }
    return things.length;
  });
}

