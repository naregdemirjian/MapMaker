// (D1135) What a globe's frame takes of the bodies round its world: balls worth drawing and points of light, the shadows
// that fall now, the neighbours' and the rings' light on the night, and the block the card is given.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFrame, lookAt } from '../src/globe3d/scene.ts';
import { sceneOf, type Vec3 } from '../src/globe3d/renderer.ts';
import { compositeShader } from '../src/globe3d/shaders.ts';
import { inventedWorld, EARTH, PLANETS } from '../src/globe3d/worlds.ts';
import { starLightFor } from '../src/globe3d/suns.ts';
import { aroundAt, hiddenBy, type Around, type Ball, type Sun, type SystemOf } from '../src/globe3d/bodies.ts';
import { BALLS, BLOCK_BYTES, RING_HOURS, RING_ROWS, ROWS, WORN_BALLS, WORN_ROWS, bodiesBlock, bodiesFrame, faintShown, fillLight, type BodiesAsk } from '../src/globe3d/bodies-frame.ts';

const near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not ${b} within ${by}`);
const len = (a: Vec3) => Math.hypot(...a), AU = 149597870.7;
const own = inventedWorld({ name: 'Own', R: 6371, tiltDeg: 0, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 });
const sun: Sun = { id: 1, name: 'Star', at: [-AU, 0, 0], R: 696000, teffK: 5772, lightSun: 1, massSun: 1, seed: 1, S: 1 };
const ball = (id: number, at: Vec3, R: number, more: Partial<Ball> = {}): Ball => ({ id, name: `Ball ${id}`, kind: 'moon', at, R, hue: [1, 1, 1], albedo: 0.12, surface: 'rock', map: null, around: 0, ...more });
const cam = lookAt([0, -40000, 0], [0, 0, 0], [0, 0, 1], 40);
const rings = { inner: 1.24, outer: 2.27, opacity: 0.95, color: [1, 1, 1] as Vec3, tint: true };
const ask = (around: Around, more: Partial<BodiesAsk> = {}): BodiesAsk => ({
  around, suns: around.suns.map((s) => ({ s, E: [s.S, s.S, s.S] })), w: own, airy: true, cam, W: 1916, H: 1118, gain: 1, day: 1, S: 1, sees: [1, 1, 1], look: true, white: 3, pole: [0, 0, 1], ring: null, sky: { gain: 0.24, law: null }, ...more,
});

test('a wide body in the picture is a ball, a small one a point of light, one behind the world neither (D1135)', () => {
  const big = ball(2, [40000, 100000, 0], 2250), far = ball(3, [-500000, 2e6, 0], 300), hidden = ball(4, [0, 60000, 0], 1000), beside = ball(5, [-300000, 0, 0], 1000);
  const f = bodiesFrame(ask({ suns: [sun], balls: [big, far, hidden, beside] }));
  assert.equal(f.balls.length, 1);
  assert.deepEqual(f.balls[0].c, [40000, 140000, 0]);
  assert.equal(f.balls[0].there, 1);
  // (The half of each ball that is its share of the star's light: the same light at the same distance from the star.)
  near(f.balls[0].suns[0].E[0], 1, 0.01, 'its light');
  // The small one is there as a point, with a light no brighter than its ball's.
  assert.equal(f.points.length, 1);
  near(f.points[0].to[0], -500000, 1e-6); assert.ok(f.points[0].light[0] > 0);
});

test('between point and ball one gives way to the other, and nothing jumps (D1135)', () => {
  // The same moon seen by narrower and narrower cameras: its light in the picture (ball and point) never leaps.
  const m = ball(2, [0, 400000, 3000], 1000);
  let was = -1;
  for (let fov = 60; fov > 1; fov /= 1.12) {
    const c = lookAt([0, -40000, 3000], [0, 400000, 3000], [0, 0, 1], fov), f = bodiesFrame(ask({ suns: [sun], balls: [m] }, { cam: c, w: { ...own, R: 100 } }));
    const there = f.balls[0]?.there ?? 0, points = f.points.length;
    assert.ok(there >= was - 1e-9, `the ball comes in as it widens (${fov.toFixed(1)}: ${there} after ${was})`);
    assert.ok(there === 1 || points === 1, 'a point stands where the ball is not whole');
    was = there;
  }
  assert.equal(was, 1);
});

test('in a system of the user\'s own a point of light by its star is no brighter than the ball that takes over from it; every other is as it was (D1206)', () => {
  // Two worlds 6 million km from the camera: one right by the star, the other at the Earth's distance from it.
  const hot = ball(2, [-AU + 3e6, 6e6, 0], 5800, { albedo: 0.3 }), cool = ball(3, [4e6, 6e6, 0], 300, { albedo: 0.3 }), c = lookAt([-AU + 3e6, 0, 0], [-AU + 3e6, 6e6, 0], [0, 0, 1], 58);
  const at = lookAt([4e6, 0, 0], [4e6, 6e6, 0], [0, 0, 1], 58), of = (cam: typeof c, balls: Ball[], more: Partial<BodiesAsk>) => bodiesFrame(ask({ suns: [sun], balls }, { cam, open: true, ...more })).points;
  const dot = (2 * Math.tan((58 * Math.PI) / 360)) / 1916, most = 3 * Math.PI * (4.5 / 2) ** 2 * dot * dot, dazzles = starLightFor(10 ** ((-26.74 + 8) / 2.5));
  for (const law of [null, { k: 2.6e-8, invAt: 23094, power: 0.592, floor: 1 }, { k: 1e-3, invAt: 23094, power: 0.592, floor: 0 }]) {
    const sky = { gain: 0.24, law }, shown = (l: number) => l * sky.gain * (law ? Math.max(law.floor, law.k * (l * law.invAt) ** law.power) : 1);
    const before = of(c, [hot], { sky })[0], now = of(c, [hot], { sky, faces: () => null })[0], share = now.light[0] / before.light[0];
    assert.ok(shown(before.light[0]) > most, 'too bright by the rule as it was');
    assert.ok(share < 1 && shown(now.light[0]) <= Math.max(most, shown(dazzles)) * 1.0001, `held: ${shown(now.light[0]) / most}`);
    // (A planet as bright as Venus is not touched, under any sky.)
    assert.deepEqual(of(at, [cool], { sky, faces: () => null }), of(at, [cool], { sky }));
  }
});

test('no point of light is more than the picture it is drawn into can hold, in any colour, wherever it stands and whatever the lens; those that were not are as they were (D1208)', () => {
  // (As shaders.ts STARS_VS draws it at the picture's own size: a spot of 0.7 dots, by the sky's law.)
  const middle = (p: { to: Vec3; light: Vec3 }, c: ReturnType<typeof lookAt>, law: { k: number; invAt: number; power: number; floor: number } | null) => {
    const k = (2 * Math.tan((c.fov * Math.PI) / 360)) / 1916, n = len(p.to), z = (p.to[0] * c.fwd[0] + p.to[1] * c.fwd[1] + p.to[2] * c.fwd[2]) / n, e = 0.2126 * p.light[0] + 0.7152 * p.light[1] + 0.0722 * p.light[2];
    return p.light.map((v) => (v / (k * k * z ** 3) / (2 * Math.PI * 0.49)) * (law ? Math.max(law.floor, law.k * (e * law.invAt) ** law.power) : 1));
  };
  let held = 0, let_ = 0;
  for (const law of [null, { k: 9.66, invAt: 23095, power: 0.592, floor: 0 }, { k: 3.5e-5, invAt: 23095, power: 0.592, floor: 1 }])
    for (const fov of [84, 58, 3]) for (const [far, R] of [[4e6, 5800], [6e6, 2400], [9e7, 6371], [2e9, 6371]]) for (const own of [true, false]) {
      const red = ball(2, [-AU + 0.6 * far, far, 0.2 * far], R, { albedo: 0.3, hue: [1, 0.7, 0.3] }), c = lookAt([-AU, 0, 0], [-AU + 0.2 * far, far, 0], [0, 0, 1], fov);
      const [p] = bodiesFrame(ask({ suns: [sun], balls: [red] }, { cam: c, open: true, sky: { gain: 1, law }, ...(own ? { faces: () => null } : {}) })).points;
      if (!p) continue;
      const top = Math.max(...middle(p, c, law)); assert.ok(top <= 60001, `${top}`); near(p.light[1] / p.light[0], red.hue[1] / red.hue[0], 0.25, 'its own colour');
      if (top > 59999) held++; else let_++;
    }
  assert.ok(held > 3 && let_ > 10, `${held} held, ${let_} as they were`);
});

test('the shadows of a frame: on the world first, then its rings, then the balls drawn (D1135)', () => {
  // A moon between the star and the world; the world between the star and another moon.
  const front = ball(2, [-100000, 0, 0], 2250), back = ball(3, [120000, 5500, 0], 2000);
  const c = lookAt([0, -900000, 0], [0, 0, 0], [0, 0, 1], 40), f = bodiesFrame(ask({ suns: [sun], balls: [front, back] }, { cam: c }));
  assert.equal(f.onWorld, 1); assert.equal(f.onRings, 1);
  assert.deepEqual(f.shades.map((s) => s.on), [-1, f.balls.findIndex((b) => b.R === 2000)]);
  assert.deepEqual(f.shades[0].b, front.at);
  assert.ok(!f.shades[0].air && f.shades[1].air, 'red light is bent by the air of the larger one alone');
  // With rings, a shadow that misses the ground but meets them is theirs.
  const beside = ball(4, [-100000, 9500, 0], 900), g = bodiesFrame(ask({ suns: [sun], balls: [beside] }, { cam: c, ring: { ...rings, opacity: 0.9 } }));
  assert.equal(g.onWorld, 0); assert.equal(g.onRings, 1);
});

test('the neighbours\' light on the night: none counts that no eye would see, a giant lights the air too (D1135)', () => {
  const giant = ball(2, [330000, 0, 0], 66000, { albedo: 0.5, surface: 'soft' }), overNight = lookAt([39000, -9000, 0], [0, 0, 0], [0, 0, 1], 40), overDay = lookAt([-39000, -9000, 0], [0, 0, 0], [0, 0, 1], 40);
  const f = bodiesFrame(ask({ suns: [sun], balls: [giant] }, { cam: overNight }));
  assert.equal(f.lamps.length, 1);
  assert.ok(f.lamps[0].air && f.lamps[0].to[0] > 0.999);
  // Half of what the giant catches comes back, spread by its distance: 0.5 × (66/330)² of the day, a fiftieth; the eye sees it as three tenths. In true brightness: as it is.
  near(f.lamps[0].E[0], 0.3, 0.02);
  near(bodiesFrame(ask({ suns: [sun], balls: [giant] }, { look: false })).lamps[0].E[0], 0.0199, 0.002);
  // (The world's own small shadow on the giant's middle takes little of its light.)
  assert.ok(f.lamps[0].E[0] > bodiesFrame(ask({ suns: [sun], balls: [ball(2, [330000, 60000, 0], 66000, { albedo: 0.5, surface: 'soft' })] }, { cam: overNight })).lamps[0].E[0] * 0.98);
  // Before the day it is raised far less (a night's edge beside a full day is nearly black), half way from the side; never less than it is.
  const byDay = bodiesFrame(ask({ suns: [sun], balls: [giant] }, { cam: overDay })).lamps[0].E[0], beside = bodiesFrame(ask({ suns: [sun], balls: [giant] })).lamps[0].E[0];
  near(byDay, 0.039, 0.004); assert.ok(byDay > 0.0199 && beside > 2 * byDay && beside < f.lamps[0].E[0]);
  const speck = bodiesFrame(ask({ suns: [sun], balls: [ball(3, [384400, 0, 0], 20)] }));
  assert.equal(speck.lamps.length, 0);
  // (Faint light is shown brighter than it is, never brighter than light that is stronger.)
  for (let e = 1e-9, was = 0; e < 1; e *= 1.5) { const s = faintShown(e); assert.ok(s >= e * 0.999 && s > was); was = s; }
  near(faintShown(1), 1, 0.02);
});

test('the rings\' light is as white as its star, strongest near them, none at their own height\'s edge-on star (D1135)', () => {
  const s: Sun = { ...sun, at: [-AU * 0.92, 0, AU * 0.39] }, f = bodiesFrame(ask({ suns: [s], balls: [] }, { ring: rings }));
  assert.equal(f.ring!.length, 3 * RING_ROWS * RING_HOURS);
  for (let i = 0; i < f.ring!.length; i += 3) { near(f.ring![i], f.ring![i + 1], 1e-6, 'white'); near(f.ring![i], f.ring![i + 2], 1e-6, 'white'); }
  assert.ok(Math.max(...f.ring!) > 0.003);
  // Seen over the night it is raised, before the day hardly.
  const lit = (x: number, ring = rings, look = true) => bodiesFrame(ask({ suns: [s], balls: [] }, { cam: lookAt([x, -9000, 0], [0, 0, 0], [0, 0, 1], 40), ring, look })).ring!;
  const midnight = 3 * (11 * RING_HOURS + 8), over = lit(39000)[midnight], before = lit(-39000)[midnight], is = lit(39000, rings, false)[midnight];
  assert.ok(over > 2.5 * before && before > is && is > 0.001, `midnight: ${over} over the night, ${before} before the day, ${is} as it is`);
  // Saturn's own picture sends back an eighth of what white rings would: so much less light, in its own colour.
  const own = lit(39000, { ...rings, color: [0.85, 0.78, 0.66], tint: false }, false);
  near((own[midnight] * 0.85) / is, 0.14, 1e-3, 'red'); near((own[midnight + 2] * 0.66) / is, 0.115, 1e-3, 'blue');
  const flat = bodiesFrame(ask({ suns: [sun], balls: [] }, { ring: rings }));
  assert.equal(Math.max(...flat.ring!), 0, 'a star in the rings\' plane lights them on neither face');
});

test('the block the card is given holds every number at the place the drawing reads it (D1135)', () => {
  const front = ball(2, [-100000, 0, 0], 2250, { hue: [1.1, 1, 0.8] }), giant = ball(3, [330000, 90000, 0], 66000, { albedo: 0.5, surface: 'soft' });
  const c = lookAt([0, -900000, 0], [0, 0, 0], [0, 0, 1], 60), f = bodiesFrame(ask({ suns: [sun], balls: [front, giant] }, { cam: c, ring: rings }));
  const b = bodiesBlock(f), x = new Float32Array(b), n = new Int32Array(b), row = (r: number) => [...x.subarray(4 * r, 4 * r + 4)];
  assert.equal(b.byteLength, BLOCK_BYTES); assert.equal(BLOCK_BYTES, 8048);
  assert.deepEqual([...n.subarray(0, 8)], [f.balls.length, f.shades.length, f.onWorld, f.onRings, f.lamps.length, 1, 1, 0]);
  f.balls.forEach((q, i) => { near(row(ROWS.ballC + i)[3], q.R, 1e-2); near(row(ROWS.ballCol + i)[0], q.col[0], 1e-6); assert.equal(row(ROWS.ballCol + i)[3], q.rock ? 1 : 0); near(row(ROWS.ballE + 3 * i)[1] / q.suns[0].E[1], 1, 1e-6); });
  f.shades.forEach((s, i) => { near(row(ROWS.shadeB + i)[3], s.Rb, 1e-2); assert.deepEqual([...n.subarray(4 * (ROWS.shadeOn + i), 4 * (ROWS.shadeOn + i) + 3)], [s.sun, s.on, s.air ? 1 : 0]); near(Math.hypot(...row(ROWS.shadeU + i).slice(0, 3)), 1, 1e-6); });
  near(row(ROWS.lampE)[0], f.lamps[0].E[0], 1e-6);
  for (const i of [0, 40, 143]) assert.deepEqual(row(ROWS.ring + i).slice(0, 3), [...f.ring!.subarray(3 * i, 3 * i + 3)]);
  // Written again into the same piece of memory, nothing of the frame before stays.
  const bare = bodiesBlock(bodiesFrame(ask({ suns: [sun], balls: [] })), false, b);
  assert.ok(new Float32Array(bare).every((v) => v === 0) || new Int32Array(bare)[0] === 0);
  assert.equal(new Float32Array(bare)[4 * ROWS.ballC], 0);
});

test('the places of the block are those of the drawing\'s own text, without faces and with (D1172: room for sixteen balls there); a system of the user\'s own has sixteen, the smallest left as points', () => {
  // (Rows of four numbers, one after another as they are declared: what std140 makes of lists of vec4.)
  const told = (kind: 'planetBalls' | 'inventedBalls') => {
    const src = compositeShader(kind), i = src.indexOf('uniform Bodies {'), text = src.slice(i, src.indexOf('};', i)).replace(/\/\/.*$/gm, ''), at: Record<string, number> = {};
    let row = 0;
    for (const d of text.matchAll(/\bi?vec4 ([^;]+);/g)) for (const one of d[1].split(',')) { const [, name, n] = /^\s*u_(\w+?)(?:\[(\d+)\])?\s*$/.exec(one)!; at[name] = row; row += Number(n ?? 1); }
    return { at, row };
  };
  const names: Array<[keyof typeof ROWS, string]> = [['N', 'bodyN'], ['M', 'bodyM'], ['ballC', 'ballC'], ['ballCol', 'ballCol'], ['ballAir', 'ballAir'], ['ballSun', 'ballSun'], ['ballE', 'ballE'], ['ballLamp', 'ballLamp'], ['ballLampE', 'ballLampE'],
    ['shadeS', 'shadeS'], ['shadeB', 'shadeB'], ['shadeU', 'shadeU'], ['shadeOn', 'shadeOn'], ['lampTo', 'lampTo'], ['lampE', 'lampE'], ['ring', 'ringLit'], ['corona', 'corona']];
  const plain = told('planetBalls'), worn = told('inventedBalls');
  for (const [k, n] of names) { assert.equal(ROWS[k], plain.at[n], `${k} without faces`); assert.equal(WORN_ROWS[k], worn.at[n], `${k} with faces`); }
  for (const [k, n] of [['turn', 'ballTurn'], ['deep', 'ballDeep'], ['to', 'ballTo'], ['rings', 'ballRing'], ['ringsCol', 'ballRingCol']] as const) assert.equal(WORN_ROWS[k], worn.at[n], k);
  assert.equal(16 * worn.row, BLOCK_BYTES); assert.ok(BLOCK_BYTES <= 16384, 'as much as every card takes');
  // Twenty moons in the picture, all wide enough for balls.
  const many = Array.from({ length: 20 }, (_, i) => ball(100 + i, [300000 + 4000 * i, 30000 * (i % 5) - 60000, 30000 * Math.floor(i / 5) - 45000], 3000 + 150 * i));
  const of = (faces: BodiesAsk['faces']) => bodiesFrame(ask({ suns: [sun], balls: many }, { cam: lookAt([0, 0, 0], [1, 0, 0], [0, 0, 1], 60), open: true, faces }));
  const lone = of(undefined), own = of((id) => ({ layer: id % 16, turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], air: [0, 0, 0], came: 1 }));
  assert.deepEqual([lone.balls.length, own.balls.length], [BALLS, WORN_BALLS]); assert.equal(own.points.length, 4);
  // (D1172) Sizes enlarged: no neighbour lights another, but a faint light from the camera's side falls on each, less on one that is large in the picture, none on one that fills it.
  const even = bodiesFrame(ask({ suns: [sun], balls: many.slice(0, 3) }, { cam: lookAt([0, 0, 0], [1, 0, 0], [0, 0, 1], 60), open: true, even: true }));
  for (const q of even.balls) { near(q.lamp!.to[0] * q.c[0] + q.lamp!.to[1] * q.c[1] + q.lamp!.to[2] * q.c[2], -len(q.c), 1e-3 * len(q.c)); near(q.lamp!.E[1] / q.suns[0].E[1], fillLight(0), 1e-6); }
  assert.ok(fillLight(0) > 0.03 && fillLight(0) < 0.12 && fillLight(0.15) < fillLight(0.08) && fillLight(0.3) === 0);
  // (D1207) A world with air has a thin lit rim, also behind its face; one whose look has its air off has none.
  const airy = (airOff?: true) => bodiesFrame(ask({ suns: [sun], balls: [ball(1, [300000, 0, 0], 6000, { surface: 'soft' })] }, { cam: lookAt([0, 0, 0], [1, 0, 0], [0, 0, 1], 60), open: true, faces: () => ({ layer: 0, turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], air: [0, 0, 0], came: 1, ...(airOff && { airOff }) }) })).balls[0].rim;
  assert.ok(airy() > 0); assert.equal(airy(true), 0);
  const x = new Float32Array(bodiesBlock(own, true));
  own.balls.forEach((q, i) => { near(x[4 * (WORN_ROWS.ballC + i) + 3], q.R, 1e-2); assert.equal(x[4 * (WORN_ROWS.turn + 3 * i) + 3], q.face!.layer); assert.equal(x[4 * (WORN_ROWS.turn + 3 * i + 1) + 3], 1); });
});

test('a frame of a world with bodies is drawn by its kind with them; without them it is the frame it was, key for key (D1135)', () => {
  const T = Date.parse('2026-06-21T12:00:00Z'), base = { W: 640, H: 360, cam, date: new Date(T), textures: {}, world: own };
  const sys: SystemOf = {
    stars: [{ id: 1, name: 'Star', lightSun: 1, teffK: 5772, seed: 1 }], bodies: [{ id: 3, name: 'Moon', kind: 'moon', R: 1737, hue: [1, 1, 1], albedo: 0.12, surface: 'rock', map: null, around: 2 }],
    places: () => new Map<number, Vec3>([[1, [0, 0, 0]], [2, [AU, 0, 0]], [3, [AU, 384400, 0]]]), home: 2, up: [0, 0, 1], mains: [1], pace: () => ({ days: 365, quick: 1 }),
  };
  const around = aroundAt(own, sys, T), plain = makeFrame(base), f = makeFrame({ ...base, bodies: { around } });
  assert.equal(sceneOf(f), 'inventedBalls'); assert.ok(f.bodies);
  for (const none of [undefined, null]) assert.deepEqual(makeFrame({ ...base, bodies: none }), plain);
  assert.ok(!('bodies' in plain) && plain.scene === 'invented');
  // Its star stands where it stood: the bodies are turned to it, not it to them.
  for (const i of [0, 1, 2]) near(f.sun.p[i] / AU, plain.sun.p[i] / AU, 1e-6);
  near(f.sun.E[1], plain.sun.E[1], 1e-6);
  // Never under a lamp, far out where its star gives no light here, nor round the Earth.
  assert.ok(!('bodies' in makeFrame({ ...base, bodies: { around }, sunAt: [0.3, -0.8, 0.5] })) && !('bodies' in makeFrame({ ...base, bodies: { around }, sunHidden: true })));
  assert.deepEqual(makeFrame({ ...base, world: EARTH, bodies: { around } }), makeFrame({ ...base, world: EARTH }));
  const jupiter = PLANETS.find((w) => w.id === 'jupiter')!;
  assert.equal(sceneOf(makeFrame({ ...base, world: jupiter, bodies: { around: { suns: [sun], balls: [ball(2, [0, 400000, 0], 1800)] } } })), 'planetBalls');
});

test('a system left so far behind that only the sky is there is drawn on by the kind that drew the space round it, with no body in it (D1189)', () => {
  const base = { W: 640, H: 360, cam, date: new Date(Date.parse('2026-06-21T12:00:00Z')), textures: {}, world: own, sunHidden: true }, celestial = [1, 0, 0, 0, 1, 0, 0, 0, 1] as const;
  const around = { suns: [sun], balls: [] }, was = makeFrame({ ...base, bodies: { around }, system: { celestial: [...celestial], open: true } });
  assert.equal(sceneOf(was), 'invented');
  for (const [left, kind] of [['invented', 'inventedBalls'], ['inventedSuns', 'inventedSunsBalls']] as const) {
    const f = makeFrame({ ...base, bodies: { around }, system: { celestial: [...celestial], open: true, left } });
    assert.equal(sceneOf(f), kind);
    // (Nothing is in the block the card is given; all else of the frame is as it was.)
    assert.deepEqual(new Uint8Array(bodiesBlock(f.bodies!, true)), new Uint8Array(BLOCK_BYTES));
    const { bodies, scene, ...rest } = f, { scene: _, ...before } = was; assert.deepEqual(rest, before); assert.ok(bodies && scene);
  }
});

test('a ball before the star hides it, and its corona shows round a small one alone (D1135)', () => {
  const eye: Vec3 = [0, 0, 0], s = { at: [AU, 0, 0] as Vec3, R: 696000 };
  assert.deepEqual(hiddenBy([], eye, s), { lets: 1, corona: 0 });
  const moon = hiddenBy([ball(2, [360000, 0, 0], 1737)], eye, s), giant = hiddenBy([ball(2, [330000, 0, 0], 66000)], eye, s), half = hiddenBy([ball(2, [360000, 1700, 0], 1737)], eye, s);
  near(moon.lets, 0, 1e-9); assert.equal(moon.corona, 1);
  near(giant.lets, 0, 1e-9); assert.equal(giant.corona, 0);
  assert.ok(half.lets > 0.3 && half.lets < 0.7 && half.corona === 0);
  assert.ok(len(s.at) > 0);
});
