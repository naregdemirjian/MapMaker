// (D4026) A moon that keeps one face to its planet: which map is a moon and of what, its month; once switched on its
// planet stands still in its sky by the globe's own reckoning (before, it goes round it); off again, all as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/globe3d/astro.ts';
import { inventedWorld, toOwn } from '../src/globe3d/worlds.ts';
import { aroundAt } from '../src/globe3d/bodies.ts';
import { systemOfMap } from '../src/ui/globe-bodies.ts';
import { specOf } from '../src/ui/globe-paint.ts';
import { World } from '../src/world-model/world.ts';
import { simOf } from '../src/world-model/world-settings.ts';
import * as cmd from '../src/domain/commands.ts';
import { linkMap } from '../src/domain/links.ts';
import { addOwnBody, ownSystemOn, type NewBody } from '../src/domain/own-system.ts';
import { periodDays } from '../src/space/own-system.ts';
import { definitionProblems, newDefinition, type PlanetDefinition } from '../src/planet/model/definition.ts';
import { derive } from '../src/planet/model/physics.ts';
import { settingsChanged } from '../src/planet/why.ts';
import { DAY_HOURS, facePlanet, facesPlanet, moonOf, turnFreely } from '../src/ui/planet-moon.ts';

const RAD = Math.PI / 180, DAY = 86_400_000, T = Date.parse('2026-12-25T12:00:00Z');

/** A project with a sun, a planet and a moon of it, the moon with a map of its own. */
function withMoon(orbit: NewBody['orbit'] = {}) {
  const w = new World(); cmd.seedProject(w, 'Earth');
  const sys = cmd.createSpaceMap(w, 'Home', 'solar', undefined, undefined, true).result;
  addOwnBody(w, sys, { kind: 'star', name: 'Sol', star: 'G' });
  const planet = addOwnBody(w, sys, { kind: 'planet', name: 'Thalassa' }, { map: true, seed: 3 }).result;
  const moon = addOwnBody(w, sys, { kind: 'moon', name: 'Ione', around: planet.id, radiusKm: 3000, orbit }, { map: true, seed: 4 }).result;
  const get = (id: string) => w.get('map_space', id)!;
  return { w, sys, planet, moon, get, def: () => simOf(get(moon.map!))! };
}

/** Where a map's planet stands straight overhead (longitude, latitude, degrees), at moments through some months and years. */
function overhead(m: ReturnType<typeof withMoon>, days: number): Array<[number, number]> {
  const space = m.get(m.moon.map!), world = inventedWorld(specOf(space)!), sys = systemOfMap(m.w, space);
  return Array.from({ length: 240 }, (_, i) => {
    const time = T + (i < 120 ? (i * days) / 30 : i * 61.7) * DAY, b = aroundAt(world, sys, time).balls.find((x) => x.id === m.planet.id)!;
    const v = toOwn(world.axes(A.moment(new Date(time)).jdTT).frame, b.at);
    return [Math.atan2(v[1], v[0]) / RAD, Math.asin(v[2] / Math.hypot(...v)) / RAD];
  });
}
/** The widest it strays from its middle place, east and west (degrees). */
function straying(places: Array<[number, number]>): number {
  const mid = Math.atan2(places.reduce((s, p) => s + Math.sin(p[0] * RAD), 0), places.reduce((s, p) => s + Math.cos(p[0] * RAD), 0)) / RAD;
  return Math.max(...places.map((p) => Math.abs(((p[0] - mid + 540) % 360) - 180)));
}
const turn = (m: ReturnType<typeof withMoon>, f: (d: PlanetDefinition) => void) => { const d = structuredClone(m.def()); f(d); assert.deepEqual(definitionProblems(d), []); cmd.setSimDefinition(m.w, m.moon.map!, d); };

test('the switch: the planet stands still in its moon\'s sky for years; before it went round it', () => {
  for (const orbit of [{}, { au: 30_000 / A.AU_KM, e: 0 }, { tilt: 157, node: 40 }]) {
    const m = withMoon(orbit), moon = moonOf(m.w, m.get(m.moon.map!))!, own = ownSystemOn(m.get(m.sys))!;
    assert.equal(moon.planet, 'Thalassa');
    assert.equal(moon.days, periodDays(own, own.bodies.find((b) => b.id === m.moon.id)!));
    assert.equal(moon.backwards, orbit.tilt === 157);
    assert.ok(!facesPlanet(m.def(), moon, false));
    assert.ok(straying(overhead(m, moon.days)) > 150, 'before: all round the sky');
    turn(m, (d) => facePlanet(d, moon));
    const d = m.def();
    assert.ok(Math.abs(d.body.dayHours - 24 * moon.days) < 1e-6 && facesPlanet(d, moon, derive(d).tidallyLocked));
    assert.equal(d.body.tiltDeg > 90, orbit.tilt === 157);
    // (Its orbit's stretch, 2 x 0.055, and its lean let it sway some degrees, as the Moon's does; no more after fifty years.)
    const places = overhead(m, moon.days);
    assert.ok(straying(places) < 16, `east and west ${straying(places).toFixed(1)}°`);
    assert.ok(Math.max(...places.map((p) => Math.abs(p[1]))) < 23.44 + 23.1 + 0.1);
  }
});

test('off again: the description it had, to the last byte; what was changed in between stays', () => {
  for (const orbit of [{}, { tilt: 157, node: 40 }]) {
    const m = withMoon(orbit), moon = moonOf(m.w, m.get(m.moon.map!))!, was = m.def(), d = structuredClone(was);
    facePlanet(d, moon);
    assert.ok(settingsChanged(was, d).some((c) => c.name === 'Day'));
    turnFreely(d, was.body);
    assert.equal(JSON.stringify(d), JSON.stringify(was));
    facePlanet(d, moon); d.body.radiusKm = 2500; d.body.tiltDeg = moon.backwards ? 178 : 2; turnFreely(d, was.body);
    assert.deepEqual([d.body.radiusKm, d.body.tiltDeg, d.body.dayHours], [2500, 2, was.body.dayHours]);
    // (The studio opened anew does not know how it turned before: as a new moon's map.)
    facePlanet(d, moon); turnFreely(d, null);
    assert.equal(d.body.dayHours, newDefinition('earthlike').body.dayHours);
  }
  // A world locked to its star is not one that keeps its face to its planet; left to the tides it could become one, so it is not left to them.
  const m = withMoon(), moon = moonOf(m.w, m.get(m.moon.map!))!, d = structuredClone(m.def());
  d.body.tidallyLocked = 'auto'; facePlanet(d, moon);
  assert.equal(d.body.tidallyLocked, false);
  assert.ok(!facesPlanet(d, moon, true));
});

test('which maps have the switch: moons, of the user\'s own systems and of the Sun\'s; nothing else', () => {
  const m = withMoon(), get = m.get;
  assert.equal(moonOf(m.w, get(m.planet.map!)), null, 'a planet');
  assert.equal(moonOf(m.w, get(m.sys)), null, 'the system itself');
  assert.equal(moonOf(m.w, null), null); assert.equal(moonOf(null, get(m.moon.map!)), null);
  const free = cmd.createSimPlanet(m.w, 'Free', newDefinition('airless')).result;
  assert.equal(moonOf(m.w, get(free)), null, 'a planet map without a link');
  // On the map of the real solar system: Titan, which goes round Saturn in 15.9 days; Triton, the wrong way round.
  const solar = cmd.createSpaceMap(m.w, 'Solar System', 'solar').result;
  linkMap(m.w, { spaceId: free, on: solar, link: { kind: 'body', body: 61, name: 'Titan' } });
  assert.deepEqual(moonOf(m.w, get(free)), { planet: 'Saturn', days: 15.945421, backwards: false });
  linkMap(m.w, { spaceId: free, on: solar, link: { kind: 'body', body: 81, name: 'Triton' } });
  assert.deepEqual(moonOf(m.w, get(free)), { planet: 'Neptune', days: 5.876854, backwards: true });
  linkMap(m.w, { spaceId: free, on: solar, link: { kind: 'body', body: 4, name: 'Mars' } });
  assert.equal(moonOf(m.w, get(free)), null, 'a planet of the Sun');
  // A month the description's day cannot be: none (its limits are the ones the helper goes by).
  for (const [h, ok] of [[DAY_HOURS[0], true], [DAY_HOURS[1], true], [DAY_HOURS[0] * 0.99, false], [DAY_HOURS[1] * 1.01, false]] as const) {
    const d = newDefinition('earthlike'); d.body.dayHours = h;
    assert.equal(definitionProblems(d).length === 0, ok, `${h} hours`);
  }
  const far = withMoon({ au: 45_000_000 / A.AU_KM });
  assert.equal(moonOf(far.w, far.get(far.moon.map!)), null);
});
