// Border moves while History plays (docs/research/borders/PLAN.md, section 4 point 6 and section 12; D9006). A plain
// change (one with no length in the history) is finished from its date when standing on a date. While History's Play
// runs it moves, as in a film: over the seconds for showing at the play rate, arrived before the change that follows
// on sets off, steady through a run of steps. When Play stops, moves under way finish in their own time: the clock
// they are shown by runs on for a moment while the date stands. Standing on a date nothing changes.
//
// "Only new work": a map made from now on carries the marker (`WorldSettings.borderMoves.play`); a map made before
// plays as it did, until it is switched over (D9008: the map's own word, border-settings.ts `playWay`: by themselves,
// only those recorded as moving, or a jump). "Play this move" plays one change this way on any map: it is asked for by
// hand and changes nothing.
import { store, type AppStore } from './store.ts';
import { compare, diffMs, addMs, type Instant } from '../core-time/index.ts';
import { DEFAULT_TRANSITIONS } from '../presentation/sequence.ts';
import { borderMovesOf, playWay } from '../domain/border-settings.ts';
import type { ShotTransitionOptions } from '../render-engine/map-renderer.ts';
import type { World } from '../world-model/world.ts';

const YEAR_MS = 365.2425 * 86_400_000;
/** The seconds a plain change is shown for while History plays: a film's own. */
export const PLAY_SECONDS = DEFAULT_TRANSITIONS.seconds;
/** The longest the clock runs on after Play has stopped (a last step may take twice the seconds, a flow is behind by as much again). */
const RUN_ON = 6;
/** (D9008) The same where every change takes its full time and the next one waits for it. */
const RUN_ON_FULL = 60;

/** Whether History's Play moves the plain changes of a map: maps made from now on (the marker in the map's settings), and those switched over. */
export function mapPlaysMoves(w: World, spaceId: string): boolean {
  return playWay(borderMovesOf(w.get('map_space', spaceId))) === 'all';
}

/** A stretch of playing at one speed: from this date on, so many years of story a second. */
export interface PlayStretch { t: Instant; rate: number }

/** Seconds of playing from the first stretch's date to `x` (the last stretch runs on). */
function playedTo(segs: readonly PlayStretch[], x: Instant): number {
  let sum = 0;
  for (let i = 0; i < segs.length; i++) {
    const a = segs[i]!, b = segs[i + 1];
    if (compare(x, a.t) <= 0 && i > 0) break;
    const to = b && compare(x, b.t) > 0 ? b.t : x;
    sum += diffMs(a.t, to) / (Math.max(1e-9, a.rate) * YEAR_MS);
  }
  return sum;
}
/** The date so many seconds of playing after the first stretch's date. */
function dateAt(segs: readonly PlayStretch[], seconds: number): Instant {
  let left = seconds;
  for (let i = 0; i < segs.length; i++) {
    const a = segs[i]!, b = segs[i + 1], per = Math.max(1e-9, a.rate) * YEAR_MS;
    const len = b ? diffMs(a.t, b.t) / per : Infinity;
    if (left <= len) return addMs(a.t, Math.round(left * per));
    left -= len;
  }
  return segs[0]!.t;
}

/**
 * The clock of History's Play, as the renderer takes a film's: `at`, the date the picture shows; `segs`, the
 * stretches played since the playing began (what changed before the first is finished); `extra`, seconds the clock
 * has run on while the date stood (after a stop). `only`: one change alone moves.
 */
export function playClock(spaceId: string, at: Instant, segs: readonly PlayStretch[], extra = 0, o: { fast?: 'flow' | 'dates'; only?: string; full?: boolean } = {}): ShotTransitionOptions {
  const from = segs[0]!.t, now = playedTo(segs, at);
  const since = (then: number, more: number) => (t: Instant): number => (compare(t, from) < 0 ? Infinity : then - playedTo(segs, t) + more);
  return {
    ...DEFAULT_TRANSITIONS, front: { ...DEFAULT_TRANSITIONS.front }, mode: 'all', timing: 'seconds', seconds: PLAY_SECONDS, restyleRecorded: false, inTurn: true,
    ...(o.fast ? { fast: o.fast } : {}), ...(o.only ? { only: o.only } : {}), ...(o.full ? { full: true } : {}),
    secondsSince: since(now, extra),
    earlier: (seconds) => {
      const c = Math.max(0, now + extra - seconds);
      return c >= now ? { t: at, secondsSince: since(now, c - now) } : { t: dateAt(segs, c), secondsSince: since(c, 0) };
    },
    clockKey: `play|${spaceId}|${segs.map((g) => `${g.t.day}.${g.t.ms}.${g.rate}`).join('|')}|${o.only ?? ''}`,
  };
}

/** The same at one speed throughout (tests and the pace measure): `rate`, years of story a second; `from`, where the playing began. */
export function playTransitions(_w: World, spaceId: string, at: Instant, rate: number, from: Instant, o: { fast?: 'flow' | 'dates'; only?: string; full?: boolean } = {}): ShotTransitionOptions {
  return playClock(spaceId, at, [{ t: from, rate }], 0, o);
}

interface Run {
  spaceId: string; segs: PlayStretch[]; only?: string;
  /** The date of the last picture while playing. */ last: Instant;
  /** Seconds the clock has run on while the date stood. */ extra: number;
  /** Since Play stopped: when, the date it stopped on, and `extra` then. */ stopped: { wall: number; t: Instant; extra: number } | null;
  /** Pictures drawn since the stop with nothing under way. */ idle: number;
}
let run: Run | null = null;
let frame = 0;
const tick = (): void => { frame = 0; if (run?.stopped) store.notify(); };
/**
 * Whether History is playing, and how fast (years of story a second). History's own player (the Play button of its
 * time bar, Space, the command, the globe's "Play history": `historyPlay`) comes first; the store's other routine
 * (`timePlaying`: the star maps' timeline, previews, and the tests' `togglePlay`) is served as well.
 */
function playing(s: AppStore): number {
  if (s.historyPlay.on) return s.historyPlay.yearsPerSecond;
  if (s.timePlaying) return (s as unknown as { playEnd: { rate: number } | null }).playEnd?.rate || s.playRate;
  return 0;
}
const DAY_MS = 86_400_000;

/**
 * For the map's picture now: the clock border moves are shown by, or null (the date viewed, as recorded). `seconds`
 * tells one picture of the same date from the next. Called once for each picture of History's working view.
 */
export function borderPlay(s: AppStore): { transitions: ShotTransitionOptions; seconds: number } | null {
  const w = s.world;
  if (!w || s.mode !== 'world') { run = null; return null; }
  const rate = playing(s);
  // (D9008) The map's own word: borders move by themselves, only those recorded as moving do (as on any date), or none does.
  const said = borderMovesOf(w.get('map_space', s.spaceId)), way = playWay(said), full = said.full ? { full: true } : {};
  if (rate > 0 && !run?.only) {
    if (way === 'jump') { run = null; return { transitions: { ...playClock(s.spaceId, s.time, [{ t: s.time, rate }]), mode: 'instant', clockKey: 'jump' }, seconds: 0 }; }
    if (way !== 'all') { run = null; return null; }
    // The same playing goes on: the date went forward by no more than playing does (half a second of it, or two days).
    // The date set by hand, the loop back to the beginning, another map: playing begins anew from there.
    const on = run && run.spaceId === s.spaceId && compare(s.time, run.last) >= 0
      && (run.stopped ? compare(s.time, run.stopped.t) === 0 : diffMs(run.last, s.time) <= Math.max(2 * DAY_MS, 0.5 * rate * YEAR_MS));
    if (!run || !on) run = { spaceId: s.spaceId, segs: [{ t: s.time, rate }], last: s.time, extra: 0, stopped: null, idle: 0 };
    else {
      // (Play pressed again while moves were still finishing: they carry on from where they are.)
      if (run.stopped) { run.extra = run.stopped.extra + Math.min(said.full ? RUN_ON_FULL : RUN_ON, (performance.now() - run.stopped.wall) / 1000); run.stopped = null; run.idle = 0; }
      // (The speed changed while playing: a new stretch from this date; what is under way carries on without a jump.)
      const g = run.segs[run.segs.length - 1]!;
      if (g.rate !== rate) { if (compare(g.t, s.time) === 0) g.rate = rate; else run.segs.push({ t: s.time, rate }); }
      run.last = s.time;
    }
    return { transitions: playClock(run.spaceId, s.time, run.segs, run.extra, full), seconds: playedTo(run.segs, s.time) + run.extra };
  }
  if (!run) return null;
  // Play has stopped (or one move is played while the date stands): the clock runs on until what is under way has arrived.
  if (!run.stopped) {
    // (Stopped by a date chosen by hand, on the time bar or anywhere: that date as recorded, nothing runs on.)
    const g = run.segs[run.segs.length - 1]!;
    if (compare(s.time, run.last) < 0 || diffMs(run.last, s.time) > Math.max(2 * DAY_MS, 0.5 * g.rate * YEAR_MS)) { run = null; return null; }
    run.stopped = { wall: performance.now(), t: s.time, extra: run.extra };
  }
  const since = (performance.now() - run.stopped.wall) / 1000;
  const moving = s.renderer.lastMoves.length > 0;
  run.idle = moving ? 0 : run.idle + 1;
  if (run.spaceId !== s.spaceId || compare(s.time, run.stopped.t) !== 0 || since > (said.full && !run.only ? RUN_ON_FULL : RUN_ON) || (run.idle > 3 && since > 0.25)) { run = null; return null; }
  if (!frame) frame = requestAnimationFrame(tick);
  if (run.only) {
    const g = run.segs[0]!, at = addMs(g.t, Math.round(since * g.rate * YEAR_MS));
    return { transitions: playClock(run.spaceId, at, run.segs, 0, { only: run.only }), seconds: since };
  }
  const extra = run.stopped.extra + since;
  return { transitions: playClock(run.spaceId, s.time, run.segs, extra, full), seconds: playedTo(run.segs, s.time) + extra };
}

/**
 * "Play this move" for a change that arrives on its date (it has no length in the history): it moves once on the
 * map as it would while History plays, the date standing where it is. The date must show the change (on or after it).
 */
export function playPlainMove(id: string, t: Instant): boolean {
  if (!store.world || compare(store.time, t) < 0) return false;
  store.stopPlay();
  if (store.historyPlay.on) store.set({ historyPlay: { ...store.historyPlay, on: false } });
  run = { spaceId: store.spaceId, segs: [{ t, rate: store.playRate }], last: store.time, extra: 0, only: id, stopped: { wall: performance.now(), t: store.time, extra: 0 }, idle: 0 };
  store.notify();
  return true;
}

/** Whether border moves are being shown by Play's clock now (for tests). */
export const borderPlayRuns = (): boolean => !!run;
