// Depth on a star map: the tilt view (the map laid back like a table top, each star standing at its
// real height), the map's layer (which stars are shown, and which count for the borders), the depth
// tint, crowded stalks and the side strip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeView, screenToLonLat, lonLatToScreen, standPoint, floorToScreen, screenToFloor, floorReach, zoomCameraAt, panCamera,
  interpolateCamera, tiltOf, defaultStarCamera, defaultCamera, lightYearsPerPixel, MAX_TILT, type Camera,
} from '../src/render-engine/camera.ts';
import { shownStars, inSlab, depthTone, stalkCrowding, starPoint, TILT_BLEND } from '../src/render-engine/stars.ts';
import { starMapSettings, planeToLonLat, DEFAULT_STAR_MAP, DEPTH_FOR, SLAB_MAX_HEIGHT, SLAB_MAX_REACH, SLAB_MIN_REACH } from '../src/world-model/star-map.ts';
import { starScene } from '../src/world-model/stars.ts';
import { borderScene } from '../src/star-borders/scene.ts';
import { FIELDS, FIELD } from '../src/star-look/fields.ts';
import { THEMES } from '../src/star-look/themes.ts';
import { stripLayout, STRIP_HEIGHT } from '../src/ui/star/side-strip.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';
import { rng } from './helpers.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

function setup() {
  const world = new World();
  cmd.seedProject(world, 'Depth');
  const spaceId = cmd.createStarMap(world, 'The Deep').result;
  const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
  const engine = new Engine(world);
  const ids = cmd.addStars(world, spaceId, [
    { x: 0, y: 0, z: 0, name: 'Floor' }, { x: 6, y: 0, z: 3, name: 'Low' }, { x: 12, y: 0, z: 20, name: 'High', rank: 1 },
    { x: -8, y: 4, z: -15, name: 'Under' }, { x: -30, y: -30, z: 40, name: 'Far', rank: 2 }, { x: 20, y: 20, z: -2, name: 'Rival' },
  ]).result;
  const [floor, low, high, under, far, rival] = ids;
  const A = cmd.createEntity(world, { type_id: 'polity', name: 'Table Union' }).result;
  const B = cmd.createEntity(world, { type_id: 'polity', name: 'Deep League' }).result;
  const claim = (starIds: string[], value: string) => cmd.claimStars(world, engine, { spaceId, layerId, starIds, value, mode: { kind: 'correct', t: NEG_INF } });
  const cfg = () => starMapSettings(world.get('map_space', spaceId))!;
  const scene = () => starScene(world, spaceId);
  const borders = () => borderScene(world, engine, spaceId, layerId, Y(3000))!;
  return { world, engine, spaceId, layerId, floor, low, high, under, far, rival, A, B, claim, cfg, scene, borders };
}

test('the tilt view: the map lies back by the cosine of the tilt, stars stand at their real height, and nothing shrinks with distance', () => {
  const home = defaultStarCamera();
  const flat = makeView(home, 1920, 1080);
  assert.deepEqual([flat.tilt, flat.squash, flat.rise], [0, 1, 0]);
  const pxPerLy = 1 / lightYearsPerPixel(flat);
  for (const tilt of [10, 30, 55, 75]) {
    const view = makeView({ ...home, tilt }, 1920, 1080), rad = (tilt * Math.PI) / 180;
    assert.ok(near(view.squash, Math.cos(rad), 1e-12) && near(view.rise, Math.sin(rad) * pxPerLy, 1e-9), `tilt ${tilt}`);
    assert.ok(near(lightYearsPerPixel(view), lightYearsPerPixel(flat), 1e-12), 'the scale of the map does not change');
    // Ten light-years across the map is as wide as ever; ten light-years up the map is foreshortened.
    const c = lonLatToScreen(view, 0, 0)!, right = lonLatToScreen(view, ...planeToLonLat(10, 0))!, up = lonLatToScreen(view, ...planeToLonLat(0, 10))!;
    assert.ok(near(c[0], 960) && near(c[1], 540));
    assert.ok(near(right[0] - 960, 10 * pxPerLy) && near(right[1], 540));
    assert.ok(near(540 - up[1], 10 * pxPerLy * Math.cos(rad)) && near(up[0], 960));
    // A star stands straight over its place on the map, by its height at the map's own scale.
    const foot = standPoint(view, ...planeToLonLat(10, 0), 0)!, top = standPoint(view, ...planeToLonLat(10, 0), 8)!, below = standPoint(view, ...planeToLonLat(10, 0), -8)!;
    assert.deepEqual(foot, right);
    assert.ok(near(top[0], foot[0]) && near(foot[1] - top[1], 8 * pxPerLy * Math.sin(rad)) && near(below[1] - foot[1], foot[1] - top[1]));
    assert.deepEqual(starPoint(view, { lon: planeToLonLat(10, 0)[0], lat: planeToLonLat(10, 0)[1], height: 8 }), top);
    // No perspective: the same height is the same number of pixels at the far edge and the near edge.
    const farTop = standPoint(view, ...planeToLonLat(0, 40), 8)!, farFoot = standPoint(view, ...planeToLonLat(0, 40), 0)!;
    const nearTop = standPoint(view, ...planeToLonLat(0, -40), 8)!, nearFoot = standPoint(view, ...planeToLonLat(0, -40), 0)!;
    assert.ok(near(farFoot[1] - farTop[1], nearFoot[1] - nearTop[1]));
    assert.ok(near(floorReach(view), Math.hypot(1920, 1080) / 2 / Math.cos(rad)));
  }
  // Seen from straight above, height changes nothing on screen.
  assert.deepEqual(standPoint(flat, ...planeToLonLat(10, 0), 25), lonLatToScreen(flat, ...planeToLonLat(10, 0)));
});

test('a tilted, turned map still knows exactly what lies under the pointer; zooming and dragging hold the map still', () => {
  const r = rng(606);
  let checked = 0;
  for (let k = 0; k < 300; k++) {
    const cam: Camera = { ...defaultStarCamera(), lon: r.float(-3, 3), lat: r.float(-3, 3), zoom: r.float(-1, 10), rotation: r.bool(0.6) ? r.float(-180, 180) : 0, tilt: r.float(1, MAX_TILT) };
    const view = makeView(cam, 1920, 1080);
    const mid = lonLatToScreen(view, cam.lon, cam.lat)!;
    assert.ok(Math.hypot(mid[0] - 960, mid[1] - 540) < 1e-6, 'the camera position is the middle of the frame');
    const x = r.float(0, 1920), y = r.float(0, 1080);
    const f = screenToFloor(view, x, y), s = floorToScreen(view, f[0], f[1]);
    assert.ok(Math.hypot(s[0] - x, s[1] - y) < 1e-6, 'screen to the flat picture and back');
    const ll = screenToLonLat(view, x, y);
    if (!ll) continue;
    const back = lonLatToScreen(view, ll[0], ll[1])!;
    assert.ok(Math.hypot(back[0] - x, back[1] - y) < 1e-3, 'round trip');
    const z = zoomCameraAt(cam, 1920, 1080, x, y, r.float(-1, 1));
    assert.equal(z.tilt, cam.tilt);
    const after = lonLatToScreen(makeView(z, 1920, 1080), ll[0], ll[1]);
    if (z.zoom > -1 && after) assert.ok(Math.hypot(after[0] - x, after[1] - y) < 0.05, 'the point under the cursor stays put');
    const dx = r.float(-150, 150), dy = r.float(-150, 150);
    const moved = lonLatToScreen(makeView(panCamera(cam, view, dx, dy), 1920, 1080), ll[0], ll[1]);
    if (moved && cam.zoom > 0) assert.ok(Math.hypot(moved[0] - (x + dx), moved[1] - (y + dy)) < 1e-3, 'dragging moves the map exactly with the pointer');
    checked++;
  }
  assert.ok(checked > 200, `${checked} positions checked`);
});

test('tilt belongs to star maps alone, has limits, and a shot moves through it smoothly', () => {
  const star = defaultStarCamera();
  assert.equal(tiltOf(star), 0);
  assert.deepEqual([tiltOf({ ...star, tilt: 40 }), tiltOf({ ...star, tilt: 500 }), tiltOf({ ...star, tilt: -20 }), tiltOf({ ...star, tilt: NaN })], [40, MAX_TILT, 0, 0]);
  // A planet map never tilts, whatever its camera is handed, and is drawn exactly as before.
  const planet = { ...defaultCamera(), lon: 20, lat: 10, zoom: 3, rotation: 15 };
  assert.equal(tiltOf({ ...planet, tilt: 40 }), 0);
  const a = makeView(planet, 1920, 1080), b = makeView({ ...planet, tilt: 40 }, 1920, 1080);
  assert.deepEqual([b.tilt, b.squash, b.rise], [0, 1, 0]);
  assert.deepEqual(lonLatToScreen(a, 30, 20), lonLatToScreen(b, 30, 20));
  assert.deepEqual(screenToLonLat(a, 700, 300), screenToLonLat(b, 700, 300));
  // Two views of a star map that differ only in tilt are different pictures.
  assert.notEqual(makeView({ ...star, tilt: 30 }, 1920, 1080).key, makeView(star, 1920, 1080).key);
  assert.equal(makeView({ ...star, tilt: 0 }, 1920, 1080).key, makeView(star, 1920, 1080).key);
  // Between a flat view and a tilted one the map lies back steadily; flat to flat stores no tilt at all.
  const tilted: Camera = { ...star, tilt: 60, rotation: 40 };
  assert.deepEqual([0, 0.25, 0.5, 1].map((f) => interpolateCamera(star, tilted, f).tilt), [0, 15, 30, 60]);
  assert.equal(interpolateCamera(tilted, star, 0.5).tilt, 30);
  assert.equal(interpolateCamera(star, tilted, 0.5).rotation, 20);
  assert.ok(!('tilt' in interpolateCamera(star, { ...star, zoom: 2 }, 0.5)));
  assert.ok(TILT_BLEND > 0 && TILT_BLEND < 20);
});

test('the map\'s layer: defaults, limits, damaged values put right, and each change one step to undo', () => {
  const s = setup();
  assert.deepEqual([DEFAULT_STAR_MAP.slab, DEFAULT_STAR_MAP.slabHeight, DEFAULT_STAR_MAP.slabReach, DEFAULT_STAR_MAP.slice], ['off', 0, 10, false], 'every depth aid is off until asked for');
  assert.deepEqual([s.cfg().slab, s.cfg().slice, s.cfg().stalks, s.cfg().heights], ['off', false, false, false]);
  const before = JSON.stringify(s.world.all('map_space'));
  const step = cmd.setStarMapOptions(s.world, s.spaceId, { slab: 'hide', slabHeight: 8, slabReach: 4 });
  assert.deepEqual([s.cfg().slab, s.cfg().slabHeight, s.cfg().slabReach], ['hide', 8, 4]);
  s.world.applyDiffs(invertDiffs(step.diffs));
  assert.equal(JSON.stringify(s.world.all('map_space')), before);
  cmd.setStarMapOptions(s.world, s.spaceId, { slabHeight: 9999, slabReach: 0 });
  assert.deepEqual([s.cfg().slabHeight, s.cfg().slabReach], [SLAB_MAX_HEIGHT, SLAB_MIN_REACH]);
  cmd.setStarMapOptions(s.world, s.spaceId, { slabHeight: -9999, slabReach: 9999, slice: true });
  assert.deepEqual([s.cfg().slabHeight, s.cfg().slabReach, s.cfg().slice], [-SLAB_MAX_HEIGHT, SLAB_MAX_REACH, true]);
  assert.throws(() => cmd.setStarMapOptions(s.world, s.spaceId, { slab: 'sideways' as never }), /layer can be off/);
  assert.throws(() => cmd.setStarMapOptions(s.world, s.spaceId, { slabHeight: NaN }), /must be a number/);
  assert.throws(() => cmd.setStarMapOptions(s.world, s.spaceId, { slabReach: Infinity }), /must be a number/);
  // Junk in a stored file reads as the defaults.
  const junk = starMapSettings({ kind: 'plane', unit: 'ly', settings: JSON.stringify({ stars: { slab: 'x', slabHeight: 'high', slabReach: -3, slice: 'yes', depthFor: 'named' } }) } as never)!;
  assert.deepEqual([junk.slab, junk.slabHeight, junk.slabReach, junk.slice, junk.depthFor], ['off', 0, SLAB_MIN_REACH, false, 'named']);
  assert.deepEqual(DEPTH_FOR.map(([id]) => id), ['all', 'ranked', 'capitals', 'named']);
});

test('the layer shows only the stars in it: left out or dimmed, with the edge of the layer counted in', () => {
  const s = setup();
  assert.ok(inSlab({ slabHeight: 0, slabReach: 3 }, 3) && inSlab({ slabHeight: 0, slabReach: 3 }, -3) && !inSlab({ slabHeight: 0, slabReach: 3 }, 3.01));
  assert.ok(inSlab({ slabHeight: 20, slabReach: 5 }, 16) && !inSlab({ slabHeight: 20, slabReach: 5 }, 0));
  assert.ok(inSlab({}, 1e6), 'with no layer set, everything is in it');
  const names = (o: object) => shownStars(s.scene(), { faintest: null, ...o }).map((x) => x.name).sort();
  assert.deepEqual(names({}), ['Far', 'Floor', 'High', 'Low', 'Rival', 'Under']);
  assert.deepEqual(names({ slab: 'hide', slabHeight: 0, slabReach: 3 }), ['Floor', 'Low', 'Rival']);
  assert.deepEqual(names({ slab: 'hide', slabHeight: 20, slabReach: 5 }), ['High']);
  assert.deepEqual(names({ slab: 'hide', slabHeight: -10, slabReach: 8 }), ['Rival', 'Under']);
  // Dimming keeps every star on the map; so does a layer that is off, whatever its height.
  assert.equal(names({ slab: 'faint', slabHeight: 0, slabReach: 3 }).length, 6);
  assert.equal(names({ slab: 'off', slabHeight: 0, slabReach: 3 }).length, 6);
  // Unlike the brightness limit, the layer leaves out major stars and capitals too: it is about where, not which.
  assert.ok(!names({ slab: 'hide', slabHeight: 0, slabReach: 3 }).includes('Far'));
});

test('a slice for borders: only held stars in the layer claim space; who holds what does not change', () => {
  const s = setup();
  s.claim([s.floor, s.low, s.high, s.under], s.A);
  s.claim([s.rival, s.far], s.B);
  const whole = s.borders();
  const areaA = whole.powerById.get(s.A)!.territory.area, areaB = whole.powerById.get(s.B)!.territory.area;
  assert.equal(whole.result.ownerAt(12, 0), s.A, 'the footprint counts the high star');
  assert.equal(whole.result.ownerAt(-30, -30), s.B);
  // The slice round the map itself: High, Under and Far claim nothing there.
  const step = cmd.setStarMapOptions(s.world, s.spaceId, { slice: true, slabHeight: 0, slabReach: 4 });
  const cut = s.borders();
  assert.notEqual(cut.key, whole.key, 'the shapes are worked out afresh');
  assert.equal(cut.result.ownerAt(0, 0), s.A);
  assert.equal(cut.result.ownerAt(-8, 4), null, 'the star far below the map holds nothing in this slice');
  assert.equal(cut.result.ownerAt(-30, -30), null);
  assert.equal(cut.result.ownerAt(20, 20), s.B);
  assert.ok(cut.powerById.get(s.A)!.territory.area < areaA * 0.8 && cut.powerById.get(s.B)!.territory.area < areaB * 0.8);
  // Every held star is still held, in the count and in the claims (so its ring is still drawn).
  assert.equal(cut.powerById.get(s.A)!.stars, whole.powerById.get(s.A)!.stars);
  assert.deepEqual([...cut.claims.stars.keys()].sort(), [...whole.claims.stars.keys()].sort());
  assert.equal(cut.claims.stars.get(s.under)!.owner, s.A);
  // Moving the slice up finds the high star and loses the ones on the map.
  cmd.setStarMapOptions(s.world, s.spaceId, { slabHeight: 20 });
  const up = s.borders();
  assert.equal(up.result.ownerAt(12, 0), s.A);
  assert.equal(up.result.ownerAt(0, 0), null);
  assert.equal(up.powerById.get(s.B), undefined, 'a power with no star in the slice has no territory there');
  // Showing only the layer's stars does not, by itself, change any border.
  cmd.setStarMapOptions(s.world, s.spaceId, { slice: false, slab: 'hide' });
  assert.equal(s.borders().powerById.get(s.A)!.territory.area, areaA);
  // Undoing the slice gives the old borders back exactly.
  cmd.setStarMapOptions(s.world, s.spaceId, { slab: 'off', slice: true, slabHeight: 0 });
  s.world.applyDiffs(invertDiffs(step.diffs));
  assert.equal(s.cfg().slice, false);
  assert.equal(s.borders().powerById.get(s.A)!.territory.area, areaA);
});

test('depth tint: above is larger and brighter, below is smaller and dimmer, on the map is as ever; off changes nothing', () => {
  assert.deepEqual(depthTone(0, 25, 40), { scale: 1, alpha: 1, glow: 1 });
  assert.deepEqual(depthTone(0.8, 25, 0), { scale: 1, alpha: 1, glow: 1 });
  const up = depthTone(1, 25, 25), down = depthTone(1, 25, -25), half = depthTone(1, 25, 12.5);
  assert.ok(up.scale > 1 && up.alpha === 1 && up.glow > 1);
  assert.ok(down.scale < 1 && down.alpha < 1 && down.alpha > 0.2 && down.glow < 1 && down.glow > 0);
  assert.ok(half.scale > 1 && half.scale < up.scale && half.glow < up.glow);
  // The whole effect is reached at the set distance and goes no further.
  assert.deepEqual(depthTone(1, 25, 500), up);
  assert.deepEqual(depthTone(1, 25, -500), down);
  // A weaker tint is a smaller change in the same direction.
  assert.ok(depthTone(0.3, 25, 25).scale < up.scale && depthTone(0.3, 25, -25).alpha > down.alpha);
  assert.ok(Number.isFinite(depthTone(1, 0, 5).scale), 'a reach of nothing is not a division by nothing');
});

test('a crowd of stalks is drawn fainter, a handful at full strength', () => {
  assert.deepEqual([0, 1, 10, 60].map(stalkCrowding), [1, 1, 1, 1]);
  assert.ok(stalkCrowding(120) < 1 && stalkCrowding(120) > stalkCrowding(400) && stalkCrowding(400) > stalkCrowding(978));
  assert.ok(stalkCrowding(978) >= 0.2 && stalkCrowding(100000) === 0.2);
});

test('the look carries the depth settings, and every shipped theme has all of them', () => {
  const depth = FIELDS.filter((f) => f.cat === 'depth').map((f) => f.key);
  assert.deepEqual(depth, ['depth.stalks', 'depth.stalkColour', 'depth.stalkOpacity', 'depth.stalkWidth', 'depth.feet', 'depth.restStalks', 'depth.tint', 'depth.tintReach', 'depth.tiltAngle', 'depth.floor']);
  for (const theme of THEMES) {
    for (const key of depth) assert.notEqual(theme.values[key], undefined, `${theme.name}: ${key}`);
    assert.equal(theme.values['depth.tint'], 0, `${theme.name}: the tint is off until asked for`);
    assert.equal(theme.values['depth.restStalks'], 0);
    const angle = theme.values['depth.tiltAngle'] as number;
    assert.ok(angle >= FIELD.get('depth.tiltAngle')!.min! && angle <= MAX_TILT);
  }
});

test('the side strip: every star in view straight under its place on the map, at its height, on a round scale', () => {
  const s = setup();
  const stars = s.scene().stars, cfg = s.cfg();
  const view = makeView(defaultStarCamera(), 1000, 600), h = STRIP_HEIGHT - 1;
  const lay = stripLayout(view, 1000, h, stars, cfg);
  assert.equal(lay.dots.length, 6);
  assert.equal(lay.span, 40, 'the scale ends at a round number that holds the highest star');
  const dot = (name: string) => lay.dots.find((d) => d.s.name === name)!;
  for (const d of lay.dots) {
    assert.ok(near(d.x, starPoint(view, d.s)![0]), `${d.s.name} keeps its place across the map`);
    assert.ok(near(d.y, lay.mid - d.s.height * lay.scale) && d.y >= 0 && d.y <= h);
  }
  assert.ok(near(dot('Floor').y, lay.mid) && dot('High').y < dot('Low').y && dot('Low').y < lay.mid && dot('Under').y > lay.mid);
  assert.equal(lay.dots[lay.dots.length - 1].s.name, 'Far', 'capitals are drawn last, on top');
  // A strip of another width (a narrower panel) spreads the same stars over its own width.
  const narrow = stripLayout(view, 500, h, stars, cfg);
  assert.ok(near(narrow.dots.find((d) => d.s.name === 'High')!.x * 2, dot('High').x));
  // Turning the map turns the strip with it; tilting does not move anything sideways.
  const turned = makeView({ ...defaultStarCamera(), rotation: 180 }, 1000, 600);
  assert.ok(near(stripLayout(turned, 1000, h, stars, cfg).dots.find((d) => d.s.name === 'High')!.x, 1000 - dot('High').x));
  const tilted = makeView({ ...defaultStarCamera(), tilt: 50 }, 1000, 600);
  assert.ok(near(stripLayout(tilted, 1000, h, stars, cfg).dots.find((d) => d.s.name === 'High')!.x, dot('High').x));
  // Only what the map shows: zoomed in on the middle, the far stars drop out and the scale tightens.
  const close = stripLayout(makeView({ ...defaultStarCamera(), zoom: 3 }, 1000, 600), 1000, h, stars, cfg);
  assert.deepEqual(close.dots.map((d) => d.s.name).sort(), ['Floor', 'High', 'Low', 'Under']);
  assert.equal(close.span, 20);
  // Hidden stars are not in it; the layer, when on, is always inside the scale.
  cmd.updateStars(s.world, [s.far], { visibility: 2 });
  assert.equal(stripLayout(view, 1000, h, s.scene().stars, cfg).dots.length, 5);
  assert.equal(stripLayout(view, 1000, h, s.scene().stars, { ...cfg, slice: true, slabHeight: 60, slabReach: 30 }).span, 100);
});
