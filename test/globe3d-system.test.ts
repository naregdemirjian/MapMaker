// The user's own solar system on the globe (step 6a, D1150): one space for all its worlds. The turning between two worlds'
// globes, there and back; nothing in the sky moves when the world drawn in full changes; flights between random bodies of
// random systems pass through none and end where they should; a second click on the way; the system seen from outside, the
// names and the orbits' lines on the picture; the list of worlds; and that nothing breaks where something is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as A from '../src/globe3d/astro.ts';
import type { Vec3 } from '../src/globe3d/astro.ts';
import { inventedWorld, toOwn, toWorld } from '../src/globe3d/worlds.ts';
import * as V from '../src/globe3d/system-view.ts';
import { aroundAt } from '../src/globe3d/bodies.ts';
import { starRadiusKm } from '../src/globe3d/light.ts';
import { instantOf, systemRound } from '../src/ui/globe-bodies.ts';
import { FACE_H, FACE_W, LENT, faceOf, listedOf, mapOfBody, spaceOf, systemHere, type OwnSpace } from '../src/ui/globe-system.ts';
import { ownOrbits, STAR_CLASSES, type OwnBody, type OwnSystem } from '../src/space/own-system.ts';
import { World } from '../src/world-model/world.ts';
import { worldSettings } from '../src/world-model/world-settings.ts';
import type { MapSpaceRow } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { linkMap } from '../src/domain/links.ts';
import { isEarthMap } from '../src/ui/globe-paint.ts';
import { addOwnBody, createBodyMap, ownSystemOn, removeOwnBody } from '../src/domain/own-system.ts';

const { add, sub, scale, dot, cross, len, normalize } = A;
const RAD = Math.PI / 180, DAY = 86_400_000, T = Date.parse('2026-12-24T12:00:00Z'), ASPECT = 1916 / 1118;
const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} against ${b} (within ${tol})`);
const angle = (a: Vec3, b: Vec3) => Math.atan2(len(cross(a, b)), dot(a, b));

/** Lots that fall the same every time. */
function lots(seed: number) {
  let a = (seed * 7919 + 13) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A system by lot: one to three stars, one to seven planets, moons near and far. */
function randomSystem(rnd: () => number): OwnSystem {
  const bodies: OwnBody[] = []; let id = 1001;
  const n = rnd() < 0.7 ? 1 : rnd() < 0.6 ? 2 : 3, orbit = (au: number, e = 0.3 * rnd() * rnd(), tilt = 12 * rnd() * rnd()) => ({ au, e, tilt, node: 360 * rnd(), peri: 360 * rnd(), start: 360 * rnd() });
  for (let i = 0; i < n; i++) { const c = STAR_CLASSES[Math.floor(rnd() * STAR_CLASSES.length)]; bodies.push({ id: id++, kind: 'star', name: `Star ${i}`, around: 0, orbit: orbit(n === 1 ? 0 : i < 2 ? 0.08 + 0.3 * rnd() : 40 + 100 * rnd()), radiusKm: c.radiusKm, color: c.color, star: c.id }); }
  const planets = 1 + Math.floor(rnd() * 7); let au = 0.25 + 0.6 * rnd();
  for (let i = 0; i < planets; i++) {
    const giant = rnd() < 0.4, R = giant ? 24000 + 50000 * rnd() : 2000 + 6000 * rnd(), me = id++;
    bodies.push({ id: me, kind: 'planet', name: `Planet ${i}`, around: 0, orbit: orbit(au), radiusKm: R, color: '#88aacc' }); au *= 1.35 + rnd();
    const moons = Math.floor(rnd() * (giant ? 5 : 2.4)); let km = R * (2.2 + 3 * rnd());
    for (let j = 0; j < moons; j++) { bodies.push({ id: id++, kind: 'moon', name: `Moon ${j}`, around: me, orbit: orbit(km / A.AU_KM, 0.05 * rnd()), radiusKm: Math.min(0.4 * R, 200 + 2500 * rnd()), color: '#cccccc' }); km *= 1.5 + 1.5 * rnd(); }
  }
  return { bodies, next: id };
}
const globeOf = (b: OwnBody, R = b.radiusKm) => inventedWorld({ name: b.name, R, tiltDeg: (b.id * 37) % 60, dayHours: 10 + (b.id * 7) % 40, yearDays: 100 + (b.id * 53) % 900, au: 1, locked: b.id % 5 === 0, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 });
/** A system's space with a globe for each planet and moon (`bigger`: maps of another size than their bodies). */
function courseFor(sys: OwnSystem, bigger = 1): V.Course & { seat(id: number): V.Seat } {
  const any = systemRound(sys, sys.bodies.find((b) => b.kind !== 'star')!.id)!, seats = new Map<number, V.Seat>();
  const seat = (id: number) => { if (!seats.has(id)) { const b = sys.bodies.find((x) => x.id === id)!; seats.set(id, { world: globeOf(b, b.radiusKm * bigger), sys: systemRound(sys, id)! }); } return seats.get(id)!; };
  return { ...V.courseOf({ stars: any.stars, bodies: any.bodies, places: any.places }, (id) => (sys.bodies.find((b) => b.id === id)?.kind === 'star' ? null : seat(id))), seat };
}
const way = (rnd: () => number): Vec3 => { for (;;) { const v: Vec3 = [2 * rnd() - 1, 2 * rnd() - 1, 2 * rnd() - 1], l = len(v); if (l > 0.1 && l < 1) return scale(v, 1 / l); } };
const camera = (rnd: () => number, eye: Vec3): V.Cam => { const fwd = way(rnd), right = normalize(cross(fwd, way(rnd))); return { eye, fwd, up: cross(right, fwd), fov: 20 + 50 * rnd() }; };
/** How near a straight piece passes to the origin. */
const passes = (p: Vec3, q: Vec3) => { const v = sub(q, p), l = dot(v, v), t = l > 0 ? Math.max(0, Math.min(1, -dot(p, v) / l)) : 0; return len(add(p, scale(v, t))); };

test('the turning between a world\'s globe and the system: a pure turning; there and back, nothing is changed', () => {
  const rnd = lots(1);
  for (let s = 0; s < 12; s++) {
    const c = courseFor(randomSystem(rnd)), time = T + (rnd() - 0.3) * 40000 * DAY;
    for (const b of c.space.bodies) {
      const st = c.stand(b.id, time)!;
      for (const m of [st.globe, st.own]) {
        V.after(m, V.back(m)).forEach((x, i) => near(x, i % 4 === 0 ? 1 : 0, 1e-12, 'there and back'));
        near(dot(cross([m[0], m[1], m[2]], [m[3], m[4], m[5]]), [m[6], m[7], m[8]]), 1, 1e-12, 'not mirrored');
      }
      // A camera of the space as a view of the world, and as the camera again.
      const cam = camera(rnd, add(st.at, scale(way(rnd), st.R * (1.0001 + 10 ** (7 * rnd() - 2))))), got = V.camOf(st, V.viewOf(st, cam)), far = len(sub(cam.eye, st.at));
      near(len(sub(got.eye, cam.eye)) / far, 0, 1e-9, 'its place'); near(len(sub(got.fwd, cam.fwd)), 0, 1e-12, 'its look'); near(len(sub(got.up, cam.up)), 0, 1e-12, 'its head'); assert.equal(got.fov, cam.fov);
    }
  }
});

/** What the globe draws, as the camera sees it, with a world drawn in full (`host`) or none: the way to each star and body (right, up, forward), how large it looks, the light on it; and a sky's star. */
function seen(c: V.Course & { seat(id: number): V.Seat }, host: number | null, cam: V.Cam, time: number) {
  const on = host === null ? V.openSpace(cam) : { world: c.seat(host).world, stand: c.stand(host, time)! }, st = on.stand, { world, around, k } = V.roundAbout(c.space, on.world, st, time), v = V.viewOf(st, cam);
  // (As scene.ts has it: the view, on the world's own turning axes in the Earth's units, turned onto the globe's axes, in the world's km.)
  const f = world.axes(A.moment(new Date(time)).jdTT).frame, K = world.R / A.R_EARTH, eye = scale(toWorld(f, v.pos), K), fwd = toWorld(f, v.fwd), up = toWorld(f, v.up), right = cross(fwd, up);
  const put = (at: Vec3) => { const d = sub(at, eye); return [dot(d, right), dot(d, up), dot(d, fwd)] as Vec3; };
  const all = new Map<number, { to: Vec3; wide: number; lit: Map<number, number> }>();   // (lit: by each star; the suns come brightest first, another order for each world)
  for (const s of around.suns) { const p = put(s.at); all.set(s.id, { to: normalize(p), wide: s.R / len(p), lit: new Map() }); }
  for (const b of around.balls) { const p = put(b.at); all.set(b.id, { to: normalize(p), wide: b.R / len(p), lit: new Map(around.suns.map((s) => [s.id, s.S * (len(s.at) / len(sub(s.at, b.at))) ** 2 * (b.glow ?? 1)])) }); }
  // (The world itself, at the middle: its ground's light is the world's.)
  if (host !== null) { const p = put([0, 0, 0]); all.set(host, { to: normalize(p), wide: world.R / len(p), lit: new Map(around.suns.map((s) => [s.id, s.S])) }); }
  const sky = V.skyOf(st), star = ([[1, 0, 0], [0, 0.6, 0.8], [0.3, -0.9, 0.316]] as Vec3[]).map((e) => toOwn(sky, add(add(scale(right, e[0]), scale(up, e[1])), scale(fwd, e[2]))));
  return { all, star, S: world.light(0), k };
}
/** Two of them, that they are one picture. */
function alike(a: ReturnType<typeof seen>, b: ReturnType<typeof seen>, what: string) {
  assert.deepEqual([...a.all.keys()].sort(), [...b.all.keys()].sort(), `${what}: the same bodies`);
  for (const [id, x] of a.all) {
    const y = b.all.get(id)!;
    near(len(sub(x.to, y.to)), 0, 1e-6, `${what}: the way to ${id}`); near(x.wide / y.wide, 1, 1e-6, `${what}: the size of ${id}`);
    assert.equal(x.lit.size, y.lit.size); x.lit.forEach((l, q) => near(l / y.lit.get(q)!, 1, 1e-6, `${what}: the light on ${id}`));
  }
  a.star.forEach((x, q) => near(len(sub(x, b.star[q])), 0, 1e-9, `${what}: the stars`));
}

test('when the world drawn in full changes, nothing in the sky moves: every star, sun and body to a millionth, the world itself too, and the light on each', () => {
  const rnd = lots(2);
  for (let s = 0; s < 10; s++) {
    const sys = randomSystem(rnd), c = courseFor(sys, s % 3 === 2 ? 1.7 : 1), ids = c.space.bodies.map((b) => b.id), time = T + (rnd() - 0.3) * 30000 * DAY;
    for (let k = 0; k < 4 && ids.length > 1; k++) {
      const i = ids[Math.floor(rnd() * ids.length)], j = ids.filter((x) => x !== i)[Math.floor(rnd() * (ids.length - 1))], a = c.stand(i, time)!, b = c.stand(j, time)!;
      // (Where a change comes: near the one, near the other, somewhere between the two.)
      for (const eye of [add(a.at, scale(way(rnd), 40 * a.R)), add(b.at, scale(way(rnd), 40 * b.R)), add(add(scale(a.at, 1 - rnd()), scale(b.at, rnd())), scale(way(rnd), 30 * a.R))]) {
        const cam = camera(rnd, eye), open = seen(c, null, cam, time);
        alike(seen(c, i, cam, time), open, `system ${s}, ${i} against open space`); alike(seen(c, j, cam, time), open, `system ${s}, ${j} against open space`);
      }
    }
  }
});

test('what stands round a world is where bodies.ts has it, that it may say so in one voice', () => {
  const rnd = lots(11);
  for (let s = 0; s < 12; s++) {
    const c = courseFor(randomSystem(rnd)), id = c.space.bodies[Math.floor(rnd() * c.space.bodies.length)].id, time = T + (rnd() - 0.3) * 20000 * DAY, seat = c.seat(id);
    const a = V.roundAbout(c.space, seat.world, c.stand(id, time)!, time).around, b = aroundAt(seat.world, seat.sys, time);
    // (Those two both have: which stand one in the other, and so are left out, is looked at in the whole space here, there from the world.)
    for (const x of a.balls) { const y = b.balls.find((q) => q.id === x.id); if (y) near(len(sub(x.at, y.at)) / len(y.at), 0, 1e-9, x.name); }
    assert.ok(a.balls.filter((x) => b.balls.some((y) => y.id === x.id)).length >= 0.8 * Math.max(a.balls.length, b.balls.length));
    for (const x of b.suns) { const y = a.suns.find((q) => q.id === x.id)!; near(len(sub(x.at, y.at)) / len(x.at), 0, 1e-9, x.name); near(x.R, y.R, 1e-6); assert.deepEqual([x.teffK, x.seed, x.lightSun, x.massSun, x.name], [y.teffK, y.seed, y.lightSun, y.massSun, y.name]); }
  }
});

test('open space has nothing in the camera\'s way: a speck behind it, and every body of the system round that', () => {
  const c = courseFor(randomSystem(lots(5)), 2.5), cam = camera(lots(6), [3e8, -1e8, 2e7]), o = V.openSpace(cam);
  assert.ok(dot(sub(o.stand.at, cam.eye), cam.fwd) < -900 && !o.world.air);
  assert.equal(V.roundAbout(c.space, o.world, o.stand, T).around.balls.length, c.space.bodies.length);
  // (A map of another size than its body: the space is measured by the map's, and looks the same.)
  near(seen(c, c.space.bodies[0].id, cam, T).k, 2.5, 1e-12);
  near(V.roundAbout(c.space, o.world, o.stand, T).world.light(0) / V.lightIn(c.space, cam.eye, T), 1, 1e-4, 'its light is the light where the camera is');
});

test('flights between random bodies of random systems: through none, no jolt, over the day side at the end, in four to six seconds', () => {
  const rnd = lots(3);
  let flights = 0, clear = 0, day = 0, fastest = 0;
  const fast = new Set<string>();
  for (let s = 0; s < 28; s++) {
    const c = courseFor(randomSystem(rnd)), all = c.discs(T), pick = () => all[Math.floor(rnd() * all.length)];
    for (let k = 0; k < 4; k++) {
      const a = pick(), b = pick(), h = a.R * (rnd() < 0.3 ? 1.001 : 1.1 + 5 * rnd() * rnd()), w = way(rnd), start: V.Cam = { ...camera(rnd, add(a.at, scale(w, h))), fwd: scale(w, -1), up: normalize(cross(w, [0.3, 0.4, 0.86])) };
      if (all.some((d) => len(sub(start.eye, d.at)) < 1.0001 * d.R)) continue;                   // (a start inside something: none)
      const g = V.goalAt(c, b.id, start.eye, T, ASPECT)!, f = V.planFlight(c, start, a.id, g, T), what = `system ${s}: ${a.id} to ${b.id}`;
      flights++; if (f.clear >= 1) clear++;
      assert.ok(f.seconds >= 4 && f.seconds <= 6, what);
      const N = 240, end = T + f.seconds * 1000;
      let was = V.flightAt(f, c, 0, T), wasAt = c.discs(T);
      near(len(sub(was.eye, start.eye)) / h, 0, 1e-9, `${what}: starts where the camera is`); near(len(sub(was.fwd, start.fwd)) + len(sub(was.up, start.up)), 0, 1e-9, `${what}: looking as it looks`); near(was.fov, start.fov, 1e-9);
      for (let i = 1; i <= N; i++) {
        const time = T + (end - T) * (i / N), cam = V.flightAt(f, c, i / N, time), now = c.discs(time);
        now.forEach((d, x) => { const r = passes(sub(was.eye, wasAt[x].at), sub(cam.eye, d.at)) / d.R; assert.ok(r > 0.9999, `${what}: ${r} radii from ${d.id} at ${i / N}`); });
        near(len(cam.fwd), 1, 1e-9); near(dot(cam.fwd, cam.up), 0, 1e-9);
        // (No jolt: it never turns by more than 5 degrees from one picture to the next, at 40 to 60 a second.)
        const turned = angle(was.fwd, cam.fwd) / RAD, tilted = angle(was.up, cam.up) / RAD;
        fastest = Math.max(fastest, turned * (N / f.seconds)); if (turned * (N / f.seconds) > 150) fast.add(what);
        assert.ok(turned < 5 && tilted < 6, `${what}: turns ${turned}, ${tilted} at ${i / N}`);
        was = cam; wasAt = now;
      }
      const B = c.stand(b.id, end)!, v = sub(was.eye, B.at);
      near(len(v) / len(g.off), 1, 1e-6, `${what}: as far as it should be`); near(angle(was.fwd, scale(v, -1)), 0, 1e-6, `${what}: looking at it`); near(was.fov, V.FLIGHT_FOV, 1e-9);
      // A little over half of the picture's height, where a place so near is free.
      const share = (Math.tan(Math.asin(b.R / len(v))) / Math.tan((was.fov * RAD) / 2)) * ASPECT;
      assert.ok(share < V.FILLS + 1e-6, what);
      if (!b.star) { const at = c.space.places(end), sun = c.space.stars.map((x) => sub(at.get(x.id)!, B.at)).sort((p, q) => len(p) - len(q))[0]; if (angle(sun, v) < 70 * RAD) day++; } else day++;
    }
  }
  assert.ok(flights > 90, `${flights} flights`);
  // (As a head turns, not as a whip: nearly all under 150 degrees a second at their fastest.)
  assert.ok(fast.size <= 0.05 * flights, `${fast.size} of ${flights} turn fast, up to ${fastest} degrees a second`);
  // (As far from everything, and from the stars' light, as asked: all but the few where bodies skim one another.)
  assert.ok(clear > 0.97 * flights, `${clear} of ${flights} keep clear`); assert.ok(day > 0.97 * flights, `${day} of ${flights} end over the day side`);
});

test('a flight out to where the whole system is seen ends in that very picture; one from there starts in it', () => {
  const rnd = lots(12), N = 160;
  let fast = 0, flights = 0, kept = 0, saw = 0;
  for (let s = 0; s < 20; s++) {
    const sys = randomSystem(rnd), c = courseFor(sys), all = c.discs(T), b = all[Math.floor(rnd() * all.length)], w = way(rnd), start: V.Cam = { ...camera(rnd, add(b.at, scale(w, 3 * b.R))), fwd: scale(w, -1), up: normalize(cross(w, [0.3, 0.4, 0.86])) };
    const out = V.outsideCam(ownOrbits(sys, instantOf(T), 'true', 1).map((o) => o.points.map((p) => scale(p as Vec3, A.AU_KM))), ASPECT, 40 + 30 * rnd(), 20 + 40 * rnd(), 360 * rnd());
    if (all.some((d) => len(sub(start.eye, d.at)) < 1.001 * d.R || len(sub(out.eye, d.at)) < 1.001 * d.R)) continue;
    const back = V.goalAt(c, b.id, out.eye, T, ASPECT)!;
    for (const [f, from, to] of [[V.planFlight(c, start, b.id, V.outsideGoal(out), T), start, out], [V.planFlight(c, out, 0, back, T), out, null]] as Array<[V.Flight, V.Cam, V.Cam | null]>) {
      const at = (i: number) => V.flightAt(f, c, i / N, T + (f.seconds * 1000 * i) / N), same = (x: V.Cam, y: V.Cam, what: string) => { near(len(sub(x.eye, y.eye)) / len(out.eye), 0, 1e-9, what); near(angle(x.fwd, y.fwd) + angle(x.up, y.up), 0, 1e-6, what); near(x.fov, y.fov, 1e-9, what); };
      let was = at(0), wasAt = c.discs(T), most = 0;
      same(was, from, `system ${s}: its start`);
      for (let i = 1; i <= N; i++) {
        const cam = at(i), now = c.discs(T + (f.seconds * 1000 * i) / N);
        now.forEach((d, x) => assert.ok(passes(sub(was.eye, wasAt[x].at), sub(cam.eye, d.at)) / d.R > 0.9999, `system ${s}: through ${d.id}`));
        most = Math.max(most, (angle(was.fwd, cam.fwd) / RAD) * (N / f.seconds)); was = cam; wasAt = now;
        // (On its way out what it leaves stays in the picture until it is a point.)
        const d = now.find((x) => x.id === b.id)!; if (to && V.dotsOf(cam.eye, d, cam.fov, 1916) > 2) { kept++; if (V.inView(cam, ASPECT, d)) saw++; }
      }
      if (to) same(was, to, `system ${s}: its end`);
      flights++; if (most > 150) fast++;
    }
  }
  assert.ok(flights > 24 && fast <= 0.1 * flights, `${flights} flights, ${fast} turn fast`); assert.ok(kept > 500 && saw > 0.95 * kept, `${saw} of ${kept}`);
});

test('a flight always has something to look at: at true sizes and enlarged, between two worlds, from a moon to its planet, out to the whole system (D1169, D1173)', () => {
  const { w, on, get } = project(), row = get(on), rnd = lots(77), W = 1916, H = W / ASPECT;
  /** The longest stretch of a flight with nothing in the picture but sky: no ball, no star, not what it comes to; on the way out no world at all (seconds). */
  const bare = (c: V.Course, f: V.Flight, b: number): number => {
    const N = 90; let on = 0, most = 0;
    for (let i = 0; i <= N; i++) {
      const time = T + (f.seconds * 1000 * i) / N, cam = V.flightAt(f, c, i / N, time), all = c.discs(time);
      const seen = all.some((d) => {
        const p = V.onPicture(cam, W, H, d.at), q = V.discOn(cam, W, H, d), large = V.dotsOf(cam.eye, d, cam.fov, W) > 4 && !!q && q.x + q.out > 0 && q.x - q.out < W && q.y + q.out > 0 && q.y - q.out < H;
        return large || ((!!d.star || d.id === b || !b) && !!p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H);
      });
      on = seen ? 0 : on + f.seconds / N; most = Math.max(most, on);
    }
    return most;
  };
  for (const sizes of ['true', 'enlarged'] as const) {
    const all: number[] = [];
    for (let s = 0; s < 9; s++) {
      const sys = randomSystem(rnd), space = spaceOf(w, { ...row, settings: JSON.stringify({ ...worldSettings(row), space: { catalogue: 'solar', own: sys } }) } as MapSpaceRow, sizes)!, plain = courseFor(sys), c = V.courseOf(space.space, (id) => (sys.bodies.find((b) => b.id === id)?.kind === 'star' ? null : plain.seat(id)));
      const discs = c.discs(T), lines = c.space.bodies.map((b) => Array.from({ length: 40 }, (_, i) => c.space.places(T + i * 12 * DAY).get(b.id)!)), far = V.outsideCam(lines, ASPECT);
      for (let k = 0; k < 6; k++) {
        const a = discs[Math.floor(rnd() * discs.length)], b = k === 5 ? 0 : discs[Math.floor(rnd() * discs.length)].id; if (a.id === b) continue;
        const from = V.goalAt(c, a.id, add(a.at, [a.R * 50, a.R * 30, 0]), T, ASPECT)!, cam: V.Cam = { eye: add(a.at, from.off), fwd: normalize(scale(from.off, -1)), up: from.up, fov: from.fov };
        const goal = b ? V.goalAt(c, b, V.comesFrom(c, a.id, b, cam.eye, T), T, ASPECT)! : V.outsideGoal(far);
        all.push(bare(c, V.planFlight(c, cam, a.id, goal, T), b));
      }
    }
    all.sort((x, y) => x - y);
    const tenth = all[Math.floor(0.9 * all.length)], worst = all[all.length - 1];
    assert.ok(all.length > 40 && tenth < (sizes === 'true' ? 0.7 : 0.4) && worst < (sizes === 'true' ? 1.1 : 0.7), `${sizes}: ${all.length} flights, one in ten ${tenth.toFixed(2)} s of nothing but sky, the worst ${worst.toFixed(2)}`);
  }
});

test('a second click on the way: the flight turns without a jolt, and ends at the other body', () => {
  const rnd = lots(4);
  for (let s = 0; s < 12; s++) {
    const c = courseFor(randomSystem(rnd)), ids = c.discs(T).map((d) => d.id), pick = () => ids[Math.floor(rnd() * ids.length)], a = pick(), b = ids.find((x) => x !== a)!, to = pick();
    const g0 = V.goalAt(c, a, [1e9, 0, 0], T, ASPECT)!, st = c.stand(a, T)!, start: V.Cam = { eye: add(st.at, g0.off), fwd: normalize(scale(g0.off, -1)), up: g0.up, fov: g0.fov };
    const f = V.planFlight(c, start, a, V.goalAt(c, b, start.eye, T, ASPECT)!, T), share = 0.15 + 0.8 * rnd(), at = T + f.seconds * 1000 * share;
    const n = V.turnFlight(f, share, c, (eye) => V.goalAt(c, to, eye, at, ASPECT), at)!;
    const was = V.flightAt(f, c, share, at), now = V.flightAt(n, c, 0, at), size = Math.min(...c.discs(at).map((d) => len(sub(was.eye, d.at)) - d.R));
    near(len(sub(was.eye, now.eye)) / size, 0, 1e-6, 'the same place'); near(len(sub(was.fwd, now.fwd)) + len(sub(was.up, now.up)), 0, 1e-6, 'the same look');
    // (And the same speed, against how near it is to things: a thousandth of a second before and after.)
    const h = 0.001, v0 = scale(sub(was.eye, V.flightAt(f, c, share - h / f.seconds, at).eye), 1 / h), v1 = scale(sub(V.flightAt(n, c, h / n.seconds, at).eye, now.eye), 1 / h);
    near(len(sub(v0, v1)) / Math.max(len(v0), size), 0, 0.03, 'the same speed');
    let last = now, lastAt = c.discs(at);
    for (let i = 1; i <= 200; i++) {
      const time = at + n.seconds * 1000 * (i / 200), cam = V.flightAt(n, c, i / 200, time), d = c.discs(time);
      d.forEach((x, k) => assert.ok(passes(sub(last.eye, lastAt[k].at), sub(cam.eye, x.at)) / x.R > 0.9999, `system ${s}: through ${x.id}`));
      last = cam; lastAt = d;
    }
    const B = c.stand(to, at + n.seconds * 1000)!;
    near(angle(last.fwd, sub(B.at, last.eye)), 0, 1e-6, 'at the other body');
  }
});

test('which world is drawn in full: the largest in the picture, the one the camera is at counting double; none in open space', () => {
  const of = (o: Record<number, number>) => new Map(Object.entries(o).map(([k, v]) => [Number(k), v])), all = () => true, at = (id: number) => ({ from: id, to: id, share: 1 });
  assert.deepEqual(V.stageOf(of({ 1: 0.4, 2: 7 }), all, at(1)), { full: null, small: [2] }, 'both small: open space');
  assert.deepEqual(V.stageOf(of({ 1: 15, 2: 24 }), all, at(1)), { full: 1, small: [2] }); assert.deepEqual(V.stageOf(of({ 1: 15, 2: 33 }), all, at(1)), { full: 2, small: [1] });
  assert.deepEqual(V.stageOf(of({ 1: 15, 2: 400 }), (id) => id === 1, at(2)), { full: 1, small: [] }, 'not before its pictures are ready');
  assert.deepEqual(V.stageOf(of({ 1: 50, 2: 400, 3: 30, 4: 20 }), all, at(2)), { full: 2, small: [1, 3] }, 'two small ones at most');
  assert.deepEqual(V.stageOf(of({ 1: Infinity, 2: Infinity }), all, at(9)), { full: 1, small: [2] });
  // (D1240) A system opened at a world whose ground is still on its way, and left for another: drawn from afar as if it had come, it threw an error at every frame.
  assert.deepEqual(V.stageOf(of({ 1: 50, 2: 400, 3: 30 }), all, at(2), 2, (id) => id !== 1), { full: 2, small: [3] }, 'one still awaited has no picture for its ball');
  assert.deepEqual(V.stageOf(of({ 1: 400, 2: 50 }), all, at(1), 2, (id) => id !== 1), { full: 1, small: [2] }, '...but is seen in full where the camera is at it');
  // On a flight from one to the other it goes over once, and does not come back.
  let was = 1, turns = 0;
  for (let i = 0; i <= 100; i++) { const s = i / 100, now = V.stageOf(of({ 1: 300 * (1 - s) + 20, 2: 300 * s + 20 }), all, { from: 1, to: 2, share: s }).full!; if (now !== was) turns++; was = now; }
  assert.equal(turns, 1); assert.equal(was, 2);
  const d: V.Disc = { id: 1, at: [0, 0, 0], R: 100, star: false };
  near(V.dotsOf([0, 0, 1000], d, 90, 2000), 1000 * (100 / Math.sqrt(1000 ** 2 - 100 ** 2)), 1e-9); assert.equal(V.dotsOf([0, 0, 50], d, 90, 2000), Infinity);
});

test('the eye closes for a star at the star itself, and nowhere else', () => {
  const star = (id: number) => id === 1, at = (from: number, to: number, share: number) => V.closedFor({ from, to, share }, star);
  assert.equal(at(1, 1, 1), 1); assert.equal(at(1, 1, 0), 1); assert.equal(at(2, 1, 1), 1); assert.equal(at(2, 1, 0.5), 0); assert.equal(at(1, 2, 0), 1); assert.equal(at(1, 2, 0.5), 0); assert.equal(at(2, 3, 0.9), 0); assert.equal(at(0, 0, 1), 0);
});

test('from outside: every orbit in the picture, close about it; places, orbits\' lines cut behind the camera and behind bodies', () => {
  const rnd = lots(7), W = 1916, H = 1118;
  for (let s = 0; s < 10; s++) {
    const sys = randomSystem(rnd), lines = ownOrbits(sys, instantOf(T), 'true', 1).map((o) => o.points.map((p) => scale(p as Vec3, A.AU_KM))), c = V.outsideCam(lines, W / H);
    const all = lines.flat().map((p) => V.onPicture(c, W, H, p)!);
    assert.ok(all.every((p) => p && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H));
    // (As large as it can be: across or up and down it takes all it may, and stands in the middle.)
    const side = ([0, 1] as const).map((i) => { const x = all.map((p) => p[i] / [W, H][i] - 0.5); return [Math.min(...x), Math.max(...x)]; });
    assert.ok(side.some(([a, b]) => Math.abs(a + 0.45) < 1e-3 && Math.abs(b - 0.45) < 1e-3), JSON.stringify(side));
    const mid = V.onPicture(c, W, H, [0, 0, 0])!; assert.ok(mid[0] > 0 && mid[0] < W && mid[1] > 0 && mid[1] < H);
    for (const l of lines) assert.equal(V.lineShown(c, W, H, l, []).length, 1, 'whole');
  }
  // A line that goes behind the camera, and one a ball stands before.
  const cam: V.Cam = { eye: [0, 0, 0], fwd: [1, 0, 0], up: [0, 0, 1], fov: 60 }, ring = Array.from({ length: 181 }, (_, i): Vec3 => [100 * Math.cos(i * 2 * RAD), 100 * Math.sin(i * 2 * RAD), 5]);
  const parts = V.lineShown(cam, W, H, ring, []);
  assert.equal(parts.length, 2); assert.ok(parts.flat().every((p) => p.every(Number.isFinite)));
  const cut = V.lineShown(cam, W, H, [[100, -50, 0], [100, 50, 0]], [{ at: [50, 0, 0], R: 10 }]);
  assert.equal(cut.length, 2); near(cut[0][cut[0].length - 1][0], W / 2 + ((10 / Math.sqrt(50 ** 2 - 10 ** 2)) / Math.tan(30 * RAD)) * (W / 2), 1);
  // (A body on its own orbit, of which a piece is a thousand times as long as the body is wide: nothing missing beside it, and none of it behind.)
  for (let k = 0; k < 40; k++) {
    const rnd2 = lots(100 + k), body = { at: [1000, 0, 0] as Vec3, R: 0.02 + 0.2 * rnd2() }, turn = way(rnd2), far = body.R / Math.sin((2 + 6 * rnd2()) * RAD), from = add(body.at, scale(way(rnd2), far)), eye: V.Cam = { eye: from, fwd: normalize(sub(body.at, from)), up: normalize(cross(sub(body.at, from), turn)), fov: 58 };
    const own = [sub(body.at, scale(turn, 300)), body.at, add(body.at, scale(turn, 300))], o = V.discOn(eye, W, H, body)!, got = V.lineShown(eye, W, H, own, [body]), side = angle(turn, eye.fwd) / RAD;
    if (side < 25 || side > 155) continue;
    const edges = got.flatMap((r) => [r[0], r[r.length - 1]]).map((p) => Math.hypot(p[0] - o.x, p[1] - o.y)).filter((r) => r < 1.5 * o.out);
    assert.ok(got.length >= 1 && edges.length >= 1, `case ${k}`);
    // (The half that goes away behind it comes out at its rim; the other comes out of the ball before it.)
    assert.ok(edges.some((r) => Math.abs(r - o.out) < 0.01 * o.out + 0.5), `case ${k}: ${edges} against ${o.out}`);
  }
  assert.equal(V.hidden([0, 0, 0], [100, 0, 0], [{ at: [50, 0, 0], R: 10 }]), true); assert.equal(V.hidden([0, 0, 0], [100, 0, 0], [{ at: [150, 0, 0], R: 10 }]), false); assert.equal(V.hidden([0, 0, 0], [100, 0, 0], [{ at: [-50, 0, 0], R: 10 }]), false);
  // (D1254) Standing on a world: a moon a degree under the horizon is behind the ground, one a degree over it is not.
  const over = (up: number): [number, number, number] => [6371.5 + 384400 * Math.sin((up * Math.PI) / 180), 384400 * Math.cos((up * Math.PI) / 180), 0], ground = [{ at: [0, 0, 0] as [number, number, number], R: 6371 }];
  assert.equal(V.hidden([6371.5, 0, 0], over(-2), ground), true); assert.equal(V.hidden([6371.5, 0, 0], over(1), ground), false);
});

test('a body counts as in the picture whenever some of it can be there; its disc is the oval the lens makes of it', () => {
  const rnd = lots(9), W = 1916, H = 1118;
  let both = 0, ovals = 0;
  for (let k = 0; k < 2000; k++) {
    const c = camera(rnd, scale(way(rnd), 500)), d = { at: scale(way(rnd), 400 * rnd()), R: 5 + 60 * rnd() ** 3 }, seen = V.inView(c, W / H, d);
    // (Points of its rim and its middle: is any of them in the picture? A corner's worth more may be counted in, never less.)
    const to = sub(d.at, c.eye), a = normalize(cross(to, way(rnd))), b = normalize(cross(to, a)), rim = Array.from({ length: 72 }, (_, i): Vec3 => add(d.at, add(scale(a, d.R * Math.cos(i * 5 * RAD)), scale(b, d.R * Math.sin(i * 5 * RAD)))));
    const any = [d.at, ...rim].some((p) => { const q = V.onPicture(c, W, H, p); return !!q && q[0] >= 0 && q[0] <= W && q[1] >= 0 && q[1] <= H; });
    if (any) { assert.ok(seen, `case ${k}`); both++; }
    if (!any && dot(to, c.fwd) < -d.R) assert.ok(!seen, `case ${k}: behind`);
    // (Its oval on the picture: the farthest any place of its edge is from the oval's middle, along it and across.)
    const o = V.discOn(c, W, H, d);
    if (!o || len(to) < 1.2 * d.R) continue;
    const s = d.R / len(to), edge = Array.from({ length: 180 }, (_, i): Vec3 => add(c.eye, add(scale(normalize(to), Math.sqrt(1 - s * s)), add(scale(a, s * Math.cos(i * 2 * RAD)), scale(b, s * Math.sin(i * 2 * RAD)))))).map((p) => V.onPicture(c, W, H, p)!);
    const u = edge.map((q) => { const x = q[0] - o.x, y = q[1] - o.y; return [(x * Math.cos(o.turn) + y * Math.sin(o.turn)) / o.out, (y * Math.cos(o.turn) - x * Math.sin(o.turn)) / o.across]; });
    for (const [p, q] of u) near(p * p + q * q, 1, 1e-6, `case ${k}: its oval`);
    ovals++;
  }
  assert.ok(both > 40 && ovals > 400, `${both}, ${ovals}`);
});

test('names on the picture: none covers another or a disc, those that count most first, and none flickers', () => {
  const rnd = lots(8), W = 1916, H = 1118;
  for (let k = 0; k < 20; k++) {
    const all: V.Named[] = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, x: W * (0.3 + 0.4 * rnd()), y: H * (0.3 + 0.4 * rnd()), rx: 30 * rnd() ** 4, ry: 0, w: 40 + 60 * rnd(), h: 16, rank: Math.floor(3 * rnd()) })).map((n) => ({ ...n, ry: n.rx * (0.7 + 0.3 * rnd()) }));
    const got = V.namesShown(all, W, H), of = new Map(all.map((n) => [n.id, n])), box = got.map((n) => [n.x, n.y, n.x + of.get(n.id)!.w, n.y + of.get(n.id)!.h]);
    box.forEach((a, i) => box.slice(i + 1).forEach((b) => assert.ok(!(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]))));
    for (const n of got) for (const o of all) if (o.id !== n.id && o.rx > 2) assert.ok(Math.hypot(Math.max(n.x - o.x, 0, o.x - n.x - of.get(n.id)!.w) / o.rx, Math.max(n.y - o.y, 0, o.y - n.y - 16) / o.ry) >= 1, 'over a disc');
    assert.ok(got.length > 8 && got.length <= 30);
    // The same bodies a dot further on: the same names, each where it was against its body.
    const next = V.namesShown(all.map((n) => ({ ...n, x: n.x + 1 })), W, H, got);
    assert.deepEqual(new Set(next.map((n) => n.id)), new Set(got.map((n) => n.id)));
    for (const n of next) { const w = got.find((g) => g.id === n.id)!; near(n.x - w.x, 1, 1e-9); near(n.y, w.y, 1e-9); }
  }
  const two: V.Named[] = [{ id: 1, x: 500, y: 500, rx: 0, ry: 0, w: 900, h: 16, rank: 1 }, { id: 2, x: 505, y: 500, rx: 0, ry: 0, w: 900, h: 16, rank: 0 }];
  assert.equal(V.namesShown(two.map((n) => ({ ...n, h: 700 })), 1000, 1000)[0]?.id ?? 2, 2, 'the one that counts more');
});

test('the list: stars, then planets from the middle outward with their moons under them; the world it opens on', () => {
  const b = (id: number, kind: V.Listed['kind'], au: number, around = 0, map: string | null = null): V.Listed => ({ id, name: `B${id}`, kind, around, au, map, worn: !!map });
  const all = [b(5, 'planet', 4), b(1, 'star', 0), b(3, 'planet', 1), b(6, 'moon', 0.002, 3), b(7, 'moon', 0.001, 3, 'm7'), b(8, 'planet', 2, 0, 'm8'), b(9, 'moon', 0.001, 77)], rows = V.worldList(all);
  assert.deepEqual(rows.map((r) => [r.id, r.moons.map((m) => m.id)]), [[1, []], [3, [7, 6]], [8, []], [5, []]]);
  assert.equal(V.opensOn(rows), 8, 'the first planet with a map');
  assert.equal(V.opensOn(rows, 5), 5, 'the one looked at last'); assert.equal(V.opensOn(rows, 6), 6); assert.equal(V.opensOn(rows, 99), 8, 'one that is gone');
  assert.equal(V.opensOn(V.worldList(all.filter((x) => x.id !== 8))), 7, 'a moon with a map, where no planet has one');
  assert.equal(V.opensOn(V.worldList(all.map((x) => ({ ...x, worn: false })))), 3, 'the first planet, where the globe can wear no map'); assert.equal(V.opensOn(V.worldList(all.filter((x) => x.kind === 'star'))), 1); assert.equal(V.opensOn([]), null);
});

test('nothing breaks: an empty system, one without a star, a body round one that is gone, one without a place', () => {
  const none = V.courseOf({ stars: [], bodies: [], places: () => new Map() }, () => null);
  assert.deepEqual(none.discs(T), []); assert.equal(none.stand(1001, T), null); assert.equal(V.goalAt(none, 1001, [0, 0, 0], T, ASPECT), null);
  assert.equal(V.lightIn(none.space, [0, 0, 0], T), 0); assert.ok(len(V.outsideCam([], ASPECT).eye) > 0);
  const start: V.Cam = { eye: [1e8, 0, 0], fwd: [-1, 0, 0], up: [0, 0, 1], fov: 46 };
  // (Out to where the whole is seen: from open space, over nothing.)
  const out = V.planFlight(none, start, 0, { id: 0, off: [0, -3e8, 2e8], up: [0, 0, 1], fov: 46 }, T), end = V.flightAt(out, none, 1, T);
  assert.deepEqual(end.eye, [0, -3e8, 2e8]); near(angle(end.fwd, scale(end.eye, -1)), 0, 1e-9);
  // No star: worlds round the middle. The flight works; over the side it comes from.
  const planet = (id: number, au: number, around = 0, kind: 'planet' | 'moon' = 'planet'): OwnBody => ({ id, kind, name: `P${id}`, around, orbit: { au, e: 0, tilt: 0, node: 0, peri: 0, start: 10 * id }, radiusKm: 5000, color: '#888888' });
  const dark = courseFor({ bodies: [planet(1001, 1), planet(1002, 2), planet(1003, 0.001, 1002, 'moon')], next: 1004 }), g = V.goalAt(dark, 1003, [1e8, 1e8, 0], T, ASPECT)!, f = V.planFlight(dark, start, 1001, g, T);
  for (let i = 0; i <= 50; i++) { const k = V.flightAt(f, dark, i / 50, T); assert.ok([...k.eye, ...k.fwd, ...k.up, k.fov].every(Number.isFinite)); }
  assert.ok(Number.isFinite(V.roundAbout(dark.space, dark.seat(1001).world, dark.stand(1001, T)!, T).world.light(0))); assert.ok(seen(dark, null, start, T).all.size === 3);
  // A planet whose star is gone goes round the middle (own-system.ts); a moon whose planet is gone has no place: it is left out.
  const lost = courseFor({ bodies: [planet(1001, 1, 1099), planet(1002, 2), planet(1003, 0.001, 1098, 'moon')], next: 1004 });
  assert.ok(lost.discs(T).some((d) => d.id === 1001)); assert.ok(!lost.discs(T).some((d) => d.at.some((x) => !Number.isFinite(x))));
  const odd = V.courseOf({ stars: [], bodies: lost.space.bodies, places: () => new Map([[1001, [NaN, 0, 0] as Vec3], [1002, [1, 2, 3] as Vec3]]) }, () => null);
  assert.deepEqual(odd.discs(T).map((d) => d.id), [1002]);
  // A body taken away during a flight to it: the camera is somewhere, and stays outside everything.
  let gone = false;
  const c = courseFor(randomSystem(lots(9))), keep = V.courseOf({ ...c.space, places: (t) => { const p = new Map(c.space.places(t)); if (gone) p.delete(c.space.bodies[0].id); return p; } }, () => null);
  const h = V.planFlight(keep, start, 0, V.goalAt(keep, c.space.bodies[0].id, start.eye, T, ASPECT)!, T); gone = true;
  assert.ok(V.flightAt(h, keep, 0.7, T + 1).eye.every(Number.isFinite));
});

// ---------------------------------------------------------------- from the project (src/ui/globe-system.ts)
/** A project with a system: a star, two worlds and a moon with maps, a giant with a moon without. */
function project(starless = false) {
  const w = new World(); cmd.seedProject(w, 'Earth');
  const on = cmd.createSpaceMap(w, 'Home', 'solar', undefined, undefined, true).result, get = (id: string) => w.get('map_space', id)!;
  if (!starless) addOwnBody(w, on, { kind: 'star', name: 'Sol' });
  const add1 = (b: Parameters<typeof addOwnBody>[2], map = false) => { const r = addOwnBody(w, on, b).result; return { id: r.id, map: map ? createBodyMap(w, on, r.id, 7).result : null }; };
  const terra = add1({ kind: 'planet', name: 'Terra' }, true), luna = add1({ kind: 'moon', name: 'Luna', around: terra.id }, true), vesper = add1({ kind: 'planet', name: 'Vesper', orbit: { au: 0.7, start: 100 }, radiusKm: 5200 }, true);
  const giant = add1({ kind: 'planet', name: 'Magnus', orbit: { au: 5, start: 200 }, radiusKm: 60_000 }), io = add1({ kind: 'moon', name: 'Io', around: giant.id, orbit: { au: 400_000 / A.AU_KM } });
  return { w, on, get, terra, luna, vesper, giant, io };
}

test('from the project: the system a map stands in, its worlds and their maps, a globe for each map; nothing of it is changed', () => {
  const { w, on, get, terra, luna, vesper, giant, io } = project(), rows = () => JSON.stringify(w.all('map_space')), before = rows();
  assert.deepEqual([systemHere(w, get(on))!.on.id, systemHere(w, get(on))!.home], [on, null]);
  assert.deepEqual([systemHere(w, get(luna.map!))!.on.id, systemHere(w, get(luna.map!))!.home], [on, luna.id]);
  assert.equal(systemHere(w, w.all('map_space').find((m) => m.name === 'Earth')), null, 'a map with no link'); assert.equal(systemHere(w, null), null);
  const list = V.worldList(listedOf(w, get(on)));
  assert.deepEqual(list.map((r) => [r.name, r.map, r.worn, r.moons.map((m) => [m.name, m.map])]), [['Sol', null, false, []], ['Vesper', vesper.map, true, []], ['Terra', terra.map, true, [['Luna', luna.map]]], ['Magnus', null, false, [['Io', null]]]]);
  assert.equal(V.opensOn(list), vesper.id);
  const s = spaceOf(w, get(on))!, c = V.courseOf(s.space, s.seat);
  assert.deepEqual(c.discs(T).map((d) => d.id).sort(), ownSystemOn(get(on))!.bodies.map((b) => b.id).sort()); assert.equal(s.lent, null);
  assert.ok(s.seat(terra.id) && s.seat(luna.id) && !s.seat(giant.id) && !s.seat(io.id)); assert.equal(s.seat(terra.id)!.world.R, c.discs(T).find((d) => d.id === terra.id)!.R);
  // (The light where it stands is the light its map was made with.)
  near(V.lightIn(s.space, c.stand(terra.id, T)!.at, T) / s.seat(terra.id)!.world.light(A.moment(new Date(T)).jdTT), 1, 0.04);
  // Each orbit's line runs through its body.
  for (const l of s.lines(T)) { const p = c.space.places(T).get(l.id)!, o = c.space.places(T).get(l.around) ?? [0, 0, 0]; assert.ok(Math.min(...l.points.map((q) => len(sub(q, p)))) < 1e-6 * Math.max(len(sub(p, o)), 1), `${l.id}`); }
  assert.equal(rows(), before, 'nothing changed');
  // The body taken away: its map is as one never linked, and so is one whose link still names it; the flight there ends nowhere, and nothing breaks.
  const old = get(luna.map!);
  removeOwnBody(w, on, luna.id);
  assert.equal(systemHere(w, get(luna.map!)), null); assert.equal(systemHere(w, old), null); assert.equal(mapOfBody(w, on, luna.id), null);
  const after = spaceOf(w, get(on))!; assert.equal(after.seat(luna.id), null); assert.equal(V.courseOf(after.space, after.seat).stand(luna.id, T), null);
  assert.equal(V.opensOn(V.worldList(listedOf(w, get(on))), luna.id), vesper.id);
});

test('a map of the real Earth as a world of an own system: the globe wears the Earth there, as large as its map, lit by that system\'s star (D1187)', () => {
  const { w, on, get, terra, giant } = project(), earth = (name: string) => cmd.createWorld(w, name, 6371.0088, 'natural-earth').result, link = (map: string, body: number, name: string) => linkMap(w, { spaceId: map, on, link: { kind: 'body', body, name } });
  const mine = earth('My Earth'), blank = cmd.createWorld(w, 'A blank ball', 6371.0088).result, flat = cmd.createFlatMap(w, 'A sheet', 1000).result;
  assert.deepEqual([mine, blank, flat, on, terra.map!].map((id) => isEarthMap(get(id))), [true, false, false, false, false]); assert.equal(isEarthMap(null), false);
  // The blank map first, then the Earth's: the globe takes the one it can wear; an invented planet's still before it.
  link(blank, giant.id, 'Magnus'); assert.deepEqual([mapOfBody(w, on, giant.id)!.id, listedOf(w, get(on)).find((b) => b.id === giant.id)!.worn], [blank, false]);
  link(mine, giant.id, 'Magnus'); assert.deepEqual([mapOfBody(w, on, giant.id)!.id, listedOf(w, get(on)).find((b) => b.id === giant.id)!.worn], [mine, true]);
  link(earth('Another'), terra.id, 'Terra'); assert.equal(mapOfBody(w, on, terra.id)!.id, terra.map);
  const s = spaceOf(w, get(on))!, seat = s.seat(giant.id)!, own = s.seat(terra.id)!;
  assert.deepEqual([seat.world.wears, seat.world.id, seat.world.R, seat.world.deck], ['earth', 'invented', 6371.0088, null]); assert.equal(own.world.wears, undefined);
  assert.deepEqual(seat.world.air, {}, 'the Earth\'s own air');
  // It turns in a day of 24 hours, leaning as the Earth leans.
  const turned = (h: number) => { const f = seat.world.axes(A.moment(new Date(T + h * 3_600_000)).jdTT).frame; return f; }, a = turned(0), b = turned(24), q = turned(6);
  assert.ok(Math.max(...a.map((x, i) => Math.abs(x - b[i]))) < 0.03 && Math.max(...a.map((x, i) => Math.abs(x - q[i]))) > 0.5);
  assert.deepEqual([systemHere(w, get(mine))!.on.id, systemHere(w, get(mine))!.home], [on, giant.id]);
  // Its picture as a small ball comes with the app, and is the one its record names.
  const file = readFileSync('data/globe/earth-face.webp'), rec = (JSON.parse(readFileSync('data/datasets.json', 'utf8')) as Array<{ id: string; sources: Array<{ file: string; sha256: string }> }>).find((d) => d.id === 'earth-clouds-sss')!;
  assert.equal(createHash('sha256').update(file).digest('hex'), rec.sources.find((f) => f.file === 'earth-face.webp')!.sha256);
});

test('a system without a star is lit all the same, a little one of a planet and its moons too; an empty one is empty', () => {
  const { w, on, get, terra } = project(true), s = spaceOf(w, get(on))!, c = V.courseOf(s.space, s.seat);
  assert.equal(s.lent!.id, LENT); assert.ok(!listedOf(w, get(on)).some((r) => r.id === LENT), 'it is no world of the list');
  near(V.lightIn(s.space, c.stand(terra.id, T)!.at, T), 1, 0.04); assert.equal(V.roundAbout(c.space, s.seat(terra.id)!.world, c.stand(terra.id, T)!, T).around.suns.length, 1);
  const mid = new World(); cmd.seedProject(mid, 'Earth');
  const o = cmd.createSpaceMap(mid, 'Alone', 'solar', undefined, undefined, true).result, empty = spaceOf(mid, mid.get('map_space', o)!)!;
  assert.deepEqual(V.worldList(listedOf(mid, mid.get('map_space', o)!)), []); assert.deepEqual(empty.lines(T), []); assert.deepEqual(empty.space.bodies, []);
  const planet = addOwnBody(mid, o, { kind: 'planet', name: 'One', orbit: { au: 0 } }).result.id; addOwnBody(mid, o, { kind: 'moon', name: 'Its moon', around: planet });
  const one = spaceOf(mid, mid.get('map_space', o)!)!, at = one.space.places(T);
  assert.ok(len(at.get(LENT)!) > 0.05 * A.AU_KM, 'the light stands off the planet in the middle');
  assert.equal(spaceOf(w, get(terra.map!)), null, 'a map that is no system');
});

test('sizes enlarged: no two bodies meet, every moon beside its planet, each line through its body, every world as well lit as the next; and nothing in the sky moves at a change of world there either', () => {
  const rnd = lots(12);
  for (let s = 0; s < 14; s++) {
    // (A row as the project has it, the system by lot; every third with planets round a star that is not in the middle.)
    const sys = randomSystem(rnd), stars = sys.bodies.filter((b) => b.kind === 'star');
    if (s % 3 === 0) sys.bodies.filter((b) => b.kind === 'planet').slice(0, 2).forEach((b, i) => { b.around = stars[stars.length - 1].id; b.orbit = { ...b.orbit, au: 0.05 * (i + 1) }; });
    const { w, on, get } = project(), row = get(on), own = { ...row, settings: JSON.stringify({ ...worldSettings(row), space: { catalogue: 'solar', own: sys } }) } as MapSpaceRow;
    assert.equal(ownSystemOn(own)!.bodies.length, sys.bodies.length);
    const big = spaceOf(w, own, 'enlarged')!, c = V.courseOf(big.space, () => null);
    // (D1209) Drawn larger, a planet still says how large it is of itself: whether one can stand on it goes by that.
    for (const b of spaceOf(w, own)!.space.bodies) { assert.equal(big.space.ownR!(b.id), b.R); assert.ok(big.space.bodies.find((x) => x.id === b.id)!.R > b.R); }
    for (let k = 0; k < 6; k++) {
      const time = T + rnd() * 9000 * DAY, all = c.discs(time);
      for (const a of all) for (const b of all) if (a.id < b.id) {
        // (Orbits that cross, or stars that all but touch, can bring two together: those by lot do not run so close otherwise.)
        const x = sys.bodies.find((q) => q.id === a.id)!, y = sys.bodies.find((q) => q.id === b.id)!, far = (q: OwnBody) => [q.orbit.au * (1 - q.orbit.e), q.orbit.au * (1 + q.orbit.e)], [p, q] = [far(x), far(y)];
        if (x.around === y.around && x.around === 0 && Math.max(p[0], q[0]) <= Math.min(p[1], q[1])) continue;
        assert.ok(len(sub(a.at, b.at)) > a.R + b.R, `system ${s}: ${x.name} and ${y.name}, ${len(sub(a.at, b.at)) / (a.R + b.R)}`);
      }
      for (const m of sys.bodies.filter((b) => b.kind === 'moon')) { const d = all.find((x) => x.id === m.id)!, of = all.find((x) => x.id === m.around)!; assert.ok(len(sub(d.at, of.at)) < 8 * of.R && d.R < 0.51 * of.R); }
      // (About a world, and about open space: what the drawing works out for each ball, by every star's light and distance.)
      for (const d of all.filter((x) => !x.star).slice(0, 2)) for (const o of [V.openSpace(camera(rnd, add(d.at, scale(way(rnd), 9 * d.R)))), { world: globeOf(sys.bodies.find((b) => b.id === d.id)!), stand: V.plainStand(d) }]) {
        const r = V.roundAbout(big.space, o.world, o.stand, time);
        near(r.world.light(0), 1, 1e-12); near(r.around.suns.reduce((m, x) => m + x.S, 0), 1, 1e-9);
        for (const b of r.around.balls) near(b.glow! * r.around.suns.reduce((m, x) => m + x.S * (Math.max(len(x.at), x.R) / Math.max(len(sub(x.at, b.at)), x.R)) ** 2, 0), 1, 1e-9);
      }
      for (const l of big.lines(time)) { const d = all.find((x) => x.id === l.id)!; assert.ok(Math.min(...l.points.map((q) => len(sub(q, d.at)))) < 0.02 * d.R, `the line of ${l.id}`); }
    }
    const planets = sys.bodies.filter((b) => b.kind === 'planet'), seat = (b: OwnBody): V.Seat => ({ world: globeOf(b), sys: { ...systemRound(sys, b.id)!, places: big.space.places } }), full = V.courseOf(big.space, (id) => { const b = planets.find((x) => x.id === id); return b ? seat(b) : null; });
    if (planets.length > 1) {
      const both = { ...full, seat: (id: number) => seat(planets.find((x) => x.id === id)!) }, [p, q] = planets, cam = camera(rnd, add(full.stand(p.id, T)!.at, scale(way(rnd), 40 * full.stand(p.id, T)!.R)));
      alike(seen(both, p.id, cam, T), seen(both, q.id, cam, T), `system ${s} enlarged`);
    }
  }
});

test('sizes enlarged: worlds whose orbits lie close together are as large as the others, further apart (D1172); those further out stay further out; the star keeps room for its glow', () => {
  const ask = (au: number[], more: Partial<OwnBody>[] = []): OwnSystem => ({ next: 2000, bodies: [
    { id: 1001, kind: 'star', name: 'Star', around: 0, orbit: { au: 0, e: 0, tilt: 0, node: 0, peri: 0, start: 0 }, radiusKm: 696000, color: '#ffffff' } as OwnBody,
    ...au.map((x, i): OwnBody => ({ id: 1002 + i, kind: 'planet', name: `P${i}`, around: 0, orbit: { au: x, e: 0.02, tilt: 0, node: 0, peri: 0, start: 70 * i }, radiusKm: 6400, color: '#88aacc', ...more[i] })) ] });
  const { w, on, get } = project(), row = get(on), of = (sys: OwnSystem) => spaceOf(w, { ...row, settings: JSON.stringify({ ...worldSettings(row), space: { catalogue: 'solar', own: sys } }) } as MapSpaceRow, 'enlarged')!;
  const drawn = (sys: OwnSystem) => { const s = of(sys), at = s.space.places(T); return s.space.bodies.map((b) => ({ R: b.R, far: len(at.get(b.id)!) })); };
  const wide = drawn(ask([0.4, 1, 2.2, 5])), close = drawn(ask([0.02, 1, 1.05, 1.1, 5]));
  for (const all of [wide, close]) {
    const last = all[all.length - 1].far;
    for (const b of all) { near(b.R / all[0].R, 1, 1e-9, 'one size for worlds of one size'); assert.ok(b.R / last > 0.015, `large enough to know its map: ${b.R / last} of the outermost orbit`); }
    for (let i = 1; i < all.length; i++) assert.ok(all[i].far - all[i - 1].far > 2 * all[0].R, 'further out, and clear of the one before');
  }
  const s = of(ask([0.02, 1, 5])), star = s.space.starR!(1001)!;
  assert.ok(drawn(ask([0.02, 1, 5]))[0].far > 1.6 * star, 'the innermost stands clear of its star\'s glow');
  // (Two whose orbits cross are small beside one that has its way to itself; ten planets are ten worlds still.)
  const crossing = drawn(ask([1, 1.1, 4], [{ orbit: { au: 1, e: 0.4, tilt: 0, node: 0, peri: 0, start: 0 } } as Partial<OwnBody>])); assert.ok(crossing[0].R < 0.5 * crossing[2].R);
  const ten = drawn(ask([0.3, 0.5, 0.8, 1.1, 1.5, 2, 2.6, 3.3, 4.1, 5])); assert.ok(ten.every((b) => b.R / ten[9].far > 0.015), `ten: ${ten[0].R / ten[9].far}`);
});

test('a world\'s face as a ball: the light of what each place stands for, from a picture of any size; its colour from afar is its map\'s under its air', () => {
  const lin = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const W = 2048, H = 1024, px = new Uint8ClampedArray(W * H * 4);
  // (Black and white by turns to the west, red to the east.)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px.set(x < W / 2 ? ((x + y) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255]) : [200, 30, 10, 255], 4 * (y * W + x));
  const f = faceOf({ width: W, height: H, data: px }), at = (x: number, y: number) => [...f.data.slice(4 * (y * FACE_W + x), 4 * (y * FACE_W + x) + 3)].map(lin);
  assert.deepEqual([f.width, f.height, f.data.length], [FACE_W, FACE_H, FACE_W * FACE_H * 4]);
  // (As the globe's own drawing reads the ground's colours: white sends back 0.94, 200 (30 + 30 + 48) of 255 times 1.1.)
  const red = (108 * 1.1) / 255, green = (30 * (30 / 110) * 1.1) / 255;
  near(at(10, 100)[0], 0.47, 0.005, 'half the light, not half the number'); near(at(400, 100)[0], red, 0.005); near(at(400, 100)[1], green, 0.002);
  near(f.mean[0], (0.47 + red) / 2, 0.005); near(f.mean[1], (0.47 + green) / 2, 0.005);
  for (const [w, h] of [[300, 150], [512, 256], [7, 3]]) { const p = new Uint8ClampedArray(w * h * 4).fill(128), k = faceOf({ width: w, height: h, data: p }); assert.ok(k.data.every((v, i) => v === (i % 4 === 3 ? 255 : k.data[0]))); near(lin(k.data[0]), ((30 + 18 * 0.6) * 1.1) / 255, 0.003); }
  // (Without air its ground's own colour; the more air, the bluer; as bright as white, its light apart.)
  const mean: Vec3 = [0.3, 0.2, 0.1], lum = (c: Vec3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], bare = V.afar(mean, [0, 0, 0]);
  near(lum(bare.hue), 1, 1e-12); near(bare.albedo, lum(mean), 1e-12); near(bare.hue[0] / bare.hue[2], 3, 1e-9);
  const under = (bar: number) => V.airDepth(inventedWorld({ name: '', R: 6371, tiltDeg: 0, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: bar, gravityEarth: 1, scaleHeightKm: 8, star: { lightSun: 1, teffK: 5772, S: 1, seed: 1 } })), blue = [0, 0.3, 1, 3].map((p) => { const a = V.afar(mean, under(p)); near(lum(a.hue), 1, 1e-12); return a.hue[2] / a.hue[0]; });
  assert.deepEqual(under(0), [0, 0, 0]); assert.ok(blue.every((b, i) => !i || b > blue[i - 1]), JSON.stringify(blue));
});

test('(D1248) with sizes enlarged each star shines as large as it is shown, its surface as bright as its own; at true sizes by its light and distance', () => {
  const rnd = lots(1248); let pairs = 0;
  for (let i = 0; i < 40; i++) {
    const c = courseFor(randomSystem(rnd)), own = new Map(c.space.stars.map((s) => [s.id, starRadiusKm(s.lightSun, s.teffK)])), swell = new Map(c.space.stars.map((s) => [s.id, 1 + 60 * rnd()]));
    const large: V.Space = { ...c.space, even: true, starR: (id) => own.get(id)! * swell.get(id)! };
    for (const b of c.space.bodies) for (const [sp, shown] of [[c.space, false], [large, true]] as const) {
      const st = c.stand(b.id, T)!, { suns } = V.roundAbout(sp, c.seat(b.id).world, st, T).around;
      near(suns.reduce((m, x) => m + x.S, 0) / V.lightIn(sp, st.at, T), 1, 1e-9, 'all of the light');
      const by = suns.map((x) => ({ x, light: x.S * len(x.at) ** 2, L: x.lightSun * (shown ? swell.get(x.id)! ** 2 : 1), face: (x.S * len(x.at) ** 2) / x.R ** 2, self: x.lightSun / own.get(x.id)! ** 2, far: len(x.at) > x.R }));
      for (const o of by.slice(1)) if (o.far && by[0].far) { near((o.light / by[0].light) / (o.L / by[0].L), 1, 1e-6, 'by its light'); near((o.face / by[0].face) / (o.self / by[0].self), 1, 1e-6, 'its surface'); pairs++; }
    }
  }
  assert.ok(pairs > 40, `${pairs} pairs of stars`);
});
