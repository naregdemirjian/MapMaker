// Border moves while History plays (docs/research/borders/PLAN.md, section 4 point 6 and section 12; D9006). A plain
// change (one with no length in the history) is finished from its date when standing on a date. While History's Play
// runs it moves, as in a film: over the seconds for showing at the play rate, arrived before the change that follows
// on sets off, steady through a run of steps. When Play stops, moves under way finish in their own time: the clock
// they are shown by runs on for a moment while the date stands. Standing on a date nothing changes.
//
// (D9014) At the end of the history the date goes on until the last border with a length of its own has arrived, one that
// waits behind a longer move too (`arrivesAfter`), and what moves by the seconds finishes at its own pace. A loop turns
// when all of it has arrived and has been seen for a moment (`playAtEnd`).
//
// (D9024) Paused, the map stays as Play left it. A change that goes by history's own dates may have set off beside one
// that goes by the seconds, so by the date alone its front would have another shape: while such a change is on its way
// the picture keeps Play's clock, standing still, until the date or the history is changed. Played on, it goes on from it.
//
// "Only new work": a map made from now on carries the marker (`WorldSettings.borderMoves.play`); a map made before
// plays as it did, until it is switched over (D9008: the map's own word, border-settings.ts `playWay`: by themselves,
// only those recorded as moving, or a jump). "Play this move" plays one change this way on any map: it is asked for by
// hand and changes nothing.
import { store, type AppStore } from './store.ts';
import { compare, diffMs, addMs, instant, toApproxYear, type Instant } from '../core-time/index.ts';
import { DEFAULT_TRANSITIONS } from '../presentation/sequence.ts';
import { borderMovesOf, playWay } from '../domain/border-settings.ts';
import { playedTo, playedAt, neverStopped, type PlayStretch } from '../domain/border-moves.ts';
import type { MapRenderer, ShotTransitionOptions } from '../render-engine/map-renderer.ts';
import type { World } from '../world-model/world.ts';

const YEAR_MS = 365.2425 * 86_400_000;
/** The seconds a plain change is shown for while History plays: a film's own. */
export const PLAY_SECONDS = DEFAULT_TRANSITIONS.seconds;
/** The longest the clock runs on after Play has been stopped by hand (a last step may take twice the seconds, a flow is behind by as much again). */
const RUN_ON = 6;
/** (D9008, D9014) The same where every change takes its full time and the next one waits for it, and at the end of the history. */
const RUN_ON_FULL = 60;
/** (D9030) The same while an event's own time on the screen goes on, or something waits for one: each is shown whole, as long as a film looks for the last of them. */
const RUN_ON_OWN = 480;
/** (D9014) How long a loop shows the finished map before it begins again. */
const LOOP_RESTS = 1;

/** Whether History's Play moves the plain changes of a map: maps made from now on (the marker in the map's settings), and those switched over. */
export function mapPlaysMoves(w: World, spaceId: string): boolean {
  return playWay(borderMovesOf(w.get('map_space', spaceId))) === 'all';
}

/**
 * The clock of History's Play, as the renderer takes a film's: `at`, the date the picture shows; `segs`, the
 * stretches played since the playing began (what changed before the first is finished); `extra`, seconds the clock
 * has run on while the date stood (after a stop). `only`: one change alone moves. (D9022) Where the speed was changed,
 * or Play stopped and went on, what was on its way then keeps its pace (border-moves.ts `playedThrough`).
 */
export function playClock(spaceId: string, at: Instant, segs: readonly PlayStretch[], extra = 0, o: { fast?: 'flow' | 'dates'; only?: string; full?: boolean } = {}): ShotTransitionOptions {
  const from = segs[0]!.t, now = playedTo(segs, at, true), last = segs[segs.length - 1]!;
  const since = (then: number, more: number) => (t: Instant): number => (compare(t, from) < 0 ? Infinity : then - playedTo(segs, t) + more);
  return {
    ...DEFAULT_TRANSITIONS, front: { ...DEFAULT_TRANSITIONS.front }, mode: 'all', timing: 'seconds', seconds: PLAY_SECONDS, restyleRecorded: false, inTurn: true,
    ...(o.fast ? { fast: o.fast } : {}), ...(o.only ? { only: o.only } : {}), ...(o.full ? { full: true } : {}),
    secondsSince: since(now, extra),
    earlier: (seconds) => {
      const c = Math.max(0, now + extra - seconds);
      return c >= now ? { t: at, secondsSince: since(now, c - now) } : { t: playedAt(segs, c), secondsSince: since(c, 0) };
    },
    stretches: segs,
    before: segs.length > 1 ? () => { const { secondsSince, clockKey, stretches, before } = playClock(spaceId, last.t, segs.slice(0, -1), last.stood ?? 0, o); return { secondsSince, clockKey, stretches, before }; } : undefined,
    unstopped: segs.some((g) => g.stood) ? () => { const { secondsSince, clockKey, stretches, before } = playClock(spaceId, at, neverStopped(segs), 0, o); return { secondsSince, clockKey, stretches, before }; } : undefined,
    clockKey: `play|${spaceId}|${segs.map((g) => `${g.t.day}.${g.t.ms}.${g.rate}${g.stood ? `.${g.stood}` : ''}`).join('|')}|${o.only ?? ''}`,
  };
}

/** The same at one speed throughout (tests and the pace measure): `rate`, years of story a second; `from`, where the playing began. */
export function playTransitions(_w: World, spaceId: string, at: Instant, rate: number, from: Instant, o: { fast?: 'flow' | 'dates'; only?: string; full?: boolean } = {}): ShotTransitionOptions {
  return playClock(spaceId, at, [{ t: from, rate }], 0, o);
}

interface Run {
  spaceId: string; segs: PlayStretch[]; only?: string;
  /** The date of the last picture while playing. */ last: Instant;
  /** The player tells every date it goes to (`playGoes`): any other is one chosen by hand. */ told?: true;
  /** Since Play stopped: when, and the date it stopped on. `at`, `on`: when the last picture was drawn, and for how many seconds the clock had run on; `most`: the longest it may. */
  stopped: { wall: number; t: Instant; at: number; on: number; most: number } | null;
  /** Pictures drawn since the stop with nothing under way by the seconds; `seen`, `left`: the moves of the last one, and how long they had to go in all. */ idle: number; seen?: unknown; left?: number;
  /** (D9024) What goes by the seconds has arrived and the picture stays: the history it is of, with the map's own word on its borders. */ rests?: string;
}
let run: Run | null = null;
let frame = 0;
/** (D9014) The end of the history, where Play has stopped by itself or a loop is about to turn; `from`: since when it is there; `seen`: since when everything has arrived there. */
let end: { t: Instant; from: number; seen: number } | null = null;
const atEnd = (s: AppStore): boolean => !!end && compare(end.t, s.time) === 0;
/** What drew the last picture (the globe's map has a renderer of its own). */
let drawnBy: MapRenderer | null = null;
const tick = (): void => { frame = 0; if (run?.stopped) store.notify(); };
/**
 * Whether History is playing, and how fast (years of story a second). History's own player (the Play button of its
 * time bar, Space, the command, the globe's "Play history": `historyPlay`) comes first; the store's other routine
 * (`timePlaying`: the star maps' timeline, previews, and the tests' `togglePlay`) is served as well.
 */
function playing(s: AppStore): number {
  // (A loop at its end: the date stands, and what is under way finishes.)
  if (s.historyPlay.on) return atEnd(s) ? 0 : s.historyPlay.yearsPerSecond;
  if (s.timePlaying) return (s as unknown as { playEnd: { rate: number } | null }).playEnd?.rate || s.playRate;
  return 0;
}
const DAY_MS = 86_400_000;
/** Whether playing goes on to this date: the player's own; where it does not tell them, no farther than playing goes (half a second of it, or two days). */
const goesOn = (r: Run, t: Instant, rate: number): boolean => compare(t, r.last) === 0 || (!r.told && compare(t, r.last) > 0 && diffMs(r.last, t) <= Math.max(2 * DAY_MS, 0.5 * rate * YEAR_MS));

/**
 * For the map's picture now: the clock border moves are shown by, or null (the date viewed, as recorded). `seconds`
 * tells one picture of the same date from the next. Called once for each picture of History's working view.
 */
export function borderPlay(s: AppStore): { transitions: ShotTransitionOptions; seconds: number; /** (D9024) It stands still. */ rests?: true } | null {
  const w = s.world;
  if (!w || s.mode !== 'world') { run = null; return null; }
  drawnBy = s.renderer;
  const rate = playing(s);
  // (D9008) The map's own word: borders move by themselves, only those recorded as moving do (as on any date), or none does.
  const said = borderMovesOf(w.get('map_space', s.spaceId)), way = playWay(said), full = said.full ? { full: true } : {};
  if (rate > 0 && !run?.only) {
    if (way === 'jump') { run = null; return { transitions: { ...playClock(s.spaceId, s.time, [{ t: s.time, rate }]), mode: 'instant', clockKey: 'jump' }, seconds: 0 }; }
    if (way !== 'all') { run = null; return null; }
    // The same playing goes on. A date set by hand, the loop back to the beginning, another map: it begins anew from there.
    const on = run && run.spaceId === s.spaceId && (run.stopped ? compare(s.time, run.stopped.t) === 0 : goesOn(run, s.time, rate));
    if (!run || !on) run = { spaceId: s.spaceId, segs: [{ t: s.time, rate }], last: s.time, stopped: null, idle: 0 };
    else { playsAt(run, rate); run.last = s.time; }
    return { transitions: playClock(run.spaceId, s.time, run.segs, 0, full), seconds: playedTo(run.segs, s.time, true) };
  }
  if (!run) return null;
  // Play has stopped (or one move is played while the date stands): the clock runs on until what is under way has arrived.
  if (!run.stopped) {
    // (Stopped by a date chosen by hand, on the time bar or anywhere: that date as recorded, nothing runs on.)
    const g = run.segs[run.segs.length - 1]!;
    if (!goesOn(run, s.time, g.rate)) { run = null; return null; }
    run.stopped = stoppedAt(s.time, said.full || atEnd(s) ? RUN_ON_FULL : RUN_ON);
  }
  const wall = performance.now(), st = run.stopped, since = (wall - st.wall) / 1000;
  // (D9014: what goes by history's own dates stands where the date stands; it is the others that finish.)
  // (D9024: nor does one move that was told a length too short to be seen, once it is as far as the date has it.)
  const its = s.renderer.lastMoves;
  let left = 0, all = 0;
  if (!run.only && its.some((m) => m.own)) st.most = RUN_ON_OWN;
  else if (st.most === RUN_ON_OWN) st.most = since + (said.full || atEnd(s) ? RUN_ON_FULL : RUN_ON);
  for (const m of its) if (run.only || !m.until) { left = Math.max(left, m.left); all += 1 + m.left; }
  // (D9026: nor is it over while the borders, a little behind the dates in a fast flow, have not come to this one.)
  if (!all) run.idle = s.renderer.lastBehind > st.on ? 0 : run.idle + 1;
  else if (its !== run.seen) run.idle = run.only || all !== run.left ? 0 : run.idle + 1;
  run.seen = its; run.left = all;
  if (run.spaceId !== s.spaceId || compare(s.time, st.t) !== 0) { run = null; return null; }
  const history = `${s.engine?.revision}|${JSON.stringify(said)}`;
  if (!run.rests && (since > st.most || (run.idle > 3 && since > 0.25))) {
    // (D9030: Play's picture stays too where by the date alone a border would still be on its way that has arrived by its event's own time on the screen: it went back.)
    if (run.only || (!its.length && !onItsWay(s))) { run = null; return null; }
    run.rests = history;
  }
  if (run.rests) {
    if (run.rests !== history) { run = null; return null; }
    return { transitions: playClock(run.spaceId, s.time, run.segs, st.on, full), seconds: playedTo(run.segs, s.time, true) + st.on, rests: true };
  }
  if (!frame) frame = requestAnimationFrame(tick);
  if (run.only) {
    const g = run.segs[0]!, at = addMs(g.t, Math.round(since * g.rate * YEAR_MS));
    return { transitions: playClock(run.spaceId, at, run.segs, 0, { only: run.only }), seconds: since };
  }
  // (D9014: one that has long to wait yet goes on faster, so that it has arrived in time; it jumped.)
  st.on += ((wall - st.at) / 1000) * Math.max(1, left / Math.max(0.1, st.most - since));
  st.at = wall;
  return { transitions: playClock(run.spaceId, s.time, run.segs, st.on, full), seconds: playedTo(run.segs, s.time, true) + st.on };
}
/** Whether the date viewed, as recorded, has a border on its way. */
const onItsWay = (s: AppStore): boolean => !!s.engine && !!s.world?.all('layer').some((l) => l.space_id === s.spaceId && l.kind === 'partition' && s.engine!.changesOf(l.id).some((a) => a.transition && compare(a.t, s.time) <= 0 && compare(s.time, a.end) < 0));
const stoppedAt = (t: Instant, most: number): NonNullable<Run['stopped']> => { const wall = performance.now(); return { wall, t, at: wall, on: 0, most }; };

// ---- (D9014) where History's player begins and ends

/** Playing begins on a date: the borders' clock with it, so that what changes on that very date is seen to move (true: the map's borders go by it). */
export function playBegins(from: Instant): boolean {
  end = null;
  const w = store.world;
  if (!w || !mapPlaysMoves(w, store.spaceId)) return false;
  if (!run || run.only || run.spaceId !== store.spaceId || compare(run.last, from) !== 0) run = { spaceId: store.spaceId, segs: [{ t: from, rate: store.historyPlay.yearsPerSecond }], last: from, stopped: null, idle: 0 };
  return true;
}
/**
 * (D9019) The player moves the date on by a frame of playing: the borders' clock goes on with it, however long the next
 * picture takes. (Told by the pictures alone, where they come more than half a second apart, as on the globe on a slow
 * computer, playing seemed to begin anew at each, and borders jumped.)
 */
export function playGoes(to: Instant): void {
  if (!run || run.only || run.spaceId !== store.spaceId || compare(to, run.last) < 0) return;
  playsAt(run, store.historyPlay.yearsPerSecond);
  run.last = to;
  run.told = true;
}
/** Playing goes on from the date of the last picture at this speed: another one than before, or after a stop while what was under way was still finishing (what sets off later starts from its beginning all the same). */
function playsAt(r: Run, rate: number): void {
  const g = r.segs[r.segs.length - 1]!, st = r.stopped, t = st?.t ?? r.last, stood = st?.on ?? 0;
  if (!st && g.rate === rate) return;
  // (A new list each time: what was planned for the stretches before keeps theirs, D9026. `seen`, D9030: what is on its way goes on from where the last picture had it.)
  const seen = (drawnBy ?? store.renderer).seen();
  if (compare(g.t, t) !== 0 || (st && r.segs.length === 1)) r.segs = [...r.segs, { t, rate, stood, seen }];
  else r.segs = [...r.segs.slice(0, -1), { ...g, rate, stood: (g.stood ?? 0) + stood, seen }];
  r.stopped = null; r.idle = 0; delete r.rests;
}
/** When the last border still on its way by the dates arrives, if that is after `last` (both in years): one that waits behind a longer move. Null: none. */
export function arrivesAfter(last: number): number | null {
  let on: Instant | null = null;
  for (const m of (drawnBy ?? store.renderer).lastMoves) if (m.until && m.inTurn && (!on || compare(m.until, on) > 0)) on = m.until;
  const y = on ? toApproxYear(wholeDay(on)) : -Infinity;
  return y > last + 1e-6 ? y : null;
}
/** The first midnight by which a moment has come. */
export const wholeDay = (t: Instant): Instant => (t.ms > 0 ? instant(t.day + 1) : t);
/**
 * The player has come to the end of the history, `t`: what moves by the seconds there finishes at its own pace. Whether the
 * player has still to wait: a loop until everything has arrived, and a moment longer for the finished map to be seen; (D9030)
 * where events have a time of their own on the screen, any playing until the last of them has had its turn (switched off at
 * the last date, Play pressed again to stop it began the history anew).
 */
export function playAtEnd(t: Instant, loop: boolean): boolean {
  const w = store.world;
  if (!w || !mapPlaysMoves(w, store.spaceId)) return false;
  if (run && !run.only && compare(t, run.last) > 0) run.last = t;
  const waits = loop || w.all('event').some((e) => !!e.presentation?.includes('"screen"')), now = performance.now();
  if (!end || compare(end.t, t) !== 0) { end = { t, from: now, seen: 0 }; return waits; }
  if (!waits) return false;
  // (Not for a map that is not drawn: nothing finishes there.)
  if (run && !run.rests && (loop || run.stopped || now - end.from < 2000)) { end.seen = 0; return true; }
  if (!loop) return false;
  end.seen ||= now;
  if (now - end.seen < LOOP_RESTS * 1000) return true;
  end = null;
  return false;
}

/**
 * "Play this move" for a change that arrives on its date (it has no length in the history): it moves once on the
 * map as it would while History plays, the date standing where it is. The date must show the change (on or after it).
 */
export function playPlainMove(id: string, t: Instant): boolean {
  if (!store.world || compare(store.time, t) < 0) return false;
  store.stopPlay();
  if (store.historyPlay.on) store.set({ historyPlay: { ...store.historyPlay, on: false } });
  run = { spaceId: store.spaceId, segs: [{ t, rate: store.playRate }], last: store.time, only: id, stopped: stoppedAt(store.time, RUN_ON), idle: 0 };
  store.notify();
  return true;
}

/** Whether Play's clock runs now: borders may be on their way by it (a paused picture at rest does not count). */
export const borderPlayRuns = (): boolean => !!run && !run.rests;
