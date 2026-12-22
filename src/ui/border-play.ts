// Border moves while History plays (docs/research/borders/PLAN.md, section 4 point 6 and section 12; D9006). A plain
// change (one with no length in the history) is finished from its date when standing on a date. While History's Play
// runs it moves, as in a film: over the seconds for showing at the play rate, arrived before the change that follows
// on sets off, steady through a run of steps. When Play stops, moves under way finish in their own time: the clock
// they are shown by runs on for a moment while the date stands. Standing on a date nothing changes.
//
// "Only new work": a map made from now on carries the marker (`WorldSettings.borderMoves.play`); a map made before
// plays as it did, until it is switched over (the switch is step 6's). "Play this move" plays one change this way on
// any map: it is asked for by hand and changes nothing.
import { store, type AppStore } from './store.ts';
import { compare, diffMs, addMs, type Instant } from '../core-time/index.ts';
import { DEFAULT_TRANSITIONS } from '../presentation/sequence.ts';
import type { ShotTransitionOptions } from '../render-engine/map-renderer.ts';
import type { World } from '../world-model/world.ts';

const YEAR_MS = 365.2425 * 86_400_000;
/** The seconds a plain change is shown for while History plays: a film's own. */
export const PLAY_SECONDS = DEFAULT_TRANSITIONS.seconds;
/** The longest the clock runs on after Play has stopped (a last step may take twice the seconds, a flow is behind by as much again). */
const RUN_ON = 6;

/** Whether History's Play moves the plain changes of a map: maps made from now on (the marker in the map's settings). */
export function mapPlaysMoves(w: World, spaceId: string): boolean {
  const row = w.get('map_space', spaceId);
  if (!row || !row.settings.includes('"borderMoves"')) return false;
  try { return (JSON.parse(row.settings) as { borderMoves?: { play?: boolean } } | null)?.borderMoves?.play === true; } catch { return false; }
}

/**
 * The clock of History's Play, as the renderer takes a film's: `at`, the moment the clock shows (the date viewed
 * while playing; running on after a stop); `rate`, years of story a second; `from`, where the playing began (what
 * changed before it is finished). `only`: one change alone moves.
 */
export function playTransitions(_w: World, spaceId: string, at: Instant, rate: number, from: Instant, o: { fast?: 'flow' | 'dates'; only?: string } = {}): ShotTransitionOptions {
  const perSecond = Math.max(1e-9, rate) * YEAR_MS;
  return {
    ...DEFAULT_TRANSITIONS, front: { ...DEFAULT_TRANSITIONS.front }, mode: 'all', timing: 'seconds', seconds: PLAY_SECONDS, restyleRecorded: false, inTurn: true,
    ...(o.fast ? { fast: o.fast } : {}), ...(o.only ? { only: o.only } : {}),
    secondsSince: (t) => (compare(t, from) < 0 ? Infinity : diffMs(t, at) / perSecond),
    earlier: (seconds) => { const was = addMs(at, -Math.round(seconds * perSecond)), then = compare(was, from) < 0 ? from : was; return { t: then, secondsSince: (t) => (compare(t, from) < 0 ? Infinity : diffMs(t, then) / perSecond) }; },
    clockKey: `play|${spaceId}|${from.day}|${from.ms}|${rate}|${o.only ?? ''}`,
  };
}

interface Run { spaceId: string; from: Instant; rate: number; only?: string; /** Since Play stopped: when, and the date it stopped on. */ stopped: { wall: number; t: Instant } | null; /** Pictures drawn since the stop with nothing under way. */ idle: number }
let run: Run | null = null;
let frame = 0;
const tick = (): void => { frame = 0; if (run?.stopped) store.notify(); };
const rateOf = (s: AppStore): number => (s as unknown as { playEnd: { rate: number } | null }).playEnd?.rate || s.playRate;

/**
 * For the map's picture now: the clock border moves are shown by, or null (the date viewed, as recorded). `seconds`
 * tells one picture of the same date from the next. Called once for each picture of History's working view.
 */
export function borderPlay(s: AppStore): { transitions: ShotTransitionOptions; seconds: number } | null {
  const w = s.world;
  if (!w || s.mode !== 'world') { run = null; return null; }
  if (s.timePlaying && !run?.only) {
    if (!mapPlaysMoves(w, s.spaceId)) { run = null; return null; }
    if (!run || run.stopped || run.spaceId !== s.spaceId || compare(s.time, run.from) < 0 || run.rate !== rateOf(s)) run = { spaceId: s.spaceId, from: s.time, rate: rateOf(s), stopped: null, idle: 0 };
    return { transitions: playTransitions(w, run.spaceId, s.time, run.rate, run.from), seconds: diffMs(run.from, s.time) / (run.rate * YEAR_MS) };
  }
  if (!run) return null;
  // Play has stopped (or one move is played while the date stands): the clock runs on until what is under way has arrived.
  if (!run.stopped) run.stopped = { wall: performance.now(), t: s.time };
  const since = (performance.now() - run.stopped.wall) / 1000;
  const moving = s.renderer.lastMoves.length > 0;
  run.idle = moving ? 0 : run.idle + 1;
  if (run.spaceId !== s.spaceId || compare(s.time, run.stopped.t) !== 0 || since > RUN_ON || (run.idle > 3 && since > 0.25)) { run = null; return null; }
  if (!frame) frame = requestAnimationFrame(tick);
  const at = addMs(run.only ? run.from : run.stopped.t, Math.round(since * run.rate * YEAR_MS));
  return { transitions: playTransitions(w, run.spaceId, at, run.rate, run.from, { only: run.only }), seconds: diffMs(run.from, at) / (run.rate * YEAR_MS) };
}

/**
 * "Play this move" for a change that arrives on its date (it has no length in the history): it moves once on the
 * map as it would while History plays, the date standing where it is. The date must show the change (on or after it).
 */
export function playPlainMove(id: string, t: Instant): boolean {
  if (!store.world || compare(store.time, t) < 0) return false;
  store.stopPlay();
  run = { spaceId: store.spaceId, from: t, rate: store.playRate, only: id, stopped: { wall: performance.now(), t: store.time }, idle: 0 };
  store.notify();
  return true;
}

/** Whether border moves are being shown by Play's clock now (for tests). */
export const borderPlayRuns = (): boolean => !!run;
