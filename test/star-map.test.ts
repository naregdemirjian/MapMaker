// Star maps: the plane-on-a-sphere mapping, the stars as the project's own rows (the real-star
// template, stars made by hand, groups, lanes), the star map commands with territory and undo, the
// star-map camera, and star maps through saving and reopening.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoGnomonic } from 'd3-geo';
import { planeToLonLat, lonLatToPlane, galacticToMap, isStarMap, starMapSettings, steradiansToSquareLy, laneArc, laneKey, DEFAULT_STAR_MAP, LY_PER_UNIT } from '../src/world-model/star-map.ts';
import { starScene, seedsFromCatalogue, nearestStar, starDistance, neighboursOf, distanceFromCentreText, type StarFile } from '../src/world-model/stars.ts';
import { shownStars, showsDepth, starRadius, heightText, laneShape } from '../src/render-engine/stars.ts';
import { makeView, screenToLonLat, lonLatToScreen, zoomCameraAt, panCamera, defaultStarCamera, fitStarCamera, lightYearsPerPixel, interpolateCamera, type Camera } from '../src/render-engine/camera.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs, SCHEMA_VERSION } from '../src/world-model/schema.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import * as cmd from '../src/domain/commands.ts';
import { passDefsFor, showsRealStars } from '../src/presentation/export-driver.ts';
import { defaultShot } from '../src/presentation/sequence.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import { lonLatToVec, slerp, type Vec3 } from '../src/geo-kernel/vec.ts';
import { rng } from './helpers.ts';
import { routeScene, routeLinks } from '../src/world-model/routes.ts';

/** The pairs of stars a map's routes join, each pair in order. */
const linksOf = (world: World, spaceId: string) => routeLinks(routeScene(world, spaceId).routes).map(([a, b]) => laneKey(a, b));

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = JSON.parse(readFileSync(join(root, 'data', 'stars', 'hyg-50ly.json'), 'utf8')) as StarFile;
const realSeeds = seedsFromCatalogue(file);
const Y = (y: number) => gregorian.fromCivil({ year: y });
const planeVec = (x: number, y: number): Vec3 => lonLatToVec(...planeToLonLat(x, y));
/** A closed outline on the plane (light-years), anticlockwise = interior on the left. */
const planeRing = (pts: Array<[number, number]>): Vec3[] => pts.map(([x, y]) => planeVec(x, y));
const box = (x: number, y: number, h: number): Array<[number, number]> => [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]];

/** A project with the Earth and one star map: of the real stars unless told otherwise. */
function setup(real = true) {
  const world = new World();
  const earth = cmd.seedProject(world, 'Stars').result.spaceId;
  const made = cmd.createStarMap(world, 'Local space', real ? { stars: realSeeds } : {});
  const spaceId = made.result;
  const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
  const engine = new Engine(world);
  const A = cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union' }).result;
  const B = cmd.createEntity(world, { type_id: 'polity', name: 'Vegan League' }).result;
  const paint = (pts: Array<[number, number]>, value: string | null, t = NEG_INF) =>
    cmd.paintTerritory(world, engine, { spaceId, layerId, ring: planeRing(pts), value, snap: 1e-9, mode: { kind: 'correct', t } });
  const at = (x: number, y: number, year = 3000) => engine.valueAtPoint(spaceId, layerId, planeVec(x, y), Y(year));
  const scene = () => starScene(world, spaceId);
  const star = (name: string) => { const s = scene().stars.find((x) => x.name === name); assert.ok(s, `${name} is on the map`); return s; };
  const cfg = () => starMapSettings(world.get('map_space', spaceId))!;
  return { world, engine, earth, spaceId, layerId, A, B, paint, at, made, scene, star, cfg };
}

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

test('a map started from the real stars holds them exactly as catalogued: the Sun at the centre, known stars at their known distances and directions', () => {
  const s = setup();
  const scene = s.scene();
  assert.equal(file.radiusLy, 50);
  assert.equal(scene.stars.length, 978);
  assert.equal(s.cfg().radiusLy, 50);
  assert.ok(scene.hasReal && showsRealStars(s.world, s.spaceId) && !showsRealStars(s.world, s.earth));
  const sun = s.star('Sun');
  assert.deepEqual([sun.x, sun.y, sun.height, sun.cls, sun.rank, sun.source], [0, 0, 0, 'G', 1, 'hyg:0']);
  assert.equal(scene.centre, sun, 'the star at the centre of the map is found');
  assert.equal(scene.stars[0], sun, 'stars are listed nearest the centre first');
  const systems = new Set(scene.stars.map((x) => x.system));
  for (const x of scene.stars) {
    assert.ok(x.distance <= 50.0001 && Number.isFinite(x.x + x.y + x.height + x.absMag), `${x.name} lies within the catalogue's radius`);
    assert.ok(x.name.length > 0 && x.name === x.original && x.locked && x.visibility === 0 && systems.has(x.system));
    assert.ok(Math.abs(Math.hypot(x.x, x.y, x.height) - x.distance) < 1e-9);
    assert.match(x.source, /^hyg:\d+$/);
  }
  assert.equal(new Set(scene.stars.map((x) => x.id)).size, 978, 'ids are unique');
  // The stored rows are the catalogue's own numbers, to the last digit.
  const byHyg = new Map(s.world.all('star').map((r) => [r.source, r]));
  for (const [id, name, gx, gy, gz, cls, spectrum, absMag] of file.stars) {
    const r = byHyg.get(`hyg:${id}`)!;
    assert.deepEqual([r.name, r.x, r.y, r.z, r.cls, r.spectrum, r.abs_mag], [name, gy === 0 ? 0 : -gy, gx, gz, cls, spectrum, absMag]);
  }
  // Published distances in light-years (the catalogue's own parallaxes differ slightly).
  for (const [name, ly, cls] of [['Proxima Centauri', 4.24, 'M'], ['Rigil Kentaurus', 4.37, 'G'], ["Barnard's Star", 5.96, 'M'], ['Sirius', 8.6, 'A'], ['Procyon', 11.46, 'F'], ['Vega', 25.04, 'A'], ['Altair', 16.73, 'A'], ['Fomalhaut', 25.13, 'A']] as const) {
    const x = s.star(name);
    assert.ok(Math.abs(x.distance - ly) < 0.3, `${name}: ${x.distance.toFixed(2)} light-years (published ${ly})`);
    assert.equal(x.cls, cls);
  }
  // Alpha Centauri lies at galactic longitude 315.7°, almost in the plane: with the galactic centre
  // up and longitude running anticlockwise, that is up and to the right.
  const ac = s.star('Rigil Kentaurus');
  const lonG = (Math.atan2(-ac.x, ac.y) * 180 / Math.PI + 360) % 360;
  assert.ok(Math.abs(lonG - 315.73) < 0.05, `galactic longitude ${lonG}`);
  assert.ok(ac.x > 0 && ac.y > 0 && Math.abs(ac.height) < 0.1);
  assert.deepEqual(galacticToMap(1, 0, 0), [0, 1, 0], 'the galactic centre is up');
  // Vega is well above the plane, Sirius below it.
  assert.ok(s.star('Vega').height > 7 && s.star('Sirius').height < -1);
  // Companions belong to their primary's system and are named after it.
  assert.equal(s.star('Sirius B').system, s.star('Sirius').system);
  assert.equal(s.star('Sirius B').cls, 'W');
  assert.equal(s.star('61 Cyg B').system, s.star('61 Cyg A').system);
  // Stars known only by a catalogue number are marked, so their names are written small and late.
  assert.ok(scene.stars.some((x) => x.numbered) && !s.star('Vega').numbered && !sun.numbered);
  assert.equal(distanceFromCentreText(scene, s.star('Vega')), `${s.star('Vega').distance.toFixed(1)} ly from the Sun in space`);
  assert.equal(distanceFromCentreText(scene, sun), 'at the centre of the map');
});

test('which stars are shown, the nearest star to a place, and how stars are written', () => {
  const s = setup();
  const all = shownStars(s.scene(), { faintest: null });
  assert.equal(all.length, 978);
  const bright = shownStars(s.scene(), { faintest: 6 });
  assert.ok(bright.length > 50 && bright.length < 200 && bright.every((x) => x.absMag <= 6 || x.rank > 0));
  assert.ok(bright.includes(s.star('Sun')) && !bright.includes(s.star('Proxima Centauri')));
  // A major star or a capital is never filtered out for being faint; a hidden star always is.
  const proxima = s.star('Proxima Centauri').id, vegaId = s.star('Vega').id;
  cmd.updateStars(s.world, [proxima], { rank: 2 });
  cmd.updateStars(s.world, [vegaId], { visibility: 2 });
  const now = shownStars(s.scene(), { faintest: 6 });
  assert.ok(now.some((x) => x.id === proxima) && !now.some((x) => x.id === vegaId));
  assert.ok(shownStars(s.scene(), { faintest: 6 }, true).some((x) => x.id === vegaId), 'the editing view can ask for hidden stars too');
  assert.equal(shownStars(s.scene(), { faintest: null }).length, 977);
  cmd.updateStars(s.world, [vegaId], { visibility: 0 });
  const v = s.star('Vega');
  const shown = shownStars(s.scene(), { faintest: null });
  assert.equal(nearestStar(shown, v.x + 0.01, v.y - 0.01, 1)?.name, 'Vega');
  assert.equal(nearestStar(shown, 0.001, 0, 1)?.name, 'Sun');
  assert.equal(nearestStar(shown, 300, 300, 5), null);
  // Of a close pair the brighter star answers when they are equally near.
  const sirius = s.star('Sirius');
  assert.equal(nearestStar([s.star('Sirius B'), sirius], sirius.x, sirius.y, 1)?.name, 'Sirius');
  assert.ok(starRadius(0.6, 0) > starRadius(4.85, 0) && starRadius(4.85, 0) > starRadius(15, 0));
  assert.ok(starRadius(4.85, 4) > starRadius(4.85, 0));
  assert.ok(starRadius(15, 0, 2) > starRadius(15, 0, 1) && starRadius(15, 0, 1) > starRadius(15, 0, 0), 'capitals and major stars are drawn larger');
  assert.deepEqual([heightText(8.25), heightText(-1.33), heightText(0.01)], ['↑8.3', '↓1.3', '0']);
});

test('a star map is a map space of its own: empty unless given stars, configured and undone like any world', () => {
  const s = setup(false);
  const sp = s.world.get('map_space', s.spaceId)!;
  assert.deepEqual([sp.kind, sp.unit, sp.radius_m, sp.body_id], ['plane', 'ly', null, null]);
  assert.ok(isStarMap(sp) && !isStarMap(s.world.get('map_space', s.earth)));
  assert.equal(starMapSettings(s.world.get('map_space', s.earth)), null);
  assert.deepEqual(s.cfg(), { ...DEFAULT_STAR_MAP });
  assert.equal(s.scene().stars.length, 0, 'a new star map is empty: its stars are whatever the project puts there');
  assert.ok(!s.scene().hasReal && s.scene().centre === null);
  const ch = cmd.setStarMapOptions(s.world, s.spaceId, { heights: true, faintest: 9, grid: false });
  assert.deepEqual(s.cfg(), { ...DEFAULT_STAR_MAP, heights: true, faintest: 9, grid: false });
  s.world.applyDiffs(invertDiffs(ch.diffs));
  assert.equal(s.cfg().heights, false);
  assert.throws(() => cmd.setStarMapOptions(s.world, s.earth, { names: false }), /no longer exists/);
  assert.throws(() => cmd.setWorldBasemap(s.world, s.spaceId, 'natural-earth'), /star map/);
  // The map's size: 5 to 200 light-years, never smaller than its furthest star.
  cmd.setStarMapOptions(s.world, s.spaceId, { radiusLy: 1000 });
  assert.equal(s.cfg().radiusLy, 200);
  cmd.addStars(s.world, s.spaceId, [{ x: 120, y: 0, name: 'Far' }]);
  assert.throws(() => cmd.setStarMapOptions(s.world, s.spaceId, { radiusLy: 100 }), /further out/);
  cmd.setStarMapOptions(s.world, s.spaceId, { radiusLy: 121 });
  assert.equal(s.cfg().radiusLy, 121);
  assert.equal(starMapSettings(s.world.get('map_space', cmd.createStarMap(s.world, 'Wide', { radiusLy: 2 }).result))!.radiusLy, 5);
  // A map grows to hold the stars it is started with.
  assert.equal(starMapSettings(s.world.get('map_space', cmd.createStarMap(s.world, 'Grown', { radiusLy: 10, stars: [{ x: 0, y: 30.2 }] }).result))!.radiusLy, 31);
  assert.throws(() => cmd.createStarMap(s.world, 'Too far', { stars: [{ x: 500, y: 0 }] }), /200 at most/);
  // Star passes are offered for star maps only, the land pass for planets only.
  // (D482: the passes are asked of a shot of the map.)
  const names = (id: string) => passDefsFor(s.world, defaultShot(id, defaultStarCamera(50), gregorian.fromCivil({ year: 2000 }), gregorian.fromCivil({ year: 2001 }))).map((d) => d.name);
  assert.ok(names(s.spaceId).includes('stars') && names(s.spaceId).includes('star-names') && names(s.spaceId).includes('routes') && !names(s.spaceId).includes('land'));
  for (const pass of ['regions', 'routes', 'places', 'legend']) assert.ok(names(s.spaceId).includes(pass) && !names(s.earth).includes(pass), `${pass} is a pass of star maps only`);
  assert.ok(names(s.earth).includes('land') && !names(s.earth).includes('stars'));
  // Undoing the creation removes the map, its stars and its parcel map.
  const real = setup();
  real.world.applyDiffs(invertDiffs(real.made.diffs));
  assert.equal(real.world.get('map_space', real.spaceId), undefined);
  assert.equal(real.world.all('star').length, 0);
  assert.ok(!real.world.arrangements.has(real.spaceId));
});

test('interstellar territory: claimed stars, straight borders, history and area', () => {
  const s = setup();
  const vega = s.star('Vega'), sirius = s.star('Sirius');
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
  assert.equal(home.zoom, 0);
  const v0 = makeView(home, 1920, 1080);
  assert.ok(Math.abs(lightYearsPerPixel(v0) * 1920 * 0.96 - 200) < 1e-9, 'the frame is 200 light-years wide at zoom 0');
  const c = lonLatToScreen(v0, 0, 0)!;
  assert.ok(Math.hypot(c[0] - 960, c[1] - 540) < 1e-9, 'the centre of the map is at the centre');
  // The galactic centre (map +y) is up; 10 light-years is the same number of pixels in every direction.
  const up = lonLatToScreen(v0, ...planeToLonLat(0, 10))!, right = lonLatToScreen(v0, ...planeToLonLat(10, 0))!;
  assert.ok(up[1] < 540 && Math.abs(up[0] - 960) < 1e-9 && right[0] > 960);
  assert.ok(Math.abs((540 - up[1]) - (right[0] - 960)) < 1e-9);
  // The home view fits the whole map, whatever its size.
  for (const radius of [5, 20, 50, 100, 200]) {
    const view = makeView(defaultStarCamera(radius), 1920, 1080);
    const top = lonLatToScreen(view, ...planeToLonLat(0, radius))!, side = lonLatToScreen(view, ...planeToLonLat(radius, 0))!;
    assert.ok(top[1] > 0 && top[1] < 200 && side[0] < 1920, `a map of ${radius} light-years fits the frame (top edge at ${top[1].toFixed(0)} px)`);
  }
  // In a panel of any shape, "the whole map" fills nine tenths of the shorter side.
  for (const [w, h] of [[958, 683], [1920, 1080], [600, 900], [400, 400]]) {
    for (const radius of [5, 50, 200]) {
      const view = makeView(fitStarCamera(radius, w, h), w, h);
      const top = lonLatToScreen(view, ...planeToLonLat(0, radius))!, side = lonLatToScreen(view, ...planeToLonLat(radius, 0))!;
      const across = 2 * Math.max(h / 2 - top[1], side[0] - w / 2);
      assert.ok(Math.abs(across - 0.9 * Math.min(w, h)) < 1e-6, `a map of ${radius} light-years fills a ${w}×${h} panel (${across.toFixed(1)} px across)`);
    }
  }
  assert.deepEqual(fitStarCamera(50, 0, 0), defaultStarCamera(50), 'with no panel measured yet, the usual view');
  const r = rng(77);
  for (let k = 0; k < 300; k++) {
    const cam: Camera = { ...home, lon: r.float(-3, 3), lat: r.float(-3, 3), zoom: r.float(-2.5, 12), rotation: r.bool(0.3) ? r.float(-90, 90) : 0 };
    const view = makeView(cam, 1920, 1080);
    const mid = lonLatToScreen(view, cam.lon, cam.lat)!;
    assert.ok(Math.hypot(mid[0] - 960, mid[1] - 540) < 1e-6, 'the camera position is the middle of the frame');
    const x = r.float(0, 1920), y = r.float(0, 1080);
    const ll = screenToLonLat(view, x, y);
    if (!ll) { assert.ok(cam.zoom < -1, 'only a far zoomed-out view reaches past the edge of the plane'); continue; }
    const back = lonLatToScreen(view, ll[0], ll[1])!;
    assert.ok(Math.hypot(back[0] - x, back[1] - y) < 1e-3, 'round trip');
    const z = zoomCameraAt(cam, 1920, 1080, x, y, r.float(-2, 2));
    assert.ok(z.zoom >= -2.5 && z.zoom <= 12);
    const after = lonLatToScreen(makeView(z, 1920, 1080), ll[0], ll[1]);
    if (z.zoom >= -1) assert.ok(after && Math.hypot(after[0] - x, after[1] - y) < 0.02, 'the point under the cursor stays put');
    const dx = r.float(-200, 200), dy = r.float(-200, 200);
    const moved = lonLatToScreen(makeView(panCamera(cam, view, dx, dy), 1920, 1080), ll[0], ll[1]);
    if (cam.zoom >= -1) assert.ok(moved && Math.hypot(moved[0] - (x + dx), moved[1] - (y + dy)) < 1e-3, 'dragging moves the map exactly with the pointer');
  }
  // A preview and an 8K export show the same picture.
  const cam: Camera = { ...home, lon: 0.4, lat: -0.2, zoom: 1.5 };
  const a = lonLatToScreen(makeView(cam, 1920, 1080), 0.9, 0.3)!, b = lonLatToScreen(makeView(cam, 7680, 4320), 0.9, 0.3)!;
  assert.ok(Math.hypot(a[0] * 4 - b[0], a[1] * 4 - b[1]) < 1e-6);
  // Far outside the neighbourhood is off the map.
  assert.equal(screenToLonLat(makeView({ ...home, zoom: -1, lon: 17, lat: 0 }, 1920, 1080), 1900, 540), null);
  assert.equal(interpolateCamera(home, cam, 1).projection, 'starPlane');
});

test('a star map survives saving, reopening and undo, stars and all; the file format says so', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-stars-'));
  // Every registry is closed before the folder is removed: Windows will not delete a file that is still open.
  const regs: ProjectRegistry[] = [];
  const registry = () => { const r = new ProjectRegistry(dir); regs.push(r); return r; };
  try {
    const reg = registry();
    const info = reg.create('Star Film');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const engine = new Engine(world);
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const spaceId = save(cmd.createStarMap(world, 'Nearby stars', { stars: realSeeds }));
    const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
    const A = save(cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union' }));
    save(cmd.paintTerritory(world, engine, { spaceId, layerId, ring: planeRing(box(0, 0, 12.5)), value: A, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } }));
    const vega = starScene(world, spaceId).stars.find((x) => x.name === 'Vega')!;
    const [own] = save(cmd.addStars(world, spaceId, [{ x: 3.5, y: -7.25, z: 1.5, name: 'Haven', cls: 'K' }]));
    save(cmd.updateStars(world, [vega.id], { name: 'Throne', rank: 2, notes: 'Seat of the League.' }));
    const group = save(cmd.createStarGroup(world, spaceId, 'Core worlds', { starIds: [vega.id, own], color: '#33aa77' }));
    save(cmd.toggleStarLane(world, spaceId, vega.id, own));
    reg.closeAll();

    const db2 = registry().get(info.id);
    const snap = db2.snapshot();
    assert.equal(snap.meta!.find((m) => m.key === 'schema_version')!.value, String(SCHEMA_VERSION));
    assert.equal(SCHEMA_VERSION, 16); // the star maps' format 6, in the joined numbering (D482)
    const w2 = World.fromSnapshot(snap);
    const e2 = new Engine(w2);
    assert.ok(isStarMap(w2.get('map_space', spaceId)));
    assert.deepEqual(w2.arrangement(spaceId).validate(), []);
    assert.equal(e2.valueAtPoint(spaceId, layerId, planeVec(12.4999, -12.4999), Y(2000)), A);
    assert.equal(e2.valueAtPoint(spaceId, layerId, planeVec(12.5001, 0), Y(2000)), null);
    const scene = starScene(w2, spaceId);
    assert.equal(scene.stars.length, 979);
    const throne = scene.byId.get(vega.id)!, haven = scene.byId.get(own)!;
    assert.deepEqual([throne.name, throne.original, throne.rank, throne.notes, throne.x, throne.y, throne.height], ['Throne', 'Vega', 2, 'Seat of the League.', vega.x, vega.y, vega.height]);
    assert.deepEqual([haven.name, haven.x, haven.y, haven.height, haven.cls, haven.source, haven.locked], ['Haven', 3.5, -7.25, 1.5, 'K', 'own', false]);
    assert.deepEqual([...scene.groupById.get(group)!.members].sort(), [vega.id, own].sort());
    assert.deepEqual(linksOf(w2, spaceId), [laneKey(vega.id, own)]);
    // Undo walks back through the lane, the group, the rename, the new star and the territory.
    for (let i = 0; i < 4; i++) w2.applyDiffs(db2.undo()!.diffs);
    const back = starScene(w2, spaceId);
    assert.deepEqual([back.stars.length, back.groups.length, back.byId.get(vega.id)!.name, linksOf(w2, spaceId).length], [978, 0, 'Vega', 0]);
    w2.applyDiffs(db2.undo()!.diffs);
    assert.equal(new Engine(w2).valueAtPoint(spaceId, layerId, planeVec(0, 0), Y(2000)), null);
  } finally {
    for (const r of regs) r.closeAll();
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
  const s = setup();
  const sirius = s.star('Sirius'), vega = s.star('Vega'), sun = s.star('Sun');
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
  const all = s.scene().stars;
  const near = neighboursOf(all, sun, 6);
  assert.deepEqual(near.map((n) => n.star.name), ['Proxima Centauri', 'Toliman', 'Rigil Kentaurus', "Barnard's Star"]);
  for (const n of neighboursOf(all, vega, 12)) assert.ok(n.distance <= 12 && n.onMap <= n.distance + 1e-9 && n.star.id !== vega.id);
  // Stars that look close to Vega on the map but are not: within 3 light-years on the map, over 10 away.
  const impostors = all.filter((x) => x.id !== vega.id && Math.hypot(x.x - vega.x, x.y - vega.y) < 3 && starDistance(x, vega) > 10);
  assert.ok(impostors.length > 0, 'the flat map does hide depth, which is what the arcs are for');
});

test('a lane is a route of two stops: toggled from either end, undone, and the depth options stored with the map', () => {
  const s = setup();
  assert.deepEqual([linksOf(s.world, s.spaceId), s.cfg().stalks, s.cfg().depthFor], [[], false, 'all']);
  const sirius = s.star('Sirius').id, vega = s.star('Vega').id, sun = s.star('Sun').id;
  const add = cmd.toggleStarLane(s.world, s.spaceId, vega, sirius);
  assert.equal(add.result, true);
  assert.equal(add.label, 'Add a lane between Vega and Sirius');
  const route = routeScene(s.world, s.spaceId).routes[0];
  assert.deepEqual([route.type, route.path, route.stops], ['lane', 'hops', [{ star: vega }, { star: sirius }]]);
  cmd.toggleStarLane(s.world, s.spaceId, sun, vega);
  assert.equal(linksOf(s.world, s.spaceId).length, 2);
  // The same pair the other way round removes it.
  const rem = cmd.toggleStarLane(s.world, s.spaceId, sirius, vega);
  assert.equal(rem.result, false);
  assert.equal(rem.label, 'Remove the lane between Sirius and Vega');
  assert.deepEqual(linksOf(s.world, s.spaceId), [laneKey(sun, vega)]);
  s.world.applyDiffs(invertDiffs(rem.diffs));
  assert.equal(linksOf(s.world, s.spaceId).length, 2, 'undo brings the lane back');
  assert.throws(() => cmd.toggleStarLane(s.world, s.spaceId, vega, vega), /two different stars/);
  assert.throws(() => cmd.toggleStarLane(s.world, s.earth, sun, vega), /no longer exists/);
  assert.throws(() => cmd.toggleStarLane(s.world, s.spaceId, sun, 'star_nowhere'), /no longer exists/);
  const gone = cmd.deleteRoutes(s.world, routeScene(s.world, s.spaceId).routes.map((r) => r.id));
  assert.equal(gone.label, 'Delete 2 routes');
  assert.deepEqual(linksOf(s.world, s.spaceId), []);
  assert.throws(() => cmd.deleteRoutes(s.world, [route.id]), /no longer exists/);
  cmd.setStarMapOptions(s.world, s.spaceId, { stalks: true, title: 'The Marches' });
  assert.deepEqual([s.cfg().stalks, s.cfg().title, s.cfg().names], [true, 'The Marches', true], 'other settings are kept');
  // Damaged settings never break the map.
  const odd = starMapSettings({ kind: 'plane', unit: 'ly', settings: JSON.stringify({ stars: { routeTypes: [{ id: 'a' }, 'x', { id: 'b', name: 'Run' }, null], depthFor: 7, radiusLy: 'wide', faintest: 'dim', title: 3 } }) })!;
  assert.deepEqual([odd.routeTypes, odd.depthFor, odd.radiusLy, odd.faintest, odd.title], [[{ id: 'b', name: 'Run' }], 'all', 50, null, '']);
});
