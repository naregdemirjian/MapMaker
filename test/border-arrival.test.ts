// Step 4 of the overhaul of border transitions (docs/research/borders/PLAN.md section 6; D9005): when a change's
// move arrives, as the user says it. The choices and what each writes into the record (domain/border-arrival.ts);
// "later by" kept as said and worked out by the engine from history as it stands; "at once, it never moves".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrivalIn, withAlone, withArrival, withKeep, withRoutine, withStyle, byHand, movesSpec, spanWords } from '../src/domain/border-arrival.ts';
import { World } from '../src/world-model/world.ts';
import { Engine, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, compare, instant, type Instant } from '../src/core-time/index.ts';
import { ring } from './helpers.ts';

const D = (m: number, d = 1, y = 1940) => gregorian.fromCivil({ year: y, month: m, day: d });
const same = (a: Instant | null | undefined, b: Instant | null) => (a && b ? compare(a, b) === 0 : a === b);
const TURN: TransitionSpec = { style: 'border', easing: 'smooth', inTurn: true };
// (Everything the engine follows from edit to edit is also compiled afresh and must agree.)
Engine.verify = true;

function theatre(end: Instant | null = D(12)) {
  const world = new World();
  const space = cmd.seedProject(world, 'Arrival').result.spaceId;
  const layer = world.all('layer')[0].id;
  const engine = new Engine(world);
  const owner = (name: string) => cmd.createEntity(world, { type_id: 'polity', name }).result;
  const W = owner('West'), M = owner('Middle'), E = owner('East');
  const box = (w: number, e: number, s = 0, n = 4) => ring([[w, s], [e, s], [e, n], [w, n]]);
  const paint = (r: ReturnType<typeof box>, value: string | null, mode: cmd.EditMode, transition: TransitionSpec | null = null) => {
    const before = new Set(world.all('effect').map((f) => f.id));
    cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: r, value, snap: 1e-7, mode, transition });
    return world.all('effect').find((f) => !before.has(f.id))?.id ?? '';
  };
  paint(box(0, 3), W, { kind: 'correct', t: instant(-Infinity, 0) });
  paint(box(3, 15), M, { kind: 'correct', t: instant(-Infinity, 0) });
  paint(box(15, 18), E, { kind: 'correct', t: instant(-Infinity, 0) });
  const ev = cmd.createEvent(world, { name: 'War', start: D(3), end }).result;
  const take = (w: number, e: number, s: number, n: number, value: string | null, at: Instant, transition: TransitionSpec | null = null) => paint(box(w, e, s, n), value, { kind: 'new', eventId: ev, at }, transition);
  const set = (id: string, spec: TransitionSpec | null) => { cmd.setEffectTransition(world, id, spec); };
  const spec = (id: string) => { const t = world.get('effect', id)!.transition; return t ? JSON.parse(t) as TransitionSpec : null; };
  return { world, engine, space, layer, W, M, E, ev, take, set, spec, paint, box };
}

test('what a record says of its arrival, and back', () => {
  assert.deepEqual(arrivalIn(null), { kind: 'auto' });
  assert.deepEqual(arrivalIn({ style: 'instant' }), { kind: 'auto' });
  assert.deepEqual(arrivalIn({ style: 'instant', never: true }), { kind: 'never' });
  assert.deepEqual(arrivalIn({ ...TURN }), { kind: 'auto' });
  assert.deepEqual(arrivalIn({ ...TURN, later: { n: 2, unit: 'month' } }), { kind: 'later', n: 2, unit: 'month' });
  assert.deepEqual(arrivalIn({ ...TURN, for: { n: 3, unit: 'month' } }), { kind: 'for', n: 3, unit: 'month' });
  assert.deepEqual(arrivalIn({ ...TURN, until: [10, 0] }), { kind: 'until', until: [10, 0] });
  assert.ok(byHand({ kind: 'later', n: 1, unit: 'day' }) && !byHand({ kind: 'auto' }) && !byHand({ kind: 'never' }));
  assert.equal(spanWords(1, 'month'), '1 month');
  assert.equal(spanWords(2, 'month'), '2 months');
});

test('a plain change told to take longer starts to move as new work; Automatic takes it back to nothing', () => {
  const later = withArrival(null, { kind: 'later', n: 2, unit: 'month' });
  assert.deepEqual(later, { style: 'border', easing: 'smooth', inTurn: true, later: { n: 2, unit: 'month' } });
  assert.equal(withArrival(null, { kind: 'auto' }), null);
  assert.deepEqual(withArrival(later, { kind: 'auto' }), { style: 'border', easing: 'smooth', inTurn: true });
  assert.deepEqual(withArrival(later, { kind: 'for', n: 3, unit: 'month' }), { style: 'border', easing: 'smooth', inTurn: true, for: { n: 3, unit: 'month' } });
  assert.deepEqual(withArrival(later, { kind: 'never' }), { style: 'instant', never: true });
});

test('an older change keeps its way of moving, where it starts and its routine, whatever arrival it is given', () => {
  const old: TransitionSpec = { style: 'advance', origin: [10, 20], origins: [[11, 21]], easing: 'smooth', for: { n: 1, unit: 'year' }, next: true };
  const got = withArrival(old, { kind: 'later', n: 2, unit: 'month' })!;
  assert.deepEqual(got, { style: 'advance', origin: [10, 20], origins: [[11, 21]], easing: 'smooth', later: { n: 2, unit: 'month' } });
  assert.equal(got.inTurn, undefined, 'old work stays old work');
  assert.deepEqual(withArrival({ ...old, keep: false }, { kind: 'until', until: [5, 0] }), { style: 'advance', origin: [10, 20], origins: [[11, 21]], easing: 'smooth', keep: false, until: [5, 0] });
  // Switched over by hand, and back exactly.
  const plain: TransitionSpec = { style: 'border', easing: 'smooth', for: { n: 3, unit: 'month' } };
  assert.deepEqual(withRoutine(plain, true), { ...plain, inTurn: true });
  assert.deepEqual(withRoutine(withRoutine(plain, true), false), plain);
  assert.deepEqual(withKeep({ ...TURN, for: { n: 1, unit: 'month' } }, false).keep, false);
});

test('"On its own date instead" (D9017): a word of its own beside the arrival, whatever that is; a plain change stays plain', () => {
  const plain = withAlone(null, true)!;
  assert.deepEqual(plain, { style: 'instant', alone: true });
  assert.ok(!movesSpec(plain) && arrivalIn(plain).kind === 'auto', 'it does not move by itself, and arrives by itself');
  assert.equal(withAlone(plain, false), null, 'and back to nothing');
  assert.deepEqual(withArrival(plain, { kind: 'auto' }), plain);
  const later = withArrival(plain, { kind: 'later', n: 2, unit: 'month' });
  assert.deepEqual(later, { ...TURN, alone: true, later: { n: 2, unit: 'month' } });
  assert.deepEqual(withArrival(later, { kind: 'auto' }), { ...TURN, alone: true });
  assert.deepEqual(withAlone(later, false), { ...TURN, later: { n: 2, unit: 'month' } });
  assert.deepEqual(withAlone({ style: 'instant', never: true }, false), { style: 'instant', never: true });
  // The engine reads it, also when it is ticked and unticked; when the change arrives is as it was.
  const h = theatre(null), id = h.take(3, 9, 0, 4, h.W, D(3)), was = h.engine.arrivalOf(id)!;
  assert.equal(h.engine.goesAlone(id), false);
  h.set(id, withAlone(h.spec(id), true));
  assert.equal(h.engine.goesAlone(id), true);
  const now = h.engine.arrivalOf(id)!;
  assert.ok(same(now.t, was.t) && same(now.end, was.end) && !h.engine.neverMoves(id));
  h.set(id, withAlone(h.spec(id), false));
  assert.equal(h.engine.goesAlone(id), false);
});

test('another way of moving chosen: what was said of the arrival stays as said', () => {
  const at = { origin: (): [number, number] => [10, 50], endless: true };
  const told: TransitionSpec = { style: 'border', easing: 'smooth', inTurn: true, later: { n: 2, unit: 'month' }, keep: false, alone: true };
  assert.deepEqual(withStyle(told, 'dissolve', at), { style: 'dissolve', easing: 'smooth', later: { n: 2, unit: 'month' }, keep: false, alone: true, inTurn: true });
  assert.deepEqual(withStyle(told, 'advance', at), { style: 'advance', origin: [10, 50], easing: 'smooth', later: { n: 2, unit: 'month' }, keep: false, alone: true, inTurn: true });
  // Automatic chosen by hand stays Automatic; a plain change that starts to move in an event without an end takes a year, as before.
  assert.deepEqual(withStyle({ style: 'border', easing: 'smooth', inTurn: true }, 'fade', at), { style: 'fade', inTurn: true });
  assert.deepEqual(withStyle(null, 'border', at), { style: 'border', easing: 'smooth', for: { n: 1, unit: 'year' }, inTurn: true });
  assert.deepEqual(withStyle(null, 'border', { ...at, endless: false }), { style: 'border', easing: 'smooth', inTurn: true });
  // Made before the overhaul: as it was.
  assert.deepEqual(withStyle({ style: 'border', easing: 'smooth' }, 'fade', at), { style: 'fade', for: { n: 1, unit: 'year' } });
  assert.deepEqual(withStyle({ style: 'advance', origin: [1, 2], origins: [[1, 2], [3, 4]], for: { n: 3, unit: 'month' }, next: true }, 'advance', at), { style: 'advance', origin: [1, 2], easing: 'smooth', for: { n: 3, unit: 'month' }, next: true, origins: [[1, 2], [3, 4]] });
  // At once: a plain change again, still on its own date where told so.
  assert.equal(withStyle({ style: 'border', for: { n: 1, unit: 'year' } }, 'instant', at), null);
  assert.deepEqual(withStyle(told, 'instant', at), { style: 'instant', alone: true });
});

test('the user\'s example: two changes on one day; one told "later by 2 months" arrives two months later, the other is untouched', () => {
  const h = theatre(null);
  const north = h.take(3, 15, 2, 4, h.W, D(3)), south = h.take(3, 15, 0, 2, h.W, D(3));
  for (const id of [north, south]) { const a = h.engine.arrivalOf(id)!; assert.ok(same(a.t, D(3)) && same(a.end, D(3)) && same(a.automatic, D(3))); }
  h.set(south, withArrival(h.spec(south), { kind: 'later', n: 2, unit: 'month' }));
  const a = h.engine.arrivalOf(south)!;
  assert.ok(same(a.t, D(3)) && same(a.end, D(5)), 'two months later than by itself');
  assert.ok(same(a.automatic, D(3)));
  assert.ok(same(h.engine.arrivalOf(north)!.end, D(3)), 'the other is untouched');
  assert.equal(h.spec(north), null);
  // It is a length set by hand: kept, and told as such.
  assert.deepEqual(h.engine.handMoves(h.layer).map((x) => x.effectId), [south]);
});

test('"later by" is so much later than Automatic, and stays so when the history around it changes', () => {
  const h = theatre(D(12));
  // A stage: by itself it arrives when the change that follows on from it sets off (1 June), at the latest at the event's end.
  const first = h.take(3, 9, 0, 4, h.W, D(3), TURN);
  const ev2 = cmd.createEvent(h.world, { name: 'The next step', start: D(6), end: D(12) }).result;
  h.paint(h.box(9, 15, 0, 4), h.W, { kind: 'new', eventId: ev2 }, TURN);
  assert.ok(same(h.engine.arrivalOf(first)!.end, D(6)));
  h.set(first, withArrival(h.spec(first), { kind: 'later', n: 2, unit: 'month' }));
  let a = h.engine.arrivalOf(first)!;
  assert.ok(same(a.automatic, D(6)) && same(a.end, D(8)), 'two months after the next step sets off');
  // The next step moved a month later: it is still two months later than by itself.
  cmd.updateEvent(h.world, ev2, { start: D(7) });
  a = h.engine.arrivalOf(first)!;
  assert.ok(same(a.automatic, D(7)) && same(a.end, D(9)), 'kept as said');
  // With the keeping off it is sped up to have arrived when the next sets off.
  h.set(first, withKeep(h.spec(first)!, false));
  assert.ok(same(h.engine.arrivalOf(first)!.end, D(7)));
  assert.equal(h.engine.handMoves(h.layer).length, 0);
});

test('an older change told "later by": so much after its event ends, by the routine of before', () => {
  const h = theatre(D(12));
  const old = h.take(3, 9, 0, 4, h.W, D(3), { style: 'border', easing: 'smooth' });
  h.take(9, 15, 0, 4, h.W, D(6), { style: 'border', easing: 'smooth' });
  assert.ok(same(h.engine.arrivalOf(old)!.end, D(12)), 'as before: until its event ends');
  h.set(old, withArrival(h.spec(old), { kind: 'later', n: 1, unit: 'month' }));
  assert.ok(same(h.engine.arrivalOf(old)!.end, D(1, 1, 1941)));
  assert.equal(h.spec(old)!.inTurn, undefined);
});

test('"at once, it never moves" is told to films; a plain change is not', () => {
  const h = theatre(null);
  const a = h.take(3, 9, 0, 4, h.W, D(3)), b = h.take(9, 15, 0, 4, h.W, D(4));
  h.set(a, withArrival(h.spec(a), { kind: 'never' }));
  assert.equal(h.engine.neverMoves(a), true);
  assert.equal(h.engine.neverMoves(b), false);
  assert.ok(same(h.engine.arrivalOf(a)!.end, D(3)));
  h.set(a, withArrival(h.spec(a), { kind: 'auto' }));
  assert.equal(h.engine.neverMoves(a), false);
  assert.equal(h.spec(a), null);
});

test('several changes set together are one step', () => {
  const h = theatre(null);
  const a = h.take(3, 9, 0, 4, h.W, D(3)), b = h.take(9, 15, 0, 4, h.W, D(3));
  cmd.setEffectTransitions(h.world, [[a, withArrival(null, { kind: 'for', n: 3, unit: 'month' })], [b, withArrival(null, { kind: 'for', n: 3, unit: 'month' })]], 'Two changes');
  assert.deepEqual(h.spec(a), h.spec(b));
  assert.ok(same(h.engine.arrivalOf(a)!.end, D(6)) && same(h.engine.arrivalOf(b)!.end, D(6)));
});

test('the recording bar: Automatic records nothing; "later by" and "never" record as the box does', async () => {
  const { recordTransition } = await import('../src/ui/record-length.ts');
  const base = { style: 'border' as const, n: 2, unit: 'month' as const };
  assert.equal(recordTransition({ ...base, when: 'instant' }, null), null);
  assert.deepEqual(recordTransition({ ...base, when: 'later' }, null), { style: 'border', easing: 'smooth', later: { n: 2, unit: 'month' }, inTurn: true });
  assert.deepEqual(recordTransition({ ...base, when: 'never' }, null), { style: 'instant', never: true });
  assert.deepEqual(recordTransition({ ...base, when: 'for' }, null), { style: 'border', easing: 'smooth', for: { n: 2, unit: 'month' } });
});
