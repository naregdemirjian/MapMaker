// (D1200) Each world's own look on the globe: kept in the project with its map (or, of a world without one, with its system's), one
// step of Undo; what a map from before wears; what a change of a look alone does not touch; and how a look is drawn from afar: the
// rings round a ball, its sea and land in their colours, its air; and the way a flight comes to a world with rings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { copyMap } from '../src/domain/map-ops.ts';
import { addOwnBody, createBodyMap } from '../src/domain/own-system.ts';
import { contentRevision, lookOfBody, lookOfMap, partChanged, settingsButLook, setWorldLook, startsPlain, type LookPlace } from '../src/domain/globe-look.ts';
import { worldSettings } from '../src/world-model/world-settings.ts';
import { invertDiffs, type MapSpaceRow } from '../src/world-model/schema.ts';
import { clearStart } from '../src/globe3d/assets.ts';
import { cleanLooks, cleanWorldLook, DEFAULT_SETTINGS, EARTH_SKY, hexLinear, lookKept, PLAIN_LOOK, PLANET_LOOK_KEYS, planetLookOf, WORLD_LOOK_KEYS, worldLookOf, type WorldLook } from '../src/globe3d/settings.ts';
import { airOfLook, dyedFace, dyes, ringsOfLook } from '../src/globe3d/world-look.ts';
import { EARTH, inventedWorld, PLANETS } from '../src/globe3d/worlds.ts';
import * as V from '../src/globe3d/system-view.ts';
import { dot, len, normalize, scale, type Vec3 } from '../src/globe3d/astro.ts';
import { lookAt } from '../src/globe3d/scene.ts';
import { compositeShader } from '../src/globe3d/shaders.ts';
import { bodiesBlock, bodiesFrame, WORN_ROWS, type BallRings, type BodiesAsk } from '../src/globe3d/bodies-frame.ts';
import type { Around, Ball, Sun } from '../src/globe3d/bodies.ts';
import { spaceOf } from '../src/ui/globe-system.ts';

const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} against ${b} (within ${tol})`);
const look = (o: Partial<WorldLook>): WorldLook => ({ ...PLAIN_LOOK, ...o });
function project() {
  const w = new World(), first = cmd.seedProject(w, 'Earth').result.spaceId, sys = cmd.createSpaceMap(w, 'Home', 'solar', undefined, undefined, true).result;
  const star = addOwnBody(w, sys, { kind: 'star', name: 'Sol' }).result.id, planet = addOwnBody(w, sys, { kind: 'planet', name: 'Terra' }).result.id, moon = addOwnBody(w, sys, { kind: 'moon', name: 'Luna' }).result.id;
  return { w, first, sys, star, planet, moon, map: createBodyMap(w, sys, planet, 5).result };
}
const row = (w: World, id: string): MapSpaceRow => w.get('map_space', id)!;

// ---------------------------------------------------------------- what a look is
test('what is a world\'s own look, and what is the eye\'s: its parts, cleaned, and only what differs from the plain look written', () => {
  assert.equal(new Set(WORLD_LOOK_KEYS).size, WORLD_LOOK_KEYS.length);
  // (Every part of a world's look was in a look kept by hand before, but for what is the real Earth's alone.)
  for (const k of WORLD_LOOK_KEYS) assert.ok((PLANET_LOOK_KEYS as readonly string[]).includes(k) || k === 'lights' || k === 'airglow', `a kept look holds ${k}`);
  for (const k of ['camera', 'exposure', 'glare', 'time', 'speed', 'names', 'worldNames', 'sizes', 'mapLook', 'stars', 'starFace', 'glow', 'grain']) assert.ok(!(WORLD_LOOK_KEYS as readonly string[]).includes(k), `${k} is the eye's`);
  assert.deepEqual(worldLookOf(DEFAULT_SETTINGS), { ...PLAIN_LOOK });
  assert.deepEqual(lookKept(PLAIN_LOOK), {});
  assert.deepEqual(lookKept(look({ rings: true, ringOuter: 3 })), { rings: true, ringOuter: 3 });
  // Whatever stands in a file: numbers held within their bounds, what is no look left out, the rings' edges in order.
  assert.deepEqual(cleanWorldLook({}), { ...PLAIN_LOOK }); assert.deepEqual(cleanWorldLook(null), { ...PLAIN_LOOK });
  const c = cleanWorldLook({ rings: 'yes', haze: 1e9, seaColour: 'red', exposure: 2, ringInner: 3, ringOuter: 1.2, relief: 2 });
  assert.equal(c.rings, false); assert.equal(c.seaColour, PLAIN_LOOK.seaColour); assert.equal(c.relief, 2); assert.ok(c.haze <= 4 && c.ringOuter > c.ringInner); assert.ok(!('exposure' in c));
  assert.deepEqual(cleanWorldLook({ ...c }), c);
});

test('a look kept by name is the world\'s alone: put on another planet it leaves the light and the camera; one kept before does as it did', () => {
  const now = { ...DEFAULT_SETTINGS, ...look({ rings: true, landColour: '#cc3300', landStrength: 0.8 }), camera: 'true' as const, exposure: 2, stars: 0 };
  const kept = cleanLooks(JSON.parse(JSON.stringify(cleanLooks([{ name: 'Rust', look: worldLookOf(now) }]))));
  assert.deepEqual(kept, [{ name: 'Rust', look: worldLookOf(now) }], 'as it was, through being stored and read');
  assert.deepEqual(Object.keys(kept[0].look).sort(), [...WORLD_LOOK_KEYS].sort());
  assert.equal(cleanLooks([{ name: 'Odd', look: { rings: true, ringOuter: 99 } }])[0].look.ringOuter, 4);
  const [old] = cleanLooks([{ name: 'Before', look: planetLookOf(now) }]);
  assert.deepEqual([old.look.camera, old.look.exposure, old.look.stars, old.look.rings], ['true', 2, 0, true]);
});

// ---------------------------------------------------------------- kept in the project
test('a world\'s look is kept with its map as one step, named by what was changed; taken back; and goes with a copy', () => {
  const { w, map } = project(), at: LookPlace = { map, name: 'Terra' }, was = row(w, map);
  assert.equal(lookOfMap(was), null); assert.ok(startsPlain(was), 'a map made now starts plain');
  const ringed = look({ rings: true, ringColour: '#88aaff' }), r = setWorldLook(w, at, ringed, PLAIN_LOOK);
  assert.equal(r.label, 'Change the rings of "Terra"');
  assert.deepEqual(lookOfMap(row(w, map)), ringed);
  // (Only what differs is written; the planet's own settings are untouched.)
  assert.deepEqual(worldSettings(row(w, map)).globe, { own: true, look: { rings: true, ringColour: '#88aaff' } });
  assert.equal(settingsButLook(row(w, map)), settingsButLook(was)); assert.notEqual(row(w, map).settings, was.settings);
  const copy = copyMap(w, map, 'Terra two').result;
  assert.deepEqual(lookOfMap(row(w, copy)), ringed);
  // The copy's own from then on.
  setWorldLook(w, { map: copy, name: 'Terra two' }, look({ haze: 2 }), ringed);
  assert.deepEqual(lookOfMap(row(w, map)), ringed);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(lookOfMap(row(w, map)), null); assert.equal(row(w, map).settings, was.settings);
  // Plain chosen by hand is a look too: it is that world's own from then on.
  setWorldLook(w, at, look({}), ringed);
  assert.deepEqual(lookOfMap(row(w, map)), { ...PLAIN_LOOK });
  assert.throws(() => setWorldLook(w, { map: 'gone', name: 'X' }, ringed), /no longer exists/);
});

test('the step says what was changed: the rings, the clouds, the air, the glow, the ground, or more than one of them', () => {
  for (const [o, part] of [[{ rings: true, ringOuter: 3 }, 'rings'], [{ clouds: false }, 'clouds'], [{ skyColour: '#ff0000', haze: 2 }, 'air'], [{ heatGlow: 0 }, 'glow'], [{ seaStrength: 1 }, 'ground'], [{ relief: 2, sunOnSea: false }, 'ground'], [{ rings: true, haze: 2 }, 'look'], [{}, 'look']] as const)
    assert.equal(partChanged(PLAIN_LOOK, look(o)), part, JSON.stringify(o));
});

test('a world without a map keeps its look with its system\'s map, by its number; the others\' stay', () => {
  const { w, sys, moon, planet } = project();
  setWorldLook(w, { map: sys, body: moon, name: 'Luna' }, look({ rings: true }), PLAIN_LOOK);
  setWorldLook(w, { map: sys, body: 'mars', name: 'Mars' }, look({ haze: 3 }), PLAIN_LOOK);
  assert.deepEqual(lookOfBody(row(w, sys), moon), look({ rings: true })); assert.deepEqual(lookOfBody(row(w, sys), 'mars'), look({ haze: 3 })); assert.equal(lookOfBody(row(w, sys), planet), null);
  assert.equal(lookOfMap(row(w, sys)), null);
  // The bodies themselves are as they were, and are changed as before with the look kept.
  addOwnBody(w, sys, { kind: 'moon', name: 'Second' });
  assert.deepEqual(lookOfBody(row(w, sys), moon), look({ rings: true }));
});

test('a map from before each world had its look: it says so, and nothing in it is read as a look', () => {
  const { w, map } = project(), { globe: _g, ...old } = worldSettings(row(w, map));
  const before = { ...row(w, map), settings: JSON.stringify(old) };
  assert.equal(startsPlain(before), false); assert.equal(lookOfMap(before), null); assert.equal(settingsButLook(before), before.settings, 'the very same text: what was made for it stays');
  for (const globe of [null, 3, 'x', [], { look: 4 }, { look: [] }, { bodies: 5 }, { bodies: { 7: 2 } }, { own: 'yes' }]) {
    const r = { ...before, settings: JSON.stringify({ ...old, globe }) };
    assert.equal(lookOfMap(r), null, JSON.stringify(globe)); assert.equal(lookOfBody(r, 7), null); assert.equal(startsPlain(r), false);
  }
  assert.equal(lookOfMap({ settings: 'no json, "globe"' }), null);
});

test('a change of looks alone is not one of what the maps show; any other change is', () => {
  const { w, map, sys, moon } = project(), a = contentRevision(w);
  assert.equal(contentRevision(w), a);
  setWorldLook(w, { map, name: 'Terra' }, look({ rings: true }), PLAIN_LOOK);
  assert.notEqual(w.revision, a); assert.equal(contentRevision(w), a, 'rings: no map is drawn anew');
  setWorldLook(w, { map: sys, body: moon, name: 'Luna' }, look({ rings: true }), PLAIN_LOOK);
  assert.equal(contentRevision(w), a);
  const r = cmd.run(w, 'Add Aria', (tx) => cmd.insertEntity(tx, { type_id: 'polity', name: 'Aria' })), b = contentRevision(w);
  assert.notEqual(b, a, 'a new country'); w.applyDiffs(invertDiffs(r.diffs)); assert.notEqual(contentRevision(w), b, 'taken back');
  const c = contentRevision(w);
  addOwnBody(w, sys, { kind: 'moon', name: 'Second' }); const d = contentRevision(w); assert.notEqual(d, c, 'a map\'s own settings');
  copyMap(w, map); assert.notEqual(contentRevision(w), d, 'another map');
});

// ---------------------------------------------------------------- drawn
test('the plain look is each world as it is: its air number for number; none switched off', () => {
  for (const air of [EARTH.air!, inventedWorld({ name: 'Own', R: 6000, tiltDeg: 0, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 0.4, gravityEarth: 1, scaleHeightKm: 8 }).air!, ...PLANETS.flatMap((p) => (p.air ? [p.air] : []))]) {
    const a = airOfLook(air, PLAIN_LOOK);
    assert.deepEqual({ ...a, sky: undefined }, { ...air, k: air.k ?? 1, dust: air.dust ?? 1, sky: undefined }); assert.equal(a.sky, undefined);
    assert.deepEqual(V.airDepth({ R: 6000, air: a }), V.airDepth({ R: 6000, air }));
    const thick = airOfLook(air, look({ airThickness: 2, haze: 3, skyColour: '#ff8040' }), 0.5);
    near(thick.k!, (air.k ?? 1) * 0.5 * 2, 1e-12); near(thick.dust!, (air.dust ?? 1) * 0.5 * 3, 1e-12); assert.equal(Math.max(...thick.sky!), 1);
  }
  assert.equal(ringsOfLook(PLAIN_LOOK), null);
  assert.deepEqual(ringsOfLook(look({ rings: true, ringInner: 1.5, ringOuter: 2.5, ringOpacity: 0.7, ringColour: '#ffffff' })), { inner: 1.5, outer: 2.5, opacity: 0.7, color: hexLinear('#ffffff') });
  assert.equal(PLAIN_LOOK.skyColour, EARTH_SKY);
});

test('from afar a world\'s sea and land have the colours of its look: each its own part, as bright as before; snow keeps its white', () => {
  // (Four dots across, two down: deep sea, half and half, land, snow.)
  const px = [[20, 40, 90], [70, 80, 80], [120, 110, 70], [240, 242, 245]], data = Uint8ClampedArray.from([...px, ...px].flatMap((c) => [...c, 255])), sea = Uint8Array.from([255, 128, 0, 0, 255, 128, 0, 0]), f = { width: 4, height: 2, data };
  assert.ok(!dyes(PLAIN_LOOK) && dyes(look({ seaStrength: 0.2 })) && dyes(look({ landStrength: 1 })));
  const at = (d: Uint8ClampedArray, i: number) => [...d.subarray(4 * i, 4 * i + 3)], lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const same = dyedFace(f, sea, PLAIN_LOOK).data; same.forEach((v, i) => near(v, data[i], 1, 'no colour given'));
  const green = dyedFace(f, sea, look({ seaColour: '#20c040', seaStrength: 1 })).data;
  const g = at(green, 0); assert.ok(g[1] > 3 * g[2] && g[1] > 2 * g[0], `the sea is green: ${g}`); near(lum(g), lum(px[0]), 0.004, 'as bright');
  assert.ok(at(green, 2).every((v, k) => Math.abs(v - px[2][k]) <= 1), 'the land is as it was');
  const red = dyedFace(f, sea, look({ landColour: '#d04020', landStrength: 1 })), l = at(red.data, 2); assert.ok(l[0] > 2 * l[1], `the land is red: ${l}`); assert.ok(at(red.data, 0).every((v, k) => Math.abs(v - px[0][k]) <= 1));
  assert.ok(at(red.data, 3).every((v, k) => Math.abs(v - px[3][k]) <= 1), 'snow stays white');
  // (D1207) A face with its clouds on it (the real Earth's): sea, land and dots half under cloud; the clouds keep their grey, what shows between them has the colour.
  const under = (c: number[], much: number) => c.map((v) => 255 * ((x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))(lin(v) * (1 - much) + 0.9 * (0.75 + 0.25 * much) * much)), deep = [3, 14, 40], green1 = [60, 66, 20];
  const cloudy = [deep, under(deep, 0.5), under(deep, 1), green1], cf = { width: 4, height: 1, data: Uint8ClampedArray.from(cloudy.flatMap((c) => [...c, 255])), clouded: true }, wet = Uint8Array.from([255, 255, 255, 0]);
  dyedFace(cf, wet, PLAIN_LOOK).data.forEach((v, i) => near(v, cf.data[i], 1, 'no colour given'));
  const sea1 = dyedFace(cf, wet, look({ seaColour: '#c02020', seaStrength: 1 })).data, open1 = at(sea1, 0), half = at(sea1, 1);
  assert.ok(open1[0] > 3 * open1[2], `open sea is red: ${open1}`); assert.ok(half[0] - half[2] < 12 && Math.abs(half[1] - cloudy[1][1]) < 6, `half under cloud it is grey with a little red: ${half}`);
  assert.ok(at(sea1, 2).every((v, k) => Math.abs(v - cloudy[2][k]) <= 2), `cloud stays white: ${at(sea1, 2)}`); assert.ok(at(sea1, 3).every((v, k) => Math.abs(v - green1[k]) <= 1), 'the land as it was');
  near(red.mean[0], [0, 1, 2, 3].reduce((m, i) => m + lin(at(red.data, i)[0]) / 4, 0), 0.004, 'its mean light');
});

const AU = 1.495978707e8, sun: Sun = { id: 1, name: 'Star', at: [-AU, 0, 0], R: 696000, teffK: 5772, lightSun: 1, massSun: 1, seed: 1, S: 1 };
const ball = (id: number, at: Vec3, R: number): Ball => ({ id, name: `Ball ${id}`, kind: 'planet', at, R, hue: [1, 1, 1], albedo: 0.3, surface: 'rock', map: null, around: 0 });
const frame = (balls: Ball[], more: Partial<BodiesAsk> = {}) => {
  const around: Around = { suns: [sun], balls };
  return bodiesFrame({ around, suns: [{ s: sun, E: [1, 1, 1] }], w: { ...V.SPECK }, airy: false, cam: lookAt([0, 0, 0], [1, 0, 0], [0, 0, 1], 50), W: 1916, H: 1118, gain: 1, day: 1, S: 1, sees: [1, 1, 1], look: true, white: 3, pole: [0, 0, 1], ring: null, sky: { gain: 0.24, law: null }, open: true, faces: () => null, ...more });
};

test('rings round a far world go to the card with its ball, each number where the drawing reads it; a world without any has none', () => {
  const r: BallRings = { axis: normalize([0.2, 0, 1]), inner: 1.4, outer: 2.6, opacity: 0.8, color: [0.4, 0.6, 1] }, two = [ball(5, [300000, 0, 0], 6000), ball(6, [400000, 90000, 0], 5000)];
  const b = frame(two, { rings: (id) => (id === 5 ? r : null) }), i = b.balls.findIndex((x) => x.R === 6000), x = new Float32Array(bodiesBlock(b, true)), at = (n: number) => [...x.subarray(4 * n, 4 * n + 4)];
  assert.deepEqual(b.balls[i].rings, r); assert.equal(b.balls[1 - i].rings, undefined);
  [...r.axis, r.inner].forEach((v, k) => near(at(WORN_ROWS.rings + i)[k], v, 1e-6)); [...r.color, r.outer].forEach((v, k) => near(at(WORN_ROWS.ringsCol + i)[k], v, 1e-6));
  near(at(WORN_ROWS.ballAir + i)[3], 0.8, 1e-6); assert.equal(at(WORN_ROWS.ballAir + 1 - i)[3], 0); assert.deepEqual(at(WORN_ROWS.rings + 1 - i), [0, 0, 0, 0]);
  // Without rings anywhere the card is given what it was given before.
  assert.deepEqual(new Uint8Array(bodiesBlock(frame(two), true)), new Uint8Array(bodiesBlock(frame(two, { rings: () => null }), true)));
  // A world whose ball is out of the picture is still drawn while its rings reach into it.
  const edge = [ball(7, [300000, -(300000 * Math.tan((58 * Math.PI) / 360)) * 1.19, 0], 9000)];
  assert.equal(frame(edge).balls.length, 0); assert.equal(frame(edge, { rings: () => ({ ...r, outer: 4 }) }).balls.length, 1);
  // ...and rings that hide nothing are none.
  assert.equal(frame(two, { rings: () => ({ ...r, opacity: 0 }) }).balls.some((q) => q.rings), false);
});

test('only the kinds of drawing that show the worlds of a system read rings round balls', () => {
  for (const kind of ['inventedBalls', 'hotSunsBalls', 'citiesBalls'] as const) assert.match(compositeShader(kind), /u_ballRingCol/);
  for (const kind of ['planetBalls', 'invented', 'earth', 'all'] as const) assert.doesNotMatch(compositeShader(kind), /u_ballRing|ringsSeen/);
});

test('a flight comes to a world with rings where they are seen: off their plane, on their lit side, all of them in the picture; to one without as before', () => {
  const { w, sys, planet, moon } = project(), T = Date.parse('2026-12-24T12:00:00Z'), space = spaceOf(w, row(w, sys))!, plain = V.courseOf(space.space, space.seat), aspect = 1916 / 1118;
  const from: Vec3 = [3e8, 1e8, 2e7], g0 = V.goalAt(plain, planet, from, T, aspect)!;
  assert.deepEqual(V.goalAt({ ...plain, ring: () => 0 }, planet, from, T, aspect), g0);
  for (const outer of [2.3, 4]) for (const eye of [from, scale(from, -1), [1e6, 2e8, -1e8] as Vec3]) {
    const g = V.goalAt({ ...plain, ring: (id) => (id === planet ? outer : 0) }, planet, eye, T, aspect)!, st = plain.stand(planet, T)!, pole = normalize([st.own[6], st.own[7], st.own[8]]);
    const lat = (Math.asin(dot(normalize(g.off), pole)) * 180) / Math.PI, half = Math.tan((g.fov * Math.PI) / 360);
    assert.ok(Math.abs(lat) > 8 && Math.abs(lat) < 40, `rings to ${outer}: seen from ${lat.toFixed(1)}°`);
    assert.ok((outer * st.R) / len(g.off) < half, 'all of them in the picture');
    const s = space.space.places(T), star = normalize([0, 1, 2].map((k) => s.get(space.space.stars[0].id)![k] - s.get(planet)![k]) as Vec3);
    assert.ok(Math.sign(dot(star, pole)) === Math.sign(lat) || Math.abs(dot(star, pole)) < 0.03, 'on the side the star lights');
  }
  assert.deepEqual(V.goalAt({ ...plain, ring: (id) => (id === planet ? 3 : 0) }, moon, from, T, aspect), V.goalAt(plain, moon, from, T, aspect), 'its moon as before');
});

test('with sizes enlarged the moons of a ringed planet stand clear of its rings; without rings all stands where it stood', () => {
  const { w, sys, planet, moon } = project(), T = Date.parse('2026-12-24T12:00:00Z');
  const apart = (rings?: Map<number, number>) => { const s = spaceOf(w, row(w, sys), 'enlarged', undefined, rings)!, at = s.space.places(T), R = s.space.bodies.find((b) => b.id === planet)!.R, r = s.space.bodies.find((b) => b.id === moon)!.R, a = at.get(planet)!, b = at.get(moon)!; return { near: (len([a[0] - b[0], a[1] - b[1], a[2] - b[2]]) - r) / R, at }; };
  assert.deepEqual(apart(new Map()).at, apart().at); assert.deepEqual(apart(new Map([[planet, 0]])).at, apart().at);
  assert.ok(apart().near < 3); assert.ok(apart(new Map([[planet, 4]])).near > 4, `${apart(new Map([[planet, 4]])).near}`);
});

test('(D1211) the rings\' picture: the colour of the ring beside them lies under the clear dots it begins with, not their white', () => {
  const dots = (n: number, c: number[]) => Array.from({ length: n }, () => c).flat(), row = (...d: number[][]) => new Uint8ClampedArray(d.flat());
  assert.deepEqual(clearStart(row(dots(5, [255, 255, 255, 0]), dots(20, [40, 44, 48, 13]), dots(9, [200, 190, 180, 250]))), { dots: 5, under: [40, 44, 48] });
  // (A clear dot among those beside them does not count, nor what is clear farther out.)
  assert.deepEqual(clearStart(row(dots(3, [255, 255, 255, 0]), dots(2, [50, 50, 50, 7]), dots(2, [255, 255, 255, 0]), dots(30, [30, 30, 30, 9]))), { dots: 3, under: [33, 33, 33] });
  assert.equal(clearStart(row(dots(8, [10, 20, 30, 255]))).dots, 0);
  assert.deepEqual(clearStart(row(dots(8, [255, 255, 255, 0]))), { dots: 8, under: [0, 0, 0] });
});
