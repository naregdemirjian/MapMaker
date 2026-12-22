// (D670) A plan put into the project: a note's map as one event at its date, a planned event as an ordinary one; one step
// back takes all of it away (src/domain/plan-into.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { add, gregorian, instant, NEG_INF } from '../src/core-time/index.ts';
import { lonLatToVec, type Vec3 } from '../src/geo-kernel/vec.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { PlanGround } from '../src/domain/plan-map.ts';
import { eventWords, putEventIn, putMapIn } from '../src/domain/plan-into.ts';
import type { PlanLand, PlanMap, PlanNote } from '../src/domain/plan.ts';
import { ring, rng, square } from './helpers.ts';

const DAY = gregorian.fromCivil({ year: 1300, month: 6, day: 1 });
const at = (lon: number, lat: number): Vec3 => lonLatToVec(lon, lat);
const line = (points: Array<[number, number]>): Vec3[] => points.flatMap(([x, y], i) => { const b = points[i + 1]; return b ? Array.from({ length: 10 }, (_, k) => at(x + ((b[0] - x) * k) / 10, y + ((b[1] - y) * k) / 10)) : [at(x, y)]; });
function setup() {
  const world = new World(), space = cmd.seedProject(world, 'Plans').result.spaceId, layer = world.all('layer').find((l) => l.kind === 'partition')!.id, engine = new Engine(world);
  const id: Record<string, string> = {};
  for (const [name, x, y, r] of [['Aldmark', 0, 0, 10], ['Bergholt', 20, 0, 10], ['Corvia', 0, 30, 8]] as Array<[string, number, number, number]>) {
    id[name] = cmd.createEntity(world, { type_id: 'polity', name }).result;
    cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(square(x, y, r)), value: id[name], snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  }
  const fresh: PlanMap = { space, branch: '', layer, day: DAY.day, ms: DAY.ms, lands: [], words: [], arrows: [] };
  const view = (m: PlanMap) => new PlanGround(world, space).view(m, engine);
  const holds = (x: number, y: number, t = DAY) => engine.valueAtPoint(space, layer, at(x, y), t);
  const note = (map: PlanMap, text = ''): PlanNote => ({ id: 'n1', made: 1, edited: 1, text, map });
  /** The project holds just what the note's map shows, parcel by parcel. */
  const alike = (m: PlanMap) => {
    const arr = world.arrangement(space), states = engine.partitionState(space, layer, instant(m.day, m.ms)), v = view(m);
    let n = 0;
    for (const f of arr.leafFaces()) { n++; assert.equal(states.get(f)?.value ?? null, v.ownerOf(f), `parcel ${f}`); }
    return n;
  };
  const table = () => JSON.stringify(['entity', 'event', 'effect', 'face', 'segment', 'vertex'].map((t) => (world.snapshot() as Record<string, unknown[]>)[t]));
  return { world, space, layer, engine, id, fresh, view, holds, note, alike, table };
}
const CUT = { snap: 1e-6, least: 1e-6, onLand: null };
const effects = (w: World, event: string) => w.all('effect').filter((f) => f.event_id === event).map((f) => [f.kind, JSON.parse(f.intent)]);

test('a cut: one event at the note\'s date with the new country in it, the country it was cut from as before until then', () => {
  const s = setup(), before = s.table(), got = s.view(s.fresh).cut(line([[-13, 1], [13, 1]]), [s.id.Aldmark], CUT)!, made = got.made[0];
  const map: PlanMap = { ...s.fresh, lands: got.lands.map((l) => (l.id === made ? { ...l, name: 'Eastmark', colour: '#884422' } : l)), words: [{ id: 'w1', at: [0, 0], text: 'the Mongols?' }] };
  const r = putMapIn(s.world, s.engine, s.note(map, 'The hills go their own way.\nNobody in Aldmark saw it coming.'));
  const ev = s.world.get('event', r.result.eventId)!;
  assert.equal(ev.name, 'The hills go their own way');
  assert.equal(ev.description, 'The hills go their own way.\nNobody in Aldmark saw it coming.');
  assert.deepEqual([ev.start_day, ev.start_ms, ev.end_day], [DAY.day, DAY.ms, null]);
  const e = s.world.get('entity', made)!;
  assert.deepEqual([e.name, e.color, e.type_id], ['Eastmark', '#884422', 'polity']);
  assert.deepEqual([s.holds(0, 6), s.holds(0, -5), s.holds(20, 5)], [made, s.id.Aldmark, s.id.Bergholt]);
  assert.equal(s.holds(0, 6, add(DAY, -1)), s.id.Aldmark, 'the day before');
  assert.deepEqual(effects(s.world, ev.id), [['assign', { op: 'paint', value: made }]], 'one change: the words on the map stay with the note');
  assert.ok(s.alike(map) > 4);
  // (The note goes on showing the same countries, and none of its borders is planned any more.)
  assert.equal(s.view(map).ownerAt(at(0, 6)), made);
  assert.deepEqual(s.view(map).borders(), []);
  s.world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(s.table(), before, 'one step back: as if it had never been');
  assert.equal(s.holds(0, 6), s.id.Aldmark);
});

test('put in twice there is nothing more to put in; a later note that goes on from the same map adds what is new in it', () => {
  const s = setup(), got = s.view(s.fresh).cut(line([[-13, 1], [13, 1]]), [s.id.Aldmark], CUT)!, one: PlanMap = { ...s.fresh, lands: got.lands };
  putMapIn(s.world, s.engine, s.note(one));
  assert.equal(s.world.get('entity', got.made[0])!.name, 'New country');
  assert.throws(() => putMapIn(s.world, s.engine, s.note(one)), /in the project already/);
  assert.equal(s.world.all('event').filter((e) => e.name === 'New borders').length, 1);
  const later: PlanMap = { ...one, day: DAY.day + 3650, lands: one.lands.map((l) => ({ ...l, name: 'Eastmark' })) }, more = s.view(later).cut(line([[17, -13], [17, 13]]), [s.id.Bergholt], CUT)!;
  const two: PlanMap = { ...later, lands: more.lands }, r = putMapIn(s.world, s.engine, s.note(two, 'Ten years later'));
  assert.deepEqual(effects(s.world, r.result.eventId), [['rename', { op: 'rename', entity: got.made[0], name: 'Eastmark' }], ['assign', { op: 'paint', value: more.made[0] }]], 'its name from then on, and the second cut');
  assert.equal(s.world.get('entity', more.made[0])!.name, 'New country 2');
  assert.deepEqual([s.engine.nameAt(got.made[0], DAY), s.engine.nameAt(got.made[0], instant(two.day, two.ms))], [null, 'Eastmark']);
  s.alike(two); s.alike(one);
});

test('one country takes another, coasts only, other names and colours', () => {
  const s = setup(), taken: PlanMap = { ...s.fresh, lands: s.view(s.fresh).take(s.id.Aldmark, s.id.Bergholt)! };
  putMapIn(s.world, s.engine, s.note(taken, 'War'));
  assert.deepEqual([s.holds(20, 5), s.holds(0, 0), s.holds(0, 30)], [s.id.Aldmark, s.id.Aldmark, s.id.Corvia]);
  // An empty earth with one country on it: every other land is no one's from then on.
  const day = DAY.day + 400, bare: PlanMap = { ...s.fresh, day, coasts: true }, own = s.view(bare).ring([ring(square(2, 28, 9))], 1e-9)!, alone: PlanMap = { ...bare, lands: own.lands };
  const r = putMapIn(s.world, s.engine, s.note(alone, 'Begun afresh')), t = instant(day, alone.ms);
  assert.deepEqual([s.holds(0, 30, t), s.holds(0, 0, t), s.holds(20, 5, t), s.holds(-7.6, 30, t)], [own.made[0], null, null, null]);
  assert.deepEqual(effects(s.world, r.result.eventId).map((x) => x[1].value), [own.made[0], null]);
  assert.equal(s.holds(0, 0), s.id.Aldmark, 'before it as it was');
  s.alike(alone);
  // Names and colours alone.
  const g = cmd.createEntityGroup(s.world, 'The North', [s.id.Corvia]).result;
  cmd.setGroupStyle(s.world, g, { colorMembers: true });
  const said: PlanMap = { ...s.fresh, lands: [{ id: s.id.Aldmark, name: 'The Union' }, { id: s.id.Corvia, colour: '#123456' }] }, q = putMapIn(s.world, s.engine, s.note(said));
  assert.deepEqual(q.result.coloured, [s.id.Corvia]);
  assert.equal(s.world.get('entity', s.id.Aldmark)!.name, 'Aldmark');
  assert.equal(s.engine.nameAt(s.id.Aldmark, DAY), 'The Union');
  assert.equal(s.engine.nameAt(s.id.Aldmark, add(DAY, -1)), null);
  assert.equal(s.world.get('entity', s.id.Corvia)!.color, '#123456');
  assert.equal(cmd.entityStyle(s.world.get('entity', s.id.Corvia)).ownColor, true, 'its own, whatever its group\'s is');
  assert.throws(() => putMapIn(s.world, s.engine, s.note(said)), /in the project already/);
  assert.throws(() => putMapIn(s.world, s.engine, s.note(s.fresh)), /Nothing is planned/);
});

test('a locked country neither loses nor gains land, and is named; the rest goes in', () => {
  const s = setup();
  cmd.setLocked(s.world, [s.id.Aldmark], true);
  const v = s.view(s.fresh), got = v.cut(line([[-13, 1], [33, 1]]), [s.id.Aldmark, s.id.Bergholt], CUT)!, map: PlanMap = { ...s.fresh, lands: got.lands };
  cmd.takeLockedSkipped();
  putMapIn(s.world, s.engine, s.note(map, 'Two cuts'));
  assert.deepEqual(cmd.takeLockedSkipped(), ['Aldmark']);
  assert.equal(s.world.get('entity', got.made[0]), undefined, 'no country without land is made');
  assert.deepEqual([s.holds(0, 6), s.holds(20, 6), s.holds(20, -6)], [s.id.Aldmark, got.made[1], s.id.Bergholt]);
  const day = { ...s.fresh, day: DAY.day + 9 }, taking: PlanMap = { ...day, lands: s.view(day).take(s.id.Aldmark, s.id.Corvia)! };
  putMapIn(s.world, s.engine, s.note(taking));
  assert.equal(s.holds(0, 30, instant(taking.day, taking.ms)), s.id.Corvia);
  assert.deepEqual(cmd.takeLockedSkipped(), ['Aldmark']);
});

test('an event of the same moment that was to count before others does not hide it', () => {
  const s = setup();
  const e = cmd.createEvent(s.world, { name: 'First', start: DAY, precedence: 3 }).result;
  cmd.paintTerritory(s.world, s.engine, { spaceId: s.space, layerId: s.layer, ring: ring(square(0, 0, 10)), value: s.id.Corvia, snap: 1e-9, mode: { kind: 'new', eventId: e } });
  const map: PlanMap = { ...s.fresh, lands: s.view(s.fresh).take(s.id.Bergholt, s.id.Corvia)! };
  putMapIn(s.world, s.engine, s.note(map));
  assert.equal(s.holds(0, 0), s.id.Bergholt);
  s.alike(map);
});

test('many plans by lot: each put in gives the project just what the note shows, and back again', () => {
  const r = rng(11);
  for (let run = 0; run < 6; run++) {
    const s = setup();
    let map: PlanMap = { ...s.fresh, day: DAY.day + run };
    for (let k = 0; k < 5; k++) {
      const v = s.view(map), holders = [...v.holders()], one = holders[r.int(0, holders.length - 1)], other = holders[r.int(0, holders.length - 1)], x = r.int(-12, 28), y = r.int(-9, 34);
      const lands: PlanLand[] | null | undefined = k % 3 === 2 && one && other ? v.take(one, other) : r.int(0, 1) ? v.cut(line([[x, -45], [x + r.int(-5, 5), 45]]), holders, CUT)?.lands : v.ring([ring(square(x, y, r.int(2, 6)))], 1e-9)?.lands;
      if (lands) map = { ...map, lands };
    }
    const before = s.table(), shown = new Map<string, string | null>();
    const v = s.view(map);
    for (let i = 0; i < 300; i++) { const p: [number, number] = [r.int(-150, 330) / 10, r.int(-140, 400) / 10]; shown.set(p.join(), v.ownerAt(at(...p))); }
    const put = putMapIn(s.world, s.engine, s.note(map, `Plan ${run}`));
    s.alike(map);
    for (const [p, who] of shown) { const [x, y] = p.split(',').map(Number); assert.equal(s.holds(x + 1e-4, y + 1e-4, instant(map.day, map.ms)), v.ownerAt(at(x + 1e-4, y + 1e-4)), `${p} (${who})`); }
    s.world.applyDiffs(invertDiffs(put.diffs));
    assert.equal(s.table(), before);
  }
});

test('a planned event: an ordinary one at its time, no finer than it was meant', () => {
  const s = setup(), day = (year: number, month = 1, d = 1): [number, number] => { const t = gregorian.fromCivil({ year, month, day: d }); return [t.day, t.ms]; };
  const get = (e: Parameters<typeof putEventIn>[1]) => { const x = s.world.get('event', putEventIn(s.world, e).result)!; return [x.name, x.description, x.start_day, x.end_day, x.precision]; };
  assert.deepEqual(get({ id: 'e1', text: 'Elections', from: day(1946) }), ['Elections', '', day(1946)[0], null, 'year']);
  assert.deepEqual(get({ id: 'e2', text: 'The long war', from: day(1946), to: day(1950, 3) }), ['The long war', '', day(1946)[0], day(1950, 3)[0], 'month']);
  assert.deepEqual(get({ id: 'e3', text: 'Peace', from: day(1950, 3, 14) }), ['Peace', '', day(1950, 3, 14)[0], null, 'day']);
});

test('an event\'s name is the first line of what was written; a long one is cut at its first sentence, or after a word', () => {
  assert.deepEqual(eventWords('  \n '), { name: 'New borders', description: '' });
  assert.deepEqual(eventWords('Germany divided'), { name: 'Germany divided', description: '' });
  assert.deepEqual(['Germany is divided.', 'And then?', 'Posen, Silesia etc.', 'Elections in the U.S.', 'And then…', 'And then...'].map((t) => eventWords(t).name), ['Germany is divided', 'And then?', 'Posen, Silesia etc.', 'Elections in the U.S.', 'And then…', 'And then...']);
  assert.deepEqual(eventWords('\n Germany divided \nalong the Elbe\n'), { name: 'Germany divided', description: 'Germany divided \nalong the Elbe' });
  const long = 'The uprising wins. Germany loses Posen and Silesia, the war drags on until 1950 and nobody in the west does anything about it';
  assert.deepEqual(eventWords(long), { name: 'The uprising wins', description: long });
  const on = 'After the uprising Germany loses Posen and Silesia and the war drags on until 1950 while nobody in the west does anything';
  assert.deepEqual(eventWords(on), { name: 'After the uprising Germany loses Posen and Silesia and the war drags on until…', description: on });
  assert.ok(eventWords('x'.repeat(300)).name.length <= 80);
});
