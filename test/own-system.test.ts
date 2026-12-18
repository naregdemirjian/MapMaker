// A solar system of the user's own (D451): blank at first; a star, a planet and a moon added, the usual being the Sun,
// the Earth's orbit and the Moon's; where they are by Kepler's laws; changed and removed; a planet's map made with it
// by the planet maker from its orbit and size; a map linked as a planet that is new there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { spaceSettingsOf, simOf } from '../src/world-model/world-settings.ts';
import { spaceScene } from '../src/space/scene.ts';
import { gregorian } from '../src/core-time/index.ts';
import { linkOf, linkText, mapSort, globeReach, mapsOfThing } from '../src/domain/links.ts';
import { addOwnBody, changeOwnBody, removeOwnBody, linkMapAsNewBody, createBodyMap, ownSystemOn, mapProblem, bodyOfMap } from '../src/domain/own-system.ts';
import { periodDays, placesAt, ownSystemOf, FIRST_OWN_ID, EARTH_ORBIT } from '../src/space/own-system.ts';
import { BODIES, bodyAt, centuriesSinceJ2000 } from '../src/space/solar.ts';
import { invertDiffs } from '../src/world-model/schema.ts';

const T = gregorian.fromCivil({ year: 2026, month: 12, day: 11 });
function project() {
  const w = new World();
  const earth = cmd.seedProject(w, 'Earth').result.spaceId;
  const sys = cmd.createSpaceMap(w, 'Home', 'solar', undefined, undefined, true).result;
  return { w, earth, sys };
}
const system = (w: World, id: string) => ownSystemOn(w.get('map_space', id))!;

test('a solar system of one\'s own starts with nothing in it, and is a solar system for links', () => {
  const { w, sys } = project();
  const st = spaceSettingsOf(w.get('map_space', sys))!;
  assert.equal(st.catalogue, 'solar');
  assert.deepEqual(st.own, { bodies: [], next: FIRST_OWN_ID });
  const scene = spaceScene(st, T);
  assert.equal(scene.own, true);
  assert.equal(scene.cat!.stars.length, 0);
  assert.equal(scene.orbits!.length, 0);
  assert.equal(mapSort(w.get('map_space', sys)!), 'solar');
  // (The real solar system has no bodies of its own to add to, and is not changed.)
  const real = cmd.createSpaceMap(w, 'Sol', 'solar').result;
  assert.equal(ownSystemOn(w.get('map_space', real)), null);
  assert.throws(() => addOwnBody(w, real, { kind: 'planet', name: 'X' }), /custom solar system/);
  assert.equal(spaceScene(spaceSettingsOf(w.get('map_space', real)), T).cat!.stars.length, 24);
});

test('a star, a planet and a moon by the usual: a Sun in the middle, the Earth\'s orbit, the Moon\'s', () => {
  const { w, sys } = project();
  assert.throws(() => addOwnBody(w, sys, { kind: 'moon', name: 'Luna' }), /add a planet first/);
  const star = addOwnBody(w, sys, { kind: 'star', name: 'Sol' }).result.id;
  const planet = addOwnBody(w, sys, { kind: 'planet', name: 'Terra' }).result.id;
  const moon = addOwnBody(w, sys, { kind: 'moon', name: 'Luna' }).result.id;
  assert.deepEqual([star, planet, moon], [FIRST_OWN_ID, FIRST_OWN_ID + 1, FIRST_OWN_ID + 2]);
  const s = system(w, sys), by = new Map(s.bodies.map((b) => [b.id, b]));
  assert.equal(by.get(moon)!.around, planet);
  // The year and the month follow from the orbits and what holds them.
  assert.ok(Math.abs(periodDays(s, by.get(planet)!) - 365.25) < 0.01);
  assert.ok(Math.abs(periodDays(s, by.get(moon)!) - 27.4) < 0.2);
  assert.equal(periodDays(s, by.get(star)!), Infinity);
  // The planet is where the Earth is on that date (the same orbit, by JPL's elements at 2000).
  const at = placesAt(s, T).get(planet)!, earth = bodyAt(BODIES[2], centuriesSinceJ2000(T));
  assert.ok(Math.hypot(at[0] - earth[0], at[1] - earth[1], at[2] - earth[2]) < 0.01, `planet ${at} against the Earth ${earth}`);
  const m = placesAt(s, T).get(moon)!;
  assert.ok(Math.abs(Math.hypot(m[0] - at[0], m[1] - at[1], m[2] - at[2]) - 0.00257) < 0.0003);
  // Drawn: three bodies, the moon round its planet and shown only close in; two orbits and the moon's small one.
  const scene = spaceScene(spaceSettingsOf(w.get('map_space', sys)), T);
  assert.deepEqual(scene.cat!.stars.map((x) => [x.name, x.kind, x.around ?? 0]), [['Sol', 'star', 0], ['Terra', 'planet', 0], ['Luna', 'moon', planet]]);
  assert.deepEqual(scene.orbits!.map((o) => [o.id, !!o.small]), [[planet, false], [moon, true]]);
  assert.ok(scene.radius > 1.2 && scene.radius < 1.4);
  // (D507, space-35) A second planet and moon by the usual: the next orbit out, a third of the way round, not on top.
  const p2 = addOwnBody(w, sys, { kind: 'planet', name: 'Terra' }).result.id, m2 = addOwnBody(w, sys, { kind: 'moon', name: 'Luna', around: planet }).result.id;
  const s2 = system(w, sys), b2 = s2.bodies.find((x) => x.id === p2)!, mm = s2.bodies.find((x) => x.id === m2)!;
  assert.ok(b2.orbit.au > 1.5 && b2.orbit.au < 1.6 && Math.abs(b2.orbit.start - by.get(planet)!.orbit.start) > 100, `second planet at ${b2.orbit.au} au`);
  assert.ok(mm.orbit.au > by.get(moon)!.orbit.au * 1.5, 'second moon further out');
});

test('an orbit of one\'s own; a heavier star shortens the year; a body changed and renamed', () => {
  const { w, sys } = project();
  const star = addOwnBody(w, sys, { kind: 'star', name: 'A', star: 'M' }).result.id;
  const p = addOwnBody(w, sys, { kind: 'planet', name: 'Far', orbit: { au: 4, e: 0.5, tilt: 20 }, radiusKm: 3000, color: '#aa5533' }).result.id;
  let s = system(w, sys), b = s.bodies.find((x) => x.id === p)!;
  assert.deepEqual([b.orbit.au, b.orbit.e, b.orbit.tilt, b.radiusKm, b.color], [4, 0.5, 20, 3000, '#aa5533']);
  // (Round a red dwarf of 0.3 Suns: the square root of 4³ / 0.3 years.)
  assert.ok(Math.abs(periodDays(s, b) / 365.25 - Math.sqrt(64 / 0.3)) < 1e-6);
  changeOwnBody(w, sys, star, { star: 'A' });
  s = system(w, sys); b = s.bodies.find((x) => x.id === p)!;
  assert.ok(Math.abs(periodDays(s, b) / 365.25 - Math.sqrt(64 / 2.1)) < 1e-6);
  // Its distance swings between 2 and 6 au.
  const far = [0, 400, 800, 1200, 1600].map((d) => Math.hypot(...placesAt(s, { day: 10957 + d, ms: 0 }).get(p)!));
  assert.ok(Math.min(...far) >= 2 - 1e-6 && Math.max(...far) <= 6 + 1e-6);
  changeOwnBody(w, sys, p, { name: 'Farther', orbit: { ...EARTH_ORBIT, days: 500 } });
  b = system(w, sys).bodies.find((x) => x.id === p)!;
  assert.deepEqual([b.name, b.orbit.days, b.orbit.e], ['Farther', 500, EARTH_ORBIT.e]);
  assert.equal(periodDays(system(w, sys), b), 500);
  changeOwnBody(w, sys, p, { orbit: { ...EARTH_ORBIT } });
  assert.equal(system(w, sys).bodies.find((x) => x.id === p)!.orbit.days, undefined);
  assert.throws(() => changeOwnBody(w, sys, p, { name: ' ' }), /name/);
  assert.throws(() => changeOwnBody(w, sys, p, { radiusKm: 0 }), /radius/);
  assert.throws(() => addOwnBody(w, sys, { kind: 'planet', name: 'Bad', orbit: { e: 0.99 } }), /stretched/);
});

test('a planet\'s map made with it: a world of the planet maker with its star, orbit and size, linked to it; undone as one step', () => {
  const { w, sys } = project();
  addOwnBody(w, sys, { kind: 'star', name: 'Ember', star: 'K' });
  const before = w.all('map_space').length;
  const made = addOwnBody(w, sys, { kind: 'planet', name: 'Vesh', orbit: { au: 0.7, e: 0.1 }, radiusKm: 5200 }, { map: true, seed: 77 });
  const map = w.get('map_space', made.result.map!)!, def = simOf(map)!;
  assert.equal(map.name, 'Vesh');
  assert.deepEqual([def.engine, def.seed, def.body.radiusKm, def.orbit.semiMajorAu, def.orbit.eccentricity, def.star.arrangement, def.star.stars[0].massSun], [2, 77, 5200, 0.7, 0.1, 'single', 0.75]);
  assert.equal(map.radius_m, 5_200_000);
  assert.equal(linkText(w, map), 'a planet or moon of Home: Vesh');
  assert.deepEqual(mapsOfThing(w, { body: made.result.id, name: 'Vesh' }, sys).map((m) => m.id), [map.id]);
  // (A system of one's own is not the real sky: the globe of its planet does not go out into ours.)
  assert.equal(globeReach(w, map), 'moon');
  // Renamed in the system: the link carries the new name.
  changeOwnBody(w, sys, made.result.id, { name: 'Veshara' });
  assert.equal(linkOf(w, w.get('map_space', map.id))!.link.name, 'Veshara');
  // A giant has no ground the planet maker makes; a moon is lit from its planet's orbit.
  const giant = addOwnBody(w, sys, { kind: 'planet', name: 'Gol', orbit: { au: 5 }, radiusKm: 70000 }).result.id;
  assert.match(mapProblem(system(w, sys), system(w, sys).bodies.find((b) => b.id === giant)!)!, /500 to 20,000 km/);
  assert.throws(() => createBodyMap(w, sys, giant, 1), /500 to 20,000 km/);
  const moon = addOwnBody(w, sys, { kind: 'moon', name: 'Io', around: giant, radiusKm: 1800 }).result.id;
  const moonMap = simOf(w.get('map_space', createBodyMap(w, sys, moon, 5).result))!;
  assert.deepEqual([moonMap.orbit.semiMajorAu, moonMap.body.radiusKm], [5, 1800]);
  // One step back takes the planet and its map away together.
  w.applyDiffs(invertDiffs(made.diffs));
  assert.equal(w.get('map_space', made.result.map!), undefined);
  assert.equal(w.all('map_space').length, before + 1);
});

test('a map linked as a planet that is new there; removed, its map stays as a place of its own', () => {
  const { w, earth, sys } = project();
  const took = bodyOfMap(w.get('map_space', earth)!);
  assert.deepEqual(took, { orbit: {}, radiusKm: 6371 });
  const id = linkMapAsNewBody(w, { spaceId: earth, on: sys, body: { kind: 'planet', name: 'Earth', radiusKm: took.radiusKm } }).result;
  assert.equal(linkText(w, w.get('map_space', earth)!), 'a planet or moon of Home: Earth');
  assert.deepEqual(system(w, sys).bodies.map((b) => [b.id, b.name, b.orbit.au]), [[id, 'Earth', EARTH_ORBIT.au]]);
  assert.throws(() => linkMapAsNewBody(w, { spaceId: sys, on: sys, body: { kind: 'planet', name: 'Loop' } }), /itself/);
  const moon = addOwnBody(w, sys, { kind: 'moon', name: 'Luna' }).result.id;
  const star = addOwnBody(w, sys, { kind: 'star', name: 'Far sun' , orbit: { au: 30 } }).result.id;
  const second = addOwnBody(w, sys, { kind: 'planet', name: 'Two', around: star, orbit: { au: 0.5 } }).result.id;
  // The star removed: its planet goes round the middle. The planet removed: its moon goes with it, and its map stays.
  removeOwnBody(w, sys, star);
  assert.equal(system(w, sys).bodies.find((b) => b.id === second)!.around, 0);
  const gone = removeOwnBody(w, sys, id);
  assert.deepEqual(gone.result, { removed: 2, maps: 1 });
  assert.deepEqual(system(w, sys).bodies.map((b) => b.id), [second]);
  assert.equal(linkText(w, w.get('map_space', earth)!), 'a place of its own in Home: Earth');
  // (Numbers are not given again: what held the old ones does not hold the new.)
  assert.ok(addOwnBody(w, sys, { kind: 'planet', name: 'New' }).result.id > moon);
  w.applyDiffs(invertDiffs(gone.diffs));
  assert.equal(linkText(w, w.get('map_space', earth)!), 'a planet or moon of Home: Earth');
  assert.equal(system(w, sys).bodies.length, 3);
});

test('a system as stored is read whole: what is broken is left out, never guessed', () => {
  const s = ownSystemOf({ next: 3, bodies: [{ id: 1001, kind: 'star', name: 'S', star: 'nope' }, { id: 1002, kind: 'moon', name: 'orphan', around: 1001 }, { id: 1001, kind: 'planet', name: 'twice' }, { id: 5, kind: 'planet', name: 'low' }, { id: 1004, kind: 'planet', name: 'P', around: 999, orbit: { au: -3, e: 7 }, radiusKm: 1e9, color: 'red' }] });
  assert.deepEqual(s.bodies.map((b) => [b.id, b.kind, b.around]), [[1001, 'star', 0], [1004, 'planet', 0]]);
  assert.equal(s.bodies[0].star, 'G');
  assert.deepEqual([s.bodies[1].orbit.au, s.bodies[1].orbit.e, s.bodies[1].radiusKm, s.bodies[1].color], [0, 0.95, 200000, '#6fa8ff']);
  assert.equal(s.next, 1005);
});
