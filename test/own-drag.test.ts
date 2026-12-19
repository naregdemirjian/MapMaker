// (space-38, D572) A planet or moon dragged on the map of a solar system of one's own: along its orbit it is put
// where the pointer is on that orbit on the date viewed; out or in, its distance changes and it keeps its place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian } from '../src/core-time/index.ts';
import { placesAt, periodDays, orbitWithPlace, orbitWithDistance, bodyDrawer, ownRadius, EARTH_ORBIT, MOON_ORBIT, type OwnSystem } from '../src/space/own-system.ts';
import { dragWay, draggedAlong, draggedOut, type BodyDrag } from '../src/ui/own-drag.ts';
import { AU_KM } from '../src/space/solar.ts';

const T = gregorian.fromCivil({ year: 2026, month: 12, day: 19 });
const SYS: OwnSystem = {
  next: 1004,
  bodies: [
    { id: 1001, kind: 'star', name: 'Sol', around: 0, orbit: { au: 0, e: 0, tilt: 0, node: 0, peri: 0, start: 0 }, radiusKm: 695_700, color: '#ffd76a', star: 'G' },
    { id: 1002, kind: 'planet', name: 'Terra', around: 1001, orbit: { ...EARTH_ORBIT }, radiusKm: 6371, color: '#6fa8ff' },
    { id: 1003, kind: 'moon', name: 'Luna', around: 1002, orbit: { ...MOON_ORBIT }, radiusKm: 1737, color: '#d8d4cc' },
  ],
};
/** Seen straight down: x to the right, y up the screen, 100 pixels an au, the middle at (500, 500). */
const project = (p: [number, number, number]) => [500 + p[0] * 100, 500 - p[1] * 100] as const;
const drag = (id: number, scale: 'true' | 'compressed' = 'true'): BodyDrag => ({ sys: SYS, id, t: T, scale, R: ownRadius(SYS) });
const angle = (p: readonly [number, number]) => Math.atan2(500 - p[1], p[0] - 500);
const withOrbit = (id: number, orbit: OwnSystem['bodies'][number]['orbit']): OwnSystem => ({ ...SYS, bodies: SYS.bodies.map((b) => (b.id === id ? { ...b, orbit } : b)) });

test('an orbit with its place moved puts the body there on the date viewed; with its distance changed, keeps its place', () => {
  const terra = SYS.bodies[1];
  const o = orbitWithPlace(SYS, terra, T, 1.0);
  const p = placesAt(withOrbit(1002, o), T).get(1002)!;
  // (At eccentric anomaly 1 the angle from the Sun is the true anomaly plus the perihelion's longitude.)
  const nu = 2 * Math.atan(Math.sqrt((1 + o.e) / (1 - o.e)) * Math.tan(0.5));
  assert.ok(Math.abs(Math.atan2(p[1], p[0]) - (nu + (o.peri * Math.PI) / 180 - 2 * Math.PI * Math.round((nu + (o.peri * Math.PI) / 180) / (2 * Math.PI)))) < 1e-6);
  const before = placesAt(SYS, T).get(1002)!, far = orbitWithDistance(SYS, terra, T, 3);
  const after = placesAt(withOrbit(1002, far), T).get(1002)!;
  assert.ok(Math.abs(Math.atan2(after[1], after[0]) - Math.atan2(before[1], before[0])) < 1e-6, 'the same direction from the star');
  assert.ok(Math.abs(Math.hypot(after[0], after[1]) / Math.hypot(before[0], before[1]) - 3 / terra.orbit.au) < 1e-9, 'three times as far');
  assert.ok(periodDays(SYS, { ...terra, orbit: far }) > 5 * 365, 'a longer year (Kepler)');
});

test('a drag along the orbit puts the planet under the pointer, a drag outward sets its distance to three figures', () => {
  const d = drag(1002), here = project(placesAt(SYS, T).get(1002)!);
  const a = angle(here);
  // (A quarter turn on, a little off the orbit: still along it.)
  const to = [500 + 110 * Math.cos(a + Math.PI / 2), 500 - 110 * Math.sin(a + Math.PI / 2)] as const;
  assert.equal(dragWay(d, here, [here[0] + 5 * Math.cos(a + Math.PI / 2), here[1] - 5 * Math.sin(a + Math.PI / 2)], project), 'along');
  const along = draggedAlong(d, to, project)!;
  assert.equal(along.au, EARTH_ORBIT.au, 'the distance is kept');
  const now = project(placesAt(withOrbit(1002, along), T).get(1002)!);
  assert.ok(Math.abs(angle(now) - angle(to)) < 0.02, 'it sits where the pointer points');
  // (Outward, to 2.5 au along the same line.)
  const out = [500 + 250 * Math.cos(a), 500 - 250 * Math.sin(a)] as const;
  assert.equal(dragWay(d, here, [here[0] + 6 * Math.cos(a), here[1] - 6 * Math.sin(a)], project), 'out');
  const o = draggedOut(d, out, project)!;
  assert.equal(Number(o.au.toPrecision(3)), o.au, 'to three figures');
  const moved = placesAt(withOrbit(1002, o), T).get(1002)!;
  // (Its mean distance is set so that, on the date viewed, it is where the pointer is: 2.5 au from its star.)
  assert.ok(Math.abs(Math.hypot(moved[0], moved[1]) - 2.5) < 0.01, `2.5 au out (${o.au} on average)`);
  assert.ok(Math.abs(angle(project(moved)) - a) < 1e-3, 'its place on the orbit is kept');
});

test('on a compressed map too, and a moon outward goes round farther; the limits hold', () => {
  const d = drag(1002, 'compressed'), draw = bodyDrawer(SYS, 1002, T, 'compressed', d.R)!;
  const here = project(draw.at(SYS.bodies[1].orbit)), a = angle(here);
  const o = draggedOut(d, [500 + Math.hypot(here[0] - 500, here[1] - 500) * 1.5 * Math.cos(a), 500 - Math.hypot(here[0] - 500, here[1] - 500) * 1.5 * Math.sin(a)], project)!;
  assert.ok(o.au > 1.9 && o.au < 2.6, `compressed: half as far out again on the screen is about 2.25 au (${o.au})`);
  // (A moon, true to scale: 384,400 km is 0.26 pixels at this size; twice as far from its planet on the screen.)
  const m = drag(1003), mdraw = bodyDrawer(SYS, 1003, T, 'true', m.R)!;
  const big = (p: [number, number, number]) => [500 + p[0] * 1e5, 500 - p[1] * 1e5] as const;
  const c = big(mdraw.centre), q = big(mdraw.at(SYS.bodies[2].orbit));
  const mo = draggedOut(m, [c[0] + 2 * (q[0] - c[0]), c[1] + 2 * (q[1] - c[1])], big)!;
  assert.ok(Math.abs((mo.au * AU_KM) / 1000 - 2 * 384.4 * (Math.hypot(q[0] - c[0], q[1] - c[1]) / Math.hypot(q[0] - c[0], q[1] - c[1]))) < 20, `about 769,000 km (${Math.round(mo.au * AU_KM)})`);
  // (Dragged into the star: no nearer than the least distance.)
  assert.ok(draggedOut(d, [500, 500], project)!.au >= 0.001);
});
