// The user's own solar system on the globe (step 6a, D1150): one space for all its worlds. The turning between two worlds'
// globes, there and back; nothing in the sky moves when the world drawn in full changes; flights between random bodies of
// random systems pass through none and end where they should; a second click on the way; the system seen from outside, the
// names and the orbits' lines on the picture; the list of worlds; and that nothing breaks where something is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/globe3d/astro.ts';
import type { Vec3 } from '../src/globe3d/astro.ts';
import { inventedWorld, toOwn, toWorld } from '../src/globe3d/worlds.ts';
import * as V from '../src/globe3d/system-view.ts';
import { instantOf, systemRound } from '../src/ui/globe-bodies.ts';
import { ownOrbits, STAR_CLASSES, type OwnBody, type OwnSystem } from '../src/space/own-system.ts';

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

/** What the globe draws, as the camera sees it: the way to each star and body (right, up, forward), how large it looks, the light on it; and a sky's star. */
function seen(c: V.Course & { seat(id: number): V.Seat }, host: number, cam: V.Cam, time: number, hollow: boolean) {
  const st = c.stand(host, time)!, seat = c.seat(host), { world, around } = V.roundAbout(c.space, seat, st, time, hollow), v = V.viewOf(st, cam);
  // (As scene.ts has it: the view, on the world's own turning axes in the Earth's units, turned onto the globe's axes, in the world's km.)
  const f = world.axes(A.moment(new Date(time)).jdTT).frame, K = world.R / A.R_EARTH, eye = scale(toWorld(f, v.pos), K), fwd = toWorld(f, v.fwd), up = toWorld(f, v.up), right = cross(fwd, up);
  const put = (at: Vec3) => { const d = sub(at, eye); return [dot(d, right), dot(d, up), dot(d, fwd)] as Vec3; };
  const all = new Map<number, { to: Vec3; wide: number; lit: Map<number, number> }>();   // (lit: by each star; the suns come brightest first, another order for each world)
  for (const s of around.suns) { const p = put(s.at); all.set(s.id, { to: normalize(p), wide: s.R / len(p), lit: new Map() }); }
  for (const b of around.balls) { const p = put(b.at); all.set(b.id, { to: normalize(p), wide: b.R / len(p), lit: new Map(around.suns.map((s) => [s.id, s.S * (len(s.at) / len(sub(s.at, b.at))) ** 2])) }); }
  const sky = V.skyOf(st), star = ([[1, 0, 0], [0, 0.6, 0.8], [0.3, -0.9, 0.316]] as Vec3[]).map((e) => toOwn(sky, add(add(scale(right, e[0]), scale(up, e[1])), scale(fwd, e[2]))));
  return { all, star };
}

test('when the world drawn in full changes, nothing in the sky moves: every star, sun and body to a millionth, and its light', () => {
  const rnd = lots(2);
  for (let s = 0; s < 10; s++) {
    const sys = randomSystem(rnd), c = courseFor(sys, s % 3 === 2 ? 1.7 : 1), ids = c.space.bodies.map((b) => b.id), time = T + (rnd() - 0.3) * 30000 * DAY;
    for (let k = 0; k < 4 && ids.length > 1; k++) {
      const i = ids[Math.floor(rnd() * ids.length)], j = ids.filter((x) => x !== i)[Math.floor(rnd() * (ids.length - 1))], a = c.stand(i, time)!, b = c.stand(j, time)!;
      // (Where the change comes: somewhere between the two.)
      const cam = camera(rnd, add(add(scale(a.at, 1 - rnd()), scale(b.at, rnd())), scale(way(rnd), 30 * a.R)));
      const A0 = seen(c, i, cam, time, true), B0 = seen(c, j, cam, time, true);
      assert.deepEqual([...A0.all.keys()].sort(), [...B0.all.keys()].sort(), 'the same bodies, both worlds among them');
      for (const [id, x] of A0.all) {
        const y = B0.all.get(id)!;
        near(len(sub(x.to, y.to)), 0, 1e-6, `the way to ${id}`);
        near(x.wide / y.wide, 1, 1e-6, `the size of ${id}`);
        assert.equal(x.lit.size, y.lit.size); x.lit.forEach((l, q) => near(l / y.lit.get(q)!, 1, 1e-6, `the light on ${id}`));
      }
      A0.star.forEach((x, q) => near(len(sub(x, B0.star[q])), 0, 1e-9, 'the stars'));
    }
  }
});

test('a world drawn in full is not among the balls round it; the others are, and it looks as large as its ball did', () => {
  const c = courseFor(randomSystem(lots(5)), 2.5), id = c.space.bodies[0].id, st = c.stand(id, T)!, cam = camera(lots(6), add(st.at, [9 * st.R, 0, 0]));
  assert.ok(!seen(c, id, cam, T, false).all.has(id));
  assert.equal(seen(c, id, cam, T, false).all.size + 1, seen(c, id, cam, T, true).all.size);
  // (The world stands at the middle of its own axes: its radius against the view's distance is its size in the picture.)
  near(A.R_EARTH / len(V.viewOf(st, cam).pos), seen(c, id, cam, T, true).all.get(id)!.wide, 1e-12);
});

test('flights between random bodies of random systems: through none, no jolt, over the day side at the end, in four to six seconds', () => {
  const rnd = lots(3);
  let flights = 0, clear = 0, day = 0;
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
        // (No jolt: from one picture to the next, at 40 to 60 a second, it never turns by more than 16 degrees.)
        assert.ok(angle(was.fwd, cam.fwd) < 16 * RAD && angle(was.up, cam.up) < 24 * RAD, `${what}: turns ${angle(was.fwd, cam.fwd) / RAD}, ${angle(was.up, cam.up) / RAD} at ${i / N}`);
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
  // (As far from everything, and from the stars' light, as asked: all but the few where bodies skim one another.)
  assert.ok(clear > 0.97 * flights, `${clear} of ${flights} keep clear`); assert.ok(day > 0.97 * flights, `${day} of ${flights} end over the day side`);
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
    // (And the same speed, against how near it is to things: a hundredth of a second before and after.)
    const h = 0.01, v0 = scale(sub(was.eye, V.flightAt(f, c, share - h / f.seconds, at).eye), 1 / h), v1 = scale(sub(V.flightAt(n, c, h / n.seconds, at).eye, now.eye), 1 / h);
    near(len(sub(v0, v1)) / Math.max(len(v0), size), 0, 0.12, 'the same speed');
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

test('which world is drawn in full: the largest in the picture, none in open space, no to and fro at the edge', () => {
  const of = (o: Record<number, number>) => new Map(Object.entries(o).map(([k, v]) => [Number(k), v]));
  assert.equal(V.fullOf(null, of({ 1: 5, 2: 8 })), null);
  assert.equal(V.fullOf(null, of({ 1: 5, 2: V.FULL_FROM })), 2);
  assert.equal(V.fullOf(null, of({ 1: 5, 2: 400 }), () => false), null, 'not before its pictures are ready');
  assert.equal(V.fullOf(2, of({ 2: V.FULL_UNTIL + 0.1, 1: 3 })), 2);
  assert.equal(V.fullOf(2, of({ 2: V.FULL_UNTIL - 0.1, 1: 3 })), null);
  // (Two alike, a pair of worlds: the one that is drawn stays until the other is clearly larger.)
  assert.equal(V.fullOf(1, of({ 1: 50, 2: 60 })), 1); assert.equal(V.fullOf(2, of({ 1: 60, 2: 50 })), 2); assert.equal(V.fullOf(1, of({ 1: 50, 2: 63 })), 2);
  assert.equal(V.fullOf(7, of({ 1: 50 })), 1, 'one that is gone');
  const d: V.Disc = { id: 1, at: [0, 0, 0], R: 100, star: false };
  near(V.dotsOf([0, 0, 1000], d, 90, 2000), 1000 * (100 / Math.sqrt(1000 ** 2 - 100 ** 2)), 1e-9); assert.equal(V.dotsOf([0, 0, 50], d, 90, 2000), Infinity);
});

test('from outside: every orbit in the picture, close about it; places, orbits\' lines cut behind the camera and behind bodies', () => {
  const rnd = lots(7), W = 1916, H = 1118;
  for (let s = 0; s < 10; s++) {
    const sys = randomSystem(rnd), lines = ownOrbits(sys, instantOf(T), 'true', 1).map((o) => o.points.map((p) => scale(p as Vec3, A.AU_KM))), c = V.outsideCam(lines, W / H);
    const all = lines.flat().map((p) => V.onPicture(c, W, H, p)!);
    assert.ok(all.every((p) => p && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H));
    assert.ok(Math.max(...all.map((p) => Math.max(Math.abs(p[0] / W - 0.5), Math.abs(p[1] / H - 0.5)))) > 0.44, 'as large as it can be');
    for (const l of lines) assert.equal(V.lineShown(c, W, H, l, []).length, 1, 'whole');
  }
  // A line that goes behind the camera, and one a ball stands before.
  const cam: V.Cam = { eye: [0, 0, 0], fwd: [1, 0, 0], up: [0, 0, 1], fov: 60 }, ring = Array.from({ length: 181 }, (_, i): Vec3 => [100 * Math.cos(i * 2 * RAD), 100 * Math.sin(i * 2 * RAD), 5]);
  const parts = V.lineShown(cam, W, H, ring, []);
  assert.equal(parts.length, 2); assert.ok(parts.flat().every((p) => p.every(Number.isFinite)));
  const cut = V.lineShown(cam, W, H, [[100, -50, 0], [100, 50, 0]], [{ at: [50, 0, 0], R: 10 }]);
  assert.equal(cut.length, 2); near(cut[0][cut[0].length - 1][0], W / 2 + ((10 / Math.sqrt(50 ** 2 - 10 ** 2)) / Math.tan(30 * RAD)) * (W / 2) * 0.98, 8);
  assert.equal(V.hidden([0, 0, 0], [100, 0, 0], [{ at: [50, 0, 0], R: 10 }]), true); assert.equal(V.hidden([0, 0, 0], [100, 0, 0], [{ at: [150, 0, 0], R: 10 }]), false); assert.equal(V.hidden([0, 0, 0], [100, 0, 0], [{ at: [-50, 0, 0], R: 10 }]), false);
});

test('names on the picture: none covers another or a disc, those that count most first, and none flickers', () => {
  const rnd = lots(8), W = 1916, H = 1118;
  for (let k = 0; k < 20; k++) {
    const all: V.Named[] = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, x: W * (0.3 + 0.4 * rnd()), y: H * (0.3 + 0.4 * rnd()), r: 30 * rnd() ** 4, w: 40 + 60 * rnd(), h: 16, rank: Math.floor(3 * rnd()) }));
    const got = V.namesShown(all, W, H), of = new Map(all.map((n) => [n.id, n])), box = got.map((n) => [n.x, n.y, n.x + of.get(n.id)!.w, n.y + of.get(n.id)!.h]);
    box.forEach((a, i) => box.slice(i + 1).forEach((b) => assert.ok(!(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]))));
    assert.ok(got.length > 8 && got.length <= 30);
    // The same bodies a dot further on: the same names, each where it was against its body.
    const next = V.namesShown(all.map((n) => ({ ...n, x: n.x + 1 })), W, H, got);
    assert.deepEqual(new Set(next.map((n) => n.id)), new Set(got.map((n) => n.id)));
    for (const n of next) { const w = got.find((g) => g.id === n.id)!; near(n.x - w.x, 1, 1e-9); near(n.y, w.y, 1e-9); }
  }
  const two: V.Named[] = [{ id: 1, x: 500, y: 500, r: 0, w: 900, h: 16, rank: 1 }, { id: 2, x: 505, y: 500, r: 0, w: 900, h: 16, rank: 0 }];
  assert.equal(V.namesShown(two.map((n) => ({ ...n, h: 700 })), 1000, 1000)[0]?.id ?? 2, 2, 'the one that counts more');
});

test('the list: stars, then planets from the middle outward with their moons under them; the world it opens on', () => {
  const b = (id: number, kind: V.Listed['kind'], au: number, around = 0, map: string | null = null): V.Listed => ({ id, name: `B${id}`, kind, around, au, map });
  const all = [b(5, 'planet', 4), b(1, 'star', 0), b(3, 'planet', 1), b(6, 'moon', 0.002, 3), b(7, 'moon', 0.001, 3, 'm7'), b(8, 'planet', 2, 0, 'm8'), b(9, 'moon', 0.001, 77)], rows = V.worldList(all);
  assert.deepEqual(rows.map((r) => [r.id, r.moons.map((m) => m.id)]), [[1, []], [3, [7, 6]], [8, []], [5, []]]);
  assert.equal(V.opensOn(rows), 8, 'the first planet with a map');
  assert.equal(V.opensOn(rows, 5), 5, 'the one looked at last'); assert.equal(V.opensOn(rows, 6), 6); assert.equal(V.opensOn(rows, 99), 8, 'one that is gone');
  assert.equal(V.opensOn(V.worldList(all.filter((x) => x.id !== 8))), 7, 'a moon with a map, where no planet has one');
  assert.equal(V.opensOn(V.worldList(all.filter((x) => !x.map))), 3, 'the first planet'); assert.equal(V.opensOn(V.worldList(all.filter((x) => x.kind === 'star'))), 1); assert.equal(V.opensOn([]), null);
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
  assert.ok(Number.isFinite(V.roundAbout(dark.space, dark.seat(1001), dark.stand(1001, T)!, T).world.light(0)));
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
