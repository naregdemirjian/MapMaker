// Links between maps (D398): "this map is ⟨a thing⟩ on ⟨another map⟩", kept on the closer map; made to a thing that
// exists or to a new one, in one step; a new flat map made already linked; read back from both ends; the Maps list
// as a tree; unlinked without anything else going; what cannot be linked and why. Outward (D399): a planet map as a
// body of a solar system, that as a star, that as a star system of a galaxy; and how far the globe goes along them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { linkMap, linkMapToNew, unlinkMap, linkOf, linkText, linkThing, linkKindsFor, linkProblem, mapsOfThing, mapsOn, mapTree, kindOfThing, mapSort, globeReach } from '../src/domain/links.ts';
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

test('what a map can be on another (D407): by the wider map alone; a city, a country, an area, or a place of its own, the likeliest first', () => {
  const { w, earth, town, solar } = project();
  assert.deepEqual([mapSort(sp(w, earth)), mapSort(sp(w, town)), mapSort(sp(w, solar))], ['planet', 'flat', 'solar']);
  assert.deepEqual(linkKindsFor(sp(w, town), sp(w, earth)), ['city', 'country', 'area', 'part']);
  const region = createFlatPlan(w, { name: 'Region', width: 500000, height: 350000 }).result;
  assert.deepEqual(linkKindsFor(sp(w, town), sp(w, region)), ['city', 'country', 'area', 'part']);
  // (Any map on any map: the user decides what makes sense.)
  assert.deepEqual(linkKindsFor(sp(w, earth), sp(w, town)), ['part', 'city', 'country', 'area']);
  assert.deepEqual(linkKindsFor(sp(w, town), sp(w, solar)), ['part', 'body'], 'a station in a solar system');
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

test('what cannot be linked, and why: itself, a ring, a thing the wider map has not', () => {
  const { w, earth, town, solar } = project();
  const region = createFlatPlan(w, { name: 'Region', width: 500000, height: 350000 }).result;
  const city = linkMapToNew(w, { spaceId: town, on: region, kind: 'city', name: 'Arles' }).result;
  assert.match(linkProblem(w, sp(w, town), town, { kind: 'city', entity: city }) ?? '', /itself/);
  assert.match(linkProblem(w, sp(w, region), town, { kind: 'city', entity: city }) ?? '', /itself linked under “Region”/);
  assert.throws(() => linkMapToNew(w, { spaceId: region, on: town, kind: 'city', name: 'Ring' }), /itself linked under/);
  assert.throws(() => linkMapToNew(w, { spaceId: town, on: solar, kind: 'city', name: 'No' }), /cannot be a city/);
  assert.throws(() => linkMapToNew(w, { spaceId: town, on: earth, kind: 'city', name: '  ' }), /name/);
  assert.throws(() => createFlatPlan(w, { name: 'X', width: 1000, height: 1000, link: { on: solar, link: { kind: 'city', entity: city } } }), /no countries, cities or areas/);
  assert.equal(w.all('map_space').some((m) => m.name === 'X'), false, 'nothing made when the link is refused');
  // Region under the Earth, the town under the region: three deep in the tree.
  linkMapToNew(w, { spaceId: region, on: earth, kind: 'country', name: 'Provence' });
  assert.deepEqual(mapTree(w).map((n) => `${'-'.repeat(n.depth)}${n.space.name}`), ['Earth', '-Region', '--Town', 'Sol']);
});

// ---------------------------------------------------------------- space maps (D399)
function sky() {
  const p = project();
  const stars = cmd.createSpaceMap(p.w, 'Neighbours', 'nearby').result;
  const milky = cmd.createSpaceMap(p.w, 'Milky Way', 'galaxy', undefined, { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }).result;
  return { ...p, stars, milky };
}

test('outward (D399, D407): a planet or moon of a solar system, a star of a star map, a star system of a galaxy, whatever map it is', () => {
  const { w, earth, town, solar, stars, milky } = sky();
  assert.deepEqual([mapSort(sp(w, stars)), mapSort(sp(w, milky))], ['stars', 'galaxy']);
  assert.deepEqual(linkKindsFor(sp(w, earth), sp(w, solar)), ['body', 'part']);
  assert.deepEqual(linkKindsFor(sp(w, solar), sp(w, stars)), ['star', 'part']);
  assert.deepEqual(linkKindsFor(sp(w, stars), sp(w, milky)), ['system', 'part']);
  // (D407) Steps may be skipped and anything may stand anywhere: a solar system in a galaxy, a planet with no solar
  // system in a galaxy or among the stars, a flat map in a solar system.
  assert.deepEqual(linkKindsFor(sp(w, solar), sp(w, milky)), ['system', 'part']);
  assert.deepEqual(linkKindsFor(sp(w, earth), sp(w, milky)), ['part', 'system']);
  assert.deepEqual(linkKindsFor(sp(w, earth), sp(w, stars)), ['part', 'star']);
  assert.deepEqual(linkKindsFor(sp(w, milky), sp(w, earth)), ['part', 'city', 'country', 'area']);
  void town;
  assert.match(linkProblem(w, sp(w, earth), solar, { kind: 'body' })!, /Choose which one/);
  assert.match(linkProblem(w, sp(w, earth), solar, { kind: 'star', body: 3 })!, /cannot be a star/);
  assert.equal(linkProblem(w, sp(w, earth), solar, { kind: 'body', body: 3 }), null);
});

test('a planet map linked as a body of a solar system (D399): kept by its number and name there; read from both ends; unlinked, both stay', () => {
  const { w, earth, solar } = sky();
  const done = linkMap(w, { spaceId: earth, on: solar, link: { kind: 'body', body: 3, name: ' Earth ', entity: 'x' } });
  assert.equal(done.result, true);
  assert.deepEqual(linkOf(w, sp(w, earth))?.link, { kind: 'body', body: 3, name: 'Earth' }, 'only what a link of its kind holds');
  assert.equal(linkText(w, sp(w, earth)), 'a planet or moon of Sol: Earth');
  assert.deepEqual(linkThing(w, linkOf(w, sp(w, earth))!.link), { name: 'Earth', body: 3 });
  assert.deepEqual(mapsOfThing(w, { body: 3, name: 'Earth' }, solar).map((m) => m.id), [earth]);
  assert.deepEqual(mapsOfThing(w, { body: 4, name: 'Mars' }, solar), [], 'another body has none');
  assert.deepEqual(mapsOfThing(w, { body: 3, name: 'Earth' }, 'elsewhere'), [], 'a number means its own map’s thing only');
  assert.equal(kindOfThing(w, { body: 3, name: 'Earth' }, sp(w, solar)), 'body');
  assert.equal(kindOfThing(w, { body: 3, name: 'Earth' }), null, 'a number alone names nothing');
  assert.deepEqual(mapsOn(w, solar).map((m) => m.id), [earth]);
  assert.deepEqual(mapTree(w).filter((x) => x.space.id === solar || x.space.id === earth).map((x) => [x.space.name, x.depth]), [['Sol', 0], ['Earth', 1]]);
  unlinkMap(w, earth);
  assert.equal(linkOf(w, sp(w, earth)), null);
  assert.ok(w.get('map_space', solar) && w.get('map_space', earth));
});

test('how far the globe of a map may be left (D399): to its Moon alone; along its links to the solar system, the stars, the galaxy; only to the real sky', () => {
  const { w, earth, town, solar, stars, milky } = sky();
  assert.equal(globeReach(w, sp(w, earth)), 'moon', 'nothing beyond the planet unless linked');
  assert.equal(globeReach(w, sp(w, solar)), 'solar', 'a solar system’s planet is in its system');
  assert.equal(globeReach(w, sp(w, town)), 'moon');
  assert.equal(globeReach(w, null), 'moon');
  linkMap(w, { spaceId: earth, on: solar, link: { kind: 'body', body: 3, name: 'Earth' } });
  assert.equal(globeReach(w, sp(w, earth)), 'solar');
  // (A link further up alone does nothing for a map not linked to it.)
  linkMap(w, { spaceId: stars, on: milky, link: { kind: 'system', body: 0, name: 'Sun' } });
  assert.equal(globeReach(w, sp(w, earth)), 'solar');
  linkMap(w, { spaceId: solar, on: stars, link: { kind: 'star', body: 0, name: 'Sun' } });
  assert.equal(globeReach(w, sp(w, earth)), 'galaxy');
  assert.equal(globeReach(w, sp(w, solar)), 'galaxy');
  unlinkMap(w, stars);
  assert.equal(globeReach(w, sp(w, earth)), 'stars');
  // An invented star map: the globe shows the real stars out there, so it does not go on to it.
  const own = cmd.createSpaceMap(w, 'My stars', 'invented', { seed: 5, count: 40, radiusLy: 30, shape: 'sphere' }).result;
  linkMap(w, { spaceId: solar, on: own, link: { kind: 'star', body: 0, name: 'Home' } });
  assert.equal(globeReach(w, sp(w, earth)), 'solar');
  unlinkMap(w, earth);
  assert.equal(globeReach(w, sp(w, earth)), 'moon');
});

test('rings are refused among space maps too; a new flat map is never a star', () => {
  const { w, earth, solar, stars } = sky();
  linkMap(w, { spaceId: earth, on: solar, link: { kind: 'body', body: 3, name: 'Earth' } });
  linkMap(w, { spaceId: solar, on: stars, link: { kind: 'star', body: 0, name: 'Sun' } });
  assert.throws(() => linkMap(w, { spaceId: stars, on: solar, link: { kind: 'star', body: 0 } }));
  assert.match(linkProblem(w, null, solar, { kind: 'body', body: 3 })!, /no countries, cities or areas/);
});

test('a place of its own (D407): any map in any other, tied to nothing there, named or not; the globe follows it', () => {
  const { w, earth, town, solar, milky } = sky();
  // A planet with no solar system, straight in the galaxy.
  assert.equal(linkMap(w, { spaceId: earth, on: milky, link: { kind: 'part', name: ' A rogue planet ', body: 9 } }).result, true);
  assert.deepEqual(linkOf(w, sp(w, earth))?.link, { kind: 'part', name: 'A rogue planet' });
  assert.equal(linkText(w, sp(w, earth)), 'a place of its own in Milky Way: A rogue planet');
  assert.deepEqual(linkThing(w, linkOf(w, sp(w, earth))!.link), { name: 'A rogue planet' });
  assert.equal(globeReach(w, sp(w, earth)), 'galaxy', 'as far as the widest map above it');
  // Something that is no planet, in a solar system; unnamed.
  linkMap(w, { spaceId: town, on: solar, link: { kind: 'part' } });
  assert.deepEqual(linkOf(w, sp(w, town))?.link, { kind: 'part' });
  assert.equal(linkText(w, sp(w, town)), 'a place of its own in Sol');
  // A solar system as a star system of a galaxy.
  linkMap(w, { spaceId: solar, on: milky, link: { kind: 'system', body: 0, name: 'Sun' } });
  assert.equal(globeReach(w, sp(w, solar)), 'galaxy');
  assert.deepEqual(mapTree(w).map((n) => `${'-'.repeat(n.depth)}${n.space.name}`), ['Neighbours', 'Milky Way', '-Earth', '-Sol', '--Town']);
  // Still no rings.
  assert.throws(() => linkMap(w, { spaceId: milky, on: town, link: { kind: 'part' } }), /itself linked under/);
});
