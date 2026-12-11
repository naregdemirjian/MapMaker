// Links between maps (D398): "this map is ⟨a thing⟩ on ⟨another map⟩", kept on the closer map; made to a thing that
// exists or to a new one, in one step; a new flat map made already linked; read back from both ends; the Maps list
// as a tree; unlinked without anything else going; what cannot be linked and why.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { linkMap, linkMapToNew, unlinkMap, linkOf, linkText, linkThing, linkKindsFor, linkProblem, mapsOfThing, mapsOn, mapTree, kindOfThing, mapSort } from '../src/domain/links.ts';
import { NEG_INF } from '../src/core-time/index.ts';
import type { MapSpaceRow } from '../src/world-model/schema.ts';

const sp = (w: World, id: string): MapSpaceRow => w.get('map_space', id)!;
function project() {
  const w = new World();
  // (A project as the app starts one: its first map, the Earth, and the starting map that drawing needs.)
  const earth = cmd.seedProject(w, 'Earth').result.spaceId;
  const town = createFlatPlan(w, { name: 'Town', width: 20000, height: 14000 }).result;
  const solar = cmd.createSpaceMap(w, 'Sol', 'solar').result;
  return { w, earth, town, solar };
}

test('what a map can be on another: a flat map is a city, a country or an area of a planet map or a wider flat map', () => {
  const { w, earth, town, solar } = project();
  assert.deepEqual([mapSort(sp(w, earth)), mapSort(sp(w, town)), mapSort(sp(w, solar))], ['planet', 'flat', 'solar']);
  assert.deepEqual(linkKindsFor(sp(w, town), sp(w, earth)), ['city', 'country', 'area']);
  const region = createFlatPlan(w, { name: 'Region', width: 500000, height: 350000 }).result;
  assert.deepEqual(linkKindsFor(sp(w, town), sp(w, region)), ['city', 'country', 'area']);
  assert.deepEqual(linkKindsFor(sp(w, earth), sp(w, town)), [], 'never the planet on the town');
  assert.deepEqual(linkKindsFor(sp(w, town), sp(w, solar)), []);
});

test('a map linked to a new city: the city made and the link kept in one step; read from both ends; unlinked, all else stays', () => {
  const { w, earth, town } = project();
  assert.equal(linkOf(w, sp(w, town)), null, 'maps stand alone until linked');
  const made = linkMapToNew(w, { spaceId: town, on: earth, kind: 'city', name: ' Paris ' });
  const city = made.result;
  assert.equal(w.get('entity', city)?.name, 'Paris');
  assert.equal(w.get('entity', city)?.type_id, 'settlement', 'a city of the whole project, in its lists at once');
  assert.equal(sp(w, town).parent_space_id, earth);
  assert.deepEqual(linkOf(w, sp(w, town))?.link, { kind: 'city', entity: city });
  assert.equal(linkText(w, sp(w, town)), 'a city on Earth: Paris');
  assert.deepEqual(mapsOfThing(w, { entity: city }).map((m) => m.name), ['Town']);
  assert.deepEqual(mapsOn(w, earth).map((m) => m.name), ['Town']);
  assert.equal(sp(w, earth).parent_space_id, null, 'nothing is written on the wider map');
  // A second map of the same city (another age): a thing may have several maps.
  const old = createFlatPlan(w, { name: 'Old Town', width: 5000, height: 5000, link: { on: earth, link: { kind: 'city', entity: city } } });
  assert.deepEqual(mapsOfThing(w, { entity: city }).map((m) => m.name), ['Town', 'Old Town']);
  assert.equal(linkText(w, sp(w, old.result)), 'a city on Earth: Paris');
  // The Maps list as a tree: linked maps under the map they are on.
  assert.deepEqual(mapTree(w).map((n) => `${'-'.repeat(n.depth)}${n.space.name}`), ['Earth', '-Town', '-Old Town', 'Sol']);
  // Unlinked: the link goes, the maps and the city stay.
  unlinkMap(w, town);
  assert.equal(linkOf(w, sp(w, town)), null);
  assert.equal(sp(w, town).parent_space_id, null);
  assert.ok(w.get('entity', city) && w.get('map_space', town));
  assert.deepEqual(mapsOfThing(w, { entity: city }).map((m) => m.name), ['Old Town']);
});

test('linked to a thing that exists: a country, a city, an area drawn on that map; a link replaced; a thing deleted is said', () => {
  const { w, earth, town } = project();
  const france = cmd.createEntity(w, { type_id: 'polity', name: 'France' }).result;
  const lyon = cmd.createEntity(w, { type_id: 'settlement', name: 'Lyon' }).result;
  assert.equal(kindOfThing(w, { entity: france }), 'country');
  assert.equal(kindOfThing(w, { entity: lyon }), 'city');
  linkMap(w, { spaceId: town, on: earth, link: { kind: 'country', entity: france } });
  assert.equal(linkText(w, sp(w, town)), 'a country on Earth: France');
  linkMap(w, { spaceId: town, on: earth, link: { kind: 'city', entity: lyon, feature: 'x' } });
  assert.deepEqual(linkOf(w, sp(w, town))?.link, { kind: 'city', entity: lyon }, 'replaced, and only what a city link holds is kept');
  assert.throws(() => linkMap(w, { spaceId: town, on: earth, link: { kind: 'city', entity: france } }), /not a city/);
  // An area drawn on the Earth map.
  const layer = cmd.createLayer(w, earth, 'Regions', 'area').result;
  const area = cmd.createFeature(w, { layerId: layer, name: 'Provence', parts: [[[4, 43], [7, 43], [7, 45], [4, 45]]], mode: { kind: 'correct', t: NEG_INF } }).result;
  assert.equal(kindOfThing(w, { feature: area }), 'area');
  linkMap(w, { spaceId: town, on: earth, link: { kind: 'area', feature: area } });
  assert.equal(linkText(w, sp(w, town)), 'an area on Earth: Provence');
  assert.deepEqual(mapsOfThing(w, { feature: area }).map((m) => m.name), ['Town']);
  const other = cmd.createWorld(w, 'Mars', 3389.5).result;
  assert.match(linkProblem(w, sp(w, town), other, { kind: 'area', feature: area }) ?? '', /not drawn on “Mars”/);
  // The city deleted later: the link says so and can be made anew or taken away.
  linkMap(w, { spaceId: town, on: earth, link: { kind: 'city', entity: lyon } });
  cmd.deleteEntity(w, lyon);
  assert.equal(linkThing(w, linkOf(w, sp(w, town))!.link), null);
  assert.equal(linkText(w, sp(w, town)), 'a city on Earth (no longer there)');
});

test('what cannot be linked, and why: itself, a ring, the wrong way round, a map of space', () => {
  const { w, earth, town, solar } = project();
  const region = createFlatPlan(w, { name: 'Region', width: 500000, height: 350000 }).result;
  const city = linkMapToNew(w, { spaceId: town, on: region, kind: 'city', name: 'Arles' }).result;
  assert.match(linkProblem(w, sp(w, town), town, { kind: 'city', entity: city }) ?? '', /itself/);
  assert.match(linkProblem(w, sp(w, region), town, { kind: 'city', entity: city }) ?? '', /itself linked under “Region”/);
  assert.throws(() => linkMapToNew(w, { spaceId: region, on: town, kind: 'city', name: 'Ring' }), /itself linked under/);
  assert.throws(() => linkMapToNew(w, { spaceId: earth, on: town, kind: 'city', name: 'No' }), /cannot be a city/);
  assert.throws(() => linkMapToNew(w, { spaceId: town, on: solar, kind: 'city', name: 'No' }), /cannot be a city/);
  assert.throws(() => linkMapToNew(w, { spaceId: town, on: earth, kind: 'city', name: '  ' }), /name/);
  assert.throws(() => createFlatPlan(w, { name: 'X', width: 1000, height: 1000, link: { on: solar, link: { kind: 'city', entity: city } } }), /no countries, cities or areas/);
  assert.equal(w.all('map_space').some((m) => m.name === 'X'), false, 'nothing made when the link is refused');
  // Region under the Earth, the town under the region: three deep in the tree.
  linkMapToNew(w, { spaceId: region, on: earth, kind: 'country', name: 'Provence' });
  assert.deepEqual(mapTree(w).map((n) => `${'-'.repeat(n.depth)}${n.space.name}`), ['Earth', '-Region', '--Town', 'Sol']);
});
