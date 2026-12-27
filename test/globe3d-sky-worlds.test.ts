// (D1137) The worlds in the globe's sky, to use: where they stand in the picture and which is pressed, the view turned to
// one, the views of an eclipse and a passage, where names go, and the finder's search in pieces.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundAt, inSky, listed, meetingFrom, meetingView, pressedIn, viewTo } from '../src/globe3d/sky.ts';
import { apart, aroundAt, nextMeeting, type Around, type Ball, type Sun } from '../src/globe3d/bodies.ts';
import { inventedWorld } from '../src/globe3d/worlds.ts';
import { overPlace, sound } from '../src/globe3d/camera.ts';
import { askable, findMeeting, meetingWords, namePlaces, worldWords } from '../src/ui/globe-sky.ts';
import { systemRound } from '../src/ui/globe-bodies.ts';
import type { OwnSystem } from '../src/space/own-system.ts';
import { R_EARTH, len, normalize, sub, dot, scale, type Vec3 } from '../src/globe3d/astro.ts';
import type { Camera } from '../src/globe3d/scene.ts';

const AU = 149597870.7, RAD = Math.PI / 180, W = 1600, H = 900;
const sun: Sun = { id: 1, name: 'Vesh', at: [-AU, 0, 0], R: 696000, teffK: 5772, lightSun: 1, massSun: 1, seed: 1, S: 1 };
const ball = (id: number, name: string, at: Vec3, R: number, kind: 'moon' | 'planet' = 'moon'): Ball => ({ id, name, kind, around: 9, at, R, hue: [1, 1, 1], albedo: 0.3, surface: 'rock', map: null });
const cam = (eye: Vec3, fwd: Vec3 = [1, 0, 0]): Camera => ({ eye, fwd, right: [0, -1, 0], up: [0, 0, 1], fov: 60 });
const near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} not within ${by} of ${b}`);

test('where worlds stand in the picture: those behind the camera, the globe or a nearer world are not there (D1137)', () => {
  const a: Around = { suns: [sun], balls: [ball(2, 'Ahead', [300000, 0, 0], 2000), ball(3, 'Hidden', [600000, 0, 0], 1500), ball(4, 'Left', [300000, 100000, 0], 2000), ball(5, 'Below', [-300000, 0, 0], 2000)] };
  const seen = inSky(a, cam([20000, 0, 0]), W, H, 6371);
  assert.deepEqual(seen.map((s) => s.name), ['Ahead', 'Left']);
  near(seen[0].x, 800, 1e-6); near(seen[0].y, 450, 1e-6);
  near(seen[0].r, (2000 / 280000 / Math.tan(30 * RAD)) * 800, 0.01);
  assert.ok(seen[1].x < 800);
  // From the other side the globe hides what is ahead; a world between the camera and the globe is seen before it.
  assert.deepEqual(inSky(a, cam([-40000, 0, 0]), W, H, 6371).map((s) => s.name), ['Left']);
  assert.deepEqual(inSky({ suns: [], balls: [ball(6, 'Before', [-12000, 0, 0], 500)] }, cam([-20000, 0, 0]), W, H, 6371).map((s) => s.name), ['Before']);
});

test('a press finds the nearest face there, a small world within reach, nothing behind the globe’s own ground (D1137)', () => {
  const s = (id: number, x: number, r: number, km: number) => ({ id, name: `${id}`, kind: 'moon' as const, x, y: 100, r, km, wide: 0.01, R: 1 });
  const seen = [s(1, 100, 30, 1000), s(2, 120, 60, 5000), s(3, 400, 1, 9000), s(4, 408, 1, 9500)];
  assert.equal(pressedIn(seen, 110, 100, 11)?.id, 1);
  assert.equal(pressedIn(seen, 170, 100, 11)?.id, 2);
  assert.equal(pressedIn(seen, 405.5, 100, 11)?.id, 4);
  assert.equal(pressedIn(seen, 300, 100, 11), null);
  assert.equal(pressedIn(seen, 170, 100, 11, 4000), null);
  // The ground's distance under a place of the picture: from 20,000 km out straight down, and the sky beside the globe.
  near(groundAt(cam([-20000, 0, 0]), W, H, 800, 450, 6371), 20000 - 6371, 1e-6);
  assert.equal(groundAt(cam([-20000, 0, 0]), W, H, 5, 450, 6371), Infinity);
  assert.equal(groundAt(cam([20000, 0, 0]), W, H, 800, 450, 6371), Infinity);
});

test('the view turned to a world has it in its middle and never through the globe (D1137)', () => {
  const at: Vec3 = [200000, 90000, 40000];
  for (const [lon, lat, alt, tilt] of [[20, 10, 16000, -90], [-155, -20, 16000, -90], [-155, -12, 400, -10], [25, 11, 400, -10], [100, 80, 300, -30]]) {
    const v = overPlace(lon, lat, alt, 0, tilt, 50), t = viewTo(v, at, 2000), to = normalize(sub(at, t.pos));
    assert.ok(sound(t), `${lon}`);
    near(dot(t.fwd, to), 1, 1e-9); near(dot(t.up, t.fwd), 0, 1e-9);
    // As high as before, and the globe not before it.
    near(len(t.pos), len(v.pos), 1e-6);
    assert.ok(apart(sub(at, t.pos), scale(t.pos, -1)) > Math.asin(R_EARTH / len(t.pos)), 'clear of the rim');
    // Where it stood clear already, the camera has not moved; near the ground the horizon lies level.
    if (lon === 20 || lon === 25) assert.deepEqual(t.pos, v.pos);
    const over = dot(t.fwd, normalize(t.pos));
    if (alt < 1000 && over < 0.99) near(dot(t.up, normalize(t.pos)), Math.sqrt(1 - over ** 2), 1e-6);
  }
});

const o = (au: number, more = {}) => ({ au, e: 0, tilt: 0, node: 0, peri: 0, start: 0, ...more });
const system = { bodies: [
  { id: 1, kind: 'star', name: 'Vesh', around: 0, orbit: o(0), radiusKm: 0, color: '#fff', star: 'G' },
  { id: 2, kind: 'planet', name: 'Home', around: 1, orbit: o(1), radiusKm: 6371, color: '#6fa8ff' },
  { id: 3, kind: 'moon', name: 'Ashen', around: 2, orbit: o(100000 / AU, { tilt: 4, start: 40 }), radiusKm: 2250, color: '#d8d4cc' },
  { id: 4, kind: 'planet', name: 'Pale', around: 1, orbit: o(0.72, { start: 282 }), radiusKm: 6050, color: '#e8d8b0' },
  { id: 5, kind: 'planet', name: 'Goram', around: 1, orbit: o(1.6, { start: 150 }), radiusKm: 66000, color: '#d9b98a' },
  { id: 6, kind: 'moon', name: 'Fern', around: 5, orbit: o(330000 / AU), radiusKm: 6371, color: '#6fa8ff' },
  { id: 7, kind: 'moon', name: 'Sulfa', around: 5, orbit: o(190000 / AU, { start: 100 }), radiusKm: 1900, color: '#e6d27a' }], next: 8 } as unknown as OwnSystem;
const own = inventedWorld({ name: 'Own', R: 6371, tiltDeg: 10, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 });
const T = Date.parse('2026-06-21T06:00:00Z');
const list = (home: number) => { const s = systemRound(system, home)!; return listed(aroundAt(own, s, T), { id: home, around: s.homeAround! }); };

test('the list: stars, this world’s own family, then the planets from the star out, each with its moons (D1137)', () => {
  assert.deepEqual(list(2).map((x) => x.name), ['Vesh', 'Ashen', 'Pale', 'Goram', 'Sulfa', 'Fern']);
  assert.deepEqual(list(6).map((x) => x.name), ['Vesh', 'Goram', 'Sulfa', 'Pale', 'Home', 'Ashen']);
});

test('what the finder can be asked for: this world’s family with its star and its shadow first, then planets, then any two (D1137)', () => {
  const home = { id: 2, name: 'Home', around: 1 }, asked = askable(list(2), home);
  assert.deepEqual(asked.filter((a) => a.group === 'Eclipses').map((a) => a.label), ['Ashen before Vesh', 'Ashen in Home’s shadow']);
  assert.deepEqual(asked.filter((a) => a.group === 'Passages before a star').map((a) => a.label), ['Pale crosses Vesh', 'Goram crosses Vesh']);
  assert.deepEqual(asked.filter((a) => a.group === 'Worlds before worlds').map((a) => a.label), ['Ashen and Pale', 'Ashen and Goram', 'Pale and Goram']);
  // A moon: the planet it goes round and that planet's other moons are its family.
  const fern = askable(list(6), { id: 6, name: 'Fern', around: 5 }).filter((a) => a.group === 'Eclipses').map((a) => a.label);
  assert.deepEqual([...fern].sort(), ['Goram before Vesh', 'Goram in Fern’s shadow', 'Sulfa before Vesh', 'Sulfa in Fern’s shadow'].sort());
  assert.equal(new Set(asked.map((a) => a.key)).size, asked.length);
  assert.deepEqual(askable(list(2), null), []);
});

test('the search in pieces finds what one search finds, stops when told, and says how far it looked (D1137)', async () => {
  const sys = systemRound(system, 2)!, of = (p: Parameters<typeof nextMeeting>[2], from: number, dir: 1 | -1, years: number) => nextMeeting(own, sys, p, from, dir, years);
  const pairs = [{ front: 4, back: 1 }, { front: 3, back: 1 }], whole = pairs.map((p) => of(p, T, 1, 60)!).sort((a, b) => a.time - b.time)[0];
  const { m } = await findMeeting(of, pairs, T, 1, () => true);
  assert.ok(m); near(m.time, whole.time, 60000);
  assert.equal(meetingWords(m, list(2), { name: 'Home' }), 'Total eclipse of Vesh by Ashen');
  // The one before it, and the one after it again.
  const back = (await findMeeting(of, pairs, m.time, -1, () => true)).m!;
  assert.ok(back.time < m.time);
  near((await findMeeting(of, pairs, back.time, 1, () => true)).m!.time, m.time, 60000);
  // Goram never crosses the star from inside its orbit: looked for as far as asked, or till told to stop.
  const none = await findMeeting(of, [{ front: 5, back: 1 }], T, 1, () => true, { years: 40 });
  assert.equal(none.m, null); near(none.until, T + 40 * 365.25 * 864e5, 1);
  const lit = await findMeeting(of, [{ front: 4, back: 1 }], T, 1, () => true, { years: 80 });
  assert.equal(lit.m?.type, 'transit'); assert.equal(meetingWords(lit.m!, list(2), null), 'Pale crosses Vesh');
});

test('the views of an eclipse: its place under the camera, the star in the middle from the ground; a planet’s only from the ground (D1137)', () => {
  const sys = systemRound(system, 2)!, same = (v: Vec3) => v, m = nextMeeting(own, sys, { front: 3, back: 1 }, T, 1, 5)!, a = aroundAt(own, sys, m.time);
  assert.deepEqual(meetingFrom(m, a, 6371), ['space', 'ground']);
  const above = meetingView(m, a, same, 6371, 'space'), on = meetingView(m, a, same, 6371, 'ground');
  near(dot(normalize(above.pos), normalize(m.place)), 1, 1e-9);
  assert.ok(sound(above) && sound(on));
  // From the ground: the star's disc (half a degree) in the middle, some eleven of its widths across.
  near(dot(on.fwd, normalize(sub(a.suns[0].at, on.pos))), 1, 1e-6);
  const dark = nextMeeting(own, sys, { on: 3, of: 1 }, T, 1, 5)!, b = aroundAt(own, sys, dark.time);
  assert.deepEqual(meetingFrom(dark, b, 6371), ['space', 'ground']);
  assert.equal(meetingWords(dark, list(2), { name: 'Home' }), 'Total eclipse of Ashen in Home’s shadow');
  // (D1252) Of two stars: whose light the moon loses.
  assert.equal(meetingWords(dark, [...list(2), { ...list(2)[0], id: 9, name: 'Vesh B' }], { name: 'Home' }), 'Total eclipse of Ashen: Home hides Vesh from it');
  assert.ok(sound(meetingView(dark, b, same, 6371, 'space')) && sound(meetingView(dark, b, same, 6371, 'ground')));
  const fern = systemRound(system, 6)!, big = nextMeeting(own, fern, { front: 5, back: 1 }, T, 1, 5)!;
  assert.deepEqual(meetingFrom(big, aroundAt(own, fern, big.time), 6371), ['ground']);
});

test('names: beside a small world, under a wide one, never on each other, the panel or off the picture (D1137)', () => {
  const s = (id: number, name: string, x: number, y: number, r: number) => ({ id, name, kind: 'moon' as const, x, y, r, km: 1, wide: 0.01, R: 1 }), wide = (t: string) => 8 * t.length;
  const [small] = namePlaces([s(1, 'Ashen', 500, 400, 3)], W, H, 1, wide);
  assert.deepEqual([small.x, small.y], [510, 400]);
  const [big] = namePlaces([s(1, 'Goram', 500, 400, 200)], W, H, 1, wide);
  assert.ok(big.y > 600);
  // By the right edge on its other side; one on top of another: the wider world's is kept and the other finds its own place.
  assert.ok(namePlaces([s(1, 'Ashen', W - 20, 400, 3)], W, H, 1, wide)[0].x < W - 60);
  const two = namePlaces([s(1, 'Ashen', 500, 400, 3), s(2, 'Coal', 502, 402, 8)], W, H, 1, wide);
  assert.equal(two[0].text, 'Coal'); assert.equal(two.length, 2);
  assert.ok(two[0].box[2] <= two[1].box[0] || two[1].box[2] <= two[0].box[0] || two[0].box[3] <= two[1].box[1] || two[1].box[3] <= two[0].box[1]);
  assert.deepEqual(namePlaces([s(1, 'Ashen', 500, 400, 3)], W, H, 1, wide, [[0, 0, W, H]]), []);
});

test('a world in words (D1137)', () => {
  const l = list(2), home = { id: 2, name: 'Home' };
  assert.equal(worldWords(l.find((x) => x.name === 'Ashen')!, l, home), 'moon of Home · 4,500 km wide · 100,000 km away');
  assert.match(worldWords(l.find((x) => x.name === 'Sulfa')!, l, home), /^moon of Goram · 3,800 km wide · \d+ million km away$/);
  assert.match(worldWords(l.find((x) => x.name === 'Vesh')!, l, home), /^star · 1\.4 million km wide · 150 million km away$/);
});
