// Star maps: the plane-on-a-sphere mapping, the committed star catalogue, the star map commands with
// territory and undo, the star-map camera, and star maps through saving and reopening.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoGnomonic } from 'd3-geo';
import { planeToLonLat, lonLatToPlane, galacticToMap, isStarMap, starMapSettings, steradiansToSquareLy, laneArc, showsDepth, DEFAULT_STAR_MAP, LY_PER_UNIT } from '../src/world-model/star-map.ts';
import { decodeStarCatalogue, shownStars, nearestStar, starRadius, heightText, starDistance, neighboursOf, laneShape, type StarFile } from '../src/render-engine/stars.ts';
import { makeView, screenToLonLat, lonLatToScreen, zoomCameraAt, panCamera, defaultStarCamera, lightYearsPerPixel, interpolateCamera, type Camera } from '../src/render-engine/camera.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs, SCHEMA_VERSION } from '../src/world-model/schema.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import * as cmd from '../src/domain/commands.ts';
import { passDefsFor } from '../src/presentation/export-driver.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import { lonLatToVec, slerp, type Vec3 } from '../src/geo-kernel/vec.ts';
import { rng } from './helpers.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalogue = decodeStarCatalogue(JSON.parse(readFileSync(join(root, 'data', 'stars', 'hyg-50ly.json'), 'utf8')) as StarFile);
const star = (name: string) => { const s = catalogue.stars.find((x) => x.name === name); assert.ok(s, `${name} is in the catalogue`); return s; };
const Y = (y: number) => gregorian.fromCivil({ year: y });
const planeVec = (x: number, y: number): Vec3 => lonLatToVec(...planeToLonLat(x, y));
/** A closed outline on the plane (light-years), anticlockwise = interior on the left. */
const planeRing = (pts: Array<[number, number]>): Vec3[] => pts.map(([x, y]) => planeVec(x, y));
const box = (x: number, y: number, h: number): Array<[number, number]> => [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]];

test('plane positions and the kernel sphere convert back and forth, and agree with the gnomonic projection', () => {
  const r = rng(11);
  const p = geoGnomonic().scale(LY_PER_UNIT).translate([0, 0]).rotate([0, 0]);
  for (let i = 0; i < 500; i++) {
    const x = r.float(-300, 300), y = r.float(-300, 300);
    const [lon, lat] = planeToLonLat(x, y);
    const back = lonLatToPlane(lon, lat);
    assert.ok(Math.hypot(back[0] - x, back[1] - y) < 1e-9, 'round trip');
    const g = p([lon, lat])!;
    assert.ok(Math.hypot(g[0] - x, -g[1] - y) < 1e-9, 'the projection draws the plane itself (screen y runs down)');
  }
  assert.deepEqual(planeToLonLat(0, 0), [0, 0]);
});

test('a straight border on the plane is exactly one parcel edge (a great-circle arc)', () => {
  const r = rng(5);
  for (let i = 0; i < 200; i++) {
    const a: [number, number] = [r.float(-60, 60), r.float(-60, 60)], b: [number, number] = [r.float(-60, 60), r.float(-60, 60)];
    const f = r.float(0.05, 0.95);
    const v = slerp(planeVec(...a), planeVec(...b), f);
    const [x, y] = lonLatToPlane(Math.atan2(v[1], v[0]) * 180 / Math.PI, Math.asin(v[2]) * 180 / Math.PI);
    // distance of that point from the straight line a-b on the plane
    const d = Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
    assert.ok(d < 1e-9, `a point along the arc lies on the straight line (off by ${d} light-years)`);
  }
});

test('the star catalogue: the Sun at the centre, known stars at their known distances and directions', () => {
  assert.equal(catalogue.radiusLy, 50);
  assert.equal(catalogue.stars.length, 978);
  const sun = catalogue.byId.get(0)!;
  assert.deepEqual([sun.name, sun.x, sun.y, sun.height, sun.cls], ['Sun', 0, 0, 0, 'G']);
  for (const s of catalogue.stars) {
    assert.ok(s.distance <= 50.0001 && Number.isFinite(s.x + s.y + s.height + s.absMag), `${s.name} lies within the catalogue's radius`);
    assert.ok(s.name.length > 0 && catalogue.byId.has(s.system));
    assert.ok(Math.abs(Math.hypot(s.x, s.y, s.height) - s.distance) < 1e-9);
  }
  assert.equal(new Set(catalogue.stars.map((s) => s.id)).size, 978, 'ids are unique');
  // Published distances in light-years (the catalogue's own parallaxes differ slightly).
  for (const [name, ly, cls] of [['Proxima Centauri', 4.24, 'M'], ['Rigil Kentaurus', 4.37, 'G'], ["Barnard's Star", 5.96, 'M'], ['Sirius', 8.6, 'A'], ['Procyon', 11.46, 'F'], ['Vega', 25.04, 'A'], ['Altair', 16.73, 'A'], ['Fomalhaut', 25.13, 'A']] as const) {
    const s = star(name);
    assert.ok(Math.abs(s.distance - ly) < 0.3, `${name}: ${s.distance.toFixed(2)} light-years (published ${ly})`);
    assert.equal(s.cls, cls);
  }
  // Alpha Centauri lies at galactic longitude 315.7°, almost in the plane: with the galactic centre
  // up and longitude running anticlockwise, that is up and to the right.
  const ac = star('Rigil Kentaurus');
  const lonG = (Math.atan2(-ac.x, ac.y) * 180 / Math.PI + 360) % 360;
  assert.ok(Math.abs(lonG - 315.73) < 0.05, `galactic longitude ${lonG}`);
  assert.ok(ac.x > 0 && ac.y > 0 && Math.abs(ac.height) < 0.1);
  assert.deepEqual(galacticToMap(1, 0, 0), [0, 1, 0], 'the galactic centre is up');
  // Vega is well above the plane, Sirius below it.
  assert.ok(star('Vega').height > 7 && star('Sirius').height < -1);
  // Companions belong to their primary's system and are named after it.
  assert.equal(star('Sirius B').system, star('Sirius').id);
  assert.equal(star('Sirius B').cls, 'W');
  assert.equal(star('61 Cyg B').system, star('61 Cyg A').id);
});

test('which stars are shown, the nearest star to a place, and how stars are written', () => {
  const all = shownStars(catalogue, { ...DEFAULT_STAR_MAP });
  assert.equal(all.length, 978);
  assert.equal(shownStars(catalogue, { ...DEFAULT_STAR_MAP, catalogue: "none" }).length, 0);
  const bright = shownStars(catalogue, { ...DEFAULT_STAR_MAP, faintest: 6 });
  assert.ok(bright.length > 50 && bright.length < 200 && bright.every((s) => s.absMag <= 6));
  assert.ok(bright.includes(star('Sun')) && !bright.includes(star('Proxima Centauri')));
  const v = star('Vega');
  assert.equal(nearestStar(all, v.x + 0.01, v.y - 0.01, 1)?.name, 'Vega');
  assert.equal(nearestStar(all, 0.001, 0, 1)?.name, 'Sun');
  assert.equal(nearestStar(all, 300, 300, 5), null);
  // Of a close pair the brighter star answers when they are equally near.
  const s = star('Sirius');
  assert.equal(nearestStar([star('Sirius B'), s], s.x, s.y, 1)?.name, 'Sirius');
  assert.ok(starRadius(0.6, 0) > starRadius(4.85, 0) && starRadius(4.85, 0) > starRadius(15, 0));
  assert.ok(starRadius(4.85, 4) > starRadius(4.85, 0));
  assert.deepEqual([heightText(8.25), heightText(-1.33), heightText(0.01)], ['↑8.3', '↓1.3', '0']);
});

function setup() {
  const world = new World();
  const earth = cmd.seedProject(world, 'Stars').result.spaceId;
  const made = cmd.createStarMap(world, 'Local space');
  const spaceId = made.result;
  const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
  const engine = new Engine(world);
  const A = cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union' }).result;
  const B = cmd.createEntity(world, { type_id: 'polity', name: 'Vegan League' }).result;
  const paint = (pts: Array<[number, number]>, value: string | null, t = NEG_INF) =>
    cmd.paintTerritory(world, engine, { spaceId, layerId, ring: planeRing(pts), value, snap: 1e-9, mode: { kind: 'correct', t } });
  const at = (x: number, y: number, year = 3000) => engine.valueAtPoint(spaceId, layerId, planeVec(x, y), Y(year));
  return { world, engine, earth, spaceId, layerId, A, B, paint, at, made };
}

test('a star map is a map space of its own: created, configured and undone like any world', () => {
  const s = setup();
  const sp = s.world.get('map_space', s.spaceId)!;
  assert.deepEqual([sp.kind, sp.unit, sp.radius_m, sp.body_id], ['plane', 'ly', null, null]);
  assert.ok(isStarMap(sp) && !isStarMap(s.world.get('map_space', s.earth)));
  assert.equal(starMapSettings(s.world.get('map_space', s.earth)), null);
  assert.deepEqual(starMapSettings(sp), { ...DEFAULT_STAR_MAP });
  const ch = cmd.setStarMapOptions(s.world, s.spaceId, { heights: true, faintest: 9 });
  assert.deepEqual(starMapSettings(s.world.get('map_space', s.spaceId)), { ...DEFAULT_STAR_MAP, heights: true, faintest: 9 });
  s.world.applyDiffs(invertDiffs(ch.diffs));
  assert.equal(starMapSettings(s.world.get('map_space', s.spaceId))!.heights, false);
  assert.throws(() => cmd.setStarMapOptions(s.world, s.earth, { names: false }), /no longer exists/);
  assert.throws(() => cmd.setWorldBasemap(s.world, s.spaceId, 'natural-earth'), /star map/);
  assert.equal(starMapSettings(s.world.get('map_space', cmd.createStarMap(s.world, 'Invented', { catalogue: 'none' }).result))!.catalogue, 'none');
  // Star passes are offered for star maps only, the land pass for planets only.
  const names = (id: string) => passDefsFor(s.world, id).map((d) => d.name);
  assert.ok(names(s.spaceId).includes('stars') && names(s.spaceId).includes('star-names') && !names(s.spaceId).includes('land'));
  assert.ok(names(s.earth).includes('land') && !names(s.earth).includes('stars'));
  // Undoing the creation removes the map and its parcel map.
  s.world.applyDiffs(invertDiffs(s.made.diffs));
  assert.equal(s.world.get('map_space', s.spaceId), undefined);
  assert.ok(!s.world.arrangements.has(s.spaceId));
});

test('interstellar territory: claimed stars, straight borders, history and area', () => {
  const s = setup();
  const vega = star('Vega'), sirius = star('Sirius');
  s.paint(box(0, 0, 10), s.A); // the Union holds 10 light-years around the Sun
  s.paint(box(vega.x, vega.y, 4), s.B);
  assert.deepEqual(s.world.arrangement(s.spaceId).validate(), []);
  assert.equal(s.at(0, 0), s.A);
  assert.equal(s.at(sirius.x, sirius.y), s.A, 'Sirius is inside the Union');
  assert.equal(s.at(vega.x, vega.y), s.B);
  assert.equal(s.at(30, -30), null);
  // The borders are where they were drawn, to well under a millionth of a light-year... of error budget: check a thousandth.
  assert.equal(s.at(9.999, 0), s.A);
  assert.equal(s.at(10.001, 0), null);
  assert.equal(s.at(9.999, 9.999), s.A);
  assert.equal(s.at(-10.001, 5), null);
  // In 2400 the Union expands to 20 light-years; before that the old border holds.
  const ev = cmd.createEvent(s.world, { name: 'Expansion', start: Y(2400) }).result as string;
  cmd.paintTerritory(s.world, s.engine, { spaceId: s.spaceId, layerId: s.layerId, ring: planeRing(box(0, 0, 20)), value: s.A, snap: 1e-9, mode: { kind: 'new', eventId: ev, at: null } });
  assert.equal(s.at(15, 0, 2399), null);
  assert.equal(s.at(15, 0, 2401), s.A);
  assert.deepEqual(s.world.arrangement(s.spaceId).validate(), []);
  // Area on the kernel's sphere matches the plane: the first claim was 20 x 20 light-years.
  const arr = s.world.arrangement(s.spaceId);
  let sr = 0;
  for (const [f, st] of s.engine.partitionState(s.spaceId, s.layerId, Y(2000))) if (st.value === s.A) sr += arr.faceArea(f);
  assert.ok(Math.abs(steradiansToSquareLy(sr) - 400) < 0.5, `${steradiansToSquareLy(sr)} square light-years`);
  // The planet in the same project is untouched.
  assert.equal(s.world.arrangement(s.earth).segments.size, 0);
});

test('the star-map camera: light-years on screen, exact round trips, zooming about the cursor, panning', () => {
  const home = defaultStarCamera();
  const v0 = makeView(home, 1920, 1080);
  assert.ok(Math.abs(lightYearsPerPixel(v0) * 1920 * 0.96 - 200) < 1e-9, 'the frame is 200 light-years wide at zoom 0');
  const c = lonLatToScreen(v0, 0, 0)!;
  assert.ok(Math.hypot(c[0] - 960, c[1] - 540) < 1e-9, 'the Sun is at the centre');
  // The galactic centre (map +y) is up; 10 light-years is the same number of pixels in every direction.
  const up = lonLatToScreen(v0, ...planeToLonLat(0, 10))!, right = lonLatToScreen(v0, ...planeToLonLat(10, 0))!;
  assert.ok(up[1] < 540 && Math.abs(up[0] - 960) < 1e-9 && right[0] > 960);
  assert.ok(Math.abs((540 - up[1]) - (right[0] - 960)) < 1e-9);
  const r = rng(77);
  for (let k = 0; k < 300; k++) {
    const cam: Camera = { ...home, lon: r.float(-3, 3), lat: r.float(-3, 3), zoom: r.float(-1, 12), rotation: r.bool(0.3) ? r.float(-90, 90) : 0 };
    const view = makeView(cam, 1920, 1080);
    const mid = lonLatToScreen(view, cam.lon, cam.lat)!;
    assert.ok(Math.hypot(mid[0] - 960, mid[1] - 540) < 1e-6, 'the camera position is the middle of the frame');
    const x = r.float(0, 1920), y = r.float(0, 1080);
    const ll = screenToLonLat(view, x, y)!;
    const back = lonLatToScreen(view, ll[0], ll[1])!;
    assert.ok(Math.hypot(back[0] - x, back[1] - y) < 1e-3, 'round trip');
    const z = zoomCameraAt(cam, 1920, 1080, x, y, r.float(-2, 2));
    assert.ok(z.zoom >= -1 && z.zoom <= 12);
    const after = lonLatToScreen(makeView(z, 1920, 1080), ll[0], ll[1])!;
    assert.ok(Math.hypot(after[0] - x, after[1] - y) < 0.02, 'the point under the cursor stays put');
    const dx = r.float(-200, 200), dy = r.float(-200, 200);
    const moved = lonLatToScreen(makeView(panCamera(cam, view, dx, dy), 1920, 1080), ll[0], ll[1])!;
    assert.ok(Math.hypot(moved[0] - (x + dx), moved[1] - (y + dy)) < 1e-3, 'dragging moves the map exactly with the pointer');
  }
  // A preview and an 8K export show the same picture.
  const cam: Camera = { ...home, lon: 0.4, lat: -0.2, zoom: 1.5 };
  const a = lonLatToScreen(makeView(cam, 1920, 1080), 0.9, 0.3)!, b = lonLatToScreen(makeView(cam, 7680, 4320), 0.9, 0.3)!;
  assert.ok(Math.hypot(a[0] * 4 - b[0], a[1] * 4 - b[1]) < 1e-6);
  // Far outside the neighbourhood is off the map.
  assert.equal(screenToLonLat(makeView({ ...home, zoom: -1, lon: 17, lat: 0 }, 1920, 1080), 1900, 540), null);
  assert.equal(interpolateCamera(home, cam, 1).projection, 'starPlane');
});

test('a star map survives saving, reopening and undo; the file format says so', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-stars-'));
  try {
    const reg = new ProjectRegistry(dir);
    const info = reg.create('Star Film');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const engine = new Engine(world);
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const spaceId = save(cmd.createStarMap(world, 'Nearby stars'));
    const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
    const A = save(cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union' }));
    save(cmd.paintTerritory(world, engine, { spaceId, layerId, ring: planeRing(box(0, 0, 12.5)), value: A, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } }));
    reg.closeAll();

    const db2 = new ProjectRegistry(dir).get(info.id);
    const snap = db2.snapshot();
    assert.equal(snap.meta!.find((m) => m.key === 'schema_version')!.value, String(SCHEMA_VERSION));
    assert.equal(SCHEMA_VERSION, 3);
    const w2 = World.fromSnapshot(snap);
    const e2 = new Engine(w2);
    assert.ok(isStarMap(w2.get('map_space', spaceId)));
    assert.deepEqual(w2.arrangement(spaceId).validate(), []);
    assert.equal(e2.valueAtPoint(spaceId, layerId, planeVec(12.4999, -12.4999), Y(2000)), A);
    assert.equal(e2.valueAtPoint(spaceId, layerId, planeVec(12.5001, 0), Y(2000)), null);
    // Undo the territory, then the map itself.
    w2.applyDiffs(db2.undo()!.diffs);
    assert.equal(new Engine(w2).valueAtPoint(spaceId, layerId, planeVec(0, 0), Y(2000)), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a lane arcs with depth: flat between stars at the same height, and as long as the real distance', () => {
  assert.deepEqual(laneArc(10, 0), { apex: 0, distance: 10 });
  assert.deepEqual(laneArc(0, 8), { apex: 4, distance: 8 }, 'stars at the same spot on the map: a spike there and back');
  const r = rng(21);
  for (let i = 0; i < 200; i++) {
    const chord = r.float(0.01, 60), dz = r.float(-80, 80);
    const { apex, distance } = laneArc(chord, dz);
    assert.ok(Math.abs(distance - Math.hypot(chord, dz)) < 1e-12);
    // Measure the drawn curve (a quadratic curve whose control point is twice the apex above the chord).
    let len = 0, px = 0, py = 0;
    for (let k = 1; k <= 4000; k++) {
      const t = k / 4000, x = chord * t, y = 4 * apex * t * (1 - t);
      len += Math.hypot(x - px, y - py); px = x; py = y;
    }
    assert.ok(Math.abs(len - distance) < 1e-4 * distance + 1e-6, `the arc is as long as the journey (${len} against ${distance})`);
    assert.ok(apex >= 0 && apex <= distance / 2 + 1e-9);
  }
  // Deeper is taller, for the same distance on the map.
  assert.ok(laneArc(10, 30).apex > laneArc(10, 10).apex && laneArc(10, 10).apex > laneArc(10, 1).apex);
  // The textbook case: two stars that look like neighbours but are far apart in depth.
  const { apex, distance } = laneArc(1, 1000);
  assert.ok(Math.abs(distance - 1000) < 1e-3 && apex > 499 && apex <= 500.01);
});

test('lanes on screen rise towards the top of the frame; real neighbours are found in space, not on the map', () => {
  const sirius = star('Sirius'), vega = star('Vega'), sun = star('Sun');
  assert.ok(Math.abs(starDistance(sun, vega) - vega.distance) < 1e-9);
  const d = starDistance(sirius, vega);
  assert.ok(d > Math.hypot(sirius.x - vega.x, sirius.y - vega.y), 'the real distance is never less than the distance on the map');
  for (const [x1, y1, x2, y2] of [[0, 0, 100, 0], [100, 0, 0, 0], [0, 0, 0, 100], [0, 100, 0, 0], [10, 20, 70, 90], [70, 90, 10, 20]]) {
    const sh = laneShape(sirius, vega, x1, y1, x2, y2, 5, true);
    const flat = laneShape(sirius, vega, x1, y1, x2, y2, 5, false);
    assert.ok(sh.ay < (y1 + y2) / 2 + 1e-9, 'the arc rises up the screen (or to the left for an upright lane)');
    assert.ok(Math.abs(Math.hypot(sh.ax - (x1 + x2) / 2, sh.ay - (y1 + y2) / 2) - laneArc(Math.hypot(sirius.x - vega.x, sirius.y - vega.y), sirius.height - vega.height).apex * 5) < 1e-9);
    assert.deepEqual([flat.cx, flat.cy], [(x1 + x2) / 2, (y1 + y2) / 2], 'with arcs off the lane is straight');
    assert.equal(flat.distance, sh.distance);
  }
  const all = shownStars(catalogue, DEFAULT_STAR_MAP);
  const near = neighboursOf(all, sun, 6);
  assert.deepEqual(near.map((n) => n.star.name), ['Proxima Centauri', 'Toliman', 'Rigil Kentaurus', "Barnard's Star"]);
  for (const n of neighboursOf(all, vega, 12)) assert.ok(n.distance <= 12 && n.onMap <= n.distance + 1e-9 && n.star.id !== vega.id);
  // Stars that look close to Vega on the map but are not: within 3 light-years on the map, over 10 away.
  const impostors = all.filter((s) => s.id !== vega.id && Math.hypot(s.x - vega.x, s.y - vega.y) < 3 && starDistance(s, vega) > 10);
  assert.ok(impostors.length > 0, 'the flat map does hide depth, which is what the arcs are for');
});

test('lanes, featured stars and depth options are stored with the map and undo', () => {
  const s = setup();
  const cfg = () => starMapSettings(s.world.get('map_space', s.spaceId))!;
  assert.deepEqual([cfg().lanes, cfg().featured, cfg().laneArcs, cfg().laneDistances, cfg().stalks, cfg().depthFor], [[], [], true, true, false, 'all']);
  const sirius = star('Sirius').id, vega = star('Vega').id;
  const add = cmd.toggleStarLane(s.world, s.spaceId, vega, sirius, ['Vega', 'Sirius']);
  assert.equal(add.result, true);
  assert.equal(add.label, 'Add a lane between Vega and Sirius');
  assert.deepEqual(cfg().lanes, [[Math.min(sirius, vega), Math.max(sirius, vega)]], 'stored smaller id first');
  cmd.toggleStarLane(s.world, s.spaceId, 0, vega);
  assert.equal(cfg().lanes.length, 2);
  // The same pair the other way round removes it.
  const rem = cmd.toggleStarLane(s.world, s.spaceId, sirius, vega);
  assert.equal(rem.result, false);
  assert.deepEqual(cfg().lanes, [[0, vega]]);
  s.world.applyDiffs(invertDiffs(rem.diffs));
  assert.equal(cfg().lanes.length, 2, 'undo brings the lane back');
  assert.throws(() => cmd.toggleStarLane(s.world, s.spaceId, vega, vega), /two different stars/);
  assert.throws(() => cmd.toggleStarLane(s.world, s.earth, 0, vega), /no longer exists/);
  const f = cmd.toggleFeaturedStar(s.world, s.spaceId, vega, 'Vega');
  assert.deepEqual([f.result, f.label, cfg().featured], [true, 'Feature Vega', [vega]]);
  cmd.setStarMapOptions(s.world, s.spaceId, { stalks: true, depthFor: 'featured', laneArcs: false });
  assert.deepEqual([cfg().stalks, cfg().depthFor, cfg().laneArcs, cfg().lanes.length, cfg().featured.length], [true, 'featured', false, 2, 1], 'other settings are kept');
  assert.ok(showsDepth(cfg(), vega) && !showsDepth(cfg(), sirius));
  assert.ok(showsDepth({ depthFor: 'all', featured: [] }, sirius));
  assert.equal(cmd.toggleFeaturedStar(s.world, s.spaceId, vega).result, false);
  assert.deepEqual(cfg().featured, []);
  // Damaged settings never break the map.
  const sp = s.world.get('map_space', s.spaceId)!;
  const odd = starMapSettings({ kind: 'plane', settings: JSON.stringify({ stars: { lanes: [[1, 1], 'x', [2, 3], [4]], featured: ['a', 7], depthFor: 'nonsense' } }) })!;
  assert.deepEqual([odd.lanes, odd.featured, odd.depthFor], [[[2, 3]], [7], 'all']);
  assert.ok(passDefsFor(s.world, sp.id).some((d) => d.name === 'star-lanes'));
  assert.ok(!passDefsFor(s.world, s.earth).some((d) => d.name === 'star-lanes'));
});
