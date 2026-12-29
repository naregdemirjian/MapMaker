// The Town tool's plan (D8033 to D8036): words that call a way of building, the four controls, a town painted and
// divided into parts, its own streets, all of it built, one part built again alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, thingCount, thingsIn, updateThing, addThings, type Thing } from '../src/domain/flat.ts';
import { applyRecipe } from '../src/domain/flat-ground.ts';
import { netOf } from '../src/domain/flat-net.ts';
import { APP_WAYS, atMiddle, deleteWay, dialled, MIDDLE, saveWay, teachWord, wayById, wayCalled, waysOf } from '../src/domain/flat-town-ways.ts';
import { partTown, REST, ringsArea, ringsWith, ringsWithout, strokeRings, type Rings } from '../src/domain/flat-town-parts.ts';
import { copyMap, deleteMap } from '../src/domain/map-ops.ts';
import { createFromStart, startFrom, startOf } from '../src/domain/flat-pack.ts';
import { importPack, packOf } from '../src/domain/flat-kinds.ts';
import { buildTownOnMap, byHand, changeTown, FRAME, joinFor, layTown, mainsChanged, markOf, newTown, nextPart, partedOf, partsWithGround, stateOf, takeOutPart, takeOutTown, townById, townsOf, wishNow, type Town } from '../src/domain/flat-town-plan.ts';

function project(ground = true) {
  const w = new World();
  cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground }).result;
  if (ground) applyRecipe(w, id, 'coast-west', 7, 120);
  return { w, id };
}
const ALL: [number, number, number, number] = [-4000, -3000, 4000, 3000];
const line = (t: Thing) => JSON.stringify([t.kind, t.layer, t.name, t.props, t.geom]);

test('a name calls a way of building: modern first, old towns by their own words, a word taught by the user before all', () => {
  const { w } = project(false), way = (n: string) => wayCalled(w, n)?.way.id ?? null;
  assert.deepEqual(['Downtown', 'City Center', 'centre', 'Glass towers', 'Harbour blocks', 'Courtyards', 'North terraces', 'Row houses', 'Garden suburb', 'Houses', 'Suburbs', 'The Closes', 'Lanes', 'Estate', 'Slabs'].map(way),
    ['towers', 'towers', 'towers', 'towers', 'courts', 'courts', 'rows', 'rows', 'lots', 'lots', 'lots', 'closes', 'lanes', 'slabs', 'slabs']);
  // The longer phrase wins: an old centre is no centre of towers.
  assert.deepEqual(['Old Town', 'The old centre'].map(way), ['walled', 'old']);
  assert.equal(way('Zorblax'), null);
  assert.equal(way(''), null);
  teachWord(w, 'Zorblax', 'slabs');
  assert.deepEqual([way('zorblax'), way('Upper Zorblax')], ['slabs', 'slabs']);
  // The user's word outranks the app's own.
  teachWord(w, 'Downtown', 'courts');
  assert.equal(way('downtown'), 'courts');
  // Every way of the app's is called by its own name, and has words of its own.
  for (const x of APP_WAYS) assert.ok(x.words.length > 0 && x.hint, x.id);
});

test('the four controls: at the middle a way is as it was made; each moves what it says', () => {
  for (const x of APP_WAYS) { const d = dialled(x.recipe, x.numbers, { ...MIDDLE }); assert.equal(d.recipe, x.recipe); assert.equal(d.numbers, x.numbers); }
  assert.equal(atMiddle({ ...MIDDLE }), true);
  const t = APP_WAYS.find((x) => x.id === 'towers')!, low = dialled(t.recipe, t.numbers, { ...MIDDLE, tall: 0 }), high = dialled(t.recipe, t.numbers, { ...MIDDLE, tall: 100 });
  assert.ok(low.numbers.floors[1] < t.numbers.floors[1] && high.numbers.floors[1] > t.numbers.floors[1]);
  const small = dialled(t.recipe, t.numbers, { ...MIDDLE, plot: 0 }), large = dialled(t.recipe, t.numbers, { ...MIDDLE, plot: 100 });
  assert.ok(small.recipe.long < t.recipe.long && large.recipe.long > t.recipe.long);
  const tangle = dialled(t.recipe, t.numbers, { ...MIDDLE, tangle: 100 }), order = dialled(t.recipe, t.numbers, { ...MIDDLE, tangle: 0 });
  assert.equal(tangle.numbers.pattern, 'tangled');
  assert.ok(order.numbers.bend <= t.numbers.bend && order.numbers.pattern !== 'tangled');
});

test('a way of the user\'s own is kept, comes first, and can be taken away', () => {
  const { w } = project(false), r = APP_WAYS[0], id = saveWay(w, 'Glass quarter', { ...r.recipe, long: 140 }, r.numbers).result;
  assert.deepEqual([waysOf(w)[0].id, waysOf(w)[0].mine, wayById(w, id)?.recipe.long], [id, true, 140]);
  assert.equal(wayCalled(w, 'glass quarter')?.way.id, id);
  deleteWay(w, id);
  assert.equal(wayById(w, id), null);
});

test('painting: a stroke covers what the brush passed, strokes join, a stroke takes away', () => {
  const one = strokeRings([[0, 0], [1000, 0]], 200);
  assert.equal(one.length, 1);
  assert.ok(Math.abs(ringsArea(one) / (1000 * 400 + Math.PI * 200 * 200) - 1) < 0.04, `${ringsArea(one)}`);
  // A round stroke closes in what it goes round.
  const ring = strokeRings(Array.from({ length: 40 }, (_, i) => [500 * Math.cos(i / 6), 500 * Math.sin(i / 6)] as const), 100);
  assert.equal(ring.length, 1);
  assert.ok(ringsArea(ring) > Math.PI * 550 * 550);
  const two = ringsWith(one, strokeRings([[900, 0], [900, 900]], 150)), apart = ringsWith(one, strokeRings([[5000, 0]], 100));
  assert.deepEqual([two.length, apart.length], [1, 2]);
  assert.ok(ringsArea(two) > ringsArea(one) + 200_000);
  const cut = ringsWithout(one, strokeRings([[500, -400], [500, 400]], 60));
  assert.equal(cut.length, 2);
  assert.ok(ringsArea(cut) < ringsArea(one) - 40_000);
  assert.deepEqual(ringsWithout(one, strokeRings([[-300, 0], [1300, 0]], 400)), []);
  // To and fro: a thin gap between two passes is filled, a wide one stays.
  const thin = strokeRings([[0, 0], [1000, 0], [1000, 260], [0, 260]], 100), wide = strokeRings([[0, 0], [1000, 0], [1000, 340], [0, 340]], 100), at = (g: Rings, x: number, y: number) => partTown(g, []).at(x, y) !== null;
  assert.deepEqual([thin.length, at(thin, 400, 130), at(thin, 0, 130), at(wide, 400, 170)], [1, true, true, false]);
});

test('parts drawn by hand share their borders: slivers go to a neighbour, the later lies over the earlier, all ground is someone\'s', () => {
  const town: Rings = [[0, 0, 2000, 0, 2000, 1000, 0, 1000]];
  // Two parts with a gap of 14 m between them, and a third painted over the second.
  const p = partTown(town, [{ id: 'a', rings: [[0, 0, 993, 0, 993, 1000, 0, 1000]] }, { id: 'b', rings: [[1007, 0, 2000, 0, 2000, 1000, 1007, 1000]] }, { id: 'c', rings: [[1500, 0, 2000, 0, 2000, 1000, 1500, 1000]] }]);
  assert.deepEqual([...p.parts.keys()].sort(), ['a', 'b', 'c']);
  assert.ok(Math.abs([...p.parts.values()].reduce((s, v) => s + v.area, 0) - 2e6) < 4e4);
  assert.deepEqual([p.at(500, 500), p.at(1200, 500), p.at(1700, 500), p.at(-200, 500)], ['a', 'b', 'c', null]);
  // One line between each two, from edge to edge.
  assert.deepEqual(p.seams.map((s) => [s.a, s.b].sort().join('')).sort(), ['ab', 'bc']);
  for (const s of p.seams) { const L = s.geom.reduce((l, v, i) => (i >= 2 && i % 2 === 0 ? l + Math.hypot(v - s.geom[i - 2], s.geom[i + 1] - s.geom[i - 1]) : l), 0); assert.ok(L > 990 && L < 1090, `${L}`); }
  // Nothing painted: the whole town is the rest.
  assert.deepEqual([...partTown(town, []).parts.keys()], [REST]);
});

test('streets of two ways end on the street between them at places that suit both', () => {
  const r = (id: string) => APP_WAYS.find((x) => x.id === id)!.recipe;
  for (const [a, b] of [['towers', 'courts'], ['rows', 'lots'], ['courts', 'lanes'], ['towers', 'slabs'], ['old', 'courts']]) {
    const J = joinFor([r(a), r(b)]);
    assert.ok(J >= 24 && J <= 60, `${a} ${b}: ${J}`);
    for (const x of [r(a), r(b)]) { const k = Math.max(1, Math.round(x.long / J)); assert.ok(Math.abs((k * J) / x.long - 1) < 0.2, `${a} ${b}: blocks of ${x.long} by steps of ${J}`); }
  }
});

/** A town of five named parts on the hilly ground by the sea, painted carelessly. */
function fiveParts(w: World, id: string): string {
  const city = ringsWith(strokeRings([[-2600, 300], [-1700, 500], [-700, 300], [100, -100]], 650), strokeRings([[-2300, -500], [-1400, -700], [-400, -600]], 550));
  const town = newTown(w, id, city).result;
  const parts: Array<[string, Rings]> = [['Downtown', strokeRings([[-1750, 100], [-1350, 60]], 330)], ['Harbour blocks', strokeRings([[-2650, 700], [-2700, 100], [-2450, -500]], 420)], ['North terraces', [[-2050, 520, -1200, 1300, -700, 1200, -800, 420, -1200, 480]]], ['Hill houses', strokeRings([[-300, 200], [200, 0]], 430)], ['Round suburb', strokeRings([[-800, -700], [-300, -750]], 430)]];
  for (const [name, rings] of parts) changeTown(w, id, town, (t) => ({ ...t, parts: [...t.parts, { id: nextPart(t), name, rings, way: wayCalled(w, name)?.way.id ?? '', dials: { ...MIDDLE }, seed: 1 }] }), 'a part');
  changeTown(w, id, town, (t) => ({ ...t, parts: t.parts.map((p) => { const n = wishNow(w, t, p.id), pattern = p.name === 'Round suburb' ? 'rings' as const : p.name === 'Hill houses' ? 'slope' as const : null; return pattern ? { ...p, own: { recipe: n.recipe, numbers: { ...n.numbers, pattern } } } : p; }) }), 'patterns');
  return town;
}
/** Street ends that lead nowhere, away from the town's edge; how many pieces the streets fall into. */
function net(things: Thing[]) {
  const n = netOf(things.filter((t) => t.kind === 'road').map((t) => ({ geom: t.geom })), { reach: 0.5 }), up = n.junctions.map((_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const s of n.stretches) up[root(s.from)] = root(s.to);
  return { pieces: new Set(n.stretches.map((s) => root(s.from))).size, ends: n.junctions.filter((j) => j.stretches.length === 1) };
}

test('five named parts on hills by the sea: built in one step, all streets one net; one part again leaves every other thing as it was', () => {
  const { w, id } = project(), before = thingCount(w, id), town = fiveParts(w, id), t = townById(w, id, town)!;
  assert.deepEqual(t.parts.map((p) => p.way), ['towers', 'courts', 'rows', 'lots', 'lots']);
  const parted = partedOf(t);
  assert.deepEqual(partsWithGround(t, parted), ['p1', 'p2', 'p3', 'p4', 'p5', REST]);
  assert.equal(stateOf(w, t, 'p1', parted), 'new');
  // The streets first: nothing on the map changes; the same streets come when it is built.
  const sketch = layTown(w, id, t, partsWithGround(t, parted), { stage: 'streets' });
  assert.equal(thingCount(w, id), before);
  assert.ok(sketch.frame.length > 8 && [...sketch.parts.values()].every((p) => p.streets.length > 5 && p.buildings.length === 0));
  const built = buildTownOnMap(w, id, town, 'all'), all = thingsIn(w, id, ALL);
  // (D8080: on ground eased for them the streets run on where hills cut them up: fewer, longer ones.)
  assert.ok(built.result.buildings > 5000 && built.result.streets > 200, built.result.said);
  const lines = (l: Array<{ geom: number[] }>) => l.map((x) => x.geom.map((v) => v.toFixed(2)).join(' ')).sort();
  assert.deepEqual(lines(all.filter((x) => x.kind === 'road' && x.props.fill === markOf(town, 'p3'))), lines(sketch.parts.get('p3')!.streets));
  const n = net(all);
  assert.equal(n.pieces, 1);
  for (const p of t.parts) assert.ok(all.filter((x) => x.props.fill === markOf(town, p.id) && x.kind === 'building').length > 100, p.name);
  // Streets of a part stay in it: none of its main streets bends out into its neighbour.
  for (const x of all) if (x.kind === 'road' && x.props.fill !== markOf(town, FRAME)) for (let i = 0; i < x.geom.length; i += 2) {
    const own = String(x.props.fill).slice(town.length + 1), [a, b] = [x.geom[i], x.geom[i + 1]];
    assert.ok([[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].some(([u, v]) => { const p = parted.at(a + u, b + v); return p === own || p === null; }), `a street of ${own} at ${a}, ${b}`);
  }
  const now = townById(w, id, town)!;
  assert.deepEqual([...now.parts.map((p) => p.id), REST].map((p) => stateOf(w, now, p, parted)), ['built', 'built', 'built', 'built', 'built', 'built']);
  // One undo takes it all back, once more brings it back.
  w.applyDiffs(invertDiffs(built.diffs));
  assert.deepEqual([thingCount(w, id), stateOf(w, townById(w, id, town)!, 'p1', parted)], [before, 'new']);
  w.applyDiffs(built.diffs);
  assert.equal(thingCount(w, id), all.length);

  // One building of the terraces changed by hand is the user's own; one of another part too.
  const mine = thingsIn(w, id, ALL).find((x) => x.kind === 'building' && x.props.fill === markOf(town, 'p3'))!;
  updateThing(w, mine.id, { name: 'My house' });
  assert.deepEqual([byHand(w, id, townById(w, id, town)!, 'p3'), byHand(w, id, townById(w, id, town)!, 'p2')], [1, 0]);
  const outside = () => thingsIn(w, id, ALL).filter((x) => x.props.fill !== markOf(town, 'p3')).map(line).sort(), was = outside();
  // Another way for the terraces: changed since, and built alone.
  changeTown(w, id, town, (x) => ({ ...x, parts: x.parts.map((p) => (p.id === 'p3' ? { ...p, way: 'courts' } : p)) }), 'another way');
  assert.equal(stateOf(w, townById(w, id, town)!, 'p3', parted), 'changed');
  const again = buildTownOnMap(w, id, town, ['p3']);
  assert.deepEqual(outside(), was);
  assert.ok(again.result.buildings > 100 && thingsIn(w, id, ALL).some((x) => x.name === 'My house'));
  assert.equal(stateOf(w, townById(w, id, town)!, 'p3', parted), 'built');
  assert.equal(net(thingsIn(w, id, ALL)).pieces, 1);
  // The same wishes give the same part; another roll another one.
  const three = () => thingsIn(w, id, ALL).filter((x) => x.props.fill === markOf(town, 'p3')).map(line).sort(), first = three();
  buildTownOnMap(w, id, town, ['p3']);
  assert.deepEqual(three(), first);
  changeTown(w, id, town, (x) => ({ ...x, parts: x.parts.map((p) => (p.id === 'p3' ? { ...p, seed: 2 } : p)) }), 'another one');
  buildTownOnMap(w, id, town, ['p3']);
  assert.notDeepEqual(three(), first);
  assert.deepEqual(outside(), was);

  // A new part painted over two built ones: only what lies under it and its own ground change.
  const hole = strokeRings([[-1000, 500]], 170), far = (x: Thing) => !(x.geom[0] > -1250 && x.geom[0] < -750 && x.geom[1] > 250 && x.geom[1] < 750), away = () => thingsIn(w, id, ALL).filter((x) => far(x) && x.kind === 'building').map(line).sort(), then = away();
  changeTown(w, id, town, (x) => ({ ...x, parts: [...x.parts, { id: nextPart(x), name: 'Market towers', rings: hole, way: 'towers', dials: { ...MIDDLE }, seed: 1 }] }), 'a new part');
  buildTownOnMap(w, id, town, ['p6']);
  assert.deepEqual(away(), then);
  assert.ok(thingsIn(w, id, ALL).filter((x) => x.props.fill === markOf(town, 'p6') && x.kind === 'building').length > 5);
  assert.equal(net(thingsIn(w, id, ALL)).pieces, 1);
  // (What the others lost to it is no change by hand, and they stand as they were asked for.)
  { const x = townById(w, id, town)!, all2 = partsWithGround(x, partedOf(x)); assert.deepEqual(all2.map((p) => [p, byHand(w, id, x, p), stateOf(w, x, p, partedOf(x))]), all2.map((p) => [p, 0, 'built'])); }

  // A part taken away, then the whole town: what is the user's own stays.
  takeOutPart(w, id, town, 'p6');
  assert.equal(thingsIn(w, id, ALL).some((x) => x.props.fill === markOf(town, 'p6')), false);
  takeOutTown(w, id, town, true);
  assert.deepEqual([townsOf(w, id).length, thingsIn(w, id, ALL).filter((x) => x.kind === 'building').map((x) => x.name)], [0, ['My house']]);
});

test('a town round what stands: roads of the map are its streets, a place kept clear stays empty, its middle takes the main streets', () => {
  const { w, id } = project(false);
  addThings(w, id, [{ kind: 'road', props: { cls: 'main' }, geom: [-2500, 100, 0, 0, 2500, -100] }, { kind: 'building', props: { cls: 'church' }, geom: [300, 300, 340, 300, 340, 360, 300, 360] }], 'by hand');
  const own = thingsIn(w, id, ALL).map(line).sort(), town = newTown(w, id, strokeRings([[-600, 0], [600, 0]], 700), 'courts').result, clear: Rings = [[-500, 200, -200, 200, -200, 500, -500, 500]];
  changeTown(w, id, town, (t) => ({ ...t, centre: [100, -200], clear, parts: [{ id: 'p1', name: 'Downtown', rings: strokeRings([[700, 0]], 380), way: 'towers', dials: { ...MIDDLE }, seed: 1 }] }), 'marks');
  buildTownOnMap(w, id, town, 'all');
  const all = thingsIn(w, id, ALL), made = all.filter((x) => typeof x.props.fill === 'string');
  assert.deepEqual(all.filter((x) => x.props.fill === undefined).map(line).sort(), own);
  for (const x of made) for (let i = 0; i < x.geom.length; i += 2) assert.ok(!(x.geom[i] > -498 && x.geom[i] < -202 && x.geom[i + 1] > 202 && x.geom[i + 1] < 498), `${x.kind} at ${x.geom[i]}, ${x.geom[i + 1]} on ground kept clear`);
  // Main streets start at the middle, and there are several.
  assert.ok(made.filter((x) => x.props.fill === markOf(town, FRAME) && [0, x.geom.length - 2].some((i) => Math.hypot(x.geom[i] - 100, x.geom[i + 1] + 200) < 3)).length >= 2);
  assert.equal(net(all).pieces, 1);
  // Built again whole: the hand-drawn road and church are still what they were.
  buildTownOnMap(w, id, town, 'all', { anew: true });
  assert.deepEqual(thingsIn(w, id, ALL).filter((x) => x.props.fill === undefined).map(line).sort(), own);
});

test('what asks for more building: the centre moved, the whole town; a place kept clear, the part it lies in', () => {
  const { w, id } = project(false), town = newTown(w, id, strokeRings([[-600, 0], [600, 0]], 700), 'courts').result, now = () => townById(w, id, town)!;
  changeTown(w, id, town, (t) => ({ ...t, parts: [{ id: 'p1', name: 'Downtown', rings: strokeRings([[700, 0]], 380), way: 'towers', dials: { ...MIDDLE }, seed: 1 }] }), 'a part');
  assert.equal(mainsChanged(now()), false);
  buildTownOnMap(w, id, town, 'all');
  const states = () => ['p1', REST].map((p) => stateOf(w, now(), p, partedOf(now())));
  assert.deepEqual([mainsChanged(now()), ...states()], [false, 'built', 'built']);
  changeTown(w, id, town, (t) => ({ ...t, clear: [[600, -80, 800, -80, 800, 80, 600, 80]] }), 'keep a place clear');
  assert.deepEqual([mainsChanged(now()), ...states()], [false, 'changed', 'built']);
  buildTownOnMap(w, id, town, ['p1']);
  assert.deepEqual(states(), ['built', 'built']);
  assert.equal(thingsIn(w, id, [610, -70, 790, 70]).filter((x) => x.kind === 'building' && x.geom.every((v, i) => (i % 2 ? Math.abs(v) < 80 : v > 600 && v < 800))).length, 0);
  changeTown(w, id, town, (t) => ({ ...t, centre: [-500, 0] }), 'the centre');
  assert.equal(mainsChanged(now()), true);
  // (One part alone leaves the main streets, and what is asked of them.)
  buildTownOnMap(w, id, town, ['p1']);
  assert.equal(mainsChanged(now()), true);
  buildTownOnMap(w, id, town, 'all', { anew: true });
  assert.equal(mainsChanged(now()), false);
});

test('a town\'s plan is kept with its map and read back whole; what cannot be read is no town', () => {
  const { w, id } = project(false), town = newTown(w, id, [[0, 0, 900, 0, 900, 900, 0, 900]], 'lots').result;
  changeTown(w, id, town, (t): Town => ({ ...t, name: 'Zahra', every: 600, edge: true, mains: 'grid', clear: [[10, 10, 60, 10, 60, 60]], rest: { ...t.rest, dials: { ...MIDDLE, tall: 80 }, seed: 4 } }), 'change');
  const t = townById(w, id, town)!;
  assert.deepEqual([t.name, t.rest.way, t.rest.seed, t.rest.dials.tall, t.every, t.edge, t.mains, t.clear.length, t.parts.length], ['Zahra', 'lots', 4, 80, 600, true, 'grid', 1, 0]);
  // It goes with a copy of the map, with a start made of it, and away with the map.
  const copy = copyMap(w, id, 'Copy').result, again = createFromStart(w, { name: 'Again' }, startFrom(JSON.parse(JSON.stringify(startOf(w, id))))!).result;
  for (const m of [copy, again]) { const { n: _n, ...x } = townById(w, m, town)!, { n: _m, ...y } = t; void _n; void _m; assert.deepEqual(x, y); }
  deleteMap(w, copy);
  assert.deepEqual([[...w.rows('flat_tile')].some((r) => r.space_id.startsWith(copy)), townsOf(w, id).length], [false, 1]);
  // The user's own ways go into a pack, and come out of it in another project.
  saveWay(w, 'Tall blocks', APP_WAYS[1].recipe, APP_WAYS[1].numbers);
  const other = project(false).w;
  importPack(other, JSON.parse(JSON.stringify(packOf(w, 'mine'))));
  assert.equal(wayCalled(other, 'tall blocks')?.way.mine, true);
  assert.throws(() => newTown(w, id, []));
  assert.throws(() => buildTownOnMap(w, id, 'none', 'all'));
});
