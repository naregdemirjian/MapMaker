// How border changes look: the project's own look for every change without one, and an event's (D7003;
// presentation/change-look.ts). Each is one undo step.
import { run, type CommandResult } from './commands.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { TRANSITION_LOOKS } from '../presentation/sequence.ts';
import type { ChangeLook } from '../presentation/change-look.ts';
import type { World } from '../world-model/world.ts';

const named = (l: ChangeLook) => `${TRANSITION_LOOKS.find((x) => x.id === l.look)?.name ?? ''}${Object.keys(l.set).length ? ', changed' : ''}`;

/** The look of every change without its own (null: as before any was set). */
export function setProjectChangeLook(world: World, look: ChangeLook | null): CommandResult {
  const key = 'change_look', had = world.get('meta', key);
  return run(world, look ? `Border changes look ${named(look)}` : 'Border changes look as at first', (tx) => {
    if (!look) { if (had) tx.remove('meta', key); return; }
    const value = JSON.stringify(look);
    if (had?.value === value) return;
    if (had) tx.update('meta', { key, value }); else tx.insert('meta', { key, value });
  });
}

/** An event's presentation settings with a look of its own (null: without). */
export function eventLookIn(presentation: string, look: ChangeLook | null): string {
  const { look: _look, lookSet: _set, ...rest } = parseJSON<Record<string, unknown>>(presentation, {}) ?? {};
  return JSON.stringify(look ? { ...rest, look: look.look, lookSet: look.set } : rest);
}

/** One event's own look (null: the project's again). */
export function setEventChangeLook(world: World, id: string, look: ChangeLook | null): CommandResult {
  const e = world.get('event', id);
  if (!e) throw new Error('That event no longer exists.');
  const presentation = eventLookIn(e.presentation, look);
  return run(world, look ? `"${e.name}" looks ${named(look)}` : `"${e.name}" looks as the whole project's changes`, (tx) => { if (presentation !== e.presentation) tx.patch('event', id, { presentation }); });
}
