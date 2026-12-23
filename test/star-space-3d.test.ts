// (D6013) "Deep space" in 3D: the sums the graphics card does for every line of sight, and which ground is worked out for a view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeView, deepPoint, move3D, eyeFor, type Camera } from '../src/render-engine/camera.ts';
import { planeToLonLat } from '../src/world-model/star-map.ts';
import { deepPx, rayOf, phi, lightShare, followRay, endScale, starBlend, END_MOST, dustBefore, STAR_DUST_MOST, NEAR_FADE, waveAt, seenOf, levelsWanted, levelDoes, levelHolds, levelServes, skyPlace, SKY_LENS, type DeepCam, type GroundAt, type GroundLevel, type Vec3 } from '../src/star-look/space-3d-math.ts';
import { SPACE_FIELDS } from '../src/star-look/space-fields.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1274, H = 970, EYE = eyeFor(50);
const camera = (o: Partial<Camera> & { x?: number; y?: number } = {}): Camera => { const [lon, lat] = planeToLonLat(o.x ?? 0, o.y ?? 0); const { x: _x, y: _y, ...rest } = o; return { projection: 'starPlane', lon, lat, zoom: 0.5, rotation: 0, tilt: 55, eye: EYE, ...rest }; };
/** The camera as Deep space takes it from the view (star-map-renderer.ts's spaceFrame3D, for a picture as large as the view). */
const camOf = (c: Camera): DeepCam => { const v = makeView(c, W, H), d = v.deep!; return { target: d.target, right: d.right, up: d.up, toward: d.toward, near: d.near, scale: d.scale, cx: v.cx, cy: v.cy }; };
const close = (a: readonly number[], b: readonly number[], e = 1e-6, what = ''): void => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${what} ${a} is not ${b}`));

test('a place in space lies where the map’s own 3D view has it, and the line of sight through a point meets every place shown there', () => {
  const c = camera({ x: 12, y: -7, rotation: 25, height: 6 }), v = makeView(c, W, H), d = camOf(c);
  for (const [x, y, z] of [[0, 0, 0], [30, -12, 9], [-41, 22, -17], [12, -7, 6]] as Vec3[]) {
    const p = deepPx(d, x, y, z)!; close(p, deepPoint(v, x, y, z)!, 1e-6, 'the same place');
    const r = rayOf(d, p[0], p[1]), s = (x - r.o[0]) * r.v[0] + (y - r.o[1]) * r.v[1] + (z - r.o[2]) * r.v[2];
    close([r.o[0] + r.v[0] * s, r.o[1] + r.v[1] * s, r.o[2] + r.v[2] * s], [x, y, z], 1e-6, 'on the line');
    // The camera stands at `cam` on every line.
    close([r.o[0] + r.v[0] * r.cam, r.o[1] + r.v[1] * r.cam, r.o[2] + r.v[2] * r.cam], d.target.map((t, i) => t + d.toward[i] * EYE), 1e-6, 'the camera');
  }
  assert.equal(deepPx(d, ...(d.target.map((t, i) => t + d.toward[i] * EYE * 1.1) as Vec3)), null, 'behind the camera');
});

test('the bell curve and the share of the light a part of the layer gives', () => {
  close([phi(0), phi(1), phi(-1), phi(2)], [0.5, 0.8413447, 0.1586553, 0.9772499], 2e-6);
  assert.ok(phi(-6) < 1e-6 && phi(6) > 1 - 1e-6);
  assert.equal(lightShare(0, 2), 0); assert.ok(Math.abs(lightShare(1, 2) - 1) < 1e-12);
  assert.ok(Math.abs(lightShare(0.3, 0) - 0.3) < 1e-12 && Math.abs(lightShare(0.3, 1.1e-3) - 0.3) < 1e-3, 'thin dust: as much light as dust, with no step where the sum changes');
});

const KAPPA: Vec3 = [0.72, 0.95, 1.35];
const flatGround = (o: Partial<GroundAt> = {}) => (): GroundAt => ({ light: [0.3, 0.2, 0.1], dust: 1.4, glow: [0.02, 0, 0.05], height: 0, sigma: 0.25, ...o });

test('seen from straight above, a line through the layer gives the flat map’s own picture, whatever the waves and however fine the slices', () => {
  const g = flatGround()(), want = g.light.map((l, k) => l + g.glow[k]), through = KAPPA.map((k) => Math.exp(-k * g.dust));
  for (const slices of [3, 7, 11]) for (const height of [0, 3.3, -4.1]) {
    const r = followRay([5, 5, 0], [0, 0, -1], -20, 20, flatGround({ height }), KAPPA, { slices });
    close(r.light, want, 2e-3, `light, ${slices} slices`); close(r.through, through, 2e-3, 'let through');
  }
  // Thick or thin, the layer holds the same dust.
  close(followRay([0, 0, 0], [0, 0, -1], -30, 30, flatGround({ sigma: 2.5 }), KAPPA).light, want, 2e-3);
  close(followRay([0, 0, 9], [0, 0, -1], 0, 5, flatGround(), KAPPA).through, [1, 1, 1], 1e-9, 'a line that ends before the layer');
});

test('seen aslant the dust is thicker, by no more than its own bound; a line’s light never exceeds the thickest dust’s', () => {
  const at = (deg: number) => { const a = (deg * Math.PI) / 180; return followRay([0, 0, 0], [Math.sin(a), 0, -Math.cos(a)], -60, 60, flatGround(), KAPPA); };
  let was = 2; for (const deg of [0, 30, 55, 70, 80, 88]) { const t = at(deg).through[0]; assert.ok(t < was + 1e-4, `${deg}°: ${t} after ${was}`); was = t; }
  assert.ok(Math.abs(at(55).through[0] - Math.exp((-KAPPA[0] * 1.4) / Math.cos((55 * Math.PI) / 180))) < 0.01);
  assert.ok(at(88).through[0] > Math.exp((-KAPPA[0] * 1.4) / 0.15), 'edge-on it does not grow without end');
  const full = 1 / (1 - Math.exp(-((KAPPA[0] + KAPPA[1] + KAPPA[2]) / 3) * 1.4));
  assert.ok(at(88).light[0] <= (0.3 + 0.02) * full + 1e-3 && at(88).light[0] > 0.3);
});

test('a star behind dust: dimmed by all of thin dust, and never put out by thick', () => {
  assert.equal(dustBefore(0), 0); assert.ok(Math.abs(dustBefore(0.05) - 0.05) < 1e-3);
  let was = 0; for (let d = 0.1; d < 30; d *= 1.3) { const v = dustBefore(d); assert.ok(v > was && v < d && v <= STAR_DUST_MOST); was = v; }
  // Behind the thickest cloud some light is left, and the red most: an ember.
  const left = KAPPA.map((k) => Math.exp(-k * dustBefore(50))); assert.ok(left[0] > 0.1 && left[0] < 0.25 && left[0] > left[1] * 1.5 && left[1] > left[2] * 2, String(left));
});

test('the glide: straight above it is the flat map, from thirty degrees on all 3D’s own, and evenly between', () => {
  assert.deepEqual([endScale(0), endScale(8), endScale(30), endScale(120)], [END_MOST, END_MOST, 1, 1]);
  assert.deepEqual([starBlend(0), starBlend(4), starBlend(25), starBlend(90)], [0, 0, 1, 1]);
  for (let t = 0; t < 60; t += 0.5) { assert.ok(endScale(t + 0.5) <= endScale(t) && endScale(t) - endScale(t + 0.5) < 0.15); assert.ok(starBlend(t + 0.5) >= starBlend(t) && starBlend(t + 0.5) - starBlend(t) < 0.05); }
});

test('the layer’s waves: the same on every machine, smooth, and never further from the map’s plane than is reckoned with', () => {
  const now = [[0, 0], [12.5, -30], [-47, 8], [180, 200]].map(([x, y]) => +waveAt(x, y, 50, 7).toFixed(9));
  assert.deepEqual(now, [0.328052495, -0.163289837, -0.331143477, -1.68073338], 'any machine must give these');
  assert.notEqual(waveAt(3, 4, 50, 7), waveAt(3, 4, 50, 8));
  let most = 0, step = 0;
  for (let i = 0; i < 6000; i++) { const x = ((i * 37) % 401) - 200.3, y = ((i * 53) % 397) - 198.1, h = waveAt(x, y, 50, 7 + (i % 5)); most = Math.max(most, Math.abs(h)); step = Math.max(step, Math.abs(waveAt(x + 0.05, y, 50, 7 + (i % 5)) - h)); }
  assert.ok(most > 3 && most < 7.5, `the highest wave ${most}`);
  assert.ok(step < 0.06, `no step in it: ${step} light-years over 0.05`);
});

const still = (): number => 0, waves = (x: number, y: number): number => waveAt(x, y, 50, 7) + 0.25;

test('where the picture meets the dust: under its middle, nearer when flown in, and it slides as the camera does', () => {
  const above = seenOf(camOf(camera({ x: 9, y: 4, tilt: 0.01, zoom: 2 })), W, H, still, 9, 80), corner = Math.hypot(W, H) / 2 / camOf(camera({ zoom: 2 })).scale;
  close([above.x, above.y, above.near], [9, 4, 1], 0.02, 'from straight above: the place circled');
  assert.ok(Math.abs(above.reach / corner - 1) < 0.01, `as far as the picture's corners: ${above.reach}, ${corner}`);
  // Flown forward by half the camera's distance (a drag with the middle button), the dust is about twice as near.
  const start = camera({ tilt: 55 }), v = makeView(start, W, H), half = seenOf(camOf(move3D(start, v, 0, 0, EYE / 2)), W, H, still, 9, 80);
  assert.ok(half.near > 1.8 && half.near < 2.4, `flown half the way: ${half.near} times nearer`);
  assert.ok(half.near > seenOf(camOf(start), W, H, still, 9, 80).near * 1.7);
  // A slow turn, tilt and zoom move it evenly: no leap from one place to another.
  for (const go of [(i: number) => camera({ zoom: 3, tilt: 66, rotation: i }), (i: number) => camera({ zoom: 2, tilt: 30 + i * 0.5 }), (i: number) => camera({ zoom: 0.5 + i * 0.05 })]) {
    let was = seenOf(camOf(go(0)), W, H, waves, 9, 80);
    for (let i = 1; i < 90; i++) { const s = seenOf(camOf(go(i)), W, H, waves, 9, 80); assert.ok(Math.hypot(s.x - was.x, s.y - was.y) < 5 && Math.abs(Math.log(s.near / was.near)) < 0.12, `frame ${i}: ${JSON.stringify([was, s])}`); was = s; }
  }
  // Nothing of the layer in the picture: the place circled, and no ground round it.
  assert.deepEqual(seenOf(camOf(camera({ tilt: 90, height: 60, zoom: 4 })), W, H, still, 9, 80), { x: 0, y: 0, near: 1, reach: 0 });
});

test('the squares of ground: as fine as the picture in its middle, all that is seen, and no more squares than are needed', () => {
  const cover = 82, n = 2000;
  const covers = (ls: GroundLevel[], x: number, y: number, reach: number): void => assert.ok(levelHolds(ls[ls.length - 1], x, y, reach), JSON.stringify([ls, x, y, reach]));
  // From far off: the whole ground, in fewer points.
  const far = levelsWanted({ x: 0, y: 0, ppl: 3, n, cover, reach: 82 }); assert.equal(far.length, 1); assert.ok(far[0].whole && far[0].n < n && far[0].n % 64 === 0);
  for (let ppl = 2; ppl < 4000; ppl *= 1.17) for (const wide of [0.35, 0.6, 1.4, 4]) {
    const reach = Math.min(cover, (wide * 1000) / ppl), x = 11, y = -9, ls = levelsWanted({ x, y, ppl, n, cover, reach });
    assert.ok(ls.length >= 1 && ls.length <= 3); covers(ls, x, y, reach);
    // The finest is as fine as asked (a little coarser where one square then holds everything); each next one is coarser, by no more than 3.4 times.
    if (!ls[0].whole) { assert.ok(ls[0].ppl > ppl * 0.7 && ls[0].ppl <= ppl * 1.0001, `${ls[0].ppl} for ${ppl}`); assert.ok(levelHolds(ls[0], x, y, Math.min(reach, (ls[0].size / 2) * 0.8)), 'round the place looked at'); }
    for (let i = 1; i < ls.length; i++) assert.ok(ls[i].ppl < ls[i - 1].ppl && ls[i].size > ls[i - 1].size);
    if (ls.length === 3) assert.ok(ls[0].ppl / ls[2].ppl > 3.4);
  }
  assert.equal(levelsWanted({ x: 5, y: 5, ppl: 40, n, cover, reach: 20 }).length, 1, 'one square where it holds all that is seen');
});

test('a square of ground in hand is kept while it will do: strictly at rest, freely while the view moves', () => {
  const want = levelsWanted({ x: 10, y: 5, ppl: 40, n: 2000, cover: 82, reach: 20 })[0];
  assert.ok(!want.whole && levelDoes(want, want, false) && levelDoes(want, want, true));
  const slid = { ...want, x: want.x + want.size * 0.15 }, coarse = { ...want, ppl: want.ppl / 1.8, size: want.size * 1.8, x: want.x - want.size * 0.4, y: want.y - want.size * 0.4 };
  assert.ok(levelDoes(slid, want, true) && !levelDoes(slid, want, false));
  assert.ok(levelDoes(coarse, want, true) && !levelDoes(coarse, want, false));
  assert.ok(!levelDoes({ ...want, n: 960 }, want, false), 'made with fewer points while moving: made anew at rest');
  assert.ok(!levelDoes({ ...want, x: want.x + want.size * 0.5 }, want, true));
  const all = levelsWanted({ x: 0, y: 0, ppl: 3, n: 2000, cover: 82, reach: 82 })[0];
  assert.ok(levelDoes(all, all, false) && !levelDoes(all, want, true) && !levelDoes(want, all, true));
  // For a frame or two, until its own turn comes, a coarse one stands in: it must hold all that is seen.
  assert.ok(levelServes({ ...coarse, ppl: want.ppl / 3 }, want, 10, 5, 20) && !levelServes({ ...coarse, ppl: want.ppl / 9 }, want, 10, 5, 20));
  assert.ok(!levelServes({ ...want, x: want.x + want.size * 0.4 }, want, 10, 5, 20));
});

test('the far sky lies all round: straight down it is the flat map’s own, and it turns with the camera', () => {
  const down = camOf(camera({ tilt: 0 })), p = skyPlace(down, down.cx + 100, down.cy - 40, 1);
  assert.equal(p.share, 1); close(p.below, [100, -40], 0.5, 'the flat map’s sheet, point for point');
  // A place of the sky is where the camera looks at it, however the camera circles the map: its angle from straight down follows the tilt.
  for (const tilt of [20, 55, 90, 140]) assert.ok(Math.abs(skyPlace(camOf(camera({ tilt })), W / 2, H / 2, 1).angle - (tilt * Math.PI) / 180) < 1e-6);
  assert.equal(skyPlace(camOf(camera({ tilt: 140 })), W / 2, H / 2, 1).share, 0, 'the other half of the sky');
  // Its lens does not zoom.
  const a = skyPlace(camOf(camera({ zoom: 0 })), 200, 300, 1), b = skyPlace(camOf(camera({ zoom: 5 })), 200, 300, 1); close(a.below, b.below, 1e-9);
  assert.ok(SKY_LENS > 0 && NEAR_FADE[0] < NEAR_FADE[1] && NEAR_FADE[1] < 1);
});

test('the settings of 3D: plain labels and hints, most of them behind “More”; no lot from the machine and no date in the drawing', () => {
  const own = SPACE_FIELDS.filter((f) => f.key.startsWith('deep3d.'));
  assert.equal(own.length, 9);
  assert.ok(own.every((f) => f.group === 'In 3D' && f.label && (f.hint ?? '').length > 10), JSON.stringify(own.map((f) => [f.key, f.group])));
  assert.equal(own.filter((f) => !f.more).length, 2);
  for (const file of ['src/render-engine/star-space-3d.ts', 'src/render-engine/star-space-3d-shaders.ts', 'src/star-look/space-3d-math.ts']) {
    const code = readFileSync(join(root, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/Math\.random|Date\.now|new Date/.test(code), file);
    assert.ok(!/\bfract\s*\(/.test(code), `${file}: lots are hashes of whole numbers`);
  }
});
