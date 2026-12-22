// A map's own word on how its borders move (docs/research/borders/PLAN.md, section 7; D9008). Kept in the map's settings
// (`borderMoves`). A change's own settings and a film's win over it. "Only new work": what is absent is how a map made
// before behaves. Read here (pure: the engine and the films ask); written in border-switches.ts.
import type { MapSpaceRow } from '../world-model/schema.ts';

export interface BorderMoveSettings {
  /** (D9004) False: a length set by hand is sped up when a later change needs it done. Absent: kept. */
  keepLengths?: boolean;
  /**
   * (D9006) While History plays: true, borders move by themselves (a map made from now on); false, only those recorded
   * as moving; 'jump', none moves. Absent: a map made before, nothing said yet; it plays as with false.
   */
  play?: boolean | 'jump';
  /** (D9008) True: every change takes its full time, and the next one waits at the border. Absent: each arrives before the next sets off. */
  full?: boolean;
  /** (D9008) False: no faint outline round the land of the chosen event's changes in History. Absent: shown. */
  outline?: boolean;
}

/** How borders move while History plays. */
export type PlayWay = 'all' | 'recorded' | 'jump';

const NONE: BorderMoveSettings = {};
/** A map's own word on its border moves (nothing said: an empty one). */
export function borderMovesOf(space: Pick<MapSpaceRow, 'settings'> | null | undefined): BorderMoveSettings {
  // (Looked for before it is read whole: a map's settings can be long.)
  if (!space || !space.settings.includes('"borderMoves"')) return NONE;
  try { return (JSON.parse(space.settings) as { borderMoves?: BorderMoveSettings } | null)?.borderMoves ?? NONE; } catch { return NONE; }
}
export function playWay(m: BorderMoveSettings): PlayWay {
  return m.play === true ? 'all' : m.play === 'jump' ? 'jump' : 'recorded';
}

/** Whether two states of a map's settings differ in what the history itself works out its moves by (it must then do so again). */
export function movesWorkedOutAnew(before: string, after: string): boolean {
  if (before === after || (!before.includes('"borderMoves"') && !after.includes('"borderMoves"'))) return false;
  const a = borderMovesOf({ settings: before }), b = borderMovesOf({ settings: after });
  return (a.keepLengths ?? true) !== (b.keepLengths ?? true) || !!a.full !== !!b.full;
}
