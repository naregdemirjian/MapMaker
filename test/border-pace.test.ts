// The pace of border moves (docs/research/borders/PLAN.md, section 4, points 3 and 7; D9006): which change is the
// next step of an advance, how a step of a run eases, how long a run's last step takes, and how far behind the dates
// a fast film's steady flow is. The planner is pure: a made-up record first, then small histories through the engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, pacedEase, easeSetOff, easeArrive, uneaseSetOff, uneaseArrive, lastStepSeconds, flowLag, lagAt, lagOf, inFlow, AT_SPEED, BEHIND_AT_MOST, TOO_FAST, type Lag, type MoveRecord, type LaterChange } from '../src/domain/border-moves.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, compare, instant, addMs, type Instant } from '../src/core-time/index.ts';
import { ring } from './helpers.ts';
import { mapPlaysMoves, playTransitions, playClock } from '../src/ui/border-play.ts';

const day = (n: number): Instant => instant(n, 0);
interface Ch extends LaterChange { face: number }
function row(changes: Array<[at: number, value: string | null, faces: number[], effectId?: string]>): { step: (k: number) => number | null } {
  const all: Ch[] = changes.flatMap(([at, value, faces, effectId]) => faces.map((face) => ({ t: day(at), value, face, effectId })));
  const rec: MoveRecord<Ch> = {
    laterOn: (face, after) => all.filter((c) => c.face === face && compare(c.t, after) > 0).sort((a, b) => compare(a.t, b.t)),
    beside: (face) => [face - 1, face + 1].filter((f) => f >= 0 && f <= 9),
    heldBefore: (face, c) => { const before = all.filter((x) => x.face === face && compare(x.t, c.t) < 0).sort((a, b) => compare(a.t, b.t)).pop(); return before ? before.value : 'M'; },
  };
  return { step: (k) => nextStep(rec, changes[k][2], day(changes[k][0]), changes[k][1])?.t.day ?? null };
}

test('the next step of an advance', () => {
  assert.equal(row([[0, 'W', [1, 2]]]).step(0), null, 'alone: none');
  assert.equal(row([[0, 'W', [1, 2]], [10, 'W', [3]]]).step(0), 10, 'the same owner goes on beside it');
  assert.equal(row([[0, 'W', [1, 2]], [10, 'W', [5]]]).step(0), null, 'land elsewhere is no step');
  assert.equal(row([[0, 'W', [1, 2]], [5, 'E', [2]], [10, 'W', [3]]]).step(0), null, 'another owner takes some of it first: the run is broken');
  assert.equal(row([[0, 'W', [1, 2]], [10, 'E', [2]], [10, 'W', [3]]]).step(0), null, 'at the same moment too');
  assert.equal(row([[0, 'W', [1, 2]], [10, 'W', [3]], [20, 'E', [2]]]).step(0), 10, 'another owner after the next step: still a step');
  assert.equal(row([[0, 'W', [1, 2]], [0, 'W', [3]]]).step(0), null, 'the same day is no next step');
  // (D9012) Land the very same change gives back does not break the run (each step of the generated border shifts does); land another change takes, or one before it, does.
  assert.equal(row([[0, 'W', [1, 2], 'a'], [10, 'E', [2], 'b'], [10, 'W', [3], 'b']]).step(0), 10, 'given back by the next step itself');
  assert.equal(row([[0, 'W', [1, 2], 'a'], [10, 'E', [2], 'c'], [10, 'W', [3], 'b']]).step(0), null, 'taken by another change of that moment');
  assert.equal(row([[0, 'W', [1, 2], 'a'], [5, 'E', [2], 'b'], [10, 'W', [3], 'b']]).step(0), null, 'taken before');
});

test('a step of a run eases only at the run\'s ends', () => {
  assert.equal(pacedEase('smooth', false, false), 'smooth', 'alone: as set');
  assert.equal(pacedEase('smooth', false, true), 'setOff');
  assert.equal(pacedEase('smooth', true, true), 'linear');
  assert.equal(pacedEase('smooth', true, false), 'arrive');
  assert.equal(pacedEase('linear', true, true), 'linear', 'only a move that eases by itself is evened');
  for (const [f, g] of [[easeSetOff, uneaseSetOff], [easeArrive, uneaseArrive]] as const) {
    assert.ok(Math.abs(f(0)) < 1e-12 && Math.abs(f(1) - 1) < 1e-12);
    let last = -1;
    for (let i = 0; i <= 100; i++) { const y = f(i / 100); assert.ok(y > last - 1e-12, 'never backward'); last = y; assert.ok(Math.abs(g(y) - i / 100) < 1e-9, 'and its way back'); }
  }
  // Where a step that sets off hands on to the next, it goes at its full speed: no stop at the join.
  assert.ok(Math.abs((easeSetOff(1) - easeSetOff(0.99)) / 0.01 - AT_SPEED) < 1e-9);
  assert.ok(Math.abs((easeArrive(0.01) - easeArrive(0)) / 0.01 - AT_SPEED) < 1e-9);
  assert.ok((easeArrive(1) - easeArrive(0.99)) / 0.01 < 0.1, 'it comes to rest');
});

test('the last step keeps the run\'s pace', () => {
  // The step before took 100 of land in 2 seconds: the same land takes the last step 2 seconds, and a little for coming to rest.
  assert.ok(Math.abs(lastStepSeconds(1.5, 100, 50) - 2 * AT_SPEED) < 1e-9);
  assert.equal(lastStepSeconds(1.5, 1000, 50), 3, 'never longer than twice the seconds');
  assert.equal(lastStepSeconds(1.5, 1, 50), 0.5, 'never shorter than a third');
  assert.equal(lastStepSeconds(1.5, 100, 0), 1.5, 'no pace to keep: the seconds');
});

test('a fast film\'s steady flow', () => {
  assert.equal(inFlow(undefined), true, 'the default');
  assert.equal(inFlow('dates'), false);
  assert.deepEqual(flowLag([], 1.5), [], 'no quick steps: on the dates');
  // Three steps within a hundredth of a second, at 10 seconds; the film ends at 60.
  const lag = flowLag([{ at: 10, len: 0.005 }, { at: 10.005, len: 0.005 }, { at: 10.01, len: 0.005 }], 1.5, 60);
  assert.equal(lagAt(lag, 9), 0, 'before them: on the dates');
  const end = 10.015 + BEHIND_AT_MOST;
  assert.ok(Math.abs(lagAt(lag, end) - BEHIND_AT_MOST) < 1e-9, 'through them it falls a second and a half behind, no more');
  // Evenly: half way through, half as far behind.
  assert.ok(Math.abs(lagAt(lag, (10 + end) / 2) - BEHIND_AT_MOST / 2) < 0.01);
  let last = -Infinity;
  for (let x = 9; x < 20; x += 0.01) { const shown = x - lagAt(lag, x); assert.ok(shown >= last - 1e-9, 'the clock shown never runs backward'); assert.ok(lagAt(lag, x) <= BEHIND_AT_MOST + 1e-9 && lagAt(lag, x) >= 0); last = shown; }
  assert.equal(lagAt(lag, 20), 0, 'it catches up');
  // By the film's last frame it has caught up, whatever comes late.
  const late = flowLag([{ at: 59.6, len: 0.01 }, { at: 59.61, len: 0.01 }], 1.5, 60);
  assert.ok(lagAt(late, 60) < 1e-9, 'caught up by the last frame');
  for (let x = 59; x <= 60; x += 0.01) assert.ok(lagAt(late, x) <= 0.5 * (60 - (x - lagAt(late, x))) + 1e-6);
  // Two crowds close together: never more than the most, between them it catches up some.
  const two = flowLag([{ at: 10, len: 0.1 }, { at: 10.1, len: 0.1 }, { at: 11, len: 0.1 }, { at: 11.1, len: 0.1 }], 1.5);
  for (let x = 9; x < 20; x += 0.01) assert.ok(lagAt(two, x) <= BEHIND_AT_MOST + 1e-9);
});

test('the flow shares its time among the steps, not among their dates (D9008)', () => {
  /** How long what goes from `a` to `b` on the dates is shown for. */
  const shown = (lag: Lag, a: number, b: number): number => { let from = NaN, to = NaN; for (let x = a - 0.01; x < b + 4; x += 0.0005) { const u = x - lagAt(lag, x); if (Number.isNaN(from) && u >= a) from = x; if (Number.isNaN(to) && u >= b) to = x; } return to - from; };
  // A step of a day among steps of two hundred: seen for as long as they are.
  const uneven = [{ at: 10, len: 0.15 }, { at: 10.15, len: 0.001 }, { at: 10.151, len: 0.15 }], lag = flowLag(uneven, 1.5, 60), each = uneven.map((m) => shown(lag, m.at, m.at + m.len));
  for (const s of each) assert.ok(Math.abs(s - (0.301 + BEHIND_AT_MOST) / 3) < 0.01, each.join(', '));
  // A step within the time of another: both have their time, and no more is fallen behind than that needs.
  const within = flowLag([{ at: 10, len: 0.2 }, { at: 10.05, len: 0.01 }], 1.5, 60);
  assert.ok(shown(within, 10.05, 10.06) > 0.74 && shown(within, 10, 10.2) > 0.74);
  assert.ok(Math.max(...within.map((k) => k[1])) < BEHIND_AT_MOST);
  // The next crowd begins behind: the two share, neither goes without.
  const close = flowLag([{ at: 10, len: 0.01 }, { at: 10.01, len: 0.01 }, { at: 10.1, len: 0.001 }], 1.5, 60);
  assert.ok(shown(close, 10.1, 10.101) > 0.45 && Math.abs(shown(close, 10, 10.01) - shown(close, 10.1, 10.101)) < 0.01);
  // Far apart, each has all it needs.
  // (D9026) Steps in a film's very last pictures have no time to be shown longer; those before them keep theirs, as far as they have caught up by then.
  const last = [{ at: 10, len: 0.05 }, { at: 10.05, len: 0.05 }, { at: 10.1, len: 0.05 }, { at: 12.4, len: 0.05 }, { at: 12.45, len: 0.05 }], ends = flowLag(last, 1.5, 12.5);
  assert.ok(Math.max(...ends.map(([, l]) => l)) > 1, `with steps at the end: ${JSON.stringify(ends)}`);
  assert.ok(ends.every(([x, l]) => l <= 0.5 * Math.max(0, 12.5 - x) + 1e-6), 'and it has caught up by the last picture');
  const far = flowLag([{ at: 10, len: 0.01 }, { at: 20, len: 0.01 }], 1.5, 60);
  assert.ok(Math.abs(shown(far, 10, 10.01) - 0.75) < 0.01 && Math.abs(shown(far, 20, 20.01) - 0.75) < 0.01);
});

test('as the flow catches up with the dates, no step is shown for less than the eye needs (D9031)', () => {
  const shown = (lag: Lag, a: number, b: number): number => { let from = NaN, to = NaN; for (let x = a - 0.01; x < b + 4; x += 0.0005) { const u = x - lagAt(lag, x); if (Number.isNaN(from) && u >= a) from = x; if (Number.isNaN(to) && u >= b) to = x; } return to - from; };
  // Three quick steps, then one after another with four tenths of a second each.
  const rush = [10, 10.005, 10.01].map((at) => ({ at, len: 0.005 })), after = Array.from({ length: 12 }, (_, k) => ({ at: 10.015 + 0.4 * k, len: 0.4, seen: true }));
  const cut = flowLag(rush, 1.5, 60), lag = flowLag([...rush, ...after], 1.5, 60), end = 10.015 + 4.8;
  assert.ok(shown(cut, 10.015, 10.415) < 0.21, 'half of it, where the flow does not know of them');
  for (const m of after) assert.ok(shown(lag, m.at, m.at + m.len) > TOO_FAST - 0.005, `each is seen: ${shown(lag, m.at, m.at + m.len).toFixed(3)}`);
  for (const m of rush) assert.ok(Math.abs(shown(lag, m.at, m.at + m.len) - shown(cut, m.at, m.at + m.len)) < 0.01, 'the quick ones have what they had');
  // It catches up all the while, only more slowly; and after them as before.
  assert.ok(Math.abs(lagOf(lag, end) - (BEHIND_AT_MOST - 0.25 * 4.8)) < 0.01, `${lagOf(lag, end)}`);
  assert.equal(lagOf(lag, end + 1), 0);
  let last = -Infinity;
  for (let x = 9; x < 20; x += 0.01) { const u = x - lagAt(lag, x); assert.ok(u >= last - 1e-9, 'the clock shown never runs backward'); last = u; }
  // By a film's last picture it has caught up, whatever the steps need.
  assert.ok(lagAt(flowLag([...rush, ...after], 1.5, 12), 12) < 1e-9);
  // Without a quick step nothing falls behind; after a change of speed the same holds from there on.
  assert.deepEqual(flowLag(after, 1.5, 60), []);
  const on = flowLag(after, 1.5, undefined, { at: 10.2, lag: 0.9 });
  assert.ok(shown(on, 10.415, 10.815) > TOO_FAST - 0.005 && shown(on, 10.815, 11.215) > TOO_FAST - 0.005 && lagAt(on, 30) === 0);
});

// ---- through the engine: West takes Middle's strips one after another
function strips(days: number[], other?: { day: number; strip: number }) {
  const w = new World();
  const spaceId = cmd.seedProject(w, 'Pace').result.spaceId;
  const layerId = w.all('layer')[0].id;
  const engine = new Engine(w);
  const ent = (name: string) => cmd.createEntity(w, { type_id: 'polity', name }).result;
  const W = ent('West'), M = ent('Middle'), E = ent('East');
  const START = instant(-Infinity, 0);
  const base = gregorian.fromCivil({ year: 1900, month: 1, day: 1 });
  const paint = (x0: number, x1: number, value: string, mode: cmd.EditMode) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, 0], [x1, 0], [x1, 5], [x0, 5]]), value, snap: 1e-7, mode, transition: null });
  paint(0, 2, W, { kind: 'correct', t: START });
  paint(2, 12, M, { kind: 'correct', t: START });
  const eff: string[] = [];
  const record = (d: number, x0: number, x1: number, v: string) => {
    const before = new Set(w.all('effect').map((e) => e.id));
    const ev = cmd.createEvent(w, { name: `d${d}`, start: { ...base, day: base.day + d }, end: null }).result;
    paint(x0, x1, v, { kind: 'new', eventId: ev });
    eff.push(w.all('effect').find((e) => !before.has(e.id))!.id);
  };
  days.forEach((d, k) => record(d, 2 + 2 * k, 4 + 2 * k, W));
  if (other) record(other.day, 2 + 2 * other.strip, 4 + 2 * other.strip, E);
  const a = (k: number) => engine.assignmentsOf(eff[k])[0];
  return { w, engine, spaceId, layerId, a, eff, base };
}

test('the engine tells a run\'s steps', () => {
  const { engine, spaceId, layerId, a, eff } = strips([0, 30, 60]);
  assert.equal(engine.stepAfter(spaceId, layerId, a(0))?.effectId, eff[1]);
  assert.equal(engine.stepAfter(spaceId, layerId, a(1))?.effectId, eff[2]);
  assert.equal(engine.stepAfter(spaceId, layerId, a(2)), null, 'the last has none');
  assert.equal(engine.stepBefore(spaceId, layerId, a(0)), null, 'the first has none before (the starting map is no step)');
  assert.equal(engine.stepBefore(spaceId, layerId, a(1))?.effectId, eff[0]);
  assert.equal(engine.stepBefore(spaceId, layerId, a(2))?.effectId, eff[1]);
  assert.deepEqual(engine.changesOf(layerId).map((x) => x.effectId), eff, 'the changes of a layer, in order, the starting map left out');
});

test('another owner cutting in breaks the run there', () => {
  // East takes the first strip on day 10, before West's next step on day 30.
  const { engine, spaceId, layerId, a, eff } = strips([0, 30], { day: 10, strip: 0 });
  assert.equal(engine.stepAfter(spaceId, layerId, a(0)), null);
  assert.equal(engine.stepBefore(spaceId, layerId, a(1)), null);
  assert.equal(eff.length, 3);
});

test('History\'s Play: only a map made from now on, and its clock', () => {
  const { w, spaceId, base } = strips([0, 30]);
  assert.equal(mapPlaysMoves(w, spaceId), true, 'a map made now carries the marker');
  const row = w.get('map_space', spaceId)!;
  // (A map made before: its settings have no word on it.)
  const st = JSON.parse(row.settings); delete st.borderMoves;
  const old = { get: () => ({ ...row, settings: JSON.stringify(st) }) } as unknown as World, oldSpace = spaceId;
  assert.equal(mapPlaysMoves(old, oldSpace), false, 'a map made before plays as it did');
  assert.ok(row.settings.includes('"play":true'));
  // The clock: 5 years a second; what changed before Play began is finished; what is to come counts down.
  const at = { ...base, day: base.day + 3652 }, tr = playTransitions(w, spaceId, at, 5, base);
  assert.equal(tr.secondsSince({ ...base, day: base.day - 1 }), Infinity);
  assert.ok(Math.abs(tr.secondsSince(base) - 3652 / 365.2425 / 5) < 1e-6);
  assert.ok(tr.secondsSince({ ...base, day: base.day + 5000 }) < 0);
  assert.equal(tr.mode, 'all');
  assert.equal(tr.inTurn, true);
});

test('History\'s Play: the speed changed, and the clock running on while the date stands, never make a move jump', () => {
  const base = gregorian.fromCivil({ year: 1950, month: 1, day: 1 }), plus = (days: number) => addMs(base, Math.round(days * 86_400_000));
  const YEAR = 365.2425;
  // A year a second for a year, then a tenth of a year a second.
  const segs = [{ t: base, rate: 1 }, { t: plus(YEAR), rate: 0.1 }];
  const change = plus(YEAR / 2);
  // Just before and just after the speed changes, a move that set off half a year before is equally far.
  const a = playClock('s', plus(YEAR - 0.001), segs.slice(0, 1)).secondsSince!(change), b = playClock('s', plus(YEAR + 0.001), segs).secondsSince!(change);
  assert.ok(Math.abs(a - 0.5) < 1e-3 && Math.abs(b - 0.5) < 1e-3, `${a} and ${b}`);
  // A tenth of a year later at the slow speed: a second more.
  assert.ok(Math.abs(playClock('s', plus(YEAR * 1.1), segs).secondsSince!(change) - 1.5) < 1e-3);
  // The date standing, the clock run on by 0.7 s: so much further, and what changed before Play began is still finished.
  const on = playClock('s', plus(YEAR * 1.1), segs, 0.7);
  assert.ok(Math.abs(on.secondsSince!(change) - 2.2) < 1e-3);
  assert.equal(on.secondsSince!(plus(-10)), Infinity);
  // The flow's earlier moment: within the time run on the date stays; beyond it the date goes back at the speed of that stretch.
  const e1 = on.earlier!(0.5), e2 = on.earlier!(1.2);
  assert.equal(compare(e1.t, plus(YEAR * 1.1)), 0);
  assert.ok(Math.abs(e1.secondsSince(change) - 1.7) < 1e-3);
  assert.ok(Math.abs((e2.t.day + e2.t.ms / 86_400_000) - (base.day + YEAR * 1.05)) < 0.01, 'half a second back at a tenth of a year a second');
  assert.ok(Math.abs(e2.secondsSince(change) - 1.0) < 1e-3);
});
