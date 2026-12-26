// The globe far out (D448): how much of each Space map shows with distance, the camera beyond the Moon, the path out to
// the galaxy, and the maps drawn over the globe where things truly are in its camera's sky.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { farWeights, ownSky, LY_KM, AU_KM, OUT_KM, FAR_KM, REACH_KM, GALACTIC, type FarCamera, type Vec3 } from '../src/globe3d/far.ts';
import { startPath, outView, outDone, amongStars, pathView, axesAt, OUT_DECADE } from '../src/globe3d/paths.ts';
import { EARTH, worldOf, toWorld } from '../src/globe3d/worlds.ts';
import { moment, normalize, dot, cross, len, sub, scale, R_EARTH } from '../src/globe3d/astro.ts';
import * as C from '../src/globe3d/camera.ts';
import { solarLayer, galacticView, roundTheSun } from '../src/ui/globe-space.ts';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const RAD = Math.PI / 180;
const T0 = Date.parse('2026-12-10T12:00:00Z');
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

test('the maps by distance: none near the world; the solar system, the nearby stars, the galaxy in turn, each whole in its range', () => {
  for (const d of [1e4, 1e6, FAR_KM * 0.99]) assert.deepEqual([farWeights(d).solar, farWeights(d).stars, farWeights(d).galaxy], [0, 0, 0]);
  const at = (d: number) => farWeights(d);
  assert.ok(at(1e8).solar === 1 && at(1e8).stars === 0 && at(1e8).galaxy === 0);
  assert.ok(at(100 * AU_KM).solar === 1);
  assert.ok(at(10 * LY_KM).stars === 1 && at(10 * LY_KM).solar === 0 && at(10 * LY_KM).galaxy === 0);
  // (Between the nearby stars and the galaxy, only the globe's own sky as seen from the Earth, its stars back.)
  assert.ok(at(4000 * LY_KM).stars === 0 && at(4000 * LY_KM).galaxy === 0);
  assert.deepEqual(ownSky(4000 * LY_KM), { points: 1, gain: 1 });
  // The globe's own stars give way while the nearby stars show where they are (not both: each star would be twice).
  assert.equal(ownSky(10 * LY_KM).points, 0);
  assert.deepEqual(ownSky(1e5), { points: 1, gain: 1 });
  assert.equal(ownSky(OUT_KM).gain, 0);
  assert.ok(at(100000 * LY_KM).galaxy === 1 && at(OUT_KM).galaxy === 1);
  // Every share between 0 and 1, and the crossings smooth: no step of more than a twentieth between near distances.
  let last = at(1e6);
  for (let L = 6; L <= 18.3; L += 0.02) {
    const w = at(10 ** L);
    for (const k of ['solar', 'stars', 'galaxy', 'starsIn', 'galaxyIn'] as const) {
      assert.ok(w[k] >= 0 && w[k] <= 1);
      assert.ok(Math.abs(w[k] - last[k]) < 0.05, `${k} at 1e${L.toFixed(2)}`);
    }
    // (Never a black sky: the globe's own stars, the nearby stars or the galaxy at half strength or more, D448.)
    const sky = ownSky(10 ** L);
    assert.ok(Math.max(sky.points * sky.gain, w.stars, w.galaxy) >= 0.5, `the sky at 1e${L.toFixed(2)} km`);
    last = w;
  }
});

test('past the Moon: the wheel goes out to the galaxy where the world allows (faster a notch), flying keeps the height, a move in from far falls smoothly', () => {
  const v = C.overPlace(-40, 25, C.MAX_ALT, 0, -90, 50);
  // (The Moon's distance stays the limit unless the galaxy is allowed.)
  assert.equal(Math.round(C.altitude(C.zoom(v, -1))), C.MAX_ALT);
  assert.ok(near(C.altitude(C.zoom(v, -1, OUT_KM)), C.MAX_ALT / 0.55, 1));
  assert.ok(near(C.altitude(C.zoom(v, -400, OUT_KM)), OUT_KM, OUT_KM * 1e-9));
  const far = C.zoom(v, -40, OUT_KM), h = C.altitude(far);
  assert.ok(h > 1e15);
  assert.ok(C.altitude(C.fly(far, [0, 0, 1], 0.1)) <= h * (1 + 1e-9) && C.altitude(C.fly(far, [0, 0, 1], 0.1)) > h * 0.999, 'flying out there is not pulled back to the Moon');
  // From far in to the whole Earth: the height falls all the way, never climbing above where it began.
  const whole = C.overPlace(60, -20, 30000, 0, -90, 50);
  let prev = Infinity;
  for (let t = 0; t <= 1; t += 0.05) {
    const a = C.altitude(C.between(far, whole, t));
    assert.ok(a <= h * 1.0001 && a <= prev * 1.0001, `${t}: ${a}`);
    prev = a;
  }
});

test('as the clock runs: near the world the camera turns with it; past the Moon it stays where it is among the stars', () => {
  const T1 = T0 + 6 * 3600e3;
  // (Near: the view on the world's axes is kept, so the world stays still under it.)
  const nearView = C.overPlace(-40, 25, 25000, 0, -90, 50);
  assert.equal(amongStars(nearView, EARTH, T0, T1), nearView);
  // Far: the same directions among the stars at both moments (a quarter turn of the Earth between them).
  for (const [w, h] of [[EARTH, 4e17], [EARTH, 3e6], [worldOf('mars'), 1e9]] as const) {
    const k = w.R / R_EARTH, v = C.overPlace(-40, 25, h / k, 0, -90, 50), u = amongStars(v, w, T0, T1);
    const f0 = axesAt(w, T0), f1 = axesAt(w, T1);
    for (const key of ['pos', 'fwd', 'up'] as const) {
      const a = toWorld(f0, v[key]), b = toWorld(f1, u[key]);
      assert.ok(len(sub(a, b)) <= 1e-9 * Math.max(1, len(a)), `${w.id} ${key}`);
    }
    assert.ok(len(sub(toWorld(f0, v.fwd), toWorld(f1, v.fwd))) > 0.5, 'the world turned between the moments');
  }
  // A film from a still camera far out does the same.
  const far = C.overPlace(-40, 25, 4e17, 0, -90, 50), p = startPath('still', far, T0, EARTH);
  assert.deepEqual(pathView(p, T1, 10, EARTH), amongStars(far, EARTH, T0, T1));
});

test('out to the galaxy: the near part as before; far out, 60° over the galactic plane behind the Sun, looking at its middle, its north up', () => {
  const v = C.overPlace(-40, 25, 25000, 0, -90, 50);
  const p = startPath('out', v, T0, EARTH);
  const g = p.galaxy!;
  assert.ok(g && near(g.k, 1, 1e-12));
  // (The galaxy's middle and pole, on the Earth's axes then: at right angles.)
  assert.ok(near(dot(g.centre, g.pole), 0, 1e-9) && near(len(g.centre), 1, 1e-12));
  // Near the world the path is as it was: the swing begins only a tenth of a light-year out.
  for (const s of [0, OUT_DECADE, 4 * OUT_DECADE]) {
    const a = outView(v, s, OUT_DECADE, g), b = outView(v, s);
    assert.ok(len(sub(a.pos, b.pos)) < 1e-6 && len(sub(a.fwd, b.fwd)) < 1e-12);
  }
  const end = outView(v, 100 * OUT_DECADE, OUT_DECADE, g);
  assert.ok(near(C.altitude(end), OUT_KM, OUT_KM * 1e-9));
  const where = normalize(end.pos);
  assert.ok(near(dot(where, g.pole), Math.sin(60 * RAD), 1e-6) && near(dot(where, g.centre), -Math.cos(60 * RAD), 1e-6));
  const middle = scale(g.centre, 26670 * LY_KM);
  assert.ok(dot(end.fwd, normalize(sub(middle, end.pos))) > 0.999999, 'looking at the middle of the galaxy');
  assert.ok(dot(end.up, g.pole) > 0.4, 'its north up');
  // Smooth all the way: no jump in place or look between frames a tenth of a second apart.
  let prev = outView(v, 0, OUT_DECADE, g);
  for (let s = 0.1; s <= 40; s += 0.1) {
    const q = outView(v, s, OUT_DECADE, g);
    const r = len(q.pos) / len(prev.pos), turn = Math.acos(Math.min(1, dot(q.fwd, prev.fwd))) / RAD;
    assert.ok(r >= 1 - 1e-9 && r < 1.13 && turn < 4, `${s.toFixed(1)} s: ${r}, ${turn}°`);
    prev = q;
  }
  // Round Mars (about half the Earth's size, views in the Earth's units): as far out in true km.
  const mars = startPath('out', v, T0, worldOf('mars'));
  const mEnd = outView(v, 100 * OUT_DECADE, OUT_DECADE, mars.galaxy);
  assert.ok(near(C.altitude(mEnd) * mars.galaxy!.k, OUT_KM, OUT_KM * 1e-6));
  assert.ok(!outDone(p, 10) && outDone(p, 2 * Math.log10(OUT_KM / 25000) + 1));
});

test('(D442) the way out no further than the map’s links lead: it stops with the solar system whole and no star map showing, or among the nearby stars before the galaxy', () => {
  const v = C.overPlace(10, 20, 25000, 0, -90, 50);
  for (const reach of ['solar', 'stars'] as const) {
    const top = REACH_KM[reach], p = startPath('out', v, T0, EARTH, top);
    assert.ok(near(C.altitude(pathView(p, T0, 100 * OUT_DECADE, EARTH)), top, top * 1e-9), reach);
    // (The same way as the whole path while it lasts; done when it is there.)
    assert.deepEqual(pathView(p, T0, OUT_DECADE, EARTH), pathView(startPath('out', v, T0, EARTH), T0, OUT_DECADE, EARTH));
    assert.ok(!outDone(p, 3) && outDone(p, OUT_DECADE * Math.log10(top / 25000) + 1));
  }
  // Round Mars the same true distance.
  const mars = startPath('out', v, T0, worldOf('mars'), REACH_KM.solar);
  assert.ok(near(C.altitude(pathView(mars, T0, 100 * OUT_DECADE, worldOf('mars'))) * mars.galaxy!.k, REACH_KM.solar, REACH_KM.solar * 1e-9));
  // What shows at each end: the solar system alone; the nearby stars alone.
  const a = farWeights(REACH_KM.solar + R_EARTH), b = farWeights(REACH_KM.stars + R_EARTH);
  assert.ok(a.solar === 1 && a.stars === 0 && a.galaxy === 0);
  assert.ok(b.stars === 1 && b.solar === 0 && b.galaxy === 0);
  assert.equal(REACH_KM.galaxy, OUT_KM);
  // Other kinds of path carry no end.
  assert.equal(startPath('orbit', v, T0, EARTH, REACH_KM.solar).topKm, undefined);
});

/** A camera on the Earth's (world) axes at `eye` looking at `target` (km), north up where it can. */
function farCamera(eye: Vec3, target: Vec3, time = T0, fov = 50): FarCamera {
  const m = moment(new Date(time));
  const fwd = normalize(sub(target, eye));
  const right = normalize(cross(fwd, Math.abs(fwd[2]) < 0.99 ? [0, 0, 1] : [1, 0, 0]));
  const up = cross(right, fwd);
  return { eye, right, up, fwd, fov, world: 'earth', R: R_EARTH, sun: m.sun, moon: m.moon, moonPole: normalize(cross(m.moon, [0, 0, 1])), time };
}
/** A direction on the equator's axes from right ascension and declination (degrees). */
const radec = (ra: number, dec: number): Vec3 => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];

test('the maps over the globe see as its camera: the world in the middle, the Sun where it is in each map, stars and the galaxy’s middle where the sky has them', () => {
  const W = 1916, H = 1118;
  // From 5 billion km over the north pole, looking at the Earth: the Earth in the middle of the picture.
  const c = farCamera([0, 0, 5e9], [0, 0, 0]);
  const s = solarLayer(c, W, H);
  const earth = s.cat.byId.get(3)!, pe = s.view.project([earth.x, earth.y, earth.z])!;
  assert.ok(near(pe[0], W / 2, 1e-6) && near(pe[1], H / 2, 1e-6));
  // The Sun as the solar system has it, as the nearby stars have it (their origin), and as the galaxy has it (26,670
  // light-years from its middle): the same pixel. (Looking at the Sun this time.)
  const m = moment(new Date(T0));
  const c2 = farCamera(scale(normalize(m.sun), -3e10), m.sun);
  const sun = solarLayer(c2, W, H).cat.byId.get(0)!, p1 = solarLayer(c2, W, H).view.project([sun.x, sun.y, sun.z])!;
  const p2 = galacticView(c2, W, H, [0, 0, 0], 15 * LY_KM).project([0, 0, 0])!;
  const p3 = galacticView(c2, W, H, [26670, 0, 0], 60000 * LY_KM).project([-26670, 0, 0])!;
  assert.ok(near(p1[0], W / 2, 1e-3) && near(p1[1], H / 2, 1e-3), `${p1}`);
  assert.ok(near(p2[0], p1[0], 0.01) && near(p2[1], p1[1], 0.01) && near(p3[0], p1[0], 0.01) && near(p3[1], p1[1], 0.01), `${p2} ${p3}`);
  // From the Sun, Alpha Centauri (galactic longitude 315.73°, latitude -0.68°, 4.37 light-years) lies at right ascension
  // 219.90°, declination -60.83°; the galaxy's middle at 266.40°, -28.94° (Sagittarius A*).
  const fromSun = (dir: Vec3) => farCamera(m.sun, scale(dir, 1e20), T0, 10);
  const l = 315.73 * RAD, b = -0.68 * RAD;
  const ac: Vec3 = [4.37 * Math.cos(b) * Math.cos(l), 4.37 * Math.cos(b) * Math.sin(l), 4.37 * Math.sin(b)];
  const pa = galacticView(fromSun(radec(219.9, -60.83)), W, H, [0, 0, 0], 15 * LY_KM).project(ac)!;
  // (A tenth of a degree is 19 pixels across this 10° view.)
  assert.ok(Math.hypot(pa[0] - W / 2, pa[1] - H / 2) < 19, `${pa}`);
  const pg = galacticView(fromSun(radec(266.405, -28.936)), W, H, [26670, 0, 0], 60000 * LY_KM).project([0, 0, 0])!;
  assert.ok(Math.hypot(pg[0] - W / 2, pg[1] - H / 2) < 3, `${pg}`);
  // (D3015: the camera straight out: another view, so that the galaxy's picture is laid anew; the same place: the same.)
  const out = (km: number) => galacticView(farCamera([0, -km, 0], [0, 0, 0]), W, H, [26670, 0, 0], 60000 * LY_KM).camera;
  assert.deepEqual(out(1e18), out(1e18)); assert.notDeepEqual(out(1e18), out(1.001e18)); assert.notDeepEqual(out(1e18), out(2e18));
  // (The galactic axes: at right angles, as a turn of the equator's.)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) assert.ok(near(dot(GALACTIC[i], GALACTIC[j]), i === j ? 1 : 0, 1e-8));
  // The Moon where the globe has it, and its orbit through it.
  const c3 = farCamera(scale(normalize(cross(m.moon, [0, 0, 1])), 3e6), [0, 0, 0]);
  const s3 = solarLayer(c3, W, H), moon = s3.cat.byId.get(31);
  const want = s3.view.project((() => { const d = sub(m.moon, c3.eye); return [dot(d, c3.right), dot(d, c3.up), dot(d, c3.fwd)] as Vec3; })())!;
  assert.ok(moon && near(s3.view.project([moon.x, moon.y, moon.z])![0], want[0], 1e-6));
  const ring = s3.orbits.find((o) => o.small && o.points.length === 97)!;
  assert.ok(ring && Math.min(...ring.points.map((q) => Math.hypot(q[0] - moon!.x, q[1] - moon!.y, q[2] - moon!.z))) < 1, 'the ring through the Moon');
});

test('the stars round the Sun, from a list free of terms (D1188): the known ones where they are, none twice, the file as its record says', () => {
  const file = readFileSync('data/stars/near-free-50ly.json'), cat = roundTheSun(JSON.parse(file.toString())), of = (name: string) => cat.stars.find((s) => s.name === name)!;
  const sets = JSON.parse(readFileSync('data/datasets.json', 'utf8')) as Array<{ id: string; licence: string; sources: Array<{ file: string; sha256: string }> }>, rec = sets.find((d) => d.id === 'near-stars-free')!;
  assert.equal(createHash('sha256').update(file).digest('hex'), rec.sources[0].sha256); assert.match(rec.licence, /public domain/);
  assert.ok(cat.stars.length > 1000 && cat.radiusLy === 50); assert.equal(new Set(cat.stars.map((s) => s.name)).size, cat.stars.length, 'no name twice'); assert.equal(cat.byId.size, cat.stars.length);
  assert.deepEqual([of('Sun').id, of('Sun').dist, cat.stars.filter((s) => s.dist === 0).length], [0, 0, 1]); assert.ok(cat.stars.every((s) => s.dist <= 50 && Number.isFinite(s.absmag) && s.absmag > -1 && s.absmag < 21 && /^(sd|esd|d)?[OBAFGKM]|^D/.test(s.spect)));
  // How far off (light-years), where on the sky (the galaxy's longitude and latitude) and how bright for the eye the best known are.
  for (const [name, ly, l, b, v] of [['Proxima Centauri', 4.25, 313.9, -1.9, 11.1], ['Alpha Centauri', 4.37, 315.7, -0.7, 0], ["Barnard's Star", 5.96, 31, 14.1, 9.5], ['Sirius', 8.6, 227.2, -8.9, -1.46], ['Epsilon Eridani', 10.5, 195.8, -48, 3.7], ['Procyon', 11.5, 213.7, 13, 0.34], ['Tau Ceti', 11.9, 173.1, -73.4, 3.5],
    ['Altair', 16.7, 47.7, -8.9, 0.76], ['Vega', 25, 67.4, 19.2, 0.03], ['Fomalhaut', 25.1, 20.5, -64.9, 1.16], ['Pollux', 33.8, 192.2, 23.4, 1.14], ['Arcturus', 36.7, 15.1, 69.1, -0.05], ['Capella', 42.9, 162.6, 4.6, 0.08]] as Array<[string, number, number, number, number]>) {
    const s = of(name), way: Vec3 = [Math.cos(b * RAD) * Math.cos(l * RAD), Math.cos(b * RAD) * Math.sin(l * RAD), Math.sin(b * RAD)];
    assert.ok(near(s.dist, ly, 0.02 * ly), `${name} ${s.dist} light-years`); assert.ok(dot(normalize([s.x, s.y, s.z]), way) > Math.cos(0.4 * RAD), `${name}'s place on the sky`); assert.ok(near(s.absmag + 5 * Math.log10(s.dist / 32.61563777), v, 0.15), `${name}'s light`);
  }
  // Two that go round each other are one system, as far off; a bare number of a long list is not written beside its star.
  assert.equal(of('Sirius B').system, of('Sirius').id); assert.ok(near(of('Sirius B').dist, of('Sirius').dist, 0.02)); for (const s of cat.stars) if (s.system) assert.ok(cat.byId.has(s.system) && !cat.byId.get(s.system)!.system, s.name);
  assert.ok(cat.stars.filter((s) => s.minor).every((s) => s.absmag > 9)); assert.ok(!of('Vega').minor && !cat.stars.some((s) => /^(Gl|GJ|HD|HIP) /.test(s.name) && s.minor));
  // The globe reads this list; the user's star maps of the nearby stars keep their own, whose numbers their links hold.
  const code = readFileSync('src/ui/globe-space.ts', 'utf8'); assert.ok(!code.includes('nearbyStarsNow') && code.includes('near-free-50ly.json')); assert.ok(readFileSync('src/space/catalogue.ts', 'utf8').includes('nearby-50ly.json'));
});
