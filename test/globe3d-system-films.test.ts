// (D1253) The three ready films of a solar system of the user's own (system-films.ts): past its worlds, a year of one seen
// from outside, an eclipse from the ground. Each frame goes by the film's time alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/globe3d/astro.ts';
import type { Vec3 } from '../src/globe3d/astro.ts';
import * as V from '../src/globe3d/system-view.ts';
import * as F from '../src/globe3d/system-films.ts';
import { SystemCamera, OUTSIDE, type OwnSystem as Told } from '../src/globe3d/system-flight.ts';
import { inventedWorld } from '../src/globe3d/worlds.ts';
import { aroundAt, nextMeeting } from '../src/globe3d/bodies.ts';
import { meetingView } from '../src/globe3d/sky.ts';
import { toOwn } from '../src/globe3d/worlds.ts';
import { instantOf, systemRound } from '../src/ui/globe-bodies.ts';
import { ownOrbits, periodDays, type OwnSystem } from '../src/space/own-system.ts';

const { sub, len, dot, normalize } = A, RAD = Math.PI / 180, T = Date.parse('2026-06-21T06:00:00Z'), ASPECT = 16 / 9, DAY = 86_400_000;
const o = (au: number, more = {}) => ({ au, e: 0, tilt: 0, node: 0, peri: 0, start: 0, ...more });
// Two stars; about the first a planet with a moon, a second planet and a giant far out; one planet round the second star.
const system = { bodies: [
  { id: 1, kind: 'star', name: 'Vesh', around: 0, orbit: o(0), radiusKm: 0, color: '#fff', star: 'G' },
  { id: 2, kind: 'planet', name: 'Home', around: 1, orbit: o(1), radiusKm: 6371, color: '#6fa8ff' },
  { id: 3, kind: 'moon', name: 'Ashen', around: 2, orbit: o(384_400 / A.AU_KM, { tilt: 5, start: 40 }), radiusKm: 1737, color: '#d8d4cc' },
  { id: 4, kind: 'planet', name: 'Pale', around: 1, orbit: o(1.7, { start: 200 }), radiusKm: 6050, color: '#e8d8b0' },
  { id: 5, kind: 'planet', name: 'Goram', around: 1, orbit: o(9, { start: 150 }), radiusKm: 66000, color: '#d9b98a' },
  { id: 6, kind: 'star', name: 'Vesh B', around: 1, orbit: o(60, { start: 90 }), radiusKm: 0, color: '#fa6', star: 'K' },
  { id: 7, kind: 'planet', name: 'Lone', around: 6, orbit: o(0.5), radiusKm: 5000, color: '#aaa' }], next: 8 } as unknown as OwnSystem;
function told(sys: OwnSystem): Told {
  const any = systemRound(sys, 2)!, by = new Map(sys.bodies.map((b) => [b.id, b])), seats = new Map<number, V.Seat>();
  const world = (b: OwnSystem['bodies'][number]) => inventedWorld({ name: b.name, R: b.radiusKm, tiltDeg: 20, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 });
  return {
    key: 'k', space: { stars: any.stars, bodies: any.bodies, places: any.places }, mark: () => null,
    seat: (id) => { const b = by.get(id); if (!b || b.kind === 'star') return null; if (!seats.has(id)) seats.set(id, { world: world(b), sys: systemRound(sys, id)! }); return seats.get(id)!; },
    lines: (time) => ownOrbits(sys, instantOf(time), 'true', 1).map((l) => ({ id: l.id, around: by.get(l.id)!.around, color: l.color, points: l.points.map((p) => A.scale(p as Vec3, A.AU_KM)) })),
  };
}
const START = { pos: [20000, 0, 0] as Vec3, fwd: [-1, 0, 0] as Vec3, up: [0, 0, 1] as Vec3, fov: 58 };

test('past worlds: the one the camera is at first, each as long as the others, the flights no longer than eight seconds; the parts fill the film', () => {
  assert.deepEqual(F.filmOrder([1, 2, 3], 2), [2, 1, 3]); assert.deepEqual(F.filmOrder([1, 2, 3], OUTSIDE), [1, 2, 3]);
  for (const [ids, at, seconds] of [[[2, 3, 4], OUTSIDE, 20], [[2, 3, 4], 2, 20], [[2], 2, 5], [[2], OUTSIDE, 60], [[2, 3, 4, 5, 7], 3, 30]] as const) {
    const legs = F.filmLegs(ids, seconds, at), end = legs[legs.length - 1];
    assert.ok(Math.abs(end.from + end.fly + end.stay - seconds) < 1e-9, 'to the film\'s end');
    legs.forEach((l, i) => { assert.ok(l.fly <= 8 && l.stay > 0 && l.id === ids[i]); if (i) assert.ok(Math.abs(l.from - (legs[i - 1].from + legs[i - 1].fly + legs[i - 1].stay)) < 1e-9); });
    assert.equal(legs[0].fly === 0, ids[0] === at, 'no flight to where it is');
  }
});

test('past worlds: from frame to frame the camera never jumps, looks at each world where it stays there, and is never inside one', () => {
  const t = told(system), sys = new SystemCamera(t, OUTSIDE), clock = (s: number) => T + s * 600_000, legs = F.filmLegs([2, 3, 4, 1], 32, OUTSIDE);
  let was: F.FilmAt = { at: OUTSIDE, left: OUTSIDE, view: sys.arrival(OUTSIDE, START, T, ASPECT) }, before: V.Cam | null = null;
  for (const leg of legs) {
    const shot = F.legShot(sys, leg, was, clock, ASPECT), n = Math.round((leg.fly + leg.stay) * 30);
    for (let i = 0; i < n; i++) {
      const { view, time } = shot(i / 30), cam = sys.cam(view, time);
      assert.equal(time, clock(leg.from + i / 30));
      const discs = sys.course.discs(time), near = Math.min(...discs.map((d) => len(sub(cam.eye, d.at)) - d.R)); assert.ok(near > 0, 'outside every world');
      if (before) assert.ok(Math.acos(Math.min(1, dot(cam.fwd, before.fwd))) / RAD < 9, `turned at ${leg.id}, ${i}`);
      if (i > leg.fly * 30 + 1) { const at = sys.stand(time, leg.id).at; assert.ok(Math.acos(Math.min(1, dot(cam.fwd, normalize(sub(at, cam.eye))))) / RAD < 12, 'looks at it'); }
      before = cam; was = { at: leg.id, left: leg.id, view };
    }
    assert.equal(sys.at, leg.id); assert.equal(sys.flight, null);
  }
});

test('past worlds: from a view that does not show the first of them, or from its ground, the film begins with a look at it', () => {
  const t = told(system), sys = new SystemCamera(t, 2), good = sys.arrival(2, START, T, ASPECT), away = { ...good, fwd: A.scale(good.fwd, -1) }, ground = { ...good, pos: A.scale(normalize(good.pos), A.R_EARTH + 0.002) };
  for (const [view, same] of [[good, true], [away, false], [ground, false]] as const) {
    sys.stands(2, 2);
    const v = F.legShot(sys, F.filmLegs([2, 3], 16, 2)[0], { at: 2, left: 2, view }, () => T, ASPECT)(0).view, cam = sys.cam(v, T), at = sys.stand(T, 2);
    assert.ok(dot(cam.fwd, normalize(sub(at.at, cam.eye))) > 0.98 && len(sub(cam.eye, at.at)) > 1.5 * at.R); assert.equal(len(sub(v.pos, view.pos)) < 1, same);
  }
});

test('a year from outside: whose, all of its orbit in the picture all the year with what goes round near it, the star it goes round in the middle, also of the second star', () => {
  const t = told(system), sys = new SystemCamera(t, OUTSIDE);
  assert.equal(F.yearOf(sys, 2), 2); assert.equal(F.yearOf(sys, 3), 2, 'a moon: its planet\'s'); assert.equal(F.yearOf(sys, 6), 7, 'a star: its first planet\'s'); assert.equal(F.yearOf(sys, OUTSIDE), 7, 'outside: the nearest to its star');
  // (As the panel makes them, planets go round the system's middle.)
  const plain = { bodies: system.bodies.slice(0, 4).map((b) => (b.around === 1 ? { ...b, around: 0 } : b)), next: 8 } as OwnSystem, one = new SystemCamera(told(plain), OUTSIDE);
  assert.deepEqual([OUTSIDE, 1, 2, 3, 4].map((x) => F.yearOf(one, x)), [2, 2, 2, 2, 4]);
  const { view: v0 } = F.yearShot(one, 2, 20, T, 365.25, ASPECT)(10); assert.ok(V.onPicture(one.cam(v0, T), 1920, 1080, [0, 0, 0]));
  for (const [id, seen, gone] of [[2, [4], [5]], [7, [], [2]]] as const) {
    const days = periodDays(system, system.bodies.find((b) => b.id === id)!), shot = F.yearShot(sys, id, 20, T, days, ASPECT);
    let far = 0;
    for (let i = 0; i <= 60; i++) {
      const { view, time } = shot(i / 3), cam = sys.cam(view, time), lines = t.lines(time), on = (x: number) => lines.find((l) => l.id === x)!.points.map((p) => V.onPicture(cam, 1920, 1080, p));
      assert.ok(Math.abs(time - (T + (i / 60) * days * DAY)) < 1);
      for (const x of [id, ...seen]) for (const p of on(x)) assert.ok(p && p[0] > 0 && p[0] < 1920 && p[1] > 0 && p[1] < 1080, `${x} in the picture`);
      const own = on(id).map((p) => p![0]); far = Math.max(far, (Math.max(...own) - Math.min(...own)) / 1920);
      for (const x of gone) assert.ok(on(x).some((p) => !p || p[0] < 0 || p[0] > 1920 || p[1] < 0 || p[1] > 1080), 'what is far out is not what the picture is made for');
    }
    assert.ok(far > 0.4, `it fills the picture (${far})`);
    const a = sys.stand(T, id).at, b = sys.stand(T + days * DAY, id).at, s = sys.stand(T, id === 7 ? 6 : 1).at, e = sys.stand(T + days * DAY, id === 7 ? 6 : 1).at;
    assert.ok(Math.acos(Math.min(1, dot(normalize(sub(a, s)), normalize(sub(b, e))))) / RAD < 0.5, 'once round');
  }
});

test('an eclipse from the ground: from the first touch to the last, the greatest moment in the middle, a quarter of the film while the star is hidden or a ring; the star in the picture\'s middle, no jump', () => {
  const w = inventedWorld({ name: 'Home', R: 6371, tiltDeg: 20, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 }), round = systemRound(system, 2)!, f = (t: number) => w.axes(A.moment(new Date(t)).jdTT).frame;
  let from = T, seen = 0, whole = 0;
  for (let k = 0; k < 40 && seen < 6; k++) {
    const next = nextMeeting(w, round, { front: 3, back: 1 }, from, 1, 60)!, m = F.filmable(next, aroundAt(w, round, next.time), w.R); from = next.time + DAY;
    if (!m) continue;
    seen++;
    const first = meetingView(m, aroundAt(w, round, m.time), (v) => toOwn(f(m.time), v), w.R, 'ground'), pos = A.scale(first.pos, w.R / A.R_EARTH), up = normalize(first.pos);
    const at = (t: number): F.Pass => { const a = aroundAt(w, round, t), s = a.suns.find((x) => x.id === 1)!, b = a.balls.find((x) => x.id === 3)!; return { star: { at: sub(toOwn(f(t), s.at), pos), R: s.R }, ball: { at: sub(toOwn(f(t), b.at), pos), R: b.R } }; };
    const high = (t: number) => Math.asin(dot(normalize(at(t).star.at), up)), c = F.eclipseClock(at, high, m.time, 20), shot = F.eclipseShot(first, m.time, at, f, c.clock);
    assert.ok(high(m.time) > 4.9 * RAD, 'the star is well up');
    assert.ok(Math.abs(c.clock(10) - m.time) < 1); assert.ok(c.clock(0) < m.time - 60_000 && c.clock(20) > m.time + 60_000);
    // At its ends the discs do not touch, or the star is at the horizon; just inside they do.
    for (const s of [0, 20]) assert.ok(F.gaps(at(c.clock(s))).touch > -1e-5 || high(c.clock(s)) < 1 * RAD, `${s}: ${F.gaps(at(c.clock(s))).touch}, ${high(c.clock(s)) / RAD}`);
    assert.ok(F.gaps(at(m.time)).touch < 0);
    let hidden = 0, was: Vec3 | null = null, before = -Infinity;
    for (let i = 0; i <= 600; i++) {
      const { view, time } = shot(i / 30), star = normalize(at(time).star.at);
      assert.ok(time > before, 'the clock only goes on'); before = time;
      assert.ok(Math.acos(Math.min(1, dot(view.fwd, star))) < 1e-6 && Math.abs(len(sub(view.pos, first.pos))) < 1e-9);
      if (was) assert.ok(Math.acos(Math.min(1, dot(view.up, was))) / RAD < 6, 'its up turns with the sky'); was = view.up;
      if (F.gaps(at(time)).inner < 0) hidden++;
    }
    if (c.whole > 30_000) { whole++; assert.ok(hidden > 130 && hidden < 170, `hidden or a ring in ${hidden} of 600 pictures`); }
  }
  assert.ok(seen >= 4 && whole >= 3, `${seen}, ${whole}`);
});
