// The switches of a map's border moves, and an older map switched over as a whole (docs/research/borders/PLAN.md,
// sections 7 and 10; D9008). Each is one step for Undo. "Only new work": nothing here is written but by hand.
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { worldSettings } from '../world-model/world-settings.ts';
import { isStarMap } from '../world-model/star-map.ts';
import type { TransitionSpec } from '../temporal-engine/engine.ts';
import { movesSpec, withRoutine } from './border-arrival.ts';
import { borderMovesOf, type BorderMoveSettings } from './border-settings.ts';
import { run, type CommandResult } from './commands.ts';

/** Whether a map has border moves of this kind to speak of: a globe or a flat map (star maps have their own). */
export function hasBorderMoves(space: Pick<MapSpaceRow, 'kind' | 'unit'> | null | undefined): boolean {
  return !!space && (space.kind === 'sphere' || space.kind === 'plane') && !isStarMap(space);
}

/** Settings of a map's border moves changed: one step for Undo. `undefined` takes a word away. */
export function setBorderMoves(world: World, spaceId: string, patch: BorderMoveSettings, label: string): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const { borderMoves, ...rest } = worldSettings(space), next: BorderMoveSettings = { ...borderMoves, ...patch };
  for (const k of Object.keys(next) as Array<keyof BorderMoveSettings>) if (next[k] === undefined) delete next[k];
  return run(world, label, (tx) => tx.patch('map_space', spaceId, { settings: JSON.stringify({ ...rest, ...(Object.keys(next).length ? { borderMoves: next } : {}) }) }));
}

/** Whether a change gives land: drawn or filled, or a country annexed whole (D9013). */
export const givesLand = (f: { kind: string }): boolean => f.kind === 'assign' || f.kind === 'annex';

// ---- an older map switched over as a whole

export interface OldWork { /** Changes recorded as moving, made before. */ changes: string[]; /** Films made before that show their changes moving. */ films: string[]; /** Its Play says nothing of its own yet. */ play: boolean }

type FilmSettings = { spaceId?: string; transitions?: { mode?: string; inTurn?: boolean } };
const parse = <T>(text: string | null | undefined): T | null => { try { return text ? JSON.parse(text) as T : null; } catch { return null; } };

/**
 * What on a map was made before the overhaul and is still drawn as it was. What the user set by hand is left out: a
 * change told "at once", a film told to jump or told to keep the old way, a Play told how.
 */
export function oldWorkOf(world: World, spaceId: string): OldWork {
  const out: OldWork = { changes: [], films: [], play: false };
  const space = world.get('map_space', spaceId);
  if (!hasBorderMoves(space)) return out;
  for (const f of world.all('effect')) {
    if (f.space_id !== spaceId || !givesLand(f) || !f.transition) continue;
    const spec = parse<TransitionSpec>(f.transition);
    if (movesSpec(spec) && spec.inTurn === undefined) out.changes.push(f.id);
  }
  for (const q of world.all('sequence')) {
    const st = parse<FilmSettings>(q.settings);
    if (st && st.spaceId === spaceId && st.transitions?.inTurn === undefined && st.transitions?.mode !== 'instant') out.films.push(q.id);
  }
  out.play = borderMovesOf(space).play === undefined;
  return out;
}

/** The whole of it switched over (`filmOver`: how a film takes the new way). One step; Undo brings all of it back exactly. */
export function switchMapOver(world: World, spaceId: string, filmOver: (settings: unknown) => unknown): CommandResult<OldWork> {
  const old = oldWorkOf(world, spaceId), space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const done = run(world, `Borders of "${space.name}" move the new way`, (tx) => {
    for (const id of old.changes) tx.patch('effect', id, { transition: JSON.stringify(withRoutine(parse<TransitionSpec>(world.get('effect', id)!.transition)!, true)) });
    for (const id of old.films) tx.patch('sequence', id, { settings: JSON.stringify(filmOver(parse(world.get('sequence', id)!.settings))) });
    if (old.play) { const st = worldSettings(space); tx.patch('map_space', spaceId, { settings: JSON.stringify({ ...st, borderMoves: { ...st.borderMoves, play: true } }) }); }
  });
  return { ...done, result: old };
}
