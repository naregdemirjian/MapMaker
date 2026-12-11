// A whole map deleted or copied (D408): the copy holds the same history under its own numbers and goes its own way;
// deleting takes the map and all that is on it, and nothing else; undo brings everything back as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { linkMap, linkOf, renameMap } from '../src/domain/links.ts';
import { deleteMap, copyMap, copyName, mapHoldings } from '../src/domain/map-ops.ts';
import { gregorian, NEG_INF, type Instant } from '../src/core-time/index.ts';
import { ring, square } from './helpers.ts';

const D = (y: number) => gregorian.fromCivil({ year: y, month: 1, day: 1 });

function build() {
  const world = new World();
  const space = cmd.seedProject(world, 'Maps').result.spaceId;
  const layer = world.all('layer')[0].id;
  const engine = new Engine(world);
  const [a, b] = ['A', 'B'].map((name) => cmd.createEntity(world, { type_id: 'polity', name }).result);
  const city = cmd.createEntity(world, { type_id: 'settlement', name: 'Town' }).result;
  cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(square(0, 0, 30)), value: a, snap: 1e-7, mode: { kind: 'correct', t: NEG_INF } });
  const war = cmd.createEvent(world, { name: 'War', start: D(1500), end: null }).result;
  cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(square(10, 5, 12)), value: b, snap: 1e-7, mode: { kind: 'new', eventId: war } });
  cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(square(-12, -6, 8)), value: null, snap: 1e-7, mode: { kind: 'change', t: D(1700) } });
  cmd.placeCharacter(world, { spaceId: space, entity: city, lon: 3, lat: 4, mode: { kind: 'change', t: D(1200) } });
  const areas = cmd.createLayer(world, space, 'Areas', 'area').result;
  const marsh = cmd.createFeature(world, { layerId: areas, name: 'Marsh', parts: [[[1, 1], [4, 1], [4, 4], [1, 4]]], mode: { kind: 'correct', t: NEG_INF } }).result;
  cmd.createSequence(world, 'Shot', { spaceId: space });
  return { world, engine, space, layer, a, b, city, areas, marsh, war };
}

/** Who holds how much of a map at a moment: the area by holder, rounded. */
function held(world: World, space: string, t: Instant): Record<string, number> {
  const engine = new Engine(world), arr = world.arrangement(space), out: Record<string, number> = {};
  const layer = world.all('layer').find((l) => l.space_id === space && l.kind === 'partition')!.id;
  for (const [face, st] of engine.partitionState(space, layer, t)) if (st.value) out[st.value] = (out[st.value] ?? 0) + arr.faceArea(face);
  for (const k of Object.keys(out)) out[k] = Math.round(out[k] * 1e9) / 1e9;
  return out;
}
const counts = (w: World) => { const s = w.snapshot() as Record<string, unknown[]>; return Object.fromEntries(Object.keys(s).sort().map((k) => [k, s[k].length])); };
const whole = (w: World) => { const s = w.snapshot() as Record<string, Array<Record<string, unknown>>>; return JSON.stringify(Object.keys(s).sort().map((k) => [k, s[k].map((r) => JSON.stringify(r)).sort()])); };

test('a copy of a map: the same history under its own numbers, in the same events; the two go their own ways', () => {
  const { world, space, a, b, city, marsh, war } = build();
  const before = counts(world), was = [D(1000), D(1500), D(1600), D(1800)].map((t) => held(world, space, t));
  assert.ok(was[1][b] > 0 && was[3][a] < was[2][a], 'the history is there to be copied');
  const copy = copyMap(world, space).result, sp = world.get('map_space', copy)!;
  assert.equal(sp.name, 'Earth copy');
  assert.equal(copyName(world, 'Earth'), 'Earth copy 2');
  assert.deepEqual(world.arrangement(copy).validate(), [], 'the copy\'s parcels are sound');
  assert.deepEqual([D(1000), D(1500), D(1600), D(1800)].map((t) => held(world, copy, t)), was, 'the copy holds the same at every date');
  assert.deepEqual([D(1000), D(1500), D(1600), D(1800)].map((t) => held(world, space, t)), was, 'the first map is untouched');
  // Nothing shared: parcels, borders, layers, areas and changes all have numbers of their own.
  const r0 = world.arrangement(space).rows(), r1 = world.arrangement(copy).rows();
  assert.equal(r1.faces.length, r0.faces.length);
  assert.equal(r1.segments.length, r0.segments.length);
  for (const k of ['vertices', 'segments', 'faces'] as const) assert.equal(r1[k].filter((x) => r0[k].some((y) => y.id === x.id)).length, 0, k);
  const after = counts(world);
  assert.equal(after.map_space, before.map_space + 1);
  assert.equal(after.layer, before.layer * 2);
  assert.equal(after.feature, before.feature * 2);
  assert.equal(after.effect, before.effect * 2);
  assert.equal(after.event, before.event, 'in the same events');
  assert.equal(after.sequence, before.sequence, 'shots film the first map');
  assert.equal(world.all('entity').filter((e) => e.type_id === 'body').length, 2);
  const engine = new Engine(world);
  assert.equal(engine.characterTrack(copy, city).length, 1, 'the city is placed on the copy too');
  const area2 = world.all('feature').find((x) => x.name === 'Marsh' && x.id !== marsh)!;
  assert.equal(engine.featureHistory(area2.id).length, engine.featureHistory(marsh).length);
  assert.ok(world.all('effect').filter((e) => e.event_id === war).length === 2);
  // Its own way: land drawn on the copy changes the copy alone.
  const layer2 = world.all('layer').find((l) => l.space_id === copy && l.kind === 'partition')!.id;
  cmd.paintTerritory(world, engine, { spaceId: copy, layerId: layer2, ring: ring(square(-40, 30, 10)), value: b, snap: 1e-7, mode: { kind: 'change', t: D(1900) } });
  assert.ok(held(world, copy, D(1950))[b] > held(world, space, D(1950))[b]);
  assert.deepEqual(held(world, space, D(1800)), was[3]);
  assert.deepEqual(world.arrangement(space).validate(), []);
});

test('a map deleted: all that is on it goes and nothing else; maps linked to it stand alone; undo brings everything back', () => {
  const { world, space, a, city } = build();
  const town = createFlatPlan(world, { name: 'Town', width: 20000, height: 14000 }).result;
  linkMap(world, { spaceId: town, on: space, link: { kind: 'city', entity: city } });
  const copy = copyMap(world, space).result;
  const before = whole(world), n = counts(world);
  assert.deepEqual(mapHoldings(world, space), { layers: 2, changes: 5, things: 1, shots: 1, linked: 1 });
  const done = deleteMap(world, space);
  const after = counts(world);
  assert.equal(world.get('map_space', space), undefined);
  assert.throws(() => world.arrangement(space));
  assert.equal(after.map_space, n.map_space - 1);
  assert.equal(after.sequence, 0);
  assert.equal(world.all('layer').filter((l) => l.space_id === space).length, 0);
  assert.equal(world.all('effect').filter((e) => e.space_id === space).length, 0);
  assert.equal(after.event, n.event, 'events stay');
  assert.ok(world.get('entity', a) && world.get('entity', city), 'countries and cities stay');
  assert.equal(world.all('entity').filter((e) => e.type_id === 'body').length, 2, 'its body went with it (the copy\'s and the town\'s stay)');
  assert.equal(linkOf(world, world.get('map_space', town)), null, 'the town stands alone again');
  assert.equal(world.get('map_space', town)!.parent_space_id, null);
  // The copy is whole and its history unchanged.
  assert.deepEqual(world.arrangement(copy).validate(), []);
  assert.ok(held(world, copy, D(1600))[a] > 0);
  // Undo: everything as it was, row for row; the parcels sound; done again and undone again alike.
  world.applyDiffs(invertDiffs(done.diffs));
  assert.equal(whole(world), before);
  assert.deepEqual(world.arrangement(space).validate(), []);
  assert.ok(held(world, space, D(1600))[a] > 0);
  world.applyDiffs(done.diffs);
  assert.equal(world.get('map_space', space), undefined);
  world.applyDiffs(invertDiffs(done.diffs));
  assert.equal(whole(world), before);
  assert.throws(() => deleteMap(world, 'nowhere'), /no longer exists/);
});

test('a copy undone leaves no trace; a flat map copied with its things; the last map can be deleted', () => {
  const world = new World();
  cmd.seedProject(world, 'Flat', null);
  const town = createFlatPlan(world, { name: 'Town', width: 20000, height: 14000 }).result;
  const before = whole(world);
  const made = copyMap(world, town, 'Old Town');
  assert.equal(world.get('map_space', made.result)!.name, 'Old Town');
  assert.equal(world.get('map_space', made.result)!.settings, world.get('map_space', town)!.settings);
  world.applyDiffs(invertDiffs(made.diffs));
  assert.equal(whole(world), before);
  assert.throws(() => world.arrangement(made.result));
  deleteMap(world, town);
  assert.equal(world.all('map_space').length, 0);
  assert.equal(world.all('entity').filter((e) => e.type_id === 'body').length, 0);
});

test('a map renamed: its row, and the body that carried its name', () => {
  const { world, space } = build();
  renameMap(world, space, '  Terra ');
  assert.equal(world.get('map_space', space)!.name, 'Terra');
  assert.equal(world.get('entity', world.get('map_space', space)!.body_id!)!.name, 'Terra');
  assert.throws(() => renameMap(world, space, '  '), /name/);
});
