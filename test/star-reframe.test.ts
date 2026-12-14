// More stars (stage 8): the catalogue of real stars out to 100 light-years, maps of the real stars
// centred on any star, and re-centring and turning a map. Turning keeps every true distance, and
// everything with a place on the map (routes, places, regions, borders, areas drawn by hand, war
// fronts, the cameras and callouts of shots) moves with the stars, as one step of Undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GALACTIC_AXES, DEFAULT_FRAME, IDENTITY, MAX_TILT_DEG, apply, mul, transpose, isRotation, frameFrom, frameJSON, isDefaultFrame, isGalacticOrientation,
  frameGalacticToMap, frameMapToGalactic, corewardOnMap, reframePoint, reframeFlat, reframeTurnDeg, reframeTiltDeg, reframeFrame, freeTurn, layFlat,
  symmetricEigen, planeNormalThrough, furthestFromPlane, type Mat3, type Vec3, type Reframe, type StarMapFrame,
} from '../src/world-model/star-frame.ts';
import { galacticToMap, starMapSettings, lonLatToPlane, planeToLonLat } from '../src/world-model/star-map.ts';
import { starScene, seedsFromCatalogue, findCatalogueStar, catalogueDistance, checkStarFile, type StarFile } from '../src/world-model/stars.ts';
import { routeScene } from '../src/world-model/routes.ts';
import { borderSettings } from '../src/star-borders/settings.ts';
import { buildPlan, storedAt, type Recipe } from '../src/star-borders/plan.ts';
import { defaultShot, newCue, type ShotSettings, type CalloutCue } from '../src/presentation/sequence.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';
import { rng } from './helpers.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name: string) => JSON.parse(readFileSync(join(root, 'data', 'stars', name), 'utf8')) as StarFile;
const file100 = read('hyg-100ly.json'), file50 = read('hyg-50ly.json');
const Y = (y: number) => gregorian.fromCivil({ year: y });
const close = (a: readonly number[], b: readonly number[], slack: number, what: string) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) <= slack), `${what}: [${a.map((v) => v.toFixed(5))}] is not within ${slack} of [${b.map((v) => v.toFixed(5))}]`);
const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('frames: the default is the flat of the galaxy round the Sun, and moving into a frame and out again is exact', () => {
  assert.ok(isRotation(GALACTIC_AXES) && isRotation(IDENTITY));
  assert.ok(isDefaultFrame(DEFAULT_FRAME) && isGalacticOrientation(DEFAULT_FRAME));
  const r = rng(8);
  for (let i = 0; i < 50; i++) {
    const g: Vec3 = [r.float(-100, 100), r.float(-100, 100), r.float(-100, 100)];
    close(frameGalacticToMap(DEFAULT_FRAME, g), galacticToMap(...g), 1e-12, 'the default frame places stars as every map before it did');
    const f: StarMapFrame = { centre: [r.float(-50, 50), r.float(-50, 50), r.float(-10, 10)], axes: mul(freeTurn(r.float(-180, 180), r.float(-60, 60), r.float(-60, 60)), GALACTIC_AXES) };
    close(frameMapToGalactic(f, frameGalacticToMap(f, g)), g, 1e-9, 'there and back');
  }
  assert.deepEqual(corewardOnMap(DEFAULT_FRAME), [0, 1], 'the galactic centre is at the top');
  const turned: StarMapFrame = { centre: [0, 0, 0], axes: mul(freeTurn(90, 0, 0), GALACTIC_AXES) };
  close(corewardOnMap(turned)!, [-1, 0], 1e-12, 'turned a quarter anticlockwise, it is on the left');
  assert.equal(corewardOnMap({ centre: [0, 0, 0], axes: [[0, 1, 0], [0, 0, 1], [1, 0, 0]] }), null, 'straight above the map, it has no direction on it');
  // Stored frames: rounded, read back, and a damaged one is the default.
  const back = frameFrom(JSON.parse(JSON.stringify(frameJSON(turned))));
  close(back.axes.flat(), turned.axes.flat(), 1e-8, 'a frame survives the file');
  assert.ok(isDefaultFrame(frameFrom({ centre: [1, 2], axes: 'no' })) && isDefaultFrame(frameFrom(undefined)) && isDefaultFrame(frameFrom({ centre: [0, 0, 0], axes: [[2, 0, 0], [0, 1, 0], [0, 0, 1]] })));
});

test('turns: freely turned and tipped, laid flat through a plane, and the plane found through chosen stars', () => {
  close(apply(freeTurn(90, 0, 0), [1, 0, 0]), [0, 1, 0], 1e-12, 'a turn is anticlockwise as seen');
  close(apply(freeTurn(0, 30, 0), [0, 1, 0]), [0, Math.cos(Math.PI / 6), 0.5], 1e-12, 'tipping the top brings it up towards the viewer');
  close(apply(freeTurn(0, 0, 30), [1, 0, 0]), [Math.cos(Math.PI / 6), 0, 0.5], 1e-12, 'tipping the right side brings it up');
  const r = rng(3);
  for (let i = 0; i < 40; i++) {
    const R = freeTurn(r.float(-360, 360), r.float(-80, 80), r.float(-80, 80));
    assert.ok(isRotation(R, 1e-9), 'every free turn is a true rotation: distances stay');
    const n: Vec3 = [r.float(-1, 1), r.float(-1, 1), r.float(-1, 1)];
    const L = layFlat(n);
    const len = Math.hypot(...n), z = apply(L, n.map((v) => v / len) as Vec3);
    assert.ok(isRotation(L, 1e-9));
    close(z.map(Math.abs), [0, 0, 1], 1e-9, 'the plane\'s normal becomes straight up');
  }
  // Laying flat turns as little as it can: a plane tipped about the map's left-right line keeps that line.
  const tipped = layFlat([0, -Math.sin(0.3), Math.cos(0.3)]);
  close(apply(tipped, [1, 0, 0]), [1, 0, 0], 1e-12, 'the hinge stays put');
  assert.ok(Math.abs(reframeTiltDeg({ centre: [0, 0, 0], rotation: tipped }) - 0.3 * 180 / Math.PI) < 1e-9);
  // The eigen-solver and the plane through chosen stars.
  const eig = symmetricEigen([[2, 1, 0], [1, 2, 0], [0, 0, 5]]);
  close(eig.map((e) => e.value), [1, 3, 5], 1e-12, 'eigenvalues, smallest first');
  const onPlane: Vec3[] = [[10, 0, 3], [0, 10, -2], [-7, 4, -2.9], [5, -5, 2.5], [-3, -8, 0.7]];
  const normal = planeNormalThrough(onPlane)!;
  const want = [-0.3, 0.2, 1].map((v) => v / Math.hypot(0.3, 0.2, 1));
  close(normal.map((v) => v * Math.sign(normal[2])), want, 1e-9, 'stars lying on z = 0.3x − 0.2y give that plane');
  assert.ok(furthestFromPlane(onPlane, normal) < 1e-9);
  assert.equal(planeNormalThrough([[1, 1, 1]]), null, 'one star does not settle a plane');
  assert.equal(planeNormalThrough([[1, 1, 1], [2, 2, 2], [-3, -3, -3]]), null, 'nor do stars on one line through the centre');
});

test('a reframe moves stars by turning about the new centre, and the frame keeps track: real positions never change', () => {
  const r = rng(11);
  for (let i = 0; i < 30; i++) {
    const f: StarMapFrame = { centre: [r.float(-20, 20), r.float(-20, 20), r.float(-5, 5)], axes: mul(freeTurn(r.float(-180, 180), r.float(-40, 40), 0), GALACTIC_AXES) };
    const rf: Reframe = { centre: [r.float(-30, 30), r.float(-30, 30), r.float(-5, 5)], rotation: freeTurn(r.float(-180, 180), r.float(-60, 60), r.float(-60, 60)) };
    const g: Vec3 = [r.float(-80, 80), r.float(-80, 80), r.float(-30, 30)];
    const nf = reframeFrame(f, rf);
    close(frameGalacticToMap(nf, g), reframePoint(rf, frameGalacticToMap(f, g)), 1e-9, 'a star moved by the reframe is where the new frame puts its real position');
    // Things drawn on the plane turn with it: a turn alone moves them exactly as it moves stars on the plane.
    const flatOnly: Reframe = { centre: [rf.centre[0], rf.centre[1], 0], rotation: freeTurn(r.float(-180, 180), 0, 0) };
    const p: Vec3 = [r.float(-40, 40), r.float(-40, 40), 0];
    close(reframeFlat(flatOnly, p[0], p[1]), reframePoint(flatOnly, p).slice(0, 2), 1e-9, 'flat things move like stars on the plane');
    assert.ok(Math.abs(reframeTurnDeg(flatOnly) - (Math.atan2(flatOnly.rotation[1][0], flatOnly.rotation[0][0]) * 180) / Math.PI) < 1e-12);
  }
  // Two reframes one after the other come to the same as their combination.
  const f = DEFAULT_FRAME, a: Reframe = { centre: [3, 4, 1], rotation: freeTurn(20, 10, 0) }, b: Reframe = { centre: [-2, 5, 0], rotation: freeTurn(-50, 0, 15) };
  const both: Reframe = { centre: apply(transpose(a.rotation), b.centre).map((v, i) => v + a.centre[i]) as Vec3, rotation: mul(b.rotation, a.rotation) };
  const fa = reframeFrame(reframeFrame(f, a), b), fb = reframeFrame(f, both);
  close([...fa.centre, ...fa.axes.flat()], [...fb.centre, ...fb.axes.flat()], 1e-9, 'reframes compose');
});

test('the catalogue reaches 100 light-years, and its first 50 are the very stars of the smaller file', () => {
  checkStarFile(file100);
  assert.deepEqual([file100.stars.length, file100.radiusLy, file50.stars.length, file50.radiusLy], [4049, 100, 978, 50]);
  const within = (f: StarFile, ly: number) => f.stars.filter((s) => Math.hypot(s[2], s[3], s[4]) <= ly).length;
  assert.deepEqual([within(file100, 25), within(file100, 50), within(file100, 75), within(file100, 100)], [166, 978, 2561, 4049]);
  const big = new Map(file100.stars.map((s) => [s[0], s]));
  for (const s of file50.stars) {
    const t = big.get(s[0]);
    assert.ok(t, `${s[1]} is in the larger file`);
    assert.deepEqual([t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[9]], [s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[9]], `${s[1]} is the same star in both files`);
  }
  const cut = seedsFromCatalogue(file100, { radiusLy: 50 }), old = seedsFromCatalogue(file50);
  assert.equal(cut.length, 978);
  const bySource = new Map(old.map((x) => [x.source, x]));
  for (const s of cut) close([s.x, s.y, s.z ?? 0], [bySource.get(s.source)!.x, bySource.get(s.source)!.y, bySource.get(s.source)!.z ?? 0], 0, `${s.name} sits where it always has`);
});

test('a map of the real stars can be centred on any star; true distances between stars stay exact', () => {
  for (const [text, name] of [['sirius', 'Sirius'], ['  BARNARD\'S STAR ', 'Barnard\'s Star'], ['Gl 559A', 'Rigil Kentaurus'], ['the sun', 'Sun'], ['Sol', 'Sun']]) assert.equal(findCatalogueStar(file100, text)?.[1], name, text);
  assert.equal(findCatalogueStar(file100, 'Nowhere'), null);
  const vega = findCatalogueStar(file100, 'Vega')!;
  const frame: StarMapFrame = { centre: [vega[2], vega[3], vega[4]], axes: GALACTIC_AXES };
  const seeds = seedsFromCatalogue(file100, { frame, radiusLy: 30 });
  const centre = seeds.find((x) => x.name === 'Vega')!, sun = seeds.find((x) => x.name === 'Sun')!;
  assert.deepEqual([centre.x, centre.y, centre.z, centre.rank], [0, 0, 0, 1], 'Vega sits at the middle, ranked as the centre');
  assert.equal(sun.rank, 1, 'the Sun stays a major star, a landmark, on a map centred elsewhere');
  assert.ok(Math.abs(Math.hypot(sun.x, sun.y, sun.z ?? 0) - catalogueDistance(vega)) < 2e-4, 'the Sun is as far from Vega as Vega is from the Sun');
  assert.ok(seeds.every((x) => Math.hypot(x.x, x.y, x.z ?? 0) <= 30 + 1e-9 && x.locked), 'every star is within reach (in space), and locked');
  const g = new Map(file100.stars.map((s) => [s[0], s]));
  const real = (src: string) => { const s = g.get(Number(src.split(':')[1]))!; return [s[2], s[3], s[4]]; };
  for (let i = 0; i < seeds.length; i += 7) for (let j = i + 3; j < seeds.length; j += 11) {
    const a = seeds[i], b = seeds[j];
    assert.ok(Math.abs(dist([a.x, a.y, a.z ?? 0], [b.x, b.y, b.z ?? 0]) - dist(real(a.source!), real(b.source!))) < 3e-4, `${a.name} to ${b.name}`);
  }
  // Stars already on the map are not added twice.
  const again = seedsFromCatalogue(file100, { frame, radiusLy: 30, skip: new Set(seeds.slice(0, 10).map((x) => x.source!)) });
  assert.equal(again.length, seeds.length - 10);
});

/**
 * A map made by hand with something of every kind on it: stars (one high above the plane), a route
 * with a stop in open space, places (one at a star, text turned, a free marker), a region drawn by
 * hand, a border handle, a treaty line, an area drawn by hand, a war front, and a shot with a callout.
 */
function richMap() {
  const world = new World();
  cmd.seedProject(world, 'Reframe');
  const spaceId = cmd.createStarMap(world, 'The Reach', { radiusLy: 30 }).result;
  const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
  const engine = new Engine(world);
  const ids = cmd.addStars(world, spaceId, [
    { x: 0, y: 0, name: 'Hearth' }, { x: 8, y: 2, z: 1, name: 'Anvil' }, { x: 12, y: -4, z: -2, name: 'Tarn' }, { x: -6, y: 9, z: 7, name: 'High' },
    { x: 20, y: 15, z: 0, name: 'Rim' }, { x: -24, y: -10, z: 2, name: 'Edge' },
  ]).result;
  const [hearth, anvil, tarn, high, rim] = ids;
  const A = cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union', color: '#3f8fe0' }).result;
  const B = cmd.createEntity(world, { type_id: 'polity', name: 'Tarn League', color: '#e0603f' }).result;
  cmd.claimStars(world, engine, { spaceId, layerId, starIds: [hearth, anvil], value: A, mode: { kind: 'correct', t: NEG_INF } });
  cmd.claimStars(world, engine, { spaceId, layerId, starIds: [tarn, rim], value: B, mode: { kind: 'correct', t: NEG_INF } });
  const route = cmd.addRoute(world, spaceId, { type: 'trade', stops: [{ star: hearth }, { x: 4, y: -6 }, { star: tarn }] }).result;
  const dock = cmd.addPlace(world, spaceId, { kind: 'station', starId: anvil, name: 'Dock' }).result;
  const words = cmd.addPlace(world, spaceId, { kind: 'text', x: -5, y: -5, text: 'THE DEEP', angle: 10 }).result;
  const marker = cmd.addPlace(world, spaceId, { kind: 'marker', x: 6, y: 6 }).result;
  const region = cmd.addRegion(world, spaceId, { kind: 'nebula', points: [[2, 2], [6, 2], [6, 5], [2, 5]] }).result;
  cmd.addHandle(world, layerId, { x: 5, y: 1, power: A });
  cmd.addTreatyLine(world, layerId, { points: [[9, -10], [10, 10]] });
  const planeVec = (x: number, y: number) => lonLatToVec(...planeToLonLat(x, y));
  cmd.paintTerritory(world, engine, { spaceId, layerId, ring: [[-12, -3], [-8, -3], [-8, 2], [-12, 2]].map(([x, y]) => planeVec(x, y)), value: A, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  const front: Recipe = { kind: 'front', layerId, start: storedAt(Y(2400)), end: storedAt(Y(2410)), attacker: A, defender: B, arrows: [[3, 0, 14, -3]], via: 'space', width: 0, occupy: false };
  const plan = buildPlan(world, engine, spaceId, front);
  assert.equal(plan.problem, '');
  const eventId = cmd.applyPlan(world, spaceId, plan).result.eventId;
  const shot: ShotSettings = defaultShot(spaceId, { lon: planeToLonLat(8, 2)[0], lat: planeToLonLat(8, 2)[1], zoom: 3, rotation: 5, projection: 'starPlane' }, Y(2390), Y(2420), 25, 4);
  shot.cues = [newCue('callout', shot, 10, { anchor: { kind: 'point', x: 6, y: 6, height: 0 } } as Partial<CalloutCue>), newCue('callout', shot, 20, { anchor: { kind: 'point', x: -6, y: 9, height: 7 } } as Partial<CalloutCue>)];
  const seq = cmd.createSequence(world, 'Opening', shot).result;
  return { world, engine, spaceId, layerId, ids, hearth, anvil, tarn, high, rim, A, B, route, dock, words, marker, region, eventId, seq };
}

const snapshot = (w: World) => JSON.stringify([
  ...['star', 'star_route', 'star_place', 'star_region', 'layer', 'event', 'effect', 'sequence', 'map_space', 'star_group_member'].map((t) => [...w.all(t as 'star')].sort((a, b) => (a.id < b.id ? -1 : 1))),
  [...w.arrangements.values()].map((a) => [...a.vertices.values()].sort((x, y) => x.id - y.id)),
]);

test('re-centring and turning a map moves everything on it together, keeps every distance, and is one step of Undo', () => {
  const s = richMap();
  const { world, spaceId } = s;
  const before = snapshot(world);
  const star = (id: string) => world.get('star', id)!;
  const old = new Map(world.all('star').filter((x) => x.space_id === spaceId).map((x) => [x.id, [x.x, x.y, x.z] as Vec3]));
  const oldFrame = starMapSettings(world.get('map_space', spaceId))!.frame;
  const vertices = () => [...world.arrangement(spaceId).vertices.values()];
  const oldVertices = new Map(vertices().map((v) => [v.id, [v.lon / 1e7, v.lat / 1e7]]));
  const anvil = old.get(s.anvil)!;
  const rf: Reframe = { centre: anvil, rotation: freeTurn(30, 0, 0) };
  const out = cmd.reframeStarMap(world, spaceId, rf, { label: 'Put Anvil at the centre' });
  assert.equal(out.label, 'Put Anvil at the centre');
  assert.deepEqual([out.result.stars, out.result.removed], [6, 0]);
  // Stars: Anvil at the middle, every true distance kept, every real position the same through the frame.
  assert.deepEqual([star(s.anvil).x, star(s.anvil).y, star(s.anvil).z], [0, 0, 0]);
  const cfg = starMapSettings(world.get('map_space', spaceId))!;
  for (const [id, p] of old) {
    const now: Vec3 = [star(id).x, star(id).y, star(id).z];
    close(now, reframePoint(rf, p), 1e-4, star(id).name);
    close(frameMapToGalactic(cfg.frame, now), frameMapToGalactic(oldFrame, p), 2e-4, `${star(id).name} has not moved in space`);
    for (const [jd, q] of old) if (jd > id) assert.ok(Math.abs(dist(now, [star(jd).x, star(jd).y, star(jd).z]) - dist(p, q)) < 3e-4, 'distances stay');
  }
  assert.ok(Math.abs(cfg.radiusLy - Math.ceil(Math.max(...[...old.values()].map((p) => Math.hypot(...reframePoint(rf, p).slice(0, 2)))) - 1e-6)) < 1e-9, 'the map grew to keep every star');
  // Routes, places, regions.
  const things = routeScene(world, spaceId);
  close(Object.values(things.routeById.get(s.route)!.stops[1]) as number[], reframeFlat(rf, 4, -6), 1e-3, 'a stop in open space moves with the plane');
  const place = (id: string) => things.placeById.get(id)!;
  assert.deepEqual([place(s.dock).x, place(s.dock).y], [0, 0], 'a place at a star stays at the star');
  close([place(s.marker).x, place(s.marker).y], reframeFlat(rf, 6, 6), 1e-3, 'a free marker moves with the plane');
  close([place(s.words).x, place(s.words).y, place(s.words).angle ?? 0], [...reframeFlat(rf, -5, -5), -20], 1e-3, 'text moves, and turns with the map');
  close(things.regionById.get(s.region)!.points!.flat(), [[2, 2], [6, 2], [6, 5], [2, 5]].flatMap(([x, y]) => reframeFlat(rf, x, y)), 1e-3, 'a region drawn by hand moves with the plane');
  // Borders: handles and treaty lines; the area drawn by hand.
  const b = borderSettings(world.get('layer', s.layerId));
  close([b.handles[0].x, b.handles[0].y], reframeFlat(rf, 5, 1), 1e-3, 'a border handle');
  close(b.lines[0].points.flat(), [...reframeFlat(rf, 9, -10), ...reframeFlat(rf, 10, 10)], 1e-3, 'a treaty line');
  assert.ok(oldVertices.size >= 4, 'the area drawn by hand has corners');
  for (const v of vertices()) {
    const was = oldVertices.get(v.id);
    if (!was) continue;
    const [x, y] = lonLatToPlane(was[0], was[1]);
    close(lonLatToPlane(v.lon / 1e7, v.lat / 1e7), reframeFlat(rf, x, y), 2e-3, 'a corner of the area drawn by hand');
  }
  // History: the war front's arrows and the way it sweeps.
  const ev = world.get('event', s.eventId)!;
  const gen = JSON.parse(ev.fields).gen as { arrows: number[][] };
  close(gen.arrows[0], [...reframeFlat(rf, 3, 0), ...reframeFlat(rf, 14, -3)], 1e-3, 'the arrow of the front');
  // Shots: the camera keeps showing the same stars, turned with the map; callouts stay on their points.
  const shot = JSON.parse(world.get('sequence', s.seq)!.settings) as ShotSettings;
  const camera = shot.camera[0].camera;
  close(lonLatToPlane(camera.lon, camera.lat), [0, 0], 1e-3, 'the shot still looks at Anvil');
  assert.ok(Math.abs(camera.rotation - 35) < 1e-6, 'and turns with the map, so the picture is the same');
  const [flatCue, highCue] = shot.cues as CalloutCue[];
  close([flatCue.anchor.kind === 'point' ? flatCue.anchor.x : NaN, flatCue.anchor.kind === 'point' ? flatCue.anchor.y : NaN], reframeFlat(rf, 6, 6), 1e-3, 'a callout on the plane');
  const ha = highCue.anchor as { x: number; y: number; height: number };
  close([ha.x, ha.y, ha.height], reframePoint(rf, [-6, 9, 7]), 1e-3, 'a callout at a height is where the star there now is');
  // Undo puts every last thing back.
  world.applyDiffs(invertDiffs(out.diffs));
  assert.equal(snapshot(world), before);
});

test('a reframe that would push stars past the edge grows the map, or leaves them out as Delete would; and it refuses what it cannot do', () => {
  const s = richMap();
  const { world, spaceId } = s;
  const before = snapshot(world);
  const rf: Reframe = { centre: [world.get('star', s.rim)!.x, world.get('star', s.rim)!.y, 0], rotation: IDENTITY };
  const preview = cmd.reframePreview(world, spaceId, rf);
  assert.ok(preview.reach > 30, 'centred on Rim, Edge would be far beyond the edge');
  const trim = cmd.reframeStarMap(world, spaceId, rf, { beyond: 'trim' });
  const gone = preview.stars.filter((x) => Math.hypot(x.x, x.y) > 30 + 1e-6).map((x) => x.id);
  assert.ok(gone.length > 0 && trim.result.removed === gone.length);
  assert.ok(gone.every((id) => !world.get('star', id)), 'the stars beyond the edge are deleted');
  assert.ok(routeScene(world, spaceId).routes.every((r) => r.stops.every((st) => !('star' in st) || !gone.includes(st.star))), 'and routes through them are mended');
  world.applyDiffs(invertDiffs(trim.diffs));
  assert.equal(snapshot(world), before, 'Undo brings them back');
  // Refusals.
  assert.throws(() => cmd.reframeStarMap(world, spaceId, { centre: [0, 0, 0], rotation: IDENTITY }), /leave the map as it is/);
  assert.throws(() => cmd.reframeStarMap(world, spaceId, { centre: [0, 0, 0], rotation: freeTurn(0, MAX_TILT_DEG + 5, 0) }), /80° at most/);
  assert.throws(() => cmd.reframeStarMap(world, spaceId, { centre: [0, 0, 0], rotation: [[2, 0, 0], [0, 1, 0], [0, 0, 1]] as Mat3 }), /not a way the map can be turned/);
  assert.throws(() => cmd.reframeStarMap(world, spaceId, { centre: [Number.NaN, 0, 0], rotation: IDENTITY }), /not a way the map can be turned/);
  cmd.addStars(world, spaceId, [{ x: -29, y: 0, name: 'Far west' }]);
  cmd.setStarMapOptions(world, spaceId, { radiusLy: 200 });
  cmd.addStars(world, spaceId, [{ x: 199, y: 0, name: 'Far east' }]);
  assert.throws(() => cmd.reframeStarMap(world, spaceId, { centre: [-29, 0, 0], rotation: IDENTITY }), /reach 200 at most/);
  // Tilting the plane: heights change, distances do not, and what is drawn on the map is laid onto the new plane.
  const tilt = cmd.reframeStarMap(world, spaceId, { centre: [0, 0, 0], rotation: freeTurn(0, 20, 0) }, { beyond: 'trim' });
  assert.ok(Math.abs(world.get('star', s.high)!.z - reframePoint({ centre: [0, 0, 0], rotation: freeTurn(0, 20, 0) }, [-6, 9, 7])[2]) < 1e-3);
  assert.ok(tilt.result.stars > 0);
});

test('a real map re-centred and turned still takes the real stars in exactly where they are', () => {
  const world = new World();
  cmd.seedProject(world, 'Real');
  const spaceId = cmd.createStarMap(world, 'Nearby', { radiusLy: 20, stars: seedsFromCatalogue(file100, { radiusLy: 20 }) }).result;
  const alpha = starScene(world, spaceId).stars.find((x) => x.name === 'Rigil Kentaurus')!;
  cmd.reframeStarMap(world, spaceId, { centre: [alpha.x, alpha.y, alpha.height], rotation: freeTurn(40, 0, 0) });
  const cfg = starMapSettings(world.get('map_space', spaceId))!;
  assert.ok(!isGalacticOrientation(cfg.frame) && !isDefaultFrame(cfg.frame));
  const fresh = new Map(seedsFromCatalogue(file100, { frame: cfg.frame, radiusLy: 100 }).map((x) => [x.source, x]));
  for (const st of starScene(world, spaceId).stars) {
    const want = fresh.get(st.source)!;
    close([st.x, st.y, st.height], [want.x, want.y, want.z ?? 0], 3e-4, `${st.name} is where the catalogue puts it through the map's new frame`);
  }
  // "Add the real stars" now adds the catalogued stars round the new centre that are not on the map yet.
  const more = seedsFromCatalogue(file100, { frame: cfg.frame, radiusLy: cfg.radiusLy, skip: new Set(starScene(world, spaceId).stars.map((x) => x.source)) });
  assert.ok(more.length > 0 && more.every((x) => Math.hypot(x.x, x.y, x.z ?? 0) <= cfg.radiusLy + 1e-9));
  const sun = starScene(world, spaceId).stars.find((x) => x.name === 'Sun')!;
  assert.ok(Math.abs(Math.hypot(sun.x, sun.y, sun.height) - catalogueDistance(findCatalogueStar(file100, 'Rigil Kentaurus')!)) < 3e-4, 'the Sun is 4.3 light-years from the new centre');
  close(corewardOnMap(cfg.frame)!, [-Math.sin((40 * Math.PI) / 180), Math.cos((40 * Math.PI) / 180)], 1e-9, 'the compass to the galactic centre turned with the map');
});
