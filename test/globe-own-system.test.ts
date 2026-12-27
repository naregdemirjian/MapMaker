// (Step 6b, D1168 to D1170) Flying through a solar system of the user's own: that there is always something to look at on the
// way; the camera at a world, on its way and outside (system-flight.ts); what is pressed on; the orbits' lines, rings and
// names over the picture (system-over.ts); and the app's side of it: which views a system has, where its globe opens, what
// is kept of it, and the pictures made a little at a time, the same as made at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/globe3d/astro.ts';
import type { Vec3 } from '../src/globe3d/astro.ts';
import * as V from '../src/globe3d/system-view.ts';
import { SystemCamera, OUTSIDE, type OwnSystem as Told } from '../src/globe3d/system-flight.ts';
import { overSystem, type InSystem } from '../src/globe3d/system-over.ts';
import { cleanSettings, DEFAULT_SETTINGS } from '../src/globe3d/settings.ts';
import { EARTH_OMEGA, prepareSteps, prepareWeather, type WeatherSpec } from '../src/globe3d/weather.ts';
import type { View } from '../src/globe3d/camera.ts';
import { inventedWorld } from '../src/globe3d/worlds.ts';
import { instantOf, systemRound } from '../src/ui/globe-bodies.ts';
import { faceOf, faceSoon, listedOf, spaceOf } from '../src/ui/globe-system.ts';
import { cleanPlaces, eachRow, opensAt, rowOf, wornMap } from '../src/ui/globe-system-state.ts';
import { globeScope, viewsOf } from '../src/ui/map-views.ts';
import { ownOrbits, STAR_CLASSES, type OwnBody, type OwnSystem } from '../src/space/own-system.ts';
import { addOwnBody, createBodyMap } from '../src/domain/own-system.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

const { add, sub, scale, dot, cross, len, normalize } = A;
const RAD = Math.PI / 180, T = Date.parse('2026-12-24T12:00:00Z'), W = 1916, H = 1118, ASPECT = W / H;
const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} against ${b} (within ${tol})`);
const lots = (seed: number) => { let a = (seed * 7919 + 13) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** A system by lot: one star or two, two to seven planets, moons near and far. */
function randomSystem(rnd: () => number): OwnSystem {
  const bodies: OwnBody[] = [], orbit = (au: number, e = 0.3 * rnd() * rnd()) => ({ au, e, tilt: 12 * rnd() * rnd(), node: 360 * rnd(), peri: 360 * rnd(), start: 360 * rnd() }), n = rnd() < 0.7 ? 1 : 2;
  let id = 1001, au = 0.25 + 0.6 * rnd();
  for (let i = 0; i < n; i++) { const c = STAR_CLASSES[Math.floor(rnd() * 6)]; bodies.push({ id: id++, kind: 'star', name: `Star ${i}`, around: 0, orbit: orbit(n === 1 ? 0 : 0.08 + 0.3 * rnd()), radiusKm: c.radiusKm, color: c.color, star: c.id } as OwnBody); }
  for (let i = 0, planets = 2 + Math.floor(rnd() * 6); i < planets; i++) {
    const giant = rnd() < 0.4, R = giant ? 24000 + 50000 * rnd() : 2000 + 6000 * rnd(), me = id++;
    bodies.push({ id: me, kind: 'planet', name: `Planet ${i}`, around: 0, orbit: orbit(au), radiusKm: R, color: '#88aacc' }); au *= 1.35 + rnd();
    let km = R * (2.2 + 3 * rnd());
    for (let j = 0, moons = Math.floor(rnd() * (giant ? 5 : 2.4)); j < moons; j++) { bodies.push({ id: id++, kind: 'moon', name: `Moon ${j}`, around: me, orbit: orbit(km / A.AU_KM, 0.05 * rnd()), radiusKm: Math.min(0.4 * R, 200 + 2500 * rnd()), color: '#cccccc' }); km *= 1.5 + 1.5 * rnd(); }
  }
  return { bodies, next: id };
}
/** ...as the globe is told of it, with a globe for each planet and moon. */
function told(sys: OwnSystem): Told {
  const any = systemRound(sys, sys.bodies.find((b) => b.kind !== 'star')!.id)!, seats = new Map<number, V.Seat>(), by = new Map(sys.bodies.map((b) => [b.id, b]));
  const world = (b: OwnBody) => inventedWorld({ name: b.name, R: b.radiusKm, tiltDeg: (b.id * 37) % 60, dayHours: 10 + (b.id * 7) % 40, yearDays: 100 + (b.id * 53) % 900, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8, star: { lightSun: 1, teffK: 5772, S: 1, seed: 1 } });
  return {
    key: 'k', space: { stars: any.stars, bodies: any.bodies, places: any.places }, mark: () => null,
    seat: (id) => { const b = by.get(id); if (!b || b.kind === 'star') return null; if (!seats.has(id)) seats.set(id, { world: world(b), sys: systemRound(sys, id)! }); return seats.get(id)!; },
    lines: (time) => ownOrbits(sys, instantOf(time), 'true', 1).map((o) => ({ id: o.id, around: by.get(o.id)!.around, color: o.color, points: o.points.map((p) => scale(p as Vec3, A.AU_KM)) })),
  };
}

test('on a flight between two worlds there is always something to look at: seldom over half a second with nothing but sky, never much over one', () => {
  const rnd = lots(77), bare: number[] = [], points: number[] = [], turning: number[] = [];
  let swift = 0;
  for (let s = 0; s < 14; s++) {
    const sys = told(randomSystem(rnd)), c = V.courseOf(sys.space, sys.seat), planets = c.space.bodies.filter((b) => b.around === 0).map((b) => b.id);
    for (let k = 0; k < 5; k++) {
      const a = planets[Math.floor(rnd() * planets.length)], b = planets.filter((x) => x !== a)[Math.floor(rnd() * (planets.length - 1))], at = c.stand(a, T)!;
      const first = V.goalAt(c, a, add(at.at, [at.R * 50, at.R * 30, 0]), T, ASPECT)!, cam: V.Cam = { eye: add(at.at, first.off), fwd: normalize(scale(first.off, -1)), up: first.up, fov: first.fov };
      const f = V.planFlight(c, cam, a, V.goalAt(c, b, V.comesFrom(c, a, b, cam.eye, T), T, ASPECT)!, T), N = 160;
      let none = 0, few = 0, worst = 0, mostFew = 0, most = 0, was = cam, stood = new Map<number, [number, number]>();
      for (let i = 0; i <= N; i++) {
        const time = T + (f.seconds * 1000 * i) / N, on = V.flightAt(f, c, i / N, time);
        let ball = false, star = false, goal = false;
        const stands = new Map<number, [number, number]>();
        for (const d of c.discs(time)) {
          const p = V.onPicture(on, W, H, d.at), inside = !!p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H, large = V.dotsOf(on.eye, d, on.fov, W) >= 4 && V.inView(on, ASPECT, d);
          // (D1174) How fast a star that is neither end crosses the picture, in widths of it a second.
          if (d.star && d.id !== a && d.id !== b && inside) { const w = stood.get(d.id); if (w) swift = Math.max(swift, (Math.hypot(p![0] - w[0], p![1] - w[1]) / W / f.seconds) * N); stands.set(d.id, [p![0], p![1]]); }
          if (large && !d.star) ball = true; if (d.star && (inside || large)) star = true; if (d.id === b && (inside || large)) goal = true;
        }
        const dt = f.seconds / N;
        none = ball || star || goal ? 0 : none + dt; few = ball || star ? 0 : few + dt; worst = Math.max(worst, none); mostFew = Math.max(mostFew, few);
        if (i) most = Math.max(most, Math.acos(Math.min(1, dot(was.fwd, on.fwd))) / RAD / dt);
        was = on; stood = stands;
      }
      bare.push(worst); points.push(mostFew); turning.push(most);
    }
  }
  const at = (l: number[], q: number) => l.slice().sort((x, y) => x - y)[Math.min(l.length - 1, Math.floor(q * l.length))], said = `bare ${at(bare, 0.5)}, ${at(bare, 0.9)}, ${at(bare, 1)}; points ${at(points, 0.5)}, ${at(points, 1)}; turning ${at(turning, 0.5)}, ${at(turning, 1)}`;
  assert.ok(at(bare, 0.5) < 0.45 && at(bare, 0.9) < 0.7 && at(bare, 1) < 1.1, said);
  assert.ok(at(points, 0.5) < 0.7 && at(points, 1) < 1.5, said); assert.ok(at(turning, 0.5) < 115 && at(turning, 1) < 160, said);
  assert.ok(swift < 2.3, `a star crosses the picture at ${swift} of its widths a second: a flash`);
});

test('two far worlds: the way climbs to the north, leaning to their star; near ones have none', () => {
  const rnd = lots(21);
  let far = 0, close = 0;
  // (D1173: far is from 25 radii of the larger on, 12 where the worlds are drawn enlarged.)
  for (let s = 0; s < 24; s++) {
    const even = s >= 12, least = even ? 12 : 25, t = told(randomSystem(rnd)), c = V.courseOf({ ...t.space, even }, t.seat), all = c.discs(T).filter((d) => !d.star);
    for (const a of all) for (const b of all) {
      if (a.id === b.id) continue;
      const up = V.climbOf(c, a.id, b.id, T), apart = len(sub(a.at, b.at)) / Math.max(a.R, b.R);
      if (!up) { assert.ok(apart < least, `${apart}`); near(len(sub(V.comesFrom(c, a.id, b.id, [1, 2, 3], T), [1, 2, 3])), 0, 0); close++; continue; }
      assert.ok(apart >= least && Math.abs(up.side) <= 55 * RAD + 1e-9, `${apart}`); near(len(up.come), 1, 1e-9);
      assert.ok(up.come[2] > 0.2, `it comes in from the north: ${up.come}`); far++;
      const eye = sub(V.comesFrom(c, a.id, b.id, [1, 2, 3], T), b.at); near(dot(normalize(eye), up.come), 1, 1e-9);
    }
  }
  assert.ok(far > 200 && close > 10, `${far}, ${close}`);
});

test('the camera of a system: at a world, on its way, given up on the way, and outside; the eye\'s light goes over without a step', () => {
  const rnd = lots(5);
  for (let s = 0; s < 8; s++) {
    const t = told(randomSystem(rnd)), planets = t.space.bodies.filter((b) => b.around === 0).map((b) => b.id), [a, b] = planets, sys = new SystemCamera(t, a);
    assert.equal(sys.at, a); assert.ok(sys.has(b) && sys.has(OUTSIDE) && sys.has(t.space.stars[0].id) && !sys.has(4321)); assert.equal(new SystemCamera(t, 4321).at, OUTSIDE, 'one that is not there: outside');
    let time = T, view = sys.arrival(a, { pos: [20000, 0, 0], fwd: [-1, 0, 0], up: [0, 0, 1], fov: 58 }, time, ASPECT);
    // By a world the eye is set for its day's light, and may open for its night; in open space for its stars, and may not.
    near(sys.by(view, time), 1, 1e-9); near(sys.light(view, time) / sys.lit(a, time), 1, 1e-6);
    // (Its place on the globe is that of a view of it as the globe has them everywhere: over ground, as high as it fills the picture.)
    const up = len(view.pos) - A.R_EARTH; assert.ok(Math.abs(view.pos[2]) / len(view.pos) < Math.sin(60 * RAD) && up > 3000 && up < 160000, `${view.pos}`);
    assert.ok(!sys.fly(4321, view, time, ASPECT) && !sys.flight, 'nowhere: it stays');
    assert.ok(sys.fly(b, view, time, ASPECT)); assert.equal(sys.at, b); assert.deepEqual(sys.focus(), { from: a, to: b, share: 0 });
    const cam0 = sys.cam(sys.view(V.flightAt(sys.flight!.f, sys.course, 0, time), time), time), at0 = sys.stand(time, a).at;
    view = sys.view(cam0, time);
    near(len(sub(cam0.eye, at0)) / sys.stand(time, a).R, 1 / Math.sin(Math.atan((V.FILLS * Math.tan(29 * RAD)) / ASPECT)), 1, 'it starts where it was');
    let light = sys.lightNow(view, time), frames = 0;
    for (; sys.flight && frames < 1000; frames++) { time += 1000 / 60; view = sys.step(1 / 60, time); const l = sys.lightNow(view, time); assert.ok(Math.abs(Math.log2(l / light)) < 0.6, 'no step in the light'); light = l; }
    assert.ok(frames >= 239 && frames <= 361, `${frames} pictures at 60 a second`); assert.deepEqual(sys.focus(), { from: b, to: b, share: 1 });
    near(sys.light(view, time) / sys.lit(b, time), 1, 1e-6); near(sys.by(view, time), 1, 1e-9);
    // Out to the whole system: the eye set for four times the light there, and never for a night.
    assert.ok(sys.fly(OUTSIDE, view, time, ASPECT));
    while (sys.flight) { time += 1000 / 60; view = sys.step(1 / 60, time); }
    assert.equal(sys.at, OUTSIDE); assert.equal(sys.by(view, time), 0); near(sys.light(view, time) / (4 * V.lightIn(t.space, sys.cam(view, time).eye, time)), 1, 1e-9);
    const out = sys.outside(time, ASPECT); near(len(sub(sys.cam(view, time).eye, out.eye)) / len(out.eye), 0, 1e-6, 'where the whole is seen');
    // Given up on the way: at the nearer of the two; the light comes to what the place asks, and rests.
    assert.ok(sys.fly(a, view, time, ASPECT));
    for (let i = 0; i < 200; i++) { time += 1000 / 60; view = sys.step(1 / 60, time); }
    const before = sys.cam(view, time), l0 = sys.lightNow(view, time); view = sys.stop(view, time);
    assert.ok(!sys.flight); assert.equal(sys.at, a); near(len(sub(sys.cam(view, time).eye, before.eye)) / len(sub(before.eye, sys.stand(time).at)), 0, 1e-9, 'where it was'); near(sys.lightNow(view, time) / l0, 1, 1e-9);
    let n = 0; while (sys.eases(view, time, 1 / 60)) n++;
    assert.ok(n < 200, `${n}`); near(sys.lightNow(view, time) / sys.light(view, time), 1, 0.011);
  }
});

test('worlds drawn enlarged: the stars\' glare goes over on a flight without a step at its start or its end, out to the whole system too', () => {
  const rnd = lots(9);
  for (let s = 0; s < 8; s++) {
    // (So large that they count from outside as well.)
    const some = randomSystem(rnd), t = told({ ...some, bodies: some.bodies.filter((b) => b.kind !== 'moon') }), large = { ...t, space: { ...t.space, even: true, bodies: t.space.bodies.map((b) => ({ ...b, R: 0.03 * A.AU_KM })) } }, sys = new SystemCamera(large, t.space.bodies[0].id);
    let time = T, view = sys.arrival(sys.at, { pos: [20000, 0, 0], fwd: [-1, 0, 0], up: [0, 0, 1], fov: 58 }, time, ASPECT);
    near(sys.starlight(view, time)!, 1, 1e-9);
    for (const to of [OUTSIDE, t.space.bodies[1].id, t.space.stars[0].id, OUTSIDE]) {
      let was = sys.starlight(view, time)!, wide = sys.glareWide();
      assert.equal(wide, 0.1, 'at rest it goes out past the picture\'s edge as on every globe');
      assert.ok(sys.fly(to, view, time, ASPECT));
      for (let i = 0; sys.flight; i++) {
        assert.ok(i < 400); view = sys.step(1 / 60, (time += 1000 / 60));
        const now = sys.starlight(view, time)!; assert.ok(Math.abs(Math.log(now / was)) < 0.35, `system ${s}, to ${to}, frame ${i}: ${was} to ${now}`); was = now;
        const w = sys.glareWide(); assert.ok(w >= 0.1 && Math.abs(w - wide) < 0.06, `the glare past the edge: ${wide} to ${w}`); wide = w;
      }
    }
    near(sys.starlight(view, time)!, 1 / V.OUTSIDE_EYE, 1e-9);
    // (Another click on the way, then the hand: no step in it either, and at rest it is as everywhere.)
    let wide = sys.glareWide(); const steps = (n: number, go: () => void) => { for (let i = 0; i < n; i++) { go(); const w = sys.glareWide(); assert.ok(Math.abs(w - wide) < 0.06, `${wide} to ${w}`); wide = w; } }, on = () => { view = sys.step(1 / 60, (time += 1000 / 60)); };
    sys.fly(t.space.bodies[1].id, view, time, ASPECT); steps(100, on); near(wide, 0.6, 1e-9);
    sys.fly(t.space.stars[0].id, view, time, ASPECT); steps(60, on); assert.ok(wide > 0.5);
    view = sys.stop(view, time); steps(300, () => { sys.eases(view, time, 1 / 60); }); assert.equal(wide, 0.1); assert.equal(sys.eases(view, time, 1 / 60), false, 'and then the view rests');
  }
});

test('a world the camera is at gets its map, or loses it: seen from the same side and as large, though it stands turned otherwise (D1242); and whether the whole of a system is wider than it was (D1243)', () => {
  const { w, on, get, terra } = project(), own = addOwnBody(w, on, { kind: 'planet', name: 'Bare', orbit: { au: 1.6, start: 80 }, radiusKm: 5000 }).result, now = () => { const s = spaceOf(w, get(on))!; return { key: '', ...s, mark: () => null }; }, rnd = lots(21);
  const bare = new SystemCamera(now(), own.id), wide = new SystemCamera(now(), OUTSIDE);
  createBodyMap(w, on, own.id, 3);
  const worn = new SystemCamera(now(), own.id), a = bare.stand(T), b = worn.stand(T);
  assert.ok(Math.max(...a.globe.map((x, i) => Math.abs(x - b.globe[i]))) > 0.05, 'its map turns it otherwise');
  const way = (): Vec3 => normalize([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
  for (let k = 0; k < 20; k++) {
    const fwd = way(), right = normalize(cross(fwd, way())), v = bare.view({ eye: add(a.at, scale(way(), a.R * (1.2 + 6 * rnd()))), fwd, up: cross(right, fwd), fov: 58 }, T), got = worn.cam(worn.again(bare, v, T), T), was = bare.cam(v, T);
    near(len(sub(scale(sub(got.eye, b.at), 1 / b.R), scale(sub(was.eye, a.at), 1 / a.R))), 0, 1e-9, 'its place'); near(len(sub(got.fwd, was.fwd)), 0, 1e-9, 'its look'); near(len(sub(got.up, was.up)), 0, 1e-9, 'its head');
  }
  assert.equal(new SystemCamera(now(), OUTSIDE).reachesOther(wide), false, 'a map changes nothing of how wide the system is');
  addOwnBody(w, on, { kind: 'moon', name: 'Small', around: terra.id }); assert.equal(new SystemCamera(now(), OUTSIDE).reachesOther(wide), false, 'nor does a moon');
  addOwnBody(w, on, { kind: 'star', name: 'Far', orbit: { au: 60, start: 10 } }); assert.equal(new SystemCamera(now(), OUTSIDE).reachesOther(wide), true, 'a star at its edge does');
});

test('the whole of a system from its first star on: what was shown whole stays whole (D1254)', () => {
  const w = new World(); cmd.seedProject(w, 'Earth');
  const on = cmd.createSpaceMap(w, 'New', 'solar', undefined, undefined, true).result, cam = () => new SystemCamera({ key: '', ...spaceOf(w, w.get('map_space', on)!)!, mark: () => null }, OUTSIDE);
  addOwnBody(w, on, { kind: 'star', name: 'First' }); const star = cam();
  const its = addOwnBody(w, on, { kind: 'planet', name: 'Its planet' }).result, planet = cam();
  assert.equal(planet.wholeAfter(star, true, false), 'again', 'the planet\'s orbit comes into the picture'); assert.equal(star.wholeAfter(planet, true, false), 'again', 'and Undo takes the camera back');
  addOwnBody(w, on, { kind: 'moon', name: 'Its moon', around: its.id }); const moon = cam();
  assert.equal(moon.wholeAfter(planet, true, false), 'still', 'a moon changes nothing, and it is the whole still: the next planet counts'); assert.equal(moon.wholeAfter(planet, false, true), 'again', 'on its way there it goes on');
  assert.equal(planet.wholeAfter(star, false, false), null, 'a view the hand has moved is the hand\'s');
});

test('as the clock runs: over a world the camera turns with it, from far off it keeps its place among the stars, and no body runs it over', () => {
  const t = told(randomSystem(lots(9))), a = t.space.bodies.find((b) => b.around === 0)!.id, sys = new SystemCamera(t, a), R = sys.stand(T).R, day = 86_400_000;
  const over = (far: number): View => sys.view({ eye: add(sys.stand(T).at, [far * R, 0, 0]), fwd: [-1, 0, 0], up: [0, 0, 1], fov: 58 }, T);
  assert.deepEqual(sys.carried(over(3), T, T + day / 5), over(3), 'near: over the same ground');
  const v = over(200), later = sys.carried(v, T, T + day / 5), c = sys.cam(later, T + day / 5);
  near(len(sub(sub(c.eye, sys.stand(T + day / 5).at), [200 * R, 0, 0])) / R, 0, 1e-3, 'far off: the same way from it'); near(dot(c.fwd, [-1, 0, 0]), 1, 1e-9);
  const inside = sys.clear(over(0.2), T); assert.ok(len(sub(sys.cam(inside, T).eye, sys.stand(T).at)) > R);
});

test('what is pressed on: the nearest ball under the pointer; a world too small to hit, near it; none that is hidden', () => {
  const cam: V.Cam = { eye: [0, 0, 0], fwd: [1, 0, 0], up: [0, 0, 1], fov: 60 }, d = (id: number, at: Vec3, R: number): V.Disc => ({ id, at, R, star: false });
  const all = [d(1, [1000, 0, 0], 100), d(2, [500, 20, 0], 20), d(3, [1000, -300, 0], 0.1), d(4, [3000, 0, 0], 1)], on = (p: Vec3) => V.onPicture(cam, W, H, p)!, press = (x: number, y: number) => V.pressedOn(cam, W, H, all, x, y, 12);
  assert.equal(press(on([1000, 0, 60])[0], on([1000, 0, 60])[1]), 1); assert.equal(press(on([500, 20, 5])[0], on([500, 20, 5])[1]), 2, 'the one before it');
  const p = on([1000, -300, 0]); assert.equal(press(p[0] + 8, p[1] - 6), 3); assert.equal(press(p[0] + 14, p[1]), null); assert.equal(press(20, 20), null);
  assert.equal(press(W / 2, H / 2), 1, 'not the one behind it');
});

test('no name stands on what lies over the globe', () => {
  const all: V.Named[] = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, x: 200 + 130 * i, y: 40 + 12 * i, rx: 3, ry: 3, w: 70, h: 16, rank: 1 })), bar: [number, number, number, number] = [0, 0, W, 70], corner: [number, number, number, number] = [1000, 100, 1400, 300];
  const free = V.namesShown(all, W, H), got = V.namesShown(all, W, H, [], [bar, corner]), meets = (n: V.NameAt, b: readonly number[]) => n.x < b[2] && n.x + 70 > b[0] && n.y < b[3] && n.y + 16 > b[1];
  assert.ok(free.some((n) => meets(n, bar) || meets(n, corner)) && got.length > 4); assert.ok(got.every((n) => !meets(n, bar) && !meets(n, corner)));
});

/** A canvas that only writes down what is drawn on it. */
function paper() {
  const did: Array<{ what: string; args: unknown[]; alpha: number }> = [], state: Record<string, unknown> = { globalAlpha: 1 };
  const ctx = new Proxy(state, {
    get: (o, k: string) => (k === 'did' ? did : k === 'measureText' ? (s: string) => ({ width: 8 * s.length }) : k === 'createRadialGradient' ? () => ({ addColorStop() { /* nothing */ } }) : k in o ? o[k] : (...args: unknown[]) => { did.push({ what: k, args, alpha: o.globalAlpha as number }); }),
    set: (o, k: string, v) => { o[k] = v; return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, did };
}

test('over the picture: a world too small for a ball has a ring on its orbit\'s line, the ring goes as the ball grows, and at a world its name', () => {
  const sheets: ReturnType<typeof paper>[] = [];
  (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = class { width: number; height: number; p = paper(); constructor(w: number, h: number) { this.width = w; this.height = h; sheets.push(this.p); } getContext() { return this.p.ctx; } };
  const sys = randomSystem(lots(14)), t = told(sys), s = new SystemCamera(t, OUTSIDE), planets = t.space.bodies.filter((b) => b.around === 0), a = planets[1];
  const on = (cam: V.Cam, at: number): InSystem => ({ sys: t, course: s.course, cam, time: T, at, focus: { from: at, to: at, share: 1 }, eyeS: 4 * V.lightIn(t.space, cam.eye, T), stops: 0 });
  const draw = (cam: V.Cam, at = OUTSIDE, o: { names?: boolean; lines?: boolean } = {}) => { for (const x of sheets) x.did.length = 0; const page = paper(), r = overSystem(page.ctx, on(cam, at), W, H, { names: o.names ?? true, lines: o.lines ?? true, u: 1, font: 'sans-serif' }); return { r, page, drawn: sheets.flatMap((x) => x.did) }; };
  const out = draw(s.outside(T, ASPECT)), rings = out.drawn.filter((x) => x.what === 'arc' && (x.args[2] === 6.5 || x.args[2] === 5));
  assert.ok(rings.length >= planets.length - 1, `${rings.length} rings for ${planets.length} planets`); assert.ok(out.drawn.some((x) => x.what === 'lineTo') && out.page.did.some((x) => x.what === 'drawImage'));
  assert.ok(planets.filter((p) => out.r.names.some((n) => n.id === p.id)).length >= planets.length - 2 && out.r.names.length === out.r.at.length);
  // (Each off: nothing of it is drawn.)
  assert.deepEqual(draw(s.outside(T, ASPECT), OUTSIDE, { names: false }).r.names, []); assert.equal(draw(s.outside(T, ASPECT), OUTSIDE, { lines: false }).drawn.length, 0);
  // Nearer to a planet, from its day side: its ring goes, its name too once it fills the picture, and its line steps back.
  const st = s.stand(T, a.id), to = normalize(s.sunFrom(a.id, T)), from = (dots: number): V.Cam => { const far = st.R / Math.sin(Math.atan((dots * Math.tan(29 * RAD)) / (W / 2))); return { eye: add(st.at, scale(to, far)), fwd: scale(to, -1), up: [0, 0, 1], fov: 58 }; };
  const ringOf = (dots: number) => draw(from(dots), a.id).drawn.filter((x) => x.what === 'arc' && x.args[2] === 6.5 && Math.hypot((x.args[0] as number) - W / 2, (x.args[1] as number) - H / 2) < 2), nameOf = (dots: number) => draw(from(dots), a.id).r.names.some((n) => n.id === a.id);
  assert.equal(ringOf(1).length, 1); assert.ok(ringOf(4)[0].alpha < ringOf(1)[0].alpha); assert.equal(ringOf(7).length, 0);
  assert.ok(nameOf(1) && nameOf(60) && nameOf(0.2 * H) && !nameOf(0.26 * H) && !nameOf(0.33 * H));
  delete (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas;
});

test('a system without anything in it: outside, over nothing; nothing written, nothing drawn', () => {
  const w = new World(); cmd.seedProject(w, 'Earth');
  const on = w.get('map_space', cmd.createSpaceMap(w, 'Empty', 'solar', undefined, undefined, true).result)!, s = spaceOf(w, on)!, sys = new SystemCamera({ key: '', ...s, mark: () => null }, 1001);
  assert.equal(sys.at, OUTSIDE); assert.equal(s.space.empty, true, 'its lent light is not seen');
  const cam = sys.outside(T, ASPECT), view = sys.view(cam, T); assert.ok(cam.eye.every(Number.isFinite) && view.pos.every(Number.isFinite) && sys.light(view, T) > 0 && sys.reach > 0);
  assert.equal(sys.fly(OUTSIDE, view, T, ASPECT), true); while (sys.flight) assert.ok(sys.step(0.1, T).pos.every(Number.isFinite));
});

// ---------------------------------------------------------------- the app's side
/** A project with a system: a star, two worlds and a moon with maps, a giant without; and a system with nothing in it. */
function project() {
  const w = new World(); cmd.seedProject(w, 'Earth');
  const on = cmd.createSpaceMap(w, 'Home', 'solar', undefined, undefined, true).result, get = (id: string) => w.get('map_space', id)!;
  const put = (b: Parameters<typeof addOwnBody>[2], map = false) => { const r = addOwnBody(w, on, b).result; return { id: r.id, map: map ? createBodyMap(w, on, r.id, 7).result : null }; };
  const sol = put({ kind: 'star', name: 'Sol' }), terra = put({ kind: 'planet', name: 'Terra' }, true), luna = put({ kind: 'moon', name: 'Luna', around: terra.id }, true), giant = put({ kind: 'planet', name: 'Magnus', orbit: { au: 5, start: 200 }, radiusKm: 60_000 });
  return { w, on, get, sol, terra, luna, giant };
}

test('a system\'s views: with its globe, not in Presentation; a planet\'s own map has its globe as before', () => {
  const { w, on, get, terra } = project(), solar = get(cmd.createSpaceMap(w, 'The real one', 'solar').result), ids = (id: string, presenting = false) => viewsOf(get(id), presenting).map((v) => v.id);
  assert.deepEqual(ids(on), ['orbits', 'chart', 'globe']); assert.deepEqual(ids(on, true), ['orbits', 'chart']); assert.equal(globeScope(get(on)), 'system');
  assert.equal(globeScope(get(terra.map!)), 'invented'); assert.equal(globeScope(solar), 'solar'); assert.equal(globeScope(null), null);
});

test('where a system\'s globe opens: at the world looked at last, also outside; else at its first world with a map; the list\'s rows', () => {
  const { w, on, get, sol, terra, luna, giant } = project(), rows = V.worldList(listedOf(w, get(on))), s = { on: get(on), rows, home: null, lent: false } as unknown as Parameters<typeof opensAt>[0];
  assert.equal(opensAt(s, undefined), terra.id); assert.equal(opensAt(s, giant.id), giant.id); assert.equal(opensAt(s, sol.id), sol.id); assert.equal(opensAt(s, OUTSIDE), OUTSIDE); assert.equal(opensAt(s, 4321), terra.id, 'one that is gone');
  assert.equal(opensAt({ ...s, rows: [] }, undefined), OUTSIDE); assert.equal(opensAt({ ...s, rows: [] }, OUTSIDE), OUTSIDE);
  assert.deepEqual(eachRow(rows).map((r) => r.id), [sol.id, terra.id, luna.id, giant.id]); assert.equal(rowOf(rows, luna.id)?.name, 'Luna'); assert.equal(rowOf(rows, null), null);
  assert.deepEqual([terra.id, luna.id, giant.id, sol.id, OUTSIDE, null].map((id) => wornMap(s, id)), [terra.map, luna.map, null, null, null, null]);
});

test('what is kept of it on this computer is made valid: the worlds looked at last, the sizes, the names and lines', () => {
  assert.deepEqual(cleanPlaces({ a: 1001, b: -1, c: 'x', d: 1.5, e: null }), { a: 1001, b: -1 });
  for (const x of [null, undefined, 7, 'x', [1, 2]]) assert.deepEqual(cleanPlaces(x), {});
  const many = Object.fromEntries(Array.from({ length: 140 }, (_, i) => [`s${i}`, i])), kept = cleanPlaces(many); assert.equal(Object.keys(kept).length, 100); assert.equal(kept.s139, 139); assert.equal(kept.s39, undefined);
  assert.equal(DEFAULT_SETTINGS.sizes, 'true'); assert.equal(DEFAULT_SETTINGS.orbitLines, true); assert.equal(DEFAULT_SETTINGS.worldNames, true);
  const of = (raw: unknown) => { const s = cleanSettings(raw, 0); return [s.sizes, s.orbitLines, s.worldNames]; };
  assert.deepEqual(of({}), ['true', true, true]); assert.deepEqual(of({ sizes: 'enlarged', orbitLines: false, worldNames: false }), ['enlarged', false, false]); assert.deepEqual(of({ sizes: 'huge', orbitLines: 3, worldNames: null }), ['true', true, true]);
});

test('made a little at a time, the same as made at once: a world\'s face, its weather', async () => {
  const rnd = lots(3), p = { width: 700, height: 350, data: Uint8ClampedArray.from({ length: 700 * 350 * 4 }, () => 256 * rnd()) }, whole = faceOf(p), slow = await faceSoon(p, 0);
  assert.deepEqual(slow.mean, whole.mean); assert.ok(Buffer.from(slow.data).equals(Buffer.from(whole.data)));
  // (A small climate: a continent, a warm belt and two rainy ones, the same all year.)
  const w = 72, h = 36, lat = (i: number) => 90 - ((Math.floor(i / w) + 0.5) * 180) / h, field = (f: (i: number) => number) => Float32Array.from({ length: w * h }, (_, i) => f(i)), year = (f: (i: number) => number) => Array.from({ length: 12 }, () => field(f));
  const spec: WeatherSpec = {
    W: w, H: h, temp: year((i) => 28 - 50 * Math.sin(lat(i) * RAD) ** 2), rain: year((i) => 220 * Math.exp(-((lat(i) / 7) ** 2)) + 90 * Math.exp(-(((Math.abs(lat(i)) - 48) / 12) ** 2)) + 8), lambda: Array.from({ length: 12 }, (_, m) => ((m + 0.5) / 12) * 2 * Math.PI),
    monthDays: 30.4, sea: field((i) => (i % w > 24 && i % w < 48 ? 0 : 1)), heightKm: field(() => 0), currents: field(() => 0), radiusKm: 6371, omega: EARTH_OMEGA, retrograde: false, locked: false, hadleyDeg: 35.1, cells: 3, gravity: 1, scaleHeightKm: 8.5, clouds: 0.5, cloudAlbedo: 0.45, seed: 7,
  };
  const steps = prepareSteps(spec); let parts = 0;
  for (;;) { const r = steps.next(); if (r.done) { assert.deepEqual(r.value, prepareWeather(spec)); break; } parts++; }
  assert.ok(parts >= 2);
});
