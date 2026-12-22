// Step 3 of the overhaul of border transitions (docs/research/borders/PLAN.md section 4, points 4 and 5; D9004): what
// the engine keeps and tells for moves that overlap. A length set by hand is kept or cut by the switch ("A length I
// set is never cut short"); the moves that keep their length are told (`handMoves`); a parcel's later records are
// told (`laterOn`); land recorded twice for one owner at the same instant belongs to the first record (`landOf`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepsLength } from '../src/domain/border-moves.ts';
import { stretchFor } from '../src/render-engine/front-moves.ts';
import { World } from '../src/world-model/world.ts';
import { Engine, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, compare, instant, type Instant } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { ring } from './helpers.ts';

const D = (m: number, d = 1) => gregorian.fromCivil({ year: 1940, month: m, day: d });
const same = (a: Instant | null, b: Instant | null) => (a && b ? compare(a, b) === 0 : a === b);
const TURN: TransitionSpec = { style: 'border', easing: 'smooth', inTurn: true };

function theatre() {
  const world = new World();
  const space = cmd.seedProject(world, 'Layers').result.spaceId;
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
  const ev = cmd.createEvent(world, { name: 'War', start: D(3), end: D(12) }).result;
  /** Strips k to k2 (1 to 4) of Middle's land to an owner on a date. */
  const stage = (k: number, k2: number, value: string | null, at: Instant, transition: TransitionSpec) => {
    const before = new Set(world.all('effect').map((f) => f.id));
    paintAt(3 * k, 3 * k2 + 3, value, { kind: 'new', eventId: ev, at }, transition);
    return world.all('effect').find((f) => !before.has(f.id))!.id;
  };
  const face = (k: number) => world.arrangement(space).locate(lonLatToVec(3 * k + 1.5, 2));
  return { world, engine, space, layer, W, M, E, stage, face };
}

test('the switch: its own word, else the project\'s, else kept', () => {
  assert.equal(keepsLength(undefined, undefined), true);
  assert.equal(keepsLength(undefined, false), false);
  assert.equal(keepsLength(true, false), true);
  assert.equal(keepsLength(false, true), false);
  assert.equal(keepsLength(null, null), true);
});

test('a kept length goes on under a later change; the engine tells which moves keep theirs', () => {
  const h = theatre();
  const slow = h.stage(1, 3, h.W, D(3), { ...TURN, for: { n: 6, unit: 'month' } });
  const cut = h.stage(3, 3, h.E, D(5), TURN);
  // The slow move keeps its end on all its land, also where East has taken some since.
  const hand = h.engine.handMoves(h.layer);
  assert.equal(hand.length, 1);
  assert.equal(hand[0].effectId, slow);
  assert.ok(same(hand[0].end, D(9)));
  assert.equal(hand[0].transition?.byHand, true);
  // The top record of strip 3 in June is East's; beneath it, West's, still under way.
  const top = h.engine.latest(h.space, h.layer, h.face(3), D(6))!;
  assert.equal(top.effectId, cut);
  const under = h.engine.latest(h.space, h.layer, h.face(3), D(6), top)!;
  assert.equal(under.effectId, slow);
  assert.ok(compare(under.end!, D(6)) > 0);
  // What comes later on a parcel, in order.
  assert.deepEqual(h.engine.laterOn(h.space, h.layer, h.face(3), D(3)).map((a) => a.effectId), [cut]);
  assert.deepEqual(h.engine.laterOn(h.space, h.layer, h.face(1), D(3)), []);
});

test('the switch off: the length is cut at what follows, for this change alone', () => {
  const h = theatre();
  h.stage(1, 3, h.W, D(3), { ...TURN, for: { n: 6, unit: 'month' }, keep: false });
  h.stage(3, 3, h.E, D(5), TURN);
  const west = h.engine.latest(h.space, h.layer, h.face(1), D(12))!;
  assert.ok(same(west.end, D(5)), 'done when East sets off');
  assert.equal(west.transition?.byHand, undefined);
  assert.equal(h.engine.handMoves(h.layer).length, 0);
  // Nothing follows: the whole length is kept though the switch is off.
  const g = theatre();
  g.stage(1, 2, g.W, D(3), { ...TURN, for: { n: 6, unit: 'month' }, keep: false });
  assert.ok(same(g.engine.latest(g.space, g.layer, g.face(1), D(12))!.end, D(9)));
});

test('what was recorded before the planner is never cut', () => {
  const h = theatre();
  h.stage(1, 3, h.W, D(3), { style: 'border', easing: 'smooth', inTurn: false, for: { n: 6, unit: 'month' }, keep: false });
  h.stage(3, 3, h.E, D(5), TURN);
  assert.ok(same(h.engine.latest(h.space, h.layer, h.face(1), D(12))!.end, D(9)));
  // (The engine lists it among the kept lengths; the picture leaves it alone by its marker: front-layers.ts.)
  assert.ok(!h.engine.handMoves(h.layer)[0].transition?.inTurn);
});

test('a move that waits long takes longer, never more than twice its time', () => {
  assert.ok(stretchFor(0.8) > 1);
  assert.ok(stretchFor(0.8) < stretchFor(1.5));
  for (const f of [0.76, 1, 2, 10]) assert.ok(stretchFor(f) <= f + 1 + 1e-9, `first land at ${f}: done within its own time after`);
});
