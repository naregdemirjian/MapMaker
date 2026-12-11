// Eclipses found by the globe (D403), against NASA's (Espenak's catalogues): their greatest moments, kinds and places.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findEclipse, syzygy, type Eclipse } from '../src/globe3d/eclipses.ts';
import { R_EARTH, R_MOON, R_SUN, moment, normalize, sub, dot, len, type Vec3 } from '../src/globe3d/astro.ts';
import * as C from '../src/globe3d/camera.ts';
import { makeFrame, fromEarth, cover } from '../src/globe3d/scene.ts';

const RAD = Math.PI / 180;
const at = (iso: string) => Date.parse(iso);
const kmBetween = (a: [number, number], b: [number, number]) => {
  const c = Math.sin(a[1] * RAD) * Math.sin(b[1] * RAD) + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((a[0] - b[0]) * RAD);
  return Math.acos(Math.min(1, c)) * R_EARTH;
};
/** The eclipses one after another from a moment. */
function run(kind: 'solar' | 'lunar', from: string, n: number, penumbral = false): Eclipse[] {
  const out: Eclipse[] = [];
  let t = at(from);
  for (let i = 0; i < n; i++) {
    const e = findEclipse(kind, t, 1, penumbral);
    assert.ok(e, `an eclipse after ${new Date(t).toISOString()}`);
    out.push(e);
    t = e.time;
  }
  return out;
}

test("the Sun's eclipses of 2024 to 2026, one after another: NASA's greatest moments (within 3 minutes) and kinds", () => {
  const nasa: Array<[string, string]> = [
    ['2024-04-08T18:17:16Z', 'total'], ['2024-10-02T18:44:59Z', 'annular'], ['2025-03-29T10:47:27Z', 'partial'],
    ['2025-09-21T19:43:04Z', 'partial'], ['2026-02-17T12:12:06Z', 'annular'], ['2026-08-12T17:46:06Z', 'total'],
  ];
  const found = run('solar', '2024-01-01T00:00:00Z', nasa.length);
  nasa.forEach(([iso, type], i) => {
    const e = found[i];
    const off = Math.abs(e.time - at(iso)) / 60000;
    assert.ok(off < 3, `${iso}: found ${new Date(e.time).toISOString()} (${off.toFixed(1)} min off)`);
    assert.equal(e.type, type, `${iso}: ${e.type}`);
  });
  // Where they are greatest: NASA's points (within 100 km), and gamma (the axis's least distance, in Earth radii).
  assert.ok(kmBetween([found[0].lon, found[0].lat], [-104.14, 25.29]) < 100, JSON.stringify(found[0]));
  assert.ok(kmBetween([found[5].lon, found[5].lat], [-25.24, 65.22]) < 100, JSON.stringify(found[5]));
  assert.ok(Math.abs(found[0].magnitude - 0.3431) < 0.01 && Math.abs(found[5].magnitude - 0.8977) < 0.01);
});

test("the Moon's eclipses of 2024 to 2026: NASA's greatest moments (within 3 minutes), kinds and umbral magnitudes", () => {
  const nasa: Array<[string, string, number]> = [
    ['2024-09-18T02:44:13Z', 'partial', 0.085], ['2025-03-14T06:58:43Z', 'total', 1.178], ['2025-09-07T18:11:47Z', 'total', 1.362],
    ['2026-03-03T11:33:43Z', 'total', 1.151], ['2026-08-28T04:12:57Z', 'partial', 0.930],
  ];
  const found = run('lunar', '2024-04-01T00:00:00Z', nasa.length);
  nasa.forEach(([iso, type, mag], i) => {
    const e = found[i];
    const off = Math.abs(e.time - at(iso)) / 60000;
    assert.ok(off < 3, `${iso}: found ${new Date(e.time).toISOString()} (${off.toFixed(1)} min off)`);
    assert.equal(e.type, type, `${iso}: ${e.type}`);
    assert.ok(Math.abs(e.magnitude - mag) < 0.02, `${iso}: magnitude ${e.magnitude.toFixed(3)}, NASA ${mag}`);
  });
  // The penumbral one of March 2024 is found only when asked for.
  const pen = findEclipse('lunar', at('2024-01-01T00:00:00Z'), 1, true)!;
  assert.equal(pen.type, 'penumbral');
  assert.ok(Math.abs(pen.time - at('2024-03-25T07:12:51Z')) < 3 * 60000, new Date(pen.time).toISOString());
  assert.ok(Math.abs(findEclipse('lunar', at('2024-01-01T00:00:00Z'))!.time - at('2024-09-18T02:44:13Z')) < 3 * 60000);
});

test('back as well as on: the eclipse before a moment, never the one at it', () => {
  const total = at('2024-04-08T18:17:16Z');
  const before = findEclipse('solar', total, -1)!;
  assert.ok(Math.abs(before.time - at('2023-10-14T18:00:41Z')) < 3 * 60000, new Date(before.time).toISOString());
  assert.equal(before.type, 'annular');
  const same = findEclipse('solar', findEclipse('solar', at('2024-04-01T00:00:00Z'))!.time)!;
  assert.ok(same.time > at('2024-09-01T00:00:00Z'), 'from an eclipse, on to the next one');
  // New and full Moons to the minute (NASA: new 8 April 2024 18:21, full 25 March 2024 07:00).
  assert.ok(Math.abs(syzygy(at('2024-04-01T00:00:00Z'), false) - at('2024-04-08T18:21:00Z')) < 3 * 60000);
  assert.ok(Math.abs(syzygy(at('2024-03-20T00:00:00Z'), true) - at('2024-03-25T07:00:00Z')) < 3 * 60000);
  assert.ok(Math.abs(syzygy(at('2024-04-01T00:00:00Z'), true, -1) - at('2024-03-25T07:00:00Z')) < 3 * 60000);
});

// ---------------------------------------------------------------- the views of the Sun and the Moon
const W = 1600, H = 900;
/** Where a point (the Earth's axes, km) falls in a view's picture, or null when off it. */
const inPicture = (v: C.View, p: Vec3): [number, number] | null => {
  const d = sub(p, v.pos), z = dot(d, v.fwd), t = Math.tan((v.fov * RAD) / 2);
  if (z <= 0) return null;
  const x = W / 2 + (dot(d, C.rightOf(v)) / z / t) * (W / 2), y = H / 2 - (dot(d, v.up) / z / t) * (W / 2);
  return x > 0 && x < W && y > 0 && y < H ? [x, y] : null;
};
const angleOf = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(normalize(a), normalize(b))))) / RAD;
/** The globe's frame for a view at a moment, as the globe makes it (its corona). */
const frameOf = (v: C.View, time: number) => {
  const g = moment(new Date(time)).gmst;
  const cam = { eye: fromEarth(v.pos, g), fwd: fromEarth(v.fwd, g), up: fromEarth(v.up, g), right: fromEarth(C.rightOf(v), g), fov: v.fov };
  return makeFrame({ W, H, cam, date: new Date(time), textures: {} });
};

test('the Earth and the Moon side by side: both in the picture and more than half lit, at new, quarter and full Moon', () => {
  for (const iso of ['2024-04-08T18:00:00Z', '2024-04-15T19:00:00Z', '2024-03-25T07:00:00Z', '2026-12-10T08:00:00Z']) {
    const t = at(iso), v = C.moonView(t), { sun, moon } = C.skyAt(t);
    assert.ok(C.sound(v), `${iso}: a sound view`);
    assert.ok(inPicture(v, [0, 0, 0]), `${iso}: the Earth in the picture`);
    assert.ok(inPicture(v, moon), `${iso}: the Moon in the picture`);
    // (The angle at each body between the Sun and the camera: below 90°, more than half the disc seen is lit.)
    const phaseEarth = angleOf(sun, v.pos), phaseMoon = angleOf(sub(sun, moon), sub(v.pos, moon));
    assert.ok(phaseEarth < 90 && phaseMoon < 90, `${iso}: lit (${phaseEarth.toFixed(0)}°, ${phaseMoon.toFixed(0)}°)`);
    const rE = Math.asin(R_EARTH / len(v.pos)), rM = Math.asin(R_MOON / len(sub(moon, v.pos)));
    assert.ok(rM < 0.75 * rE, `${iso}: the Moon smaller than the Earth (${(rM / rE).toFixed(2)})`);
  }
});

test("a sunrise from the station's height: the Sun just over the Earth's rim, in the picture, no corona", () => {
  for (const iso of ['2026-12-10T08:00:00Z', '2026-06-21T12:00:00Z']) {
    const t = at(iso), v = C.sunriseView(t), { sun } = C.skyAt(t);
    assert.ok(C.sound(v));
    const rim = Math.asin(R_EARTH / len(v.pos)) / RAD;
    const over = angleOf(sub(sun, v.pos), [-v.pos[0], -v.pos[1], -v.pos[2]]) - rim;
    assert.ok(over > 0.2 && over < 1.2, `${iso}: the Sun ${over.toFixed(2)}° over the rim`);
    assert.ok(inPicture(v, sun), `${iso}: the Sun in the picture`);
    assert.equal(frameOf(v, t).look.coronaGain, 0, 'no corona while the Sun shows');
  }
});

test('eclipses seen: the Sun hidden by the Moon from the ground, its corona shown; the shadow and the Moon framed', () => {
  const solar = findEclipse('solar', at('2024-04-01T00:00:00Z'))!;
  const ground = C.eclipseView(solar, 'ground');
  const { sun, moon } = C.skyAt(solar.time);
  const toS = sub(sun, ground.pos), toM = sub(moon, ground.pos);
  const hidden = cover(R_SUN / len(toS), Math.asin(R_MOON / len(toM)), angleOf(toS, toM) * RAD);
  assert.ok(hidden > 0.999, `the Sun hidden: ${hidden}`);
  const s = inPicture(ground, sun)!;
  assert.ok(s && Math.abs(s[0] - W / 2) < 2 && Math.abs(s[1] - H / 2) < 2, 'the Sun in the middle of the picture');
  const total = frameOf(ground, solar.time);
  assert.ok(total.look.coronaGain > 0.9, 'its corona shown');
  assert.equal(total.exposure, 5.5, 'at totality, no Sun filter');
  const before = frameOf(C.eclipseView({ ...solar, time: solar.time - 3600000 }, 'ground'), solar.time - 3600000);
  assert.equal(before.look.coronaGain, 0, 'an hour before: no corona');
  assert.ok(before.exposure < 5.5e-3, `an hour before, the Sun looked at through a filter (${before.exposure})`);
  // A ring: the filter on, no corona. A wide view of the Sun (the sunrise): neither.
  const ring = findEclipse('solar', at('2024-09-01T00:00:00Z'))!;
  assert.equal(ring.type, 'annular');
  const ringFrame = frameOf(C.eclipseView(ring, 'ground'), ring.time);
  assert.ok(ringFrame.exposure < 5.5e-3 && ringFrame.look.coronaGain === 0);
  const rise = frameOf(C.sunriseView(ring.time + 86400000), ring.time + 86400000);
  assert.ok(rise.exposure === 5.5 && rise.look.coronaGain === 0);
  // From space: the place where it is greatest straight below, in the middle.
  const space = C.eclipseView(solar, 'space');
  const mid = C.projector(space, W, H)(solar.lon, solar.lat)!;
  assert.ok(Math.abs(mid[0] - W / 2) < 1 && Math.abs(mid[1] - H / 2) < 1);
  // The Moon's: from near it, the Moon about half the picture across; from the ground, in the middle.
  const lunar = findEclipse('lunar', at('2025-03-01T00:00:00Z'))!;
  const near = C.eclipseView(lunar, 'space'), m2 = C.skyAt(lunar.time).moon;
  const across = (2 * Math.asin(R_MOON / len(sub(m2, near.pos))) / RAD) / near.fov;
  assert.ok(across > 0.4 && across < 0.6, `the Moon ${across.toFixed(2)} of the picture across`);
  const up = C.eclipseView(lunar, 'ground'), mm = inPicture(up, m2)!;
  assert.ok(mm && Math.abs(mm[0] - W / 2) < 2 && Math.abs(mm[1] - H / 2) < 2, 'the Moon in the middle');
  assert.ok(dot(up.fwd, normalize(up.pos)) > 0.99, 'nearly straight up');
  for (const v of [ground, space, near, up]) assert.ok(C.sound(v));
});
