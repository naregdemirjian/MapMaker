// (Step 7, D1185) Outward from a solar system of the user's own, along the links the user made: which maps the globe goes out
// to and where the system stands on them; how one gives way to the next; the camera on its long ways, by a click and by the
// wheel: that it sets out from where it was and comes home there, passes through nothing and does not jump; and that a system
// linked no further is as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/globe3d/astro.ts';
import type { Vec3 } from '../src/globe3d/astro.ts';
import * as V from '../src/globe3d/system-view.ts';
import * as O from '../src/globe3d/outward.ts';
import { AU_KM, LY_KM } from '../src/globe3d/far.ts';
import { SystemCamera, OUTSIDE, type OwnSystem as Told } from '../src/globe3d/system-flight.ts';
import { inventedWorld } from '../src/globe3d/worlds.ts';
import { instantOf, systemRound } from '../src/ui/globe-bodies.ts';
import { outwardOf } from '../src/ui/globe-outward.ts';
import { ownOrbits, STAR_CLASSES, type OwnBody, type OwnSystem } from '../src/space/own-system.ts';
import { spaceScene } from '../src/space/scene.ts';
import { placeOf } from '../src/space/space-view.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';
import { World } from '../src/world-model/world.ts';
import { instant } from '../src/core-time/index.ts';
import { linkMap } from '../src/domain/links.ts';
import { addOwnBody } from '../src/domain/own-system.ts';
import * as cmd from '../src/domain/commands.ts';

const { sub, scale, dot, len } = A, RAD = Math.PI / 180, T = Date.parse('2026-12-24T12:00:00Z'), ASPECT = 938 / 936;
const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} against ${b} (within ${tol})`);
const off = (a: Vec3, b: Vec3) => Math.acos(Math.min(1, Math.max(-1, dot(a, b) / len(a) / len(b)))) / RAD;

/** A star, three planets and a moon, as the globe is told of it, linked to a star map and that to a galaxy (`beyond`). */
function told(beyond: O.Level[] = []): Told {
  const orbit = (au: number, start: number) => ({ au, e: 0.03, tilt: 2, node: 30, peri: 60, start }), g = STAR_CLASSES.find((c) => c.id === 'G')!;
  const bodies = [
    { id: 1001, kind: 'star', name: 'Asta', around: 0, orbit: orbit(0, 0), radiusKm: g.radiusKm, color: g.color, star: g.id },
    { id: 1002, kind: 'planet', name: 'Tirra', around: 0, orbit: orbit(1, 100), radiusKm: 6371, color: '#4f86c6' },
    { id: 1003, kind: 'moon', name: 'Pim', around: 1002, orbit: orbit(260000 / AU_KM, 60), radiusKm: 1100, color: '#b9b2a6' },
    { id: 1004, kind: 'planet', name: 'Kesh', around: 0, orbit: orbit(1.55, 168), radiusKm: 5200, color: '#c98a4b' },
    { id: 1005, kind: 'planet', name: 'Oro', around: 0, orbit: orbit(3.4, 290), radiusKm: 64000, color: '#d9b27c' },
  ] as OwnBody[], sys: OwnSystem = { bodies, next: 1006 }, any = systemRound(sys, 1002)!, by = new Map(bodies.map((b) => [b.id, b]));
  const world = (b: OwnBody) => inventedWorld({ name: b.name, R: b.radiusKm, tiltDeg: 20, dayHours: 30, yearDays: 400, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 }), seats = new Map<number, V.Seat>();
  return {
    key: 'k', name: 'The Asta system', beyond, space: { stars: any.stars, bodies: any.bodies, places: any.places }, mark: () => null,
    seat: (id) => { const b = by.get(id); if (!b || b.kind === 'star') return null; if (!seats.has(id)) seats.set(id, { world: world(b), sys: systemRound(sys, id)! }); return seats.get(id)!; },
    lines: (time) => ownOrbits(sys, instantOf(time), 'true', 1).map((o) => ({ id: o.id, around: by.get(o.id)!.around, color: o.color, points: o.points.map((p) => scale(p as Vec3, A.AU_KM)) })),
  };
}
const LEVELS: O.Level[] = [
  { id: -2, kind: 'stars', at: O.fromGalactic([-14 * LY_KM, 9 * LY_KM, -5 * LY_KM]), R: 50 * LY_KM },
  { id: -3, kind: 'galaxy', at: O.fromGalactic([21000 * LY_KM, 9000 * LY_KM, -60 * LY_KM]), R: 60000 * LY_KM },
];
/** The view a flight to a body, or a click on it, leaves the camera at. */
const at = (sys: SystemCamera, id: number) => { sys.at = id; return sys.arrival(id, sys.view({ eye: [3 * AU_KM, 0, 2 * AU_KM], fwd: [-1, 0, 0], up: [0, 0, 1], fov: 58 }, T), T, ASPECT); };

test('the galaxy’s axes on the system’s are square to one another to the last digit: what is turned there and back at a galaxy’s distance stands where it stood', () => {
  const p: Vec3 = [1.23e17, -2.1e17, 3.3e15], q = O.toGalactic(O.fromGalactic(p));
  assert.ok(len(sub(p, q)) < 200, `${len(sub(p, q))} km off`);
  near(len(O.fromGalactic([1, 0, 0])), 1, 1e-15); near(dot(O.fromGalactic([1, 0, 0]), O.fromGalactic([0, 1, 0])), 0, 1e-15);
});

test('each map comes once the one before has been seen whole, and goes only where another follows; nothing jumps', () => {
  const edge = 7.5 * AU_KM, r = O.rangesOf(LEVELS, edge);
  assert.ok(r[0].in[0] >= 4 * edge && r[0].in[1] <= LEVELS[0].R / 10, 'the star map is wholly in well within it');
  assert.ok(r[1].in[0] >= 4 * LEVELS[0].R && r[0].out![0] >= 4 * LEVELS[0].R, 'the galaxy comes once the star map has been seen whole'); assert.equal(r[1].out, null, 'the last stays');
  let was = O.shownAt(1e6, LEVELS, r, edge); assert.deepEqual(was, { shares: [0, 0], points: 1, gain: 1, lines: 1, mark: 0, gone: false }, 'in the system nothing is changed');
  for (let l = 6; l < 18.6; l += 0.01) {
    const s = O.shownAt(10 ** l, LEVELS, r, edge);
    for (const k of ['points', 'gain', 'lines', 'mark'] as const) near(s[k], was[k], 0.06, `${k} at 1e${l.toFixed(2)} km`);
    s.shares.forEach((x, i) => near(x, was.shares[i], 0.06, `map ${i}`));
    assert.ok(!(s.gone && s.lines > 0.01), 'no lines without their worlds');
    // (Where its star is not marked by a star map, the system is.)
    if (s.lines < 0.05 && s.shares[0] < 0.02) assert.ok(s.mark > 0.8, `where is the system at 1e${l.toFixed(2)} km?`);
    was = s;
  }
  assert.deepEqual([O.levelAt(edge, r), O.levelAt(10 * LY_KM, r), O.levelAt(1e5 * LY_KM, r)], [-1, 0, 1]);
  assert.deepEqual(O.shownAt(1e18, [], [], edge), { shares: [], points: 1, gain: 1, lines: 1, mark: 0, gone: false }, 'linked no further: nothing ever');
});

test('a flight to a map further out sets out from the world as it stands, passes through nothing, has home in the picture all the way out, and ends with all of the map in it', () => {
  for (const from of [1002, 1003, 1005, 1001, OUTSIDE]) for (const to of [-2, -3]) {
    const sys = new SystemCamera(told(LEVELS), from), view0 = at(sys, from), cam0 = sys.cam(view0, T), l = LEVELS.find((x) => x.id === to)!;
    assert.ok(sys.fly(to, view0, T, ASPECT));
    const f = sys.flight!.f, discs = sys.course.discs(T); let was: V.Cam | null = null, far = 0;
    assert.ok(f.seconds >= 4 && f.seconds <= 9.01, `${f.seconds} s`);
    for (let i = 0; i <= 600; i++) {
      const view = sys.step(i === 600 ? 1 : i ? f.seconds / 600 : 0, T), cam = sys.cam(view, T);
      if (!i) { const R = sys.stand(T, from).R; assert.ok(len(sub(cam.eye, cam0.eye)) < 1e-6 * R + 1, `sets out ${len(sub(cam.eye, cam0.eye))} km from where it was`); assert.ok(off(cam.fwd, cam0.fwd) < 1e-4); }
      for (const d of discs) assert.ok(len(sub(cam.eye, d.at)) > 1.0005 * d.R, 'through a world');
      if (was) assert.ok(off(was.fwd, cam.fwd) < 1.6, `turned ${off(was.fwd, cam.fwd)}° in one picture`);
      if (was && far > 60 * AU_KM) assert.ok(len(cam.eye) > 0.999 * far, 'out of the system only outward');
      if (from === OUTSIDE || far > 60 * AU_KM) { const h = V.onPicture(cam, 938, 936, [0, 0, 0]); assert.ok(h && h[0] > 0 && h[0] < 938 && h[1] > 0 && h[1] < 936, `home is out of the picture after ${((i / 600) * f.seconds).toFixed(1)} s from ${from} to ${to}`); }
      far = Math.max(far, len(cam.eye)); was = cam;
    }
    assert.equal(sys.flight, null); assert.equal(sys.at, to);
    // All of it in the picture, not small, looked at from above.
    const cam = was!, edge = O.outline(l).flat().map((p) => V.onPicture(cam, 938, 936, A.add(l.at, O.fromGalactic(p))));
    assert.ok(edge.every((p) => p && p[0] > 0 && p[0] < 938 && p[1] > 0 && p[1] < 936), 'all of it is seen');
    assert.ok(Math.max(...edge.map((p) => p![0])) - Math.min(...edge.map((p) => p![0])) > 700, 'and it fills the picture');
    assert.ok(O.toGalactic(sub(cam.eye, l.at))[2] > 0.3 * l.R, 'from above its plane');
  }
});

test('home again: a flight from the galaxy to a world ends as any flight to it; given up on the way, the wheel leads home', () => {
  const sys = new SystemCamera(told(LEVELS), 1002), view0 = at(sys, 1002); sys.fly(-3, view0, T, ASPECT);
  let view = sys.step(60, T); assert.equal(sys.at, -3);
  assert.ok(sys.fly(1002, view, T, ASPECT)); const f = sys.flight!.f; assert.ok(f.seconds <= 9.01);
  while (sys.flight) view = sys.step(f.seconds / 300, T);
  const cam = sys.cam(view, T), st = sys.stand(T, 1002); near(len(sub(cam.eye, st.at)) / st.R, 4.4, 1.6, 'as near as a flight to it ends'); assert.ok(off(cam.fwd, sub(st.at, cam.eye)) < 0.5, 'and it is what the camera looks at');
  // Given up half way out: at the world it left, which the wheel comes back to.
  sys.fly(-3, view, T, ASPECT); const half = sys.step(0.66 * sys.flight!.f.seconds, T), was = sys.cam(half, T); view = sys.stop(half, T);
  assert.equal(sys.at, 1002); assert.ok(len(sub(sys.cam(view, T).eye, was.eye)) < 1e-9 * len(was.eye), 'the camera stays where it was let go');
  let n = 0; for (; n < 400 && len(sub(sys.cam(view, T).eye, sys.stand(T).at)) > 5 * st.R; n++) view = sys.zoomed(view, 1, T);
  assert.ok(n < 200, `${n} turns of the wheel`); assert.ok(off(sys.cam(view, T).fwd, sub(st.at, sys.cam(view, T).eye)) < 2, 'the world is before it');
});

test('a view kept with what it is told from is the same picture again, at whatever moment of a way out or home it was kept', () => {
  const a = new SystemCamera(told(LEVELS), 1002);
  let view = at(a, 1002);
  for (const to of [-2, -3, 1002]) {
    assert.ok(a.fly(to, view, T, ASPECT));
    const seconds = a.flight!.f.seconds;
    for (const share of [0.01, 0.3, 0.6, 0.9, 0.99, 1]) {
      view = a.step(share * seconds - (a.flight?.t ?? 0) + (share === 1 ? 0.01 : 0), T);
      const x = a.cam(view, T), y = new SystemCamera(told(LEVELS), a.base).cam(view, T);
      near(len(sub(x.eye, y.eye)) / len(x.eye), 0, 1e-12, `to ${to} at ${share}: the eye`); near(len(sub(x.fwd, y.fwd)), 0, 1e-12, `to ${to} at ${share}: the look`);
      assert.ok(len(x.eye) < a.reach * 1.001, 'within the links');
    }
    assert.equal(a.flight, null); assert.equal(a.base, to);
  }
});

test('the wheel goes out from a world to the end of the links and back, one step after the other the same way, and no further', () => {
  const sys = new SystemCamera(told(LEVELS), 1002), st = sys.stand(T, 1002); let view = at(sys, 1002), d = len(sub(sys.cam(view, T).eye, st.at)); const d0 = d; let n = 0;
  for (; n < 400; n++) { const v = sys.zoomed(view, -1, T), e = len(sub(sys.cam(v, T).eye, st.at)); if (e < d * 1.0001) break; assert.ok(e / d < 3.75, `a step ${e / d} times further`); d = e; view = v; }
  assert.ok(n > 60 && n < 140, `${n} turns of the wheel to the end`); assert.equal(sys.at, 1002, 'by hand the camera stays about the world it was at');
  assert.ok(d > 3.5 * LEVELS[1].R && d <= 1.01 * sys.reach, 'all of the galaxy can be seen');
  let m = 0; for (; m < 400 && len(sub(sys.cam(view, T).eye, st.at)) > d0; m++) view = sys.zoomed(view, 1, T);
  near(m, n, 2, 'as many back');
});

test('a system linked no further is as it was: its reach, its whole view, its flights, its wheel', () => {
  const a = new SystemCamera(told(), 1002), b = new SystemCamera({ ...told(), beyond: undefined }, 1002);
  assert.ok(!a.has(-2) && !a.fly(-2, at(a, 1002), T, ASPECT)); assert.equal(a.reach, b.reach); assert.equal(a.reach, 2.2 * len(V.outsideCam(told().lines(0).map((l) => l.points), 16 / 9).eye));
  const v = at(a, 1002); a.fly(OUTSIDE, v, T, ASPECT); assert.ok(!a.flight!.f.deep && a.flight!.f.along.length === 65, 'the flight as before');
  assert.equal(new SystemCamera(told(LEVELS), 1002).has(-3), true);
  // (And with maps further out the ways within the system are the same.)
  const c = new SystemCamera(told(LEVELS), 1002); c.fly(OUTSIDE, v, T, ASPECT); assert.deepEqual(c.flight!.f, a.flight!.f);
});

test('the links are read as the user made them: a star of a star map, a star system of a galaxy; what cannot be flown to is named, to be opened', () => {
  const w = new World(), sysMap = cmd.createSpaceMap(w, 'Mine', 'solar', undefined, undefined, true).result;
  addOwnBody(w, sysMap, { kind: 'star', name: 'Asta', star: 'G' });
  const row = (id: string) => w.get('map_space', id)!, scene = (id: string) => spaceScene(spaceSettingsOf(row(id))!, instant(0, 0)).cat!;
  assert.deepEqual(outwardOf(w, row(sysMap)), { maps: [], then: null }, 'no link: nothing');
  const stars = cmd.createSpaceMap(w, 'The Near Stars', 'invented', { seed: 3, count: 300, radiusLy: 50, shape: 'sphere' }).result, galaxy = cmd.createSpaceMap(w, 'Vesper', 'galaxy', undefined, { seed: 7, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, kind: 'invented' }).result;
  const s = scene(stars).stars[40], g = scene(galaxy).stars.filter((x) => x.minor)[12];
  linkMap(w, { spaceId: sysMap, on: stars, link: { kind: 'star', body: s.id, name: s.name } });
  let out = outwardOf(w, row(sysMap)); assert.deepEqual(out.maps.map((m) => m.level.kind), ['stars']); assert.equal(out.then, null);
  linkMap(w, { spaceId: stars, on: galaxy, link: { kind: 'system', body: g.id, name: g.name } });
  out = outwardOf(w, row(sysMap)); assert.deepEqual(out.maps.map((m) => [m.map.name, m.level.id, m.level.kind]), [['The Near Stars', -2, 'stars'], ['Vesper', -3, 'galaxy']]);
  // Where the star stands on the one, it stands in the other, and the maps' middles are told from there.
  const p = placeOf(s), q = placeOf(g); assert.deepEqual(out.maps[0].here, p); out.maps[1].here.forEach((x, i) => near(x, p[i] + q[i], 1e-6));
  assert.ok(len(sub(O.toGalactic(out.maps[1].level.at), scale(out.maps[1].here, -LY_KM))) < 1e4);
  // A galaxy linked on to another map: that is opened. A star gone from its map, a place of its own, a flat star map: opened.
  const wide = cmd.createSpaceMap(w, 'A wider one', 'galaxy', undefined, { seed: 8, systems: 600, arms: 2, pitch: 14, radiusLy: 50000, bar: false, kind: 'invented' }).result;
  linkMap(w, { spaceId: galaxy, on: wide, link: { kind: 'part' } }); out = outwardOf(w, row(sysMap)); assert.equal(out.maps.length, 2); assert.deepEqual([out.then?.map.name, out.then?.from], ['A wider one', galaxy]);
  linkMap(w, { spaceId: sysMap, on: stars, link: { kind: 'star', body: 987654, name: 'Gone' } }); out = outwardOf(w, row(sysMap)); assert.deepEqual([out.maps.length, out.then?.map.name], [0, 'The Near Stars']);
  linkMap(w, { spaceId: sysMap, on: galaxy, link: { kind: 'part' } }); out = outwardOf(w, row(sysMap)); assert.deepEqual([out.maps.length, out.then?.map.name, out.then?.from], [0, 'Vesper', sysMap]);
  const chart = cmd.createStarMap(w, 'The chart', { radiusLy: 60, stars: [{ x: 1, y: 2 }] }).result; linkMap(w, { spaceId: sysMap, on: chart, link: { kind: 'part' } }); out = outwardOf(w, row(sysMap)); assert.deepEqual([out.maps.length, out.then?.map.name], [0, 'The chart']);
});
