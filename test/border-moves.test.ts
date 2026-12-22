// The planner of border moves (docs/research/borders/PLAN.md, section 4, points 1 and 2; D9002): which change
// follows on from which, and when a move arrives: in a film that animates every change, and as a stage of an event
// that lasts. First on a made-up record (the planner is pure), then on small histories through the engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextFollowing, stageArrival, filmLength, filmProgress, inTurn, recordedNow, KEPT_TAKE_THE_NEW_TIMING, type MoveRecord, type LaterChange } from '../src/domain/border-moves.ts';
import { World } from '../src/world-model/world.ts';
import { Engine, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, compare, instant, type Instant } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { ring } from './helpers.ts';

const day = (n: number): Instant => instant(n, 0);

// ---- a made-up record: parcels 0 to 9 in a row (each beside the next), every one Middle's at first
interface Ch extends LaterChange { face: number }
function row(changes: Array<[at: number, value: string | null, faces: number[]]>, first: (f: number) => string | null = () => 'M'): MoveRecord<Ch> & { move: (k: number) => Instant | null } {
  const all: Ch[] = changes.flatMap(([at, value, faces]) => faces.map((face) => ({ t: day(at), value, face })));
  const rec: MoveRecord<Ch> = {
    laterOn: (face, after) => all.filter((c) => c.face === face && compare(c.t, after) > 0).sort((a, b) => compare(a.t, b.t)),
    beside: (face) => [face - 1, face + 1].filter((f) => f >= 0 && f <= 9),
    heldBefore: (face, c) => { const before = all.filter((x) => x.face === face && compare(x.t, c.t) < 0).sort((a, b) => compare(a.t, b.t)).pop(); return before ? before.value : first(face); },
  };
  return { ...rec, move: (k) => nextFollowing(rec, changes[k][2], day(changes[k][0]), changes[k][1]) };
}
const at = (t: Instant | null): number | null => (t ? t.day : null);

test('what follows on from a change', () => {
  assert.equal(at(row([[0, 'W', [1, 2]]]).move(0)), null, 'alone: nothing follows');
  assert.equal(at(row([[0, 'W', [1]], [30, 'W', [2]]]).move(0)), 30, 'the same owner goes on beside it');
  assert.equal(at(row([[0, 'W', [1]], [30, 'W', [2]], [60, 'W', [3]]]).move(0)), 30, 'the first of those that follow');
  assert.equal(at(row([[0, 'W', [1]], [30, 'W', [2]], [60, 'W', [3]]]).move(1)), 60);
  assert.equal(at(row([[0, 'W', [1]], [30, 'W', [5]]]).move(0)), null, 'the same owner elsewhere does not count');
  assert.equal(at(row([[0, 'W', [1]], [30, 'E', [2]]]).move(0)), null, 'another owner beside it does not count');
  assert.equal(at(row([[0, 'W', [1, 2, 3]], [30, 'E', [3]]]).move(0)), 30, 'another owner takes some of its land');
  assert.equal(at(row([[0, 'W', [1, 2]], [20, 'E', [8]], [40, 'M', [2]]]).move(0)), 40, 'the loser takes some back; a change elsewhere in between does not count');
  assert.equal(at(row([[0, 'W', [1]], [0, 'W', [2]]]).move(0)), null, 'the same day: neither follows the other');
  assert.equal(at(row([[0, 'W', [1]], [0, 'E', [1]]]).move(0)), null, 'the same day, the same land');
  assert.equal(at(row([[0, 'W', [1, 2]], [30, 'W', [1, 2]]]).move(0)), 30, 'the same land recorded again for the same owner: the later record is drawn in its place, so it follows on');
  assert.equal(at(row([[0, 'W', [1, 2]], [30, 'W', [2, 3]]]).move(0)), 30, 'a step drawn overlapping: the new land beside it counts');
  assert.equal(at(row([[0, 'W', [1]], [30, 'W', [0]]], (f) => (f === 0 ? 'W' : 'M')).move(0)), null, 'land beside it that was its owner\'s already is no step');
  assert.equal(at(row([[0, null, [1, 2]], [30, null, [3]]]).move(0)), 30, 'land let go to nobody, and more of it beside');
  assert.equal(at(row([[0, 'W', [1]], [50, 'W', [2]], [30, 'E', [1]]]).move(0)), 30, 'the earliest, whichever kind');
});

test('a stage of an event that lasts', () => {
  assert.equal(at(stageArrival(day(120), day(30))), 30, 'until the next step of its advance');
  assert.equal(at(stageArrival(day(120), null)), 120, 'the last one until the event ends');
  assert.equal(at(stageArrival(day(120), day(200))), 120, 'never past the event\'s end');
  assert.equal(stageArrival(null, day(30)), null, 'an event without an end: it does not move, as before');
  assert.equal(stageArrival(null, null), null);
});

test('a move in a film that animates every change', () => {
  // Alone: its seconds.
  assert.equal(filmLength(1.5, { since: 0.5, sinceNext: null }), 1.5);
  assert.equal(filmProgress(1.5, { since: 0.75, sinceNext: null }), 0.5);
  // Two far apart (the next sets off 5 s after it): its seconds.
  assert.equal(filmLength(1.5, { since: 1, sinceNext: -4 }), 1.5);
  // Two closer than the film's seconds (0.6 s apart): it arrives as the next sets off, seen from any frame.
  for (const since of [0, 0.2, 0.6, 3]) assert.ok(Math.abs(filmLength(1.5, { since, sinceNext: since - 0.6 }) - 0.6) < 1e-12);
  assert.ok(Math.abs(filmProgress(1.5, { since: 0.3, sinceNext: -0.3 }) - 0.5) < 1e-12);
  assert.ok(filmProgress(1.5, { since: 0.6, sinceNext: 0 }) >= 1, 'arrived as the next sets off');
  // The next change lies beyond the film's end: it does not shorten the move.
  assert.equal(filmLength(1.5, { since: 0.2, sinceNext: -Infinity }), 1.5);
  // The film ends inside the move (1 s after it set off): it arrives on the last frame.
  assert.equal(filmLength(1.5, { since: 0.25, sinceNext: null, toEnd: 0.75 }), 1);
  assert.equal(filmProgress(1.5, { since: 1, sinceNext: null, toEnd: 0 }), 1, 'the last frame shows it arrived');
  assert.ok(Math.abs(filmProgress(1.5, { since: 0.5, sinceNext: null, toEnd: 0.5 }) - 0.5) < 1e-12);
  // Both: the sooner of the two.
  assert.ok(Math.abs(filmLength(1.5, { since: 0.1, sinceNext: -0.3, toEnd: 2 }) - 0.4) < 1e-12);
  // Not yet; over; before the film; a move with no time at all.
  assert.ok(filmProgress(1.5, { since: -0.5, sinceNext: null }) < 0);
  assert.ok(filmProgress(1.5, { since: 2, sinceNext: null }) >= 1);
  assert.ok(filmProgress(1.5, { since: Infinity, sinceNext: Infinity }) >= 1);
  assert.ok(filmProgress(1.5, { since: 0, sinceNext: 0 }) >= 1, 'the next sets off on the same frame: over at once');
  // A frame exactly on the date (the film's clock answers a hair below zero there): setting off, not done.
  assert.equal(filmProgress(1.5, { since: -4e-6, sinceNext: null }), 0);
  // Only forward: through a move, frame after frame, never back.
  let last = -1;
  for (let f = 0; f <= 40; f++) { const since = f / 24 - 0.2; const p = Math.min(1, Math.max(0, filmProgress(1.5, { since, sinceNext: since - 0.9, toEnd: (40 - f) / 24 }))); assert.ok(p >= last); last = p; }
  assert.equal(last, 1);
});

test('one place decides for what was made before', () => {
  assert.equal(inTurn(true), true);
  assert.equal(inTurn(false), false);
  assert.equal(inTurn(undefined), KEPT_TAKE_THE_NEW_TIMING);
  assert.deepEqual(recordedNow<{ style: string; inTurn?: boolean }>({ style: 'border' }), { style: 'border', inTurn: true });
});

// ---- through the engine: West, then strips of Middle's land eastward, each 3° wide
const D = (m: number, d = 1) => gregorian.fromCivil({ year: 1940, month: m, day: d });
function theatre(end: Instant | null) {
  const world = new World();
  const space = cmd.seedProject(world, 'Moves').result.spaceId;
  const layer = world.all('layer')[0].id;
  const engine = new Engine(world);
  const owner = (name: string) => cmd.createEntity(world, { type_id: 'polity', name }).result;
  const W = owner('West'), M = owner('Middle'), E = owner('East');
  const box = (w: number, e: number) => ring([[w, 0], [e, 0], [e, 4], [w, 4]]);
  const paintAt = (w: number, e: number, value: string | null, mode: cmd.EditMode, transition: TransitionSpec | null = null) =>
    cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: box(w, e), value, snap: 1e-7, mode, transition });
  paintAt(0, 3, W, { kind: 'correct', t: instant(-Infinity, 0) });
  paintAt(3, 15, M, { kind: 'correct', t: instant(-Infinity, 0) });
  paintAt(15, 18, E, { kind: 'correct', t: instant(-Infinity, 0) });
  const ev = cmd.createEvent(world, { name: 'War', start: D(3), end }).result;
  /** Strip k (1 to 4) of Middle's land to an owner on a date, as a stage of the event. */
  const stage = (k: number, value: string | null, at: Instant, transition: TransitionSpec | null, k2 = k) => {
    const before = new Set(world.all('effect').map((f) => f.id));
    paintAt(3 * k, 3 * k2 + 3, value, { kind: 'new', eventId: ev, at }, transition);
    return world.all('effect').find((f) => !before.has(f.id))!.id;
  };
  /** The change that holds strip k at the end of everything, and the state of the strip on a date. */
  const face = (k: number) => world.arrangement(space).locate(lonLatToVec(3 * k + 1.5, 2));
  const of = (k: number) => engine.latest(space, layer, face(k), gregorian.fromCivil({ year: 3000, month: 1, day: 1 }))!;
  const stateAt = (k: number, t: Instant) => engine.partitionState(space, layer, t).get(face(k))!;
  return { world, engine, space, layer, ev, W, M, E, stage, of, stateAt, face };
}
const same = (a: Instant | null, b: Instant | null) => (a && b ? compare(a, b) === 0 : a === b);
const TURN: TransitionSpec = { style: 'border', easing: 'smooth', inTurn: true };
const OLD: TransitionSpec = { style: 'border', easing: 'smooth', inTurn: false };

test('stages of an event: each until the next step of its advance, the last until the event ends', () => {
  const h = theatre(D(7));
  for (let k = 1; k <= 4; k++) h.stage(k, h.W, D(2 + k), TURN);
  for (let k = 1; k <= 3; k++) assert.ok(same(h.of(k).end, D(3 + k)), `step ${k} arrives when step ${k + 1} sets off`);
  assert.ok(same(h.of(4).end, D(7)), 'the last arrives when the event ends');
  // Half way through step 2, step 1 has arrived and step 3 has not set off.
  const mid = D(4, 16);
  assert.equal(h.stateAt(1, mid).transition, undefined);
  assert.equal(h.stateAt(1, mid).value, h.W);
  const st = h.stateAt(2, mid);
  assert.ok(st.transition && Math.abs(st.transition.progress - 0.5) < 0.02, 'step 2 is half way');
  assert.equal(h.stateAt(3, mid).value, h.M);
  // On the day a step sets off the one before it is done.
  assert.equal(h.stateAt(2, D(5)).transition, undefined);
  assert.ok(h.stateAt(3, D(5)).transition);
  // The moments at which something changes: the four dates and the event's end, each once.
  assert.deepEqual(h.engine.changeInstants().map((t) => t.day), [D(3), D(4), D(5), D(6), D(7)].map((t) => t.day));
});

test('what was recorded before is timed as before: every stage until the event ends', () => {
  const h = theatre(D(7));
  for (let k = 1; k <= 4; k++) h.stage(k, h.W, D(2 + k), OLD);
  for (let k = 1; k <= 4; k++) assert.ok(same(h.of(k).end, D(7)));
  // (Without a word of its own, the standing answer decides.)
  const g = theatre(D(7));
  for (let k = 1; k <= 2; k++) g.stage(k, g.W, D(2 + k), { style: 'border', easing: 'smooth' });
  assert.ok(same(g.of(1).end, KEPT_TAKE_THE_NEW_TIMING ? D(4) : D(7)));
});

test('a length set by hand is left exactly as it is', () => {
  const h = theatre(D(9));
  h.stage(1, h.W, D(3), { ...TURN, for: { n: 3, unit: 'month' } });
  h.stage(2, h.W, D(4), TURN);
  h.stage(3, h.W, D(5), { ...TURN, until: [D(8).day, D(8).ms] });
  h.stage(4, h.W, D(6), TURN);
  assert.ok(same(h.of(1).end, D(6)), 'three months, though the next step sets off after one');
  assert.equal(h.of(1).transition?.byHand, true);
  assert.ok(same(h.of(2).end, D(5)), 'the stage between them is timed in turn');
  assert.equal(h.of(2).transition?.byHand, undefined);
  assert.ok(same(h.of(3).end, D(8)), 'until its date, though the next step sets off before');
  assert.ok(same(h.of(4).end, D(9)));
});

test('another owner taking part of the land; a change elsewhere; the same day', () => {
  const h = theatre(D(9));
  h.stage(1, h.W, D(3), TURN, 2);                 // West takes strips 1 and 2
  h.stage(4, h.E, D(4), TURN);                    // East takes strip 4: elsewhere, another owner
  h.stage(2, h.E, D(5), TURN);                    // East takes strip 2 from West
  h.stage(3, h.E, D(5), TURN);                    // and strip 3 on the same day
  const west = h.engine.latest(h.space, h.layer, h.face(1), D(9))!;
  assert.ok(same(west.end, D(5)), 'West\'s move arrives when East takes some of its land, not when East moves elsewhere');
  assert.ok(same(h.of(4).end, D(5)), 'East\'s first step arrives when its next step beside it sets off');
  assert.ok(same(h.of(2).end, D(9)) && same(h.of(3).end, D(9)), 'two steps of one day do not follow on from one another');
});

test('an event without an end: a stage happens at once, as before', () => {
  const h = theatre(null);
  h.stage(1, h.W, D(3), TURN);
  assert.ok(same(h.of(1).end, D(3)), 'alone: at once, as before');
  assert.equal(h.stateAt(1, D(3, 10)).transition, undefined);
  h.stage(2, h.W, D(4), TURN);
  assert.ok(same(h.of(1).end, D(3)), 'with a next step too');
  assert.equal(h.stateAt(1, D(3, 16)).transition, undefined);
  assert.ok(same(h.of(2).end, D(4)));
  // Before the planner such a move was dropped.
  const g = theatre(null);
  g.stage(1, g.W, D(3), OLD); g.stage(2, g.W, D(4), OLD);
  assert.equal(g.of(1).transition, null);
});

test('editing later changes moves the arrivals, with no compiling anew, and states follow', () => {
  Engine.verify = true;
  try {
    const h = theatre(D(7));
    const ids = [1, 2, 3].map((k) => h.stage(k, h.W, D(2 + k), TURN));
    const compiled = h.engine.stats.compiled;
    assert.ok(same(h.of(1).end, D(4)) && same(h.of(2).end, D(5)) && same(h.of(3).end, D(7)));
    // A state on 20 April: step 1 done, step 2 under way.
    assert.equal(h.stateAt(1, D(4, 20)).transition, undefined);
    // The second step deleted: the first now lasts until the event ends (nothing follows on from it: strip 3 does not touch strip 1).
    cmd.deleteEffect(h.world, ids[1]);
    assert.ok(same(h.of(1).end, D(7)), 'nothing follows on from step 1 now');
    assert.ok(h.stateAt(1, D(4, 20)).transition, 'and on 20 April it is under way again');
    // A step put between them, later than both were: step 1 until then.
    h.stage(2, h.W, D(5, 15), TURN);
    assert.ok(same(h.of(1).end, D(5, 15)));
    assert.ok(same(h.of(2).end, D(7)), 'strip 3 was taken before it: nothing follows');
    assert.ok(same(h.of(3).end, D(5, 15)), 'step 3 (1 May) is followed by the step put beside it');
    // The event's end moved: the last arrival moves with it.
    cmd.updateEvent(h.world, h.ev, { end: D(6, 10) });
    assert.ok(same(h.of(2).end, D(6, 10)));
    // Going backward and forward through the dates gives the states a fresh engine gives (checked by Engine.verify).
    for (const t of [D(7, 2), D(5, 20), D(5, 1), D(3, 10), D(4, 20), D(6, 1), D(2, 1), D(6, 20)]) for (let k = 1; k <= 3; k++) h.stateAt(k, t);
    assert.equal(h.engine.stats.compiled, compiled, 'history was followed, not compiled anew');
  } finally { Engine.verify = false; }
});

test('the engine tells what follows on from a plain change too (for a film that animates every change)', () => {
  const h = theatre(null);
  const plain = (k: number, value: string | null, at: Instant) => {
    const ev = cmd.createEvent(h.world, { name: `Step ${k}`, start: at, end: null }).result;
    cmd.paintTerritory(h.world, h.engine, { spaceId: h.space, layerId: h.layer, ring: ring([[3 * k, 0], [3 * k + 3, 0], [3 * k + 3, 4], [3 * k, 4]]), value, snap: 1e-7, mode: { kind: 'new', eventId: ev }, transition: null });
  };
  plain(1, h.W, D(3)); plain(2, h.W, D(4)); plain(4, h.E, D(4, 10)); plain(3, h.W, D(6));
  assert.ok(same(h.engine.followerOf(h.space, h.layer, h.of(1)), D(4)));
  assert.ok(same(h.engine.followerOf(h.space, h.layer, h.of(2)), D(6)));
  assert.equal(h.engine.followerOf(h.space, h.layer, h.of(3)), null);
  assert.equal(h.engine.followerOf(h.space, h.layer, h.of(4)), null, 'West coming up beside East\'s land is not East\'s next step');
  assert.ok(same(h.of(1).end, D(3)), 'a plain change stays at once on the record');
});
