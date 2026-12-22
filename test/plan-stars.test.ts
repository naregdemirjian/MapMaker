// The plan's own star map (D672): powers cut in two, drawn, joined and taken for a note, by who holds which stars; the
// borders of it worked out by the project's own rules; the project never touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { StarPlan } from '../src/domain/plan-stars.ts';
import { putMapIn } from '../src/domain/plan-into.ts';
import type { PlanLand, PlanMap, PlanNote } from '../src/domain/plan.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { borderSettings } from '../src/star-borders/settings.ts';
import { borderScene } from '../src/star-borders/scene.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { lonLatToPlane, planeToLonLat } from '../src/world-model/star-map.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';

const at = gregorian.fromCivil({ year: 2300 });
type Pt = [number, number];

/** Two powers side by side, each eight stars in two rows; some free stars above; one star hidden. */
function setup() {
  const world = new World();
  cmd.seedProject(world, 'Plan');
  const space = cmd.createStarMap(world, 'The Reach').result, layer = world.all('layer').find((l) => l.space_id === space)!.id, engine = new Engine(world);
  const grid = (x0: number, y0: number, nx: number, ny: number, name: string) => cmd.addStars(world, space, Array.from({ length: nx * ny }, (_, i) => ({ x: x0 + 5 * (i % nx), y: y0 + 5 * Math.floor(i / nx), name: `${name}${i + 1}` }))).result;
  const a = grid(0, 0, 4, 2, 'A'), b = grid(20, 0, 4, 2, 'B'), free = grid(0, 40, 3, 1, 'F');
  const A = cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union', color: '#c05050' }).result, B = cmd.createEntity(world, { type_id: 'polity', name: 'Vegan League', color: '#5070c0' }).result;
  const claim = (ids: string[], who: string | null) => cmd.claimStars(world, engine, { spaceId: space, layerId: layer, starIds: ids, value: who, mode: { kind: 'correct', t: NEG_INF } });
  claim(a, A); claim(b, B);
  const map = (lands: PlanLand[] = [], coasts = false): PlanMap => ({ space, branch: 'main', layer, day: at.day, ms: at.ms, lands, words: [], arrows: [], ...(coasts ? { coasts } : {}) });
  const plan = (lands: PlanLand[] = [], coasts = false) => new StarPlan(world, map(lands, coasts), engine);
  return { world, engine, space, layer, a, b, free, A, B, claim, map, plan };
}
const down = (x: number, y0 = -12, y1 = 17): Pt[] => [[x, y1], [x, y0]];
/** Every place of the planned borders, in light-years. */
const places = (p: StarPlan): Pt[] => p.borders().flat().map(([lon, lat]) => lonLatToPlane(lon, lat));
const sorted = (l: Iterable<string>): string[] => [...l].sort();

test('a line from edge to edge parts a power: the fewer stars are a new power, in space held as before', () => {
  const s = setup();
  // (The one it is cut from holds space further round its stars than others do.)
  cmd.setPowerBorder(s.world, s.layer, s.A, { reach: 6 });
  const before = JSON.stringify([s.world.all('entity'), s.world.all('effect'), s.world.all('layer')]), rev = s.world.revision;
  const plain = s.plan(), was = plain.scene()!;
  assert.deepEqual(sorted(plain.holders()), sorted([s.A, s.B]));
  assert.deepEqual(plain.borders(), [], 'nothing is planned yet');
  // Between the first and the second row of stars from the left.
  assert.ok(plain.parts(down(2.5), [s.A]));
  const got = plain.cut(down(2.5), [s.A])!;
  assert.equal(got.made.length, 1);
  const own = got.lands.find((l) => l.id === got.made[0])!;
  assert.deepEqual(own.stars, sorted([s.a[0], s.a[4]]), 'the two stars left of the line');
  assert.equal(own.like, s.A); assert.ok(own.colour);
  const p = s.plan(got.lands), now = p.scene()!;
  assert.deepEqual(sorted(p.holders()), sorted([s.A, s.B, got.made[0]]));
  assert.equal(p.ownerAt(0, 0), got.made[0]); assert.equal(p.ownerAt(5, 0), s.A); assert.equal(p.ownerAt(20, 5), s.B);
  const area = (id: string, sc = now) => sc.powerById.get(id)!.territory.area;
  assert.ok(Math.abs(area(s.A) + area(got.made[0]) - area(s.A, was)) / area(s.A, was) < 0.06, 'together they hold what the one held');
  // The planned border: only between the two.
  const line = places(p);
  assert.ok(line.length > 4 && line.every(([x]) => x > 1.9 && x < 3.1), `between the stars (${Math.min(...line.map((q) => q[0]))} to ${Math.max(...line.map((q) => q[0]))})`);
  assert.ok(Math.max(...line.map((q) => q[1])) - Math.min(...line.map((q) => q[1])) > 12, 'from edge to edge');
  // The project knows nothing of it.
  assert.equal(JSON.stringify([s.world.all('entity'), s.world.all('effect'), s.world.all('layer')]), before);
  assert.equal(borderScene(s.world, s.engine, s.space, s.layer, at)!.powers.length, 2);
  assert.equal(s.world.revision, rev);
});

test('a line that parts no stars is no border: beside them all, ending within, or beside the power', () => {
  const s = setup(), p = s.plan();
  assert.equal(p.cut(down(-2.5), [s.A]), null, 'all its stars on one side');
  assert.equal(p.cut([[2.5, 17], [2.5, 2.5]], [s.A]), null, 'it ends within: joined round its end');
  assert.equal(p.cut(down(60), [s.A]), null);
  assert.equal(p.cut(down(2.5), [s.B]), null, 'another power is not touched');
});

test('a line through two powers parts both; a bent one cuts off what lies within its bend', () => {
  const s = setup(), p = s.plan(), across = p.cut([[-12, 2.5], [48, 2.5]], [s.A, s.B])!;
  assert.equal(across.made.length, 2);
  assert.deepEqual(across.made.map((id) => across.lands.find((l) => l.id === id)!.stars!.length), [4, 4]);
  // Round the two stars in the middle of the upper row, from the upper edge and back to it.
  const bend = p.cut([[2.5, 17], [2.5, 2.5], [12.5, 2.5], [12.5, 17]], [s.A])!;
  assert.deepEqual(bend.lands.find((l) => l.id === bend.made[0])!.stars, sorted([s.a[5], s.a[6]]));
});

test('a piece of a power elsewhere stays with it, on whichever side of the line it lies', () => {
  const s = setup();
  s.claim([s.free[0]], s.A);
  const got = s.plan().cut(down(7.5, -12, 17), [s.A])!, stars = got.lands.find((l) => l.id === got.made[0])!.stars!;
  assert.ok(!stars.includes(s.free[0]), 'the far star is not parted');
  assert.equal(stars.length, 4);
});

test('a ring round stars is a new power, whoever holds them; what is hidden goes along only where it holds space', () => {
  const s = setup(), p = s.plan(), seen = new Set([...s.a, ...s.b, ...s.free]);
  const lone = p.ring(p.among(seen, (q) => q.y > 30))!;
  assert.deepEqual(lone.lands[0].stars, sorted(s.free)); assert.equal(lone.lands[0].like, undefined);
  const q = s.plan(lone.lands), line = places(q);
  assert.ok(line.length > 10 && line.every(([, y]) => y > 30), 'all its outline is planned');
  assert.equal(q.ownerAt(5, 40), lone.made[0]);
  // From two powers at once; one star of them hidden: it goes along, or an island of its space would stay.
  seen.delete(s.b[0]);
  const two = q.ring(q.among(seen, (x) => x.y < 2 && x.x > 12 && x.x < 28))!, has = two.lands.find((l) => l.id === two.made[0])!;
  assert.deepEqual(has.stars, sorted([s.a[3], s.b[0], s.b[1]])); assert.equal(has.like, s.B);
  seen.delete(s.free[1]);
  assert.deepEqual(sorted(s.plan().among(seen, (x) => x.y > 30)), sorted([s.free[0], s.free[2]]), 'a hidden star of no one stays out');
  assert.equal(p.ring([]), null);
});

test('a border taken away: the one with more stars takes the other; beside no one its stars are free again', () => {
  const s = setup(), cut = s.plan().cut(down(2.5), [s.A])!, p = s.plan(cut.lands), n = cut.made[0];
  assert.ok(p.between(s.A, n).length); assert.deepEqual(p.between(n, s.B), []);
  assert.deepEqual(p.join(n, s.A), [], 'as in the project again');
  const whole = s.plan().join(s.A, s.B)!;
  assert.deepEqual(whole.map((l) => [l.id, l.takes, l.stars]), [[s.A, [s.B], undefined]], 'a power of the project is taken whole: no list of its stars');
  assert.equal(s.plan(whole).ownerAt(30, 0), s.A);
  assert.deepEqual(s.plan(whole).borders(), [], 'no border is new where one is gone');
  const lone = s.plan().ring(s.free)!;
  assert.deepEqual(s.plan(lone.lands).join(lone.made[0], null), []);
});

test('a power taken after it was cut: what it had goes along, and a step back is the note as it was', () => {
  const s = setup(), cut = s.plan().cut(down(2.5), [s.A])!, n = cut.made[0], p = s.plan(cut.lands);
  const all = p.take(n, s.A)!;
  assert.deepEqual(all.find((l) => l.id === n)!.takes, [s.A]);
  assert.equal(s.plan(all).ownerAt(15, 5), n); assert.equal(s.plan(all).ownerAt(0, 0), n);
  const more = s.plan(all).take(s.B, n)!;
  assert.deepEqual(more, [{ id: s.B, takes: [s.A] }], 'the plan’s own is gone, and what it took is the taker’s');
  assert.deepEqual(places(s.plan(cut.lands)), places(p), 'worked out anew it is the same');
});

test('what is mended in the project later shows in the plan; a star or a power removed there is no fault', () => {
  const s = setup(), cut = s.plan().cut(down(2.5), [s.A])!;
  s.claim([s.free[0]], s.A);
  const p = s.plan(cut.lands);
  assert.equal(p.ownerAt(0, 40), s.A); assert.equal(p.ownerAt(0, 0), cut.made[0]);
  cmd.deleteStars(s.world, [s.a[0]]);
  assert.equal(s.plan(cut.lands).starsOf(cut.made[0]).length, 1);
  cmd.deleteEntity(s.world, s.B);
  assert.equal(s.plan([{ id: s.B, stars: [s.a[1]] }]).holderOf(s.a[1]), s.A, 'a power no longer there takes nothing');
});

test('stars only: no power at all, and a new one drawn on it', () => {
  const s = setup(), p = s.plan([], true);
  assert.equal(p.holders().size, 0); assert.equal(p.ownerAt(0, 0), null);
  const got = p.ring([s.a[0], s.a[1]])!, q = s.plan(got.lands, true);
  assert.deepEqual([...q.holders()], got.made); assert.ok(q.borders().length);
});

test('names, colours and places: the new power is called as written, stands out from its neighbours, and has a place for its name', () => {
  const s = setup(), cut = s.plan().cut(down(2.5), [s.A])!, n = cut.made[0], lands = cut.lands.map((l) => (l.id === n ? { ...l, name: 'Westreach' } : l));
  const p = s.plan(lands);
  assert.equal(p.name(n), 'Westreach'); assert.equal(p.name(s.A), 'Sol Union');
  assert.equal(p.world.get('entity', n)!.name, 'Westreach'); assert.equal(s.world.get('entity', n), undefined);
  assert.notEqual(p.world.get('entity', n)!.color, '#c05050');
  const a = p.anchor(n)!, [x] = lonLatToPlane(a[0], a[1]);
  assert.ok(x < 2.5); assert.equal(p.changedAt().length, 2);
  assert.ok(p.outline(n).length);
  assert.equal(borderSettings(s.world.get('layer', s.layer)).powers[n], undefined);
});

test('the borders of two timelines at one date are each their own', () => {
  const s = setup(), other = cmd.createBranch(s.world, { name: 'What if', from: gregorian.fromCivil({ year: 2200 }) }).result, there = new Engine(s.world, other), was = s.world.branch;
  s.world.branch = other;
  cmd.claimStars(s.world, there, { spaceId: s.space, layerId: s.layer, starIds: s.b, value: s.A, mode: { kind: 'auto', t: gregorian.fromCivil({ year: 2250 }) } });
  s.world.branch = was;
  assert.equal(s.engine.claimOf(s.layer, s.b[0], at).owner, s.B); assert.equal(there.claimOf(s.layer, s.b[0], at).owner, s.A);
  const here = borderScene(s.world, s.engine, s.space, s.layer, at)!, elsewhere = borderScene(s.world, there, s.space, s.layer, at)!;
  assert.deepEqual([here.powers.length, elsewhere.powers.length], [2, 1]);
});

// ---------------------------------------------------------------------------------------------------------------------
// Into the project.

const note = (map: PlanMap, text = ''): PlanNote => ({ id: 'n1', text, map } as PlanNote);

test('put into the project it is one event, and the map is there as the note showed it', () => {
  const s = setup();
  cmd.setPowerBorder(s.world, s.layer, s.A, { reach: 6 });
  cmd.claimStars(s.world, s.engine, { spaceId: s.space, layerId: s.layer, starIds: [s.a[0]], value: s.B, slot: 'occupier', mode: { kind: 'correct', t: NEG_INF } });
  assert.equal(s.engine.claimOf(s.layer, s.a[0], at).occupier, s.B);
  const cut = s.plan().cut(down(2.5), [s.A])!, n = cut.made[0], lands = cut.lands.map((l) => (l.id === n ? { ...l, name: 'Westreach' } : l)), map = s.map(lands), p = s.plan(lands);
  const before = JSON.stringify([s.world.all('entity'), s.world.all('event'), s.world.all('effect'), s.world.all('layer')]);
  const shown = p.scene()!, r = putMapIn(s.world, s.engine, note(map, 'The west leaves the Union.'));
  assert.equal(r.label, 'Put into the project: "The west leaves the Union"');
  assert.equal(s.world.get('entity', n)!.name, 'Westreach');
  const now = borderScene(s.world, s.engine, s.space, s.layer, at)!;
  const outline = (sc: typeof now) => sc.powers.map((q) => [q.id, q.color, q.stars, Math.round(q.territory.area * 1000)]);
  assert.deepEqual(outline(now), outline(shown), 'the same powers, colours, stars and space');
  assert.equal(s.engine.claimOf(s.layer, s.a[0], at).occupier, null, 'a new owner ends an occupation');
  assert.equal(borderScene(s.world, s.engine, s.space, s.layer, gregorian.fromCivil({ year: 2299 }))!.powers.length, 2, 'from its date on');
  assert.deepEqual(s.plan(lands).borders(), [], 'and nothing of it is planned any more');
  s.world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(JSON.stringify([s.world.all('entity'), s.world.all('event'), s.world.all('effect'), s.world.all('layer')]), before, 'one step back takes all of it away');
  assert.throws(() => { putMapIn(s.world, s.engine, note(map)); putMapIn(s.world, s.engine, note(map)); }, /already/);
});

test('a power taken whole takes its areas drawn by hand along; stars only frees all of them', () => {
  const s = setup(), box: Pt[] = [[40, 20], [50, 20], [50, 30], [40, 30]];
  cmd.paintTerritory(s.world, s.engine, { spaceId: s.space, layerId: s.layer, ring: box.map(([x, y]) => lonLatToVec(...planeToLonLat(x, y))), value: s.B, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  const p = s.plan(), all = p.join(s.A, s.B)!, q = s.plan(all);
  assert.equal(p.ownerAt(45, 25), s.B); assert.equal(q.ownerAt(45, 25), all[0].id);
  const r = putMapIn(s.world, s.engine, note(s.map(all)));
  assert.equal(borderScene(s.world, s.engine, s.space, s.layer, at)!.result.ownerAt(45, 25), all[0].id);
  s.world.applyDiffs(invertDiffs(r.diffs));
  const none = s.plan([], true).ring([s.free[0]])!;
  putMapIn(s.world, s.engine, note(s.map(none.lands, true)));
  assert.deepEqual(borderScene(s.world, s.engine, s.space, s.layer, at)!.powers.map((x) => [x.name, x.stars]), [['New power', 1]]);
});

test('a power locked in the list of powers neither gains nor loses, and it is said', () => {
  const s = setup();
  cmd.setPowerBorder(s.world, s.layer, s.B, { locked: true });
  const two = s.plan().ring([s.a[3], s.b[0]])!, r = putMapIn(s.world, s.engine, note(s.map(two.lands)));
  assert.deepEqual(r.result.locked, [s.B]);
  assert.equal(s.engine.claimOf(s.layer, s.b[0], at).owner, s.B); assert.equal(s.engine.claimOf(s.layer, s.a[3], at).owner, two.made[0]);
});

test('a border taken away: the one with a name stays, however few its stars are', () => {
  const s = setup(), cut = s.plan().cut(down(2.5), [s.A])!, n = cut.made[0], first = cut.lands;
  // (The new one is given all of the other's stars but one.)
  const p = s.plan(first), more = p.ring([...p.starsOf(n), ...p.starsOf(s.A).slice(1)])!, m = more.made[0], q = s.plan(more.lands);
  assert.ok(q.starsOf(m).length > q.starsOf(s.A).length);
  assert.deepEqual(q.join(m, s.A), [], 'as it was');
  const called = more.lands.map((l) => (l.id === m ? { ...l, name: 'Westreach' } : l));
  assert.deepEqual(s.plan(called).join(m, s.A)!.map((l) => [l.id, l.takes]), [[m, [s.A]]], 'with a name of its own it takes all of it');
});
