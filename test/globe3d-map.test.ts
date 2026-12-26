// The project's map on the globe (D445): its looks as kept, where places fall on the globe's picture, what a view shows
// of the Earth, and where the map's flat pictures lie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/globe3d/camera.ts';
import { R_EARTH, dot, normalize, sub } from '../src/globe3d/astro.ts';
import { cleanChosen, cleanSettings, DEFAULT_SETTINGS, MAP_LOOKS, mapPictureOf, lampLit, openingLook, paleNames } from '../src/globe3d/settings.ts';
import { flatToLonLat, pictureSize, holds, inBox, mapNext } from '../src/ui/globe-boxes.ts';
import { asWorkedOn, mapContentKey, playMoment } from '../src/ui/globe-map.ts';
import { exportTerrain } from '../src/ui/map-views.ts';
import { terrainLook } from '../src/world-model/world-settings.ts';
import { store } from '../src/ui/store.ts';
import * as cmd from '../src/domain/commands.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { addMs, gregorian } from '../src/core-time/index.ts';

const RAD = Math.PI / 180;

test('the map looks: kept as chosen, made valid, each with the picture it needs', () => {
  assert.equal(DEFAULT_SETTINGS.mapLook, 'map', 'your map as drawn first: the globe is a view of it (D439)');
  assert.deepEqual(MAP_LOOKS.map((l) => l.id), ['photo', 'map', 'atlas', 'tint', 'night', 'glass']);
  const s = cleanSettings({ mapLook: 'glass', mapStrength: 7, names: false }, 0);
  assert.equal(s.mapLook, 'glass');
  assert.equal(s.mapStrength, 2, 'the strength kept within its range');
  assert.equal(s.names, false);
  const bad = cleanSettings({ mapLook: 'sepia', mapStrength: 'lots', names: 'yes' }, 0);
  assert.equal(bad.mapLook, 'map');
  assert.equal(bad.mapStrength, 1);
  assert.equal(bad.names, true);
  assert.equal(mapPictureOf('photo'), null, 'the photograph needs no picture of the map');
  assert.equal(mapPictureOf('map'), 'map');
  assert.equal(mapPictureOf('atlas'), 'fills');
  assert.equal(mapPictureOf('tint'), 'fills');
  assert.equal(mapPictureOf('night'), 'lines');
  assert.equal(mapPictureOf('glass'), 'lines');
  assert.deepEqual(MAP_LOOKS.filter((l) => lampLit(l.id)).map((l) => l.id), ['map', 'atlas', 'glass'], 'lit by a lamp, no night side');
  assert.deepEqual(MAP_LOOKS.filter((l) => paleNames(l.id)).map((l) => l.id), ['tint', 'night', 'glass'], 'pale names on dark ground');
});

test('places on the picture: the inverse of the rays the shader casts, and which way the ground faces', () => {
  const W = 1600, H = 900;
  const v = C.overPlace(20, 35, 3000, 40, -70, 58);
  const at = C.projector(v, W, H);
  for (const [lon, lat] of [[20, 35], [25, 30], [10, 42], [33, 38]] as Array<[number, number]>) {
    const p = at(lon, lat);
    assert.ok(p, `${lon}, ${lat} in front of the camera`);
    const ray = C.rayThrough(v, W, H, p[0], p[1]);
    const to = normalize(sub(C.placePoint(lon, lat, 0), v.pos));
    assert.ok(dot(ray, to) > 1 - 1e-9, `${lon}, ${lat}: the ray through its point goes to it`);
    assert.ok(p[2] > 0, 'facing the camera');
  }
  // The point straight below a camera looking straight down is in the middle, facing it squarely.
  const down = C.overPlace(-60, -10, 800, 0, -90, 60);
  const mid = C.projector(down, W, H)(-60, -10)!;
  assert.ok(Math.abs(mid[0] - W / 2) < 1e-6 && Math.abs(mid[1] - H / 2) < 1e-6);
  assert.ok(Math.abs(mid[2] - 1) < 1e-9);
  // The far side of the Earth faces away; a place behind the camera is not on the picture.
  const far = C.projector(C.overPlace(0, 0, 20000, 0, -90, 40), W, H)(180, 0);
  assert.ok(far && far[2] < 0, 'the far side turned away');
  assert.equal(C.projector(C.overPlace(0, 0, 400, 0, 90, 60), W, H)(0, 0), null, 'looking up: the ground below is behind');
  // Which points of the picture show the globe and which the sky (names are kept off the sky).
  const whole = C.projector(C.overPlace(0, 0, 20000, 0, -90, 40), W, H);
  assert.ok(whole.on(W / 2, H / 2), 'the middle: the globe');
  assert.ok(!whole.on(5, 5), 'a corner: the sky');
  // (The rim: the places where the ground is seen edge-on, acos(R / distance) from the place below.)
  const rim = whole(Math.acos(R_EARTH / (R_EARTH + 20000)) / RAD - 0.5, 0)!;
  assert.ok(rim[2] > 0 && rim[2] < 0.05, 'a place just inside the rim, nearly edge-on');
  assert.ok(whole.on(rim[0] - (rim[0] - W / 2) * 0.02, rim[1]) && !whole.on(rim[0] + (rim[0] - W / 2) * 0.02, rim[1]), 'just inside and just outside the rim');
  assert.ok(!C.projector(C.overPlace(0, 0, 400, 0, 90, 60), W, H).on(W / 2, H / 2), 'looking up: the sky');
});

test('what a view shows of the Earth: its box, all the way round when a pole is in view, and how sharp', () => {
  const W = 1600, H = 900;
  // Straight down from the station's height: a box about the place below, a few degrees across.
  const down = C.footprint(C.overPlace(30, 40, 420, 0, -90, 74), W, H)!;
  assert.ok(down && !down.round);
  assert.ok(down.west < 30 && down.east > 30 && down.south < 40 && down.north > 40);
  assert.ok(down.east - down.west < 20 && down.north - down.south < 12, JSON.stringify(down));
  const f = W / 2 / Math.tan((74 * RAD) / 2);
  assert.ok(Math.abs(down.perRad - (R_EARTH * f) / 420) / ((R_EARTH * f) / 420) < 0.02, 'pixels a radian where the ground is nearest');
  // Over the date line: longitudes run on past 180.
  const dateLine = C.footprint(C.overPlace(179, -15, 600, 90, -90, 70), W, H)!;
  assert.ok(dateLine.west < 179 && dateLine.east > 180, JSON.stringify(dateLine));
  // The whole Earth from far, the north pole in view: all the way round.
  const whole = C.footprint(C.overPlace(10, 35, 16000, 0, -90, 58), W, H)!;
  assert.ok(whole.round && whole.west === -180 && whole.east === 180 && whole.north === 90);
  assert.ok(whole.perRad < down.perRad / 20, 'far: far fewer pixels a radian');
  // Further away, fewer pixels a radian; looking away from the Earth, none of it.
  assert.ok(C.footprint(C.overPlace(10, 35, 40000, 0, -90, 58), W, H)!.perRad < whole.perRad);
  assert.equal(C.footprint(C.overPlace(10, 35, 9000, 0, 90, 40), W, H), null);
});

test('how a map\'s globe is shown as it opens (D1013)', () => {
  assert.equal(openingLook({ last: 'map', own: true, bare: true }), 'photo', 'an own planet nothing is drawn on yet: as photographed');
  assert.equal(openingLook({ last: 'map', own: true, bare: false }), 'map', 'with countries on it: your map');
  assert.equal(openingLook({ last: 'map', own: false, bare: true }), 'map', 'the Earth: your map');
  assert.equal(openingLook({ last: 'atlas', own: false, bare: false }), 'atlas', 'as last chosen on another map');
  for (const bare of [true, false]) assert.equal(openingLook({ chosen: 'glass', last: 'map', own: true, bare }), 'glass', 'what was chosen on this map comes back');
  assert.deepEqual(cleanChosen({ a: 'photo', b: 'sepia', c: 3, d: 'map' }), { a: 'photo', d: 'map' }, 'kept choices made valid');
  for (const odd of [null, 7, 'x', ['photo']]) assert.deepEqual(cleanChosen(odd), {});
  const many = cleanChosen(Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`m${i}`, 'photo'])));
  assert.equal(Object.keys(many).length, 300);
  assert.ok(many.m499 && !many.m0, 'the newest are kept');
});

test('the map on the globe follows the project (D1012): what is drawn next', () => {
  const at = { now: 'b', world: 'b', view: '', moves: false, close: false, held: false };
  assert.equal(mapNext(at), 'done', 'the map as it stands is on the globe');
  assert.equal(mapNext({ ...at, moves: true }), 'wait', 'while the date moves the next one is awaited');
  assert.equal(mapNext({ ...at, now: 'c' }), 'world', 'another date, or the map changed: drawn again');
  assert.equal(mapNext({ ...at, now: 'c', moves: true }), 'world', 'the date played, seen from afar: the whole world, date after date');
  assert.equal(mapNext({ ...at, now: 'c', moves: true, close: true }), 'view', 'played, seen from near: what is in view alone');
  assert.equal(mapNext({ ...at, now: 'c', moves: true, close: true, view: 'c' }), 'wait', '... and then the next date');
  assert.equal(mapNext({ ...at, now: 'c', close: true, view: 'c' }), 'world', 'stopped: the whole world catches up');
  for (const moves of [false, true]) for (const close of [false, true]) {
    assert.equal(mapNext({ ...at, now: 'c', moves, close, held: true }), 'wait', 'nothing is drawn while the globe is turned');
  }
});

test("(D1016) while History plays the globe's map is drawn at the flat map's own moments, and for a moment after the stop", () => {
  const w = new World(), t0 = gregorian.fromCivil({ year: 1940 }), frame = globalThis.requestAnimationFrame, clock = performance.now;
  let wall = 1000;
  globalThis.requestAnimationFrame = () => 0;
  performance.now = () => wall;
  try {
    store.world = w;
    store.spaceId = cmd.seedProject(w, 'Play').result.spaceId;
    store.engine = new Engine(w);
    const moment = (days: number, on: boolean): string | null => {
      store.time = addMs(t0, days * 86_400_000);
      store.historyPlay = { ...store.historyPlay, on, yearsPerSecond: 1 };
      return playMoment() ? /\|play-([\d.]+)$/.exec(mapContentKey())![1] : null;
    };
    assert.equal(moment(0, false), null, 'a date stood on: as recorded');
    assert.deepEqual([moment(0, true), moment(73.0485, true), moment(146.097, true)], ['0.000', '0.200', '0.400'], 'played at a year a second');
    // Stopped: the date stands, the clock runs on, each picture is another one; nothing on its way, soon the date as recorded.
    const after = [];
    for (let i = 0; i < 6; i++, wall += 100) after.push(moment(146.097, false));
    assert.deepEqual(after, ['0.400', '0.500', '0.600', null, null, null]);
    assert.doesNotMatch(mapContentKey(), /play/);
    // Played, and a date chosen by hand: that date as recorded, at once.
    moment(200, true);
    assert.equal(moment(3000, false), null);
  } finally { globalThis.requestAnimationFrame = frame; performance.now = clock; }
});

test('the flat pictures: their places, their sizes within what the card takes, and what they hold', () => {
  const world = { box: [-180, -90, 180, 90] as [number, number, number, number], round: true, perRad: 4096 / (2 * Math.PI), canvas: { width: 4096, height: 2048 } };
  assert.deepEqual(flatToLonLat(world, 0, 0), [-180, 90]);
  const mid = flatToLonLat(world, 2048, 1024);
  assert.ok(Math.abs(mid[0]) < 1e-9 && Math.abs(mid[1]) < 1e-9);
  const s = pictureSize([-180, -90, 180, 90], true, 4096 / (2 * Math.PI), 9e6);
  assert.deepEqual([s.width, s.height], [4096, 2048]);
  assert.ok(Math.abs(s.perRad - 4096 / (2 * Math.PI)) < 1e-9);
  // Sharper than the card or the budget allows: held to them.
  const big = pictureSize([0, 0, 90, 60], false, 1e6, 12e6);
  assert.ok(big.width <= 8192 && big.height <= 8192 && big.width * big.height <= 12.1e6, JSON.stringify(big));
  assert.ok(Math.abs(big.width / big.height - 1.5) < 0.01, 'its shape kept');
  // A box across the date line holds a view on either side of it.
  const across = { box: [170, -30, 200, 0] as [number, number, number, number], round: false };
  assert.ok(holds(across, { west: -175, east: -165, south: -20, north: -10, round: false }));
  assert.ok(holds(across, { west: 172, east: 195, south: -20, north: -10, round: false }));
  assert.ok(!holds(across, { west: 160, east: 175, south: -20, north: -10, round: false }));
  assert.ok(!holds(across, { west: 175, east: 185, south: -40, north: -10, round: false }), 'beyond its south');
  assert.ok(!holds(across, { west: -180, east: 180, south: -20, north: -10, round: true }));
  assert.ok(holds({ box: [-180, -50, 180, 90], round: true }, { west: 10, east: 20, south: 0, north: 80, round: false }));
  assert.ok(inBox(across, -170, -5) && inBox(across, 175, -5) && !inBox(across, 160, -5) && !inBox(across, 175, 5));
});

test('"Your map" has the relief the map is worked on with, whatever its shots show, and the project stays as it was (D1205)', () => {
  const was = { world: store.world, spaceId: store.spaceId, engine: store.engine, kept: store.keptViews }, w = new World();
  try {
    store.world = w;
    const id = cmd.createWorld(w, 'Earth', 6371.0088, 'natural-earth').result, row = () => w.get('map_space', id)!;
    store.spaceId = id; store.engine = new Engine(w); store.keptViews = {};
    assert.equal(asWorkedOn(w, id), w, 'worked on plain: the project itself');
    const plain = mapContentKey(), settings = row().settings;
    store.setFlatView(id, 'terrain');
    const seen = asWorkedOn(w, id), its = seen.get('map_space', id)!;
    assert.ok(exportTerrain(its) && terrainLook(its), 'in Terrain: with its relief');
    assert.equal(seen.all('map_space').find((r) => r.id === id), its);
    assert.equal(seen.rows('map_space').find((r) => r.id === id), its);
    assert.equal(asWorkedOn(w, id), seen, 'made once while nothing changes');
    assert.notEqual(seen.revision, w.revision, 'what is kept of the project\'s pictures is not taken for it');
    assert.notEqual(mapContentKey(), plain, 'drawn anew for the globe');
    assert.equal(row().settings, settings, 'nothing written'); assert.ok(!exportTerrain(row()));
    store.setFlatView(id, 'map');
    assert.equal(mapContentKey(), plain); assert.equal(asWorkedOn(w, id), w);
    cmd.setExportTerrain(w, id, true);
    assert.equal(asWorkedOn(w, id), w, 'shots that show the relief: as before, in the plain view too');
  } finally { Object.assign(store, { world: was.world, spaceId: was.spaceId, engine: was.engine, keptViews: was.kept }); }
});
