// The other bodies round the world on the globe (step 5a, D1110): the star of a world by itself stays where it was to the
// last digit; a solar system of the user's own turned round it as one piece; two and three stars' light; what is worth
// drawing; shadows; the light neighbours give; and the finder of eclipses and transits, against the globe's own (NASA's).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/globe3d/astro.ts';
import type { Vec3 } from '../src/globe3d/astro.ts';
import { inventedWorld, worldOf, EARTH, type InventedSpec } from '../src/globe3d/worlds.ts';
import { findEclipse } from '../src/globe3d/eclipses.ts';
import { starColour } from '../src/globe3d/light.ts';
import {
  SELF, MOST_BALLS, MOST_POINTS, apart, aroundAt, besideReach, keeps, lampOf, lightShares, magnitudeOf, nextMeeting, nextOfAny, nightLamps, pairApart, pairReach, pairSystem, pairsOf,
  phaseLight, ringLight, shadesNow, shadowAt, worldBall, worthDrawing, type Around, type Ball, type SystemOf,
} from '../src/globe3d/bodies.ts';
import { instantOf, realMoons, secondStar, surfaceOf, systemOfMap, systemRound } from '../src/ui/globe-bodies.ts';
import { specOf } from '../src/ui/globe-paint.ts';
import { placesAt, periodDays, PLANET_COLOUR, MOON_COLOUR, type OwnBody, type OwnSystem } from '../src/space/own-system.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { addOwnBody, createBodyMap, ownSystemOn, removeOwnBody } from '../src/domain/own-system.ts';
import { canonicalDefinition, newDefinition, type PlanetDefinition } from '../src/planet/model/definition.ts';
import { derive } from '../src/planet/model/physics.ts';

const { sub, len, dot, normalize, cross, scale } = A;
const RAD = Math.PI / 180, DAY = 86_400_000, at = (iso: string) => Date.parse(iso), T = at('2026-12-24T12:00:00Z');
const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} against ${b} (within ${tol})`);
const lum = (c: Vec3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

const spec = (o: Partial<InventedSpec> = {}): InventedSpec => ({ name: 'Aster', R: 6100, tiltDeg: 21, dayHours: 27, yearDays: 401, au: 1.07, locked: false, pressureBar: 1.1, gravityEarth: 0.95, scaleHeightKm: 8.2, star: { lightSun: 1.3, teffK: 5900, S: 1.135, seed: 9 }, ...o });
const orbit = (au: number, o: Partial<OwnBody['orbit']> = {}): OwnBody['orbit'] => ({ au, e: 0, tilt: 0, node: 0, peri: 0, start: 0, ...o });
const star = (id: number, cls: string, au = 0, o: Partial<OwnBody['orbit']> = {}): OwnBody => ({ id, kind: 'star', name: `Star ${id}`, around: 0, orbit: orbit(au, o), radiusKm: 0, color: '#ffffff', star: cls });
const planet = (id: number, au: number, radiusKm = 6371, o: Partial<OwnBody['orbit']> = {}, around = 0): OwnBody => ({ id, kind: 'planet', name: `Planet ${id}`, around, orbit: orbit(au, o), radiusKm, color: PLANET_COLOUR });
const moon = (id: number, around: number, km: number, radiusKm = 1737.4, o: Partial<OwnBody['orbit']> = {}): OwnBody => ({ id, kind: 'moon', name: `Moon ${id}`, around, orbit: orbit(km / A.AU_KM, o), radiusKm, color: MOON_COLOUR });
const system = (...bodies: OwnBody[]): OwnSystem => ({ bodies, next: 2000 });
const HOME = 1003;
/** A pair of stars and a third far out, the world with two moons, a sister nearer in, a giant with a moon. */
const full = () => system(star(1001, 'G', 0.1), star(1002, 'K', 0.1, { start: 180 }), star(1004, 'M', 60, { start: 77, tilt: 12 }),
  planet(HOME, 1.4, 6371, { e: 0.09, tilt: 4, node: 30, peri: 80, start: 200 }), moon(1005, HOME, 384_400, 1737.4, { tilt: 5, start: 30 }), moon(1006, HOME, 90_000, 400, { tilt: 11, node: 200, start: 190 }),
  planet(1007, 0.7, 5000, { tilt: 2, start: 10 }), planet(1008, 5, 71_000, { start: 100 }), moon(1009, 1008, 600_000, 2600, { start: 60 }));

test('the star of a world without a link stays where the globe has it, to the last digit; the Earth\'s Sun too', () => {
  for (const s of [spec(), spec({ star: undefined, au: 0.4 }), spec({ yearDays: 11.2, au: 0.05, locked: true })]) for (const time of [0, T, at('2150-07-01T00:00:00Z')]) {
    const w = inventedWorld(s), jd = A.moment(new Date(time)).jdTT, a = aroundAt(w, null, time);
    assert.equal(a.suns.length, 1); assert.deepEqual(a.balls, []);
    assert.deepEqual(a.suns[0].at, w.sun(jd));
    assert.deepEqual([a.suns[0].R, a.suns[0].teffK, a.suns[0].seed, a.suns[0].S], [w.star!.R, w.star!.teffK, w.star!.seed, w.light(jd)]);
  }
  const e = aroundAt(EARTH, null, T);
  assert.deepEqual(e.suns[0].at, EARTH.sun(A.moment(new Date(T)).jdTT));
  assert.equal(e.suns[0].R, A.R_SUN);
});

test('a linked world: its star stands where the globe has it, its orbit lies in the globe\'s plane, all else is right against the star', () => {
  const own = system(star(1001, 'G'), planet(HOME, 1.4, 6371, { e: 0.2, tilt: 17, node: 40, peri: 70, start: 200 }), moon(1005, HOME, 384_400, 1737.4, { tilt: 5, start: 30 }), planet(1007, 0.7, 5000, { tilt: 9, node: 100, start: 10 }), planet(1008, 5, 71_000, { start: 100 }));
  const w = inventedWorld(spec()), sys = systemRound(own, HOME)!;
  for (let i = 0; i < 9; i++) {
    const time = T + i * 47 * DAY, a = aroundAt(w, sys, time), places = placesAt(own, instantOf(time)), me = places.get(HOME)!;
    // Day, night and season as the planet's own map has them.
    near(apart(a.suns[0].at, w.sun(A.moment(new Date(time)).jdTT)), 0, 1e-9, 'the star\'s place');
    const real = (id: number) => scale(sub(places.get(id)! as Vec3, me as Vec3), A.AU_KM);
    near(len(a.suns[0].at) / len(real(1001)), 1, 1e-12, 'its distance');
    // Every distance, and every angle at the world and at the star, is the system's own.
    for (const b of a.balls) {
      const p = real(b.id);
      near(len(b.at) / len(p), 1, 1e-12, b.name);
      near(apart(b.at, a.suns[0].at), apart(p, real(1001)), 1e-9, b.name);
      for (const o of a.balls) near(apart(b.at, o.at), apart(p, real(o.id)), 1e-9, `${b.name}, ${o.name}`);
    }
    // The orbit's plane: where the world goes next lies in the globe's x-y plane (its sun and its pole of the orbit say so).
    const next = placesAt(own, instantOf(time + DAY)).get(HOME)! as Vec3, way = normalize(cross(sub(me as Vec3, places.get(1001)! as Vec3), sub(next, me as Vec3)));
    const up = normalize(sys.up);
    near(apart(way, up), 0, 1e-6, 'the way its orbit faces');
    // (Turned with everything else: a body over the orbit's north side stands north in the sky.)
    for (const b of a.balls) near(b.at[2] / len(b.at), dot(real(b.id), up) / len(real(b.id)), 1e-9, `${b.name}'s height`);
  }
});

test('a moon\'s day is its planet\'s star, and its planet stands in its sky', () => {
  const own = system(star(1001, 'G'), planet(1007, 1, 60_000, { tilt: 3 }), moon(HOME, 1007, 600_000, 3000, { tilt: 8, node: 60 }), moon(1005, 1007, 1_200_000, 900));
  const w = inventedWorld(spec({ R: 3000 })), a = aroundAt(w, systemRound(own, HOME), T);
  near(apart(a.suns[0].at, w.sun(A.moment(new Date(T)).jdTT)), 0, 1e-9);
  const giant = a.balls.find((b) => b.id === 1007)!;
  near(len(giant.at), 600_000, 1, 'its distance');
  assert.equal(a.balls[0], giant, 'the nearest first');
  assert.equal(a.balls.some((b) => b.id === HOME), false, 'not itself');
});

test('two and three stars: each its own direction, distance and light; together the light the description says', () => {
  const w = inventedWorld(spec()), a = aroundAt(w, systemRound(full(), HOME), T), jd = A.moment(new Date(T)).jdTT;
  assert.equal(a.suns.length, 3);
  near(a.suns.reduce((s, x) => s + x.S, 0), w.light(jd), 1e-12, 'all their light');
  assert.ok(a.suns[0].S >= a.suns[1].S && a.suns[1].S >= a.suns[2].S, 'the strongest first');
  // By their light and the square of their distance.
  near(a.suns[0].S / a.suns[1].S, (a.suns[0].lightSun / len(a.suns[0].at) ** 2) / (a.suns[1].lightSun / len(a.suns[1].at) ** 2), 1e-9);
  // The middle of the pair's light stands where the globe has its star (the third, far off, is not one it goes round).
  const mid = a.suns.filter((s) => s.id !== 1004).reduce((m, s) => A.add(m, scale(s.at, s.S / len(s.at))), [0, 0, 0] as Vec3);
  near(apart(mid, w.sun(jd)), 0, 1e-9);
  assert.deepEqual(lightShares(2, [{ lightSun: 1, km: 1e8 }, { lightSun: 4, km: 2e8 }]).map((x) => +x.toFixed(12)), [1, 1]);
});

test('a pair of stars with no distance given: one that keeps the planet\'s orbit, by its own lot, with Kepler\'s period', () => {
  // (Holman and Wiegert 1999: an even pair on circles, 2.39; the more stretched, the farther.)
  near(pairReach(0, 0.5), 2.39, 0.01); near(pairReach(0.5, 0.5), 3.6, 0.06);
  near(besideReach(0, 0.5), 0.274, 0.001);
  const s = (i: number, l: number, t: number, m: number) => ({ id: i, name: `S${i}`, lightSun: l, teffK: t, massSun: m, seed: i });
  const pair = (seed: number, au = 1.2) => ({ arrangement: 'circumbinary' as const, stars: [s(1, 1, 5772, 1), s(2, 0.3, 4800, 0.7)] as [ReturnType<typeof s>, ReturnType<typeof s>], au, e: 0.05, yearDays: 380, R: 6000, seed });
  const shares = [1, 2, 3, 4, 5, 6].map((seed) => (pairApart(pair(seed)) * pairReach(0, 0.7 / 1.7)) / (1.2 * 0.95 * A.AU_KM));
  assert.ok(shares.every((x) => x > 0.34 && x < 0.81), `${shares}`);
  assert.ok(new Set(shares.map((x) => x.toFixed(4))).size === 6, 'each its own');
  assert.equal(pairApart(pair(3)), pairApart(pair(3)));
  const sys = pairSystem(pair(3)), km = pairApart(pair(3)), days = sys.pace!(1).days;
  near(days, 365.25 * Math.sqrt((km / A.AU_KM) ** 3 / 1.7), 1e-9);
  const p0 = sys.places(T), p1 = sys.places(T + days * DAY);
  near(len(sub(p0.get(1)!, p1.get(1)!)) / km, 0, 1e-6, 'round once');
  near(len(sub(p0.get(1)!, p0.get(2)!)), km, 1e-3);
  // Seen from the planet: two suns, their light the planet's own, their middle where its star is today.
  const w = inventedWorld(spec({ au: 1.2, yearDays: 380 })), a = aroundAt(w, sys, T);
  assert.equal(a.suns.length, 2);
  near(a.suns[0].S + a.suns[1].S, w.light(0), 1e-12);
  // (A pair so close to its planet that its stars would touch where they must stand: they stand apart all the same.)
  const tight = pair(5, 0.02);
  assert.ok(pairApart(tight) > 1.05 * (1.0 + 0.6) * A.R_SUN);
});

test('a planet\'s own second star is read from its description; one star, a quick planet and the Earth have none', () => {
  const def = (star: PlanetDefinition['star']) => ({ ...newDefinition('earthlike', 5), star });
  const space = (d: PlanetDefinition) => ({ kind: 'sphere' as const, name: 'P', radius_m: d.body.radiusKm * 1000, settings: JSON.stringify({ sim: { definition: canonicalDefinition(d) } }) });
  const one = space(newDefinition('earthlike', 5));
  assert.equal(secondStar(one as never), null);
  const pair = def({ arrangement: 'circumbinary', stars: [{ massSun: 0.7 }, { massSun: 0.6 }] }), far = def({ arrangement: 'companion', stars: [{ massSun: 1 }, { massSun: 0.8 }], companionAu: 60 });
  for (const d of [pair, far]) {
    const sys = secondStar(space(d) as never)!, w = inventedWorld(specOf(space(d) as never)!), a = aroundAt(w, sys, T);
    assert.equal(a.suns.length, 2);
    near(a.suns[0].S + a.suns[1].S, derive(d).insolationEarth, 1e-9);
    assert.ok(a.balls.length === 0);
  }
  // The far one: its own star stays where it is, the other sixty times as far off.
  const w = inventedWorld(specOf(space(far) as never)!), a = aroundAt(w, secondStar(space(far) as never), T);
  near(apart(a.suns[0].at, w.sun(A.moment(new Date(T)).jdTT)), 0, 1e-9);
  near(len(a.suns[1].at) / A.AU_KM, 60, 1.2);
});

/** The real Sun, Earth and Moon as a system. */
const realEarth: SystemOf = {
  stars: [{ id: 0, name: 'Sun', lightSun: 1, teffK: 5772, massSun: 1, seed: 1 }], home: 3, up: [0, 0, 1], mains: [0], asItStands: true,
  bodies: [{ id: 31, name: 'Moon', kind: 'moon', R: A.R_MOON, hue: [1, 1, 1], albedo: 0.12, surface: 'rock', map: null, around: 3 }],
  places: (time) => { const m = A.moment(new Date(time)); return new Map<number, Vec3>([[0, m.sun], [3, [0, 0, 0]], [31, m.moon]]); },
  pace: (id) => ({ days: id === 31 ? 27.3 : 365.25, quick: 1.15 }),
};

test('the finder: the real Sun, Earth and Moon, ten eclipses of each kind forward and back, within two minutes of the globe\'s own', () => {
  for (const [pair, kind] of [[{ front: 31, back: 0 }, 'solar'], [{ on: 31, of: 0 }, 'lunar']] as const) for (const dir of [1, -1] as const) {
    let t = at('2026-12-24T00:00:00Z');
    for (let i = 0; i < 10; i++) {
      const e = findEclipse(kind, t, dir, true)!, m = nextMeeting(EARTH, realEarth, pair, t, dir)!;
      assert.ok(m, `${kind} ${i}`);
      near((m.time - e.time) / 60000, 0, 2, `${kind} ${new Date(e.time).toISOString()} and ${new Date(m.time).toISOString()}: minutes`);
      assert.equal(m.type, e.type, new Date(e.time).toISOString());
      near(m.near, e.magnitude, 0.01, 'how near');
      const g = A.moment(new Date(m.time)).gmst, [lon, lat] = A.lonLatOf(m.place, g);
      if (Math.abs(lat) < 80) { near(lat, e.lat, 0.6, 'latitude'); near(((lon - e.lon + 540) % 360) - 180, 0, 0.6 / Math.cos(lat * RAD), 'longitude'); }
      t = e.time;
    }
  }
});

test('the finder: transits, eclipses by a great planet, moons before one another, and the soonest of any', () => {
  const own = system(star(1001, 'G'), planet(1002, 0.4, 5000), planet(HOME, 1), moon(1005, HOME, 384_400), moon(1006, HOME, 1_000_000, 900));
  const w = inventedWorld(spec()), sys = systemRound(own, HOME)!;
  // All in one plane: the inner planet crosses the star once every time they meet, 1/(1/92.4 - 1/365.25) days.
  const between = 1 / (1 / periodDays(own, own.bodies[1]) - 1 / periodDays(own, own.bodies[2]));
  const first = nextMeeting(w, sys, { front: 1002, back: 1001 }, T)!, second = nextMeeting(w, sys, { front: 1002, back: 1001 }, first.time)!;
  assert.equal(first.type, 'transit'); near((second.time - first.time) / DAY, between, 0.02, 'days between');
  const back = nextMeeting(w, sys, { front: 1002, back: 1001 }, second.time, -1)!;
  near((back.time - first.time) / 60000, 0, 0.1, 'and back again (minutes)');
  // The moon eclipses the star once a month as seen from the world, and is eclipsed itself half a month after.
  const month = 1 / (1 / periodDays(own, own.bodies[3]) - 1 / periodDays(own, own.bodies[2]));
  const sun = nextMeeting(w, sys, { front: 1005, back: 1001 }, T)!, shade = nextMeeting(w, sys, { on: 1005, of: 1001 }, sun.time)!;
  near((shade.time - sun.time) / DAY, month / 2, 0.02); assert.equal(shade.type, 'total');
  // One moon before the other.
  assert.ok(nextMeeting(w, sys, { front: 1005, back: 1006 }, T));
  // Behind it is never before it.
  assert.equal(nextMeeting(w, sys, { front: 1001, back: 1005 }, T, 1, 1), null);
  const pairs = pairsOf(aroundAt(w, sys, T)), any = nextOfAny(w, sys, pairs, T)!, each = pairs.map((p) => nextMeeting(w, sys, p, T, 1, 3)).filter((m) => m).map((m) => m!.time);
  assert.equal(any.time, Math.min(...each));
  // From a moon of a giant in the giant's own plane: the giant hides the star every time round.
  const giant = system(star(1001, 'G'), planet(1007, 1, 70_000), moon(HOME, 1007, 700_000, 3000)), m = nextMeeting(inventedWorld(spec({ R: 3000 })), systemRound(giant, HOME)!, { front: 1007, back: 1001 }, T)!;
  assert.equal(m.type, 'total'); near(m.near, 0, 1);
});

test('light sent back: the full Moon near a 400,000th of the Sun, the full Earth on the Moon some 40 to 50 times that', () => {
  const sun = { ...aroundAt(EARTH, null, T).suns[0], at: [A.AU_KM, 0, 0] as Vec3, S: 1 };
  const moonBall: Ball = { id: 31, name: 'Moon', kind: 'moon', at: [-384_400, 0, 0], R: A.R_MOON, hue: [1, 1, 1], albedo: 0.12, surface: 'rock', map: null, around: 3 };
  const full = lampOf(moonBall, [sun], [0, 0, 0]).E;
  near(1 / full, 400_000, 20_000, 'the full Moon: the Sun\'s light over');
  near(magnitudeOf(full), -12.74, 0.1, 'its magnitude');
  // From the new Moon the Earth stands full.
  const earth = lampOf(worldBall(EARTH), [sun], [384_400, 0, 0]).E;
  assert.ok(earth / full > 40 && earth / full < 50, `${earth / full} times`);
  // Phases: half a Moon a twelfth or so of the full one, half a white ball nearly a third; none when new.
  near(phaseLight('rock', Math.PI / 2), 0.09, 0.02); near(phaseLight('soft', Math.PI / 2), 1 / Math.PI, 1e-9);
  near(phaseLight('soft', Math.PI), 0, 1e-12); assert.equal(phaseLight('rock', 0), 1); assert.ok(phaseLight('rock', Math.PI) < 1e-3);
  // Jupiter's light on Io, a hundredth of the Sun's there.
  near(lampOf({ ...moonBall, at: [421_800, 0, 0], R: 69_911, albedo: 0.52, surface: 'soft' }, [{ ...sun, at: [-5.2 * A.AU_KM, 0, 0] }], [0, 0, 0]).E, 0.0143, 0.001);
  // In the world's shadow it gives none.
  assert.equal(lampOf(moonBall, [sun], [0, 0, 0], [{ at: [0, 0, 0], R: 6371 }]).E < full * 1e-6, true);
  // A red star's moonlight is red.
  const red = lampOf(moonBall, [{ ...sun, teffK: 3000 }], [0, 0, 0]);
  near(red.hue[0] / red.hue[2], starColour(3000)[0] / starColour(3000)[2], 1e-9); near(lum(red.hue), 1, 1e-9);
});

test('shadows: whole behind a wider body, half at the edge, soft as the star is wide; only those that can fall now', () => {
  const sun = { at: [A.AU_KM, 0, 0] as Vec3, R: A.R_SUN }, m = { at: [384_400, 0, 0] as Vec3, R: A.R_MOON };
  assert.equal(keeps([0, 0, 0], sun, m) < 0.06, true);
  assert.equal(keeps([0, 0, 0], sun, { ...m, at: [-384_400, 0, 0] }), 1, 'behind the eye');
  assert.equal(keeps([0, 0, 0], { ...sun, at: [1e5, 0, 0], R: 10 }, m), 1, 'farther than the star');
  assert.equal(keeps([0, 0, 0], sun, { at: [421_800, 0, 0], R: 70_000 }), 0);
  // At the edge of a wide body half of the star shows; the edge is as wide as the star.
  const wide = { at: [421_800, 0, 0] as Vec3, R: 70_000 }, edge = Math.asin(70_000 / 421_800), s = Math.asin(A.R_SUN / A.AU_KM);
  const seen = (a: number) => keeps([0, 0, 0], { at: [A.AU_KM * Math.cos(a), A.AU_KM * Math.sin(a), 0], R: A.R_SUN }, wide);
  near(seen(edge), 0.5, 0.01); assert.equal(seen(edge - 1.02 * s), 0); assert.equal(seen(edge + 1.02 * s), 1);
  // The Moon's shadow reaches the Earth as a dark spot at most some hundred km wide, its half shadow 3,500 km.
  const at0 = shadowAt(sun, { ...m, at: [363_300, 0, 0] }, [0, 0, 0])!;
  assert.ok(at0.full > 0 && at0.full < 140 && at0.half > 3000 && at0.half < 3700, JSON.stringify(at0));
  const w = inventedWorld(spec({ R: 6371 })), own = system(star(1001, 'G'), planet(HOME, 1), moon(1005, HOME, 384_400)), sys = systemRound(own, HOME)!;
  const e = nextMeeting(w, sys, { front: 1005, back: 1001 }, T)!, on = (t: number) => shadesNow(aroundAt(w, sys, t), w.R);
  assert.deepEqual(on(e.time), [{ sun: 0, by: 0, on: SELF }]);
  assert.deepEqual(on(e.time + 3 * DAY), []);
  const l = nextMeeting(w, sys, { on: 1005, of: 1001 }, T)!;
  assert.deepEqual(on(l.time), [{ sun: 0, by: SELF, on: 0 }]);
});

test('what is worth drawing: balls wider than a dot, points as bright as they are, nothing too faint; never more than the most', () => {
  const w = inventedWorld(spec()), a = aroundAt(w, systemRound(full(), HOME), T), eye: Vec3 = [30_000, 0, 0];
  const d = worthDrawing(a, eye, 58, 1916), id = (s: { index: number }) => a.balls[s.index].id;
  assert.ok(d.balls.some((b) => id(b) === 1005) && d.balls.every((b) => b.dots >= 1.2), 'the large moon');
  assert.ok(d.points.some((b) => id(b) === 1007), 'the sister world');
  assert.ok(d.points.every((p, i) => p.magnitude <= 6.5 && (!i || p.magnitude >= d.points[i - 1].magnitude)), 'the brightest first');
  // Through a long lens the sister is a ball.
  assert.ok(worthDrawing(a, eye, 0.2, 1916).balls.some((b) => id(b) === 1007));
  const many = system(star(1001, 'G'), planet(HOME, 1), ...Array.from({ length: 60 }, (_, i) => moon(1100 + i, HOME, 150_000 + i * 20_000, 900 + i, { start: i * 37 })));
  const m = worthDrawing(aroundAt(w, systemRound(many, HOME), T), eye, 58, 1916);
  assert.equal(m.balls.length, MOST_BALLS); assert.ok(m.points.length <= MOST_POINTS);
  assert.ok(m.balls.every((b, i) => !i || b.dots <= m.balls[i - 1].dots), 'the widest first');
});

test('nothing breaks: an empty system, no star, a body whose planet or star is gone, a world not there, bodies inside one another', () => {
  const w = inventedWorld(spec()), jd = A.moment(new Date(T)).jdTT;
  assert.equal(systemRound(system(), HOME), null);
  assert.equal(systemRound(system(star(HOME, 'G')), HOME), null, 'a star has no ground');
  const alone = aroundAt(w, systemRound(system(planet(HOME, 1)), HOME), T);
  assert.deepEqual(alone.suns[0].at, w.sun(jd), 'without a star: the one its description has, where it was'); assert.equal(alone.balls.length, 0);
  const lost = aroundAt(w, systemRound(system(star(1001, 'G'), planet(HOME, 1, 6371, {}, 4444), moon(1005, 5555, 300_000), moon(1006, HOME, 200_000)), HOME), T);
  assert.ok(lost.suns.length === 1 && [...lost.suns, ...lost.balls].every((b) => b.at.every(Number.isFinite)));
  // The world at the middle, where the star is too: the star it has today.
  assert.deepEqual(aroundAt(w, systemRound(system(star(1001, 'G'), planet(HOME, 0)), HOME), T).suns[0].at, w.sun(jd));
  // Moons too low, too near one another, a planet inside the star: none stands in another.
  const crowd = system(star(1001, 'B'), planet(1002, 0.001, 9000), planet(HOME, 1), moon(1005, HOME, 7000, 1700), moon(1006, HOME, 300_000, 1700), moon(1007, HOME, 300_000, 1600), planet(1008, 3, 60_000), moon(1009, 1008, 30_000, 1000));
  for (let i = 0; i < 12; i++) {
    const a = aroundAt(w, systemRound(crowd, HOME), T + i * 3.3 * DAY), all: Array<{ at: Vec3; R: number }> = [{ at: [0, 0, 0], R: w.R }, ...a.suns, ...a.balls];
    for (const x of all) for (const y of all) if (x !== y) assert.ok(len(sub(x.at, y.at)) > x.R + y.R, 'apart');
    assert.ok(a.balls.some((b) => b.id === 1006) && !a.balls.some((b) => [1002, 1005, 1007, 1009].includes(b.id)));
  }
  assert.equal(nextMeeting(w, systemRound(full(), HOME)!, { front: 4444, back: 1001 }, T), null);
  assert.deepEqual(nightLamps({ suns: [], balls: [] }, 6000), []);
  const none: Around = { suns: [], balls: [] };
  assert.deepEqual(worthDrawing(none, [1e4, 0, 0], 50, 1000), { balls: [], points: [] }); assert.deepEqual(shadesNow(none, 6000), []);
});

test('from the project: a map linked to a body of a solar system of one\'s own has that system round it, with the maps linked there', () => {
  const w = new World(); cmd.seedProject(w, 'Earth');
  const sys = cmd.createSpaceMap(w, 'Home', 'solar', undefined, undefined, true).result;
  addOwnBody(w, sys, { kind: 'star', name: 'Sol' });
  const terra = addOwnBody(w, sys, { kind: 'planet', name: 'Terra' }).result.id, luna = addOwnBody(w, sys, { kind: 'moon', name: 'Luna' }).result.id;
  const terraMap = createBodyMap(w, sys, terra, 7).result, lunaMap = createBodyMap(w, sys, luna, 8).result;
  const get = (id: string) => w.get('map_space', id)!, before = JSON.stringify([get(sys), get(terraMap), get(lunaMap)]);
  const world = inventedWorld(specOf(get(terraMap))!), a = aroundAt(world, systemOfMap(w, get(terraMap)), T);
  assert.deepEqual([a.suns.length, a.balls.map((b) => [b.name, b.map])], [1, [['Luna', lunaMap]]]);
  const b = aroundAt(inventedWorld(specOf(get(lunaMap))!), systemOfMap(w, get(lunaMap)), T);
  assert.deepEqual(b.balls.map((x) => [x.name, x.map]), [['Terra', terraMap]]);
  assert.equal(JSON.stringify([get(sys), get(terraMap), get(lunaMap)]), before, 'nothing changed');
  assert.ok(ownSystemOn(get(sys)));
  // The body taken away: the map is as unlinked.
  removeOwnBody(w, sys, luna);
  assert.equal(systemOfMap(w, get(lunaMap)), null);
  assert.equal(systemOfMap(w, null), null);
});

test('a body without a map: its kind by its size, brighter or darker as its colour is against the usual one', () => {
  assert.deepEqual([surfaceOf('moon', 1737, MOON_COLOUR).surface, surfaceOf('planet', 6371, PLANET_COLOUR).surface, surfaceOf('planet', 1500, PLANET_COLOUR).surface], ['rock', 'soft', 'rock']);
  near(surfaceOf('moon', 1737, MOON_COLOUR).albedo, 0.12, 1e-9); near(surfaceOf('planet', 6371, PLANET_COLOUR).albedo, 0.3, 1e-9); near(surfaceOf('planet', 60_000, PLANET_COLOUR).albedo, 0.5, 1e-9);
  const dark = surfaceOf('moon', 1737, '#302c28'), white = surfaceOf('planet', 60_000, '#ffffff'), black = surfaceOf('moon', 1737, '#000000');
  assert.ok(dark.albedo < 0.05 && white.albedo === 0.9 && black.albedo === 0.03);
  for (const s of [dark, white, black]) near(lum(s.hue), 1, 1e-6);
});

test('the real planets with their large moons: Jupiter\'s four over its equator, at their distances; none for Mercury', () => {
  const j = worldOf('jupiter'), a = aroundAt(j, realMoons('jupiter'), T), pole = j.axes(A.moment(new Date(T)).jdTT).pole;
  assert.deepEqual(a.balls.map((b) => b.name), ['Io', 'Europa', 'Ganymede', 'Callisto']);
  near(len(a.balls[0].at), 421_800, 500); a.balls.forEach((b) => near(dot(normalize(b.at), pole), 0, 1e-9, b.name));
  near(apart(a.suns[0].at, j.sun(A.moment(new Date(T)).jdTT)), 0, 1e-12);
  assert.equal(realMoons('mercury'), null);
  // Hubble's picture of 24 January 2015: the shadows of Io, Europa and Callisto on Jupiter together at 06:28 UT, as seen
  // from the Earth 35 minutes after; at 07:10 Io's had left it.
  const falls = (iso: string) => { const b = aroundAt(j, realMoons('jupiter'), at(iso) - 35 * 60_000); return shadesNow(b, j.R).filter((s) => s.on === SELF).map((s) => b.balls[s.by].name).sort(); };
  assert.deepEqual(falls('2015-01-24T06:28:00Z'), ['Callisto', 'Europa', 'Io']);
  assert.deepEqual(falls('2015-01-24T07:10:00Z'), ['Callisto', 'Europa']);
});

test('rings light the night of their planet: a few hundredths of its day, none at the poles\' far side of the lit face', () => {
  const ring = { inner: 1.24, outer: 2.27, opacity: 0.9, albedo: 0.5 }, tilt = 20 * RAD, l: Vec3 = [Math.cos(tilt), 0, Math.sin(tilt)], pole: Vec3 = [0, 0, 1];
  const night = (lat: number) => ringLight(ring, [-Math.cos(lat * RAD), 0, Math.sin(lat * RAD)], l, pole);
  assert.ok(night(25) > 0.005 && night(25) < 0.15, `${night(25)}`);
  assert.ok(night(-25) < night(25) / 3, 'the lit face shines on its own side');
  assert.ok(night(89) < night(25));
  assert.equal(ringLight({ ...ring, opacity: 0 }, [-1, 0, 0], l, pole), 0);
});
