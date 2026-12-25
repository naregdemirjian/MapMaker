// (Step 5b, D1120) Two suns and more in the globe's frame (src/globe3d/suns.ts): each where the star system has it, with
// its own light; together the planet's own light; a world of one star as it always was, to the last digit; the rules of
// one star kept by each of several; which one is drawn as the first is not to be seen; one before the other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/globe3d/astro.ts';
import type { Vec3 } from '../src/globe3d/astro.ts';
import { sceneOf, type Frame } from '../src/globe3d/renderer.ts';
import { makeFrame, lookAt, air, project, type Camera, type FrameOptions, type LightOptions } from '../src/globe3d/scene.ts';
import { inventedWorld, type InventedSpec, type World } from '../src/globe3d/worlds.ts';
import { aroundAt, keeps, pairSystem, type StarOf, type Sun, type SystemOf } from '../src/globe3d/bodies.ts';
import { drawSuns, inOrder, partUp, starLightFor, trueColour, LIGHTS_FROM, MORE_FACES, MORE_LIGHTS } from '../src/globe3d/suns.ts';
import * as L from '../src/globe3d/light.ts';
import { lightText } from '../src/globe3d/settings.ts';

const RAD = Math.PI / 180, T = Date.parse('2026-12-24T12:00:00Z'), DAY = 864e5;
const { add, sub, scale, cross, dot, len, normalize } = A;
const lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b)), `${what}: ${a} against ${b}`);
const WH = { W: 1916, H: 1118 };
/** A small lot: the same numbers every run. */
const lot = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const spec = (o: Partial<InventedSpec> = {}): InventedSpec => ({ name: 'Aster', R: 6371, tiltDeg: 21, dayHours: 27, yearDays: 401, au: 1.07, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8.2, star: { lightSun: 1.3, teffK: 5900, S: 1.135, seed: 9 }, ...o });
const star = (id: number, lightSun: number, teffK: number, massSun = 1): StarOf => ({ id, name: `Star ${id}`, lightSun, teffK, massSun, seed: 40 + id });
/** A system with its stars at fixed places (km from the world, on its own axes). */
const still = (stars: Array<StarOf & { at: Vec3 }>, mains = [stars[0].id]): SystemOf => ({ stars, bodies: [], home: 0, up: [0, 0, 1], mains, asItStands: true, places: () => new Map<number, Vec3>([[0, [0, 0, 0]], ...stars.map((s) => [s.id, s.at] as [number, Vec3])]) });
const looks: Array<LightOptions | undefined> = [
  undefined,
  { camera: 'eye', S: 1, stops: 0, glare: 1, trueSky: false, stars: 1, lights: 1 }, { camera: 'eye', S: 1, stops: 3, glare: 0.6, trueSky: true, stars: 1.4, lights: 0.7 },
  { camera: 'true', S: 1, stops: 0, glare: 1, trueSky: true, stars: 1, lights: 1 }, { camera: 'true', S: 1, stops: -14, glare: 2, trueSky: false, stars: 1, lights: 1 },
];
const frameOf = (w: World, suns: readonly Sun[] | undefined, cam: Camera, light: LightOptions | undefined, o: Partial<FrameOptions> = {}): Frame =>
  makeFrame({ ...WH, cam, date: new Date(T), textures: {}, world: w, air: air(w.R), light: light && { ...light, S: w.light(A.moment(new Date(T)).jdTT) }, suns, ...o });
/** Cameras about a world: low and far, toward a sun, away from it and past it, through a wide lens and a long one. */
function cameras(R: number, to: Vec3, n: number, seed: number): Camera[] {
  const r = lot(seed), out: Camera[] = [], s = normalize(to);
  for (let i = 0; i < n; i++) {
    const a = normalize([r() - 0.5, r() - 0.5, r() - 0.5]), eye = scale(normalize(add(scale(s, 2 * r() - 1), a)), R * (1 + (i % 3 ? 0.06 : 1 + 4 * r())));
    const aim = i % 4 === 3 ? scale(eye, -1) : add(sub(to, eye), scale(normalize(cross(a, s)), len(to) * (i % 4) * 0.12));
    out.push(lookAt(eye, add(eye, aim), i % 4 === 3 ? normalize(cross(a, s)) : normalize(eye), [58, 36, 20, 74][i % 4]));
  }
  return out;
}

test('a world of one star: the frame is what it was to the last digit, given its star as a list or not at all', () => {
  const w = inventedWorld(spec()), own = aroundAt(w, null, T).suns;
  for (const light of looks) for (const cam of cameras(w.R, own[0].at, 8, 3)) {
    const f = frameOf(w, undefined, cam, light);
    assert.deepEqual(frameOf(w, own, cam, light), f); assert.deepEqual(frameOf(w, [], cam, light), f);
    assert.ok(!('suns' in f) && f.scene === 'invented' && sceneOf(f) === 'invented');
  }
});

test('the suns of a frame are those of the star system: each its place, how wide it stands, its share of the light; together the planet\'s own', () => {
  const pair = pairSystem({ arrangement: 'circumbinary', stars: [star(1, 0.9, 5600), star(2, 0.3, 4400, 0.7)], au: 1.07, e: 0.03, yearDays: 401, R: 6371, seed: 5 });
  const far = pairSystem({ arrangement: 'companion', stars: [star(1, 1.1, 5900), star(2, 0.02, 3300, 0.3)], au: 1.07, e: 0, yearDays: 401, R: 6371, companionAu: 300, seed: 5 });
  const three = still([{ ...star(1, 7, 7300), at: [4e8, 0, 0] }, { ...star(2, 300, 4000), at: [-2e8, 2.2e9, 1e8] }, { ...star(3, 36, 9700), at: [6e8, -9e8, -2e8] }]);
  const five = still([...[1, 2, 3, 4, 5, 6].map((id) => ({ ...star(id, id === 6 ? 1e-7 : 1 / id, 4000 + 900 * id), at: scale(normalize([Math.cos(id), Math.sin(id), 0.1 * id]), 1.6e8 * id) as Vec3 }))]);
  const w = inventedWorld(spec());
  for (const [sys, faces, lights] of [[pair, 1, 1], [far, 1, 0], [three, 2, 2], [five, MORE_FACES, MORE_LIGHTS]] as Array<[SystemOf, number, number]>) for (const day of [0, 37, 211]) {
    const time = T + day * DAY, a = aroundAt(w, sys, time).suns, all = inOrder(a), S = w.light(A.moment(new Date(time)).jdTT), total = a.reduce((m, s) => m + s.S, 0);
    near(total, S, 1e-12, 'what they give together');
    for (const light of looks) for (const cam of cameras(w.R, all[0].at, 3, 11 + day)) {
      const f = makeFrame({ ...WH, cam, date: new Date(time), textures: {}, world: w, air: air(w.R), light: light && { ...light, S }, suns: a });
      assert.equal(sceneOf(f), 'inventedSuns');
      assert.deepEqual([f.suns!.faces.length, f.suns!.lights.length], [faces, lights]);
      // The first where one star's frame has its star, the others beside it.
      assert.deepEqual(f.sun.p, all[0].at); assert.deepEqual(f.sun.c, sub(all[0].at, cam.eye)); assert.equal(f.atmosphere.sunAng, Math.asin(all[0].R / len(all[0].at)));
      f.suns!.faces.forEach((x, i) => { assert.deepEqual(x.c, sub(all[i + 1].at, cam.eye)); assert.ok(x.R >= all[i + 1].R); });
      f.suns!.lights.forEach((l, i) => { near(dot(l.to, normalize(all[i + 1].at)), 1, 1e-14, 'its way'); near(l.ang, Math.asin(all[i + 1].R / len(all[i + 1].at)), 1e-12, 'how wide'); });
      // Its share of the light, and all of it together the planet's own through the camera.
      const lit = all.filter((s, i) => i === 0 || s.S >= LIGHTS_FROM * total).slice(0, 1 + MORE_LIGHTS), litS = lit.reduce((m, s) => m + s.S, 0);
      const part = lit.map((s) => (s.S / litS) * a.reduce((k, o) => (o === s ? k : k * keeps([0, 0, 0], s, o)), 1));
      near(f.suns!.share, part[0], 1e-12, 'the first\'s share'); f.suns!.lights.forEach((l, i) => near(l.share, part[i + 1], 1e-12, 'a further one\'s share'));
      const E = f.suns!.lights.reduce<Vec3>((m, l) => add(m, l.E), f.sun.E), want = (light ? S : 1) * f.light.gain * part.reduce((m, p) => m + p, 0);
      near(lum(E), want, 1e-9, 'the light of all of them');
      if (!light) for (const c of E) near(c, want, 1e-9, 'everything visible: white together');
      // (Each in its own colour: the coolest the least blue.)
      const cols = [f.sun.E, ...f.suns!.lights.map((l) => l.E)].map((e, i) => ({ t: lit[i].teffK, blue: e[2] / e[0] })).sort((p, q) => p.t - q.t);
      for (let i = 1; i < cols.length; i++) assert.ok(cols[i].blue > cols[i - 1].blue);
    }
  }
});

test('a second sun that gives next to nothing leaves the first as one star is drawn: every rule of one star is kept', () => {
  // (Small in the sky, wide in it, filling the picture; looked at from low orbit and from afar, through every lens.)
  for (const [k, o] of ([{}, { au: 0.03, star: { lightSun: 0.0014, teffK: 3100, S: 0.85, seed: 2 } }, { au: 0.2822, star: { lightSun: 25119, teffK: 12005, S: 25119 / 0.2822 ** 2, seed: 5 } }, { au: 30, star: { lightSun: 1, teffK: 5772, S: 1 / 900, seed: 5 } }] as Array<Partial<InventedSpec>>).entries()) {
    const w = inventedWorld(spec(o)), own = aroundAt(w, null, T).suns[0], other: Sun = { ...own, id: 9, at: scale(normalize(add(scale(own.at, -1), [0, 0, len(own.at)])), 6e13), R: 7e5, teffK: 5000, S: own.S * 1e-13 };
    for (const light of looks) for (const [i, cam] of cameras(w.R, own.at, 12, 21 + k).entries()) {
      const one = frameOf(w, undefined, cam, light), two = frameOf(w, [own, other], cam, light), at = `world ${k}, camera ${i}, ${light?.camera ?? 'visible'} ${light?.stops ?? ''}`;
      const same = (a: unknown, b: unknown, what: string): void => {
        if (typeof a === 'number' && typeof b === 'number') { if (Math.max(Math.abs(a), Math.abs(b)) > 1e-12) near(a, b, 2e-6, `${at}, ${what}`); return; }
        if (a && b && typeof a === 'object' && typeof b === 'object') { for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${what}.${key}`); return; }
        assert.deepEqual(b, a, `${at}, ${what}`);
      };
      for (const key of ['sun', 'light', 'look', 'spill', 'glare', 'starsTrue', 'meter', 'meterStar', 'glowKept', 'exposure', 'bloom', 'atmosphere'] as const) same(one[key], two[key], key);
    }
  }
});

test('which sun is drawn as the first makes no difference to any of them', () => {
  const a: Sun = { id: 1, name: 'a', at: [2.2e8, 3e7, 1e7], R: 9e5, teffK: 6900, lightSun: 3, massSun: 1.3, seed: 3, S: 1.2 }, b: Sun = { id: 2, name: 'b', at: [3e8, 9e7, -2e7], R: 3e7, teffK: 4000, lightSun: 5, massSun: 1.2, seed: 4, S: 1 };
  const w = inventedWorld(spec({ star: { lightSun: 1, teffK: 5800, S: 2.2, seed: 1 } }));
  for (const light of looks) for (const cam of cameras(w.R, a.at, 10, 77)) {
    const f = frameOf(w, [a, b], cam, light), g = frameOf(w, [{ ...a, id: 3 }, b], cam, light);
    assert.deepEqual(f.sun.p, a.at); assert.deepEqual(g.sun.p, b.at);
    const of = (x: Frame, first: boolean) => (first ? { E: x.sun.E, L: x.sun.L, cap: x.sun.cap, contrast: x.sun.contrast, halo: x.sun.halo, share: x.suns!.share, c: x.sun.c } : { E: x.suns!.lights[0].E, ...x.suns!.faces[0], share: x.suns!.lights[0].share });
    for (const [p, q] of [[of(f, true), of(g, false)], [of(f, false), of(g, true)]]) for (const key of ['E', 'L', 'cap', 'contrast', 'halo', 'share', 'c'] as const) [p[key]].flat().forEach((x, i) => near(x, [q[key]].flat()[i], 1e-9, key));
    near(f.light.gain, g.light.gain, 1e-12, 'the camera'); assert.deepEqual(f.spill, g.spill); near(f.glowKept, g.glowKept, 1e-12, 'the glow');
    const glares = (x: Frame) => [x.glare, ...x.suns!.glares].filter((y) => !!y).map((y) => y!.E[0]).sort((m, n) => m - n); glares(f).forEach((y, i) => near(y, glares(g)[i], 1e-9, 'a glare'));
  }
});

test('two suns nearly alike do not change places as they turn about each other', () => {
  const at: Vec3 = [1.5e8, 0, 0], s = (id: number, S: number): Sun => ({ id, name: '', at, R: 7e5, teffK: 5800, lightSun: 1, massSun: 1, seed: id, S });
  for (const S of [0.75, 0.99, 1, 1.01, 1.3]) assert.deepEqual(inOrder([s(4, 1), s(2, S)]).map((x) => x.id), [2, 4]);
  assert.deepEqual(inOrder([s(4, 1), s(2, 0.5), s(3, 0.6)]).map((x) => x.id), [4, 3, 2]);
});

test('one sun before the other takes its light away, and what is behind it is not lit twice', () => {
  const w = inventedWorld(spec()), big: Sun = { id: 2, name: 'big', at: [3e8, 0, 0], R: 3e6, teffK: 4000, lightSun: 1, massSun: 1, seed: 1, S: 0.5 }, small = (y: number, x = 5e8): Sun => ({ id: 1, name: 'small', at: [x, y, 0], R: 1e6, teffK: 8000, lightSun: 1, massSun: 1, seed: 2, S: 0.635 });
  const cam = lookAt([w.R * 3, 0, 0], [3e8, 0, 0], [0, 0, 1], 30);
  const seen = (s: Sun) => { const f = frameOf(w, [s, big], cam, looks[1]); return { small: f.suns!.share, big: f.suns!.lights[0].share, lit: lum(f.sun.E) }; };
  const free = seen(small(8e7)), half = seen(small(5e6)), gone = seen(small(0));
  near(free.small + free.big, 1, 1e-12, 'both free'); assert.ok(half.small > 0.02 && half.small < 0.98 * free.small, `half hidden: ${half.small}`); near(half.big, free.big, 1e-12, 'the nearer one keeps its light');
  assert.ok(gone.small < 1e-12 && gone.lit < 1e-9, 'wholly behind it: no light');
  // The small one in front: the large one keeps all but what it covers.
  const f = frameOf(w, [small(0, 1.5e8), big], cam, looks[1]); near(f.suns!.share, 0.635 / 1.135, 1e-9, 'in front'); near(f.suns!.lights[0].share / (0.5 / 1.135), 1 - ((1e6 / 1.5e8) / (3e6 / 3e8)) ** 2, 1e-3, 'the large one behind');
});

test('a large orange sun beside a small blazing white one: its colour is seen, and the small one is brighter still before it', () => {
  // (The red giant of the app's own list 1.15 au off, a white star round it; and the giant by itself.)
  const w = inventedWorld(spec({ au: 1.15, star: { lightSun: 336, teffK: 5000, S: 254, seed: 1 } })), AU = 1.496e8;
  const giant: Sun = { id: 1, name: 'giant', at: [1.15 * AU, 0, 0], R: 2.5e7, teffK: 4000, lightSun: 300, massSun: 1.2, seed: 1, S: 200 }, white: Sun = { id: 2, name: 'white', at: [0.7 * AU, 0, 0], R: 1.5e6, teffK: 9700, lightSun: 36, massSun: 2, seed: 2, S: 54 };
  const cam = lookAt([w.R * 1.08, 0, 0], [AU, 0, 0], [0, 0, 1], 40), eye = looks[1];
  const alone = frameOf(w, [giant, { ...white, at: [-0.7 * AU, 0, 0] }], cam, eye), f = frameOf(w, [giant, white], cam, eye);
  // By itself it is burnt out to white (D1006); with the white sun in the picture it is held where its colour shows.
  const held = (x: { L: Vec3; cap: number }) => Math.min(lum(x.L), x.cap);
  assert.ok(held(alone.sun) >= L.FACE_WHITE && alone.sun.cap === L.FACE_TRUE, `by itself: ${held(alone.sun)}`);
  assert.ok(held(f.sun) < 0.5 * L.FACE_WHITE && held(f.sun) >= L.FACE_SHOWN - 1e-9, `beside the white one: ${held(f.sun)}`);
  assert.ok(held(f.suns!.faces[0]) > 1.5 * held(f.sun), `the white one stands out before it: ${held(f.suns!.faces[0])}`);
  // (With the white one turned out of the picture, the giant comes back to what it is alone.)
  const off = frameOf(w, [giant, { ...white, at: [0.05 * AU, 0.7 * AU, 0] }], cam, eye); near(held(off.sun), held(alone.sun), 1e-6, 'the white one out of the picture');
  // (Smaller in the picture it has a glare: soft over its lowered face, a burnt-out core over the one that is white itself.)
  const wide = lookAt([w.R * 1.08, 0, 0], [AU, 0, 0], [0, 0, 1], 95), both = frameOf(w, [giant, white], wide, eye), one = frameOf(w, [giant, { ...white, at: [-0.7 * AU, 0, 0] }], wide, eye);
  assert.ok(both.glare && both.glare.soft! > 0.2 * both.glare.disc2 && one.glare && !one.glare.soft, 'its glare');
  assert.ok(both.suns!.glares.length === 1 && !both.suns!.glares[0].soft, 'the small one\'s glare');
});

test('a sun half gone down: its glare stands about the part still up, weaker by what is gone', () => {
  const w = inventedWorld(spec()), a = air(w.R)!, h = 400, eye: Vec3 = [0, 0, w.R + h], rs = 0.12, dip = Math.acos(w.R / (w.R + h));
  const at = (el: number): Vec3 => [Math.cos(el), 0, Math.sin(el)];
  // Clear of the ground: as one star's light through the air, about its middle.
  const clear = partUp(a, eye, at(-dip + 3 * rs), rs); assert.deepEqual([clear.T, clear.up, clear.part, clear.core], [L.starThrough(a, eye, at(-dip + 3 * rs), rs), 0, 1, 1]);
  let last = 1.0001;
  for (const e of [0.9, 0.5, 0, -0.5, -0.9]) {
    const p = partUp(a, eye, at(-dip + e * rs), rs);
    assert.ok(p.part < last && p.part > 0 && p.up > -e - 0.01 && p.up <= 1, `${e}: ${p.part} up, about ${p.up}`); assert.ok(p.way[2] > 0.5); last = p.part;
  }
  // (D1090) Nothing jumps as it sets: a two-hundredth of its disc further down, next to the same light from next to the same place.
  for (let e = 1.05; e > -1.05; e -= 0.01) {
    const p = partUp(a, eye, at(-dip + e * rs), rs), q = partUp(a, eye, at(-dip + (e - 0.01) * rs), rs);
    assert.ok(Math.abs(lum(p.T) - lum(q.T)) < 0.03 && Math.abs(p.part - q.part) < 0.01 && Math.abs(p.up - q.up) < 0.1, `${e.toFixed(2)}: ${lum(p.T)} and ${lum(q.T)}, about ${p.up} and ${q.up}`);
  }
  const gone = partUp(a, eye, at(-dip - 1.2 * rs), rs); assert.ok(gone.part === 0 && lum(gone.T) === 0);
  // (D1090) A last sliver has none, and a world's one star follows the same rule: under the eye that sees it half gone
  // down, its glare stands in the picture over its disc's middle, not on it; wholly up, on it.
  const sliver = partUp(a, eye, at(-dip - 0.92 * rs), rs); assert.ok(sliver.part > 0 && sliver.part < 0.02 && lum(sliver.T) === 0);
  const s = { lightSun: 0.05, teffK: 4200, S: 1, seed: 3 }, big = inventedWorld(spec({ au: Math.sqrt(0.05), star: s })), to = normalize(big.sun(A.moment(new Date(T)).jdTT)), q = Math.asin(aroundAt(big, null, T).suns[0].R / len(big.sun(A.moment(new Date(T)).jdTT)));
  const side = normalize(cross(to, [0, 0, 1])), seen = (el: number) => { const z = Math.PI / 2 + dip - el, up = add(scale(to, Math.cos(z)), scale(side, Math.sin(z))), cam = lookAt(scale(up, big.R + h), scale(to, 1e8), up, 30); return frameOf(big, undefined, cam, looks[1]); };
  const mid = (f: Frame) => f.glare!.at[1] - WH.H / 2, half = seen(0), whole = seen(4 * q);
  assert.ok(Math.abs(mid(whole)) < 0.02 * WH.H && Math.abs(mid(half)) > 0, `${mid(whole)} and ${mid(half)}`);
  assert.ok(half.glare!.disc2 < 0.7 * whole.glare!.disc2 && lum(half.glare!.E) < lum(whole.glare!.E), 'a smaller, dimmer core');
});

test('a sun\'s own colour beside others: the Sun white, an orange one more orange and a hot one bluer than three wavelengths have them', () => {
  trueColour(5772).forEach((x) => near(x, 1, 0.01, 'the Sun'));
  const o = trueColour(4000), b = trueColour(9727), o3 = L.starColour(4000), b3 = L.starColour(9727);
  assert.ok(o[0] / o[2] > o3[0] / o3[2] && b[2] / b[0] > b3[2] / b3[0]);
  for (let t = 2500; t < 20000; t *= 1.1) assert.ok(trueColour(t * 1.1)[2] / trueColour(t * 1.1)[0] > trueColour(t)[2] / trueColour(t)[0]);
});

test('a sun as far off as the stars is drawn as such a star is, no dimmer; and it lights nothing', () => {
  assert.ok(starLightFor(1e-6) > starLightFor(1e-8) && starLightFor(0) === 0);
  const w = inventedWorld(spec()), own = aroundAt(w, null, T).suns[0], far: Sun = { ...own, id: 9, at: scale(normalize(add(own.at, [0, 0, 0.3 * len(own.at)])), 1.5e12), R: 3e5, S: own.S * 1e-9 };
  const cam = lookAt([0, w.R * 4, 0], add([0, w.R * 4, 0], far.at), [0, 0, 1], 40), f = frameOf(w, [own, far], cam, looks[2]);
  assert.equal(f.suns!.lights.length, 0); assert.ok(lum(f.suns!.faces[0].L) > 0 && f.suns!.faces[0].R >= 1.2 * ((40 * RAD) / WH.W) * len(f.suns!.faces[0].c) * 0.999);
  assert.ok(project(cam, WH.W, WH.H, far.at));
});

test('what is asked for by hand: at most two further lights and four further faces, whatever the system holds', () => {
  const many: Sun[] = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: '', at: [1e8 + 3e7 * i, 4e7 * i, 0], R: 7e5, teffK: 4000 + 300 * i, lightSun: 1, massSun: 1, seed: i, S: 1 / (i + 1) }));
  const w = inventedWorld(spec()), cam = lookAt([w.R * 2, 0, 0], many[0].at, [0, 0, 1], 60), f = frameOf(w, many, cam, looks[1]);
  assert.deepEqual([f.suns!.lights.length, f.suns!.faces.length], [MORE_LIGHTS, MORE_FACES]); assert.ok(f.suns!.glares.length <= MORE_FACES && f.suns!.meter.length <= MORE_FACES);
  assert.ok(typeof drawSuns === 'function');
});

test('how bright it is there, in words: two suns and more are both named', () => {
  assert.equal(lightText(1, [0.81, 0.19]), 'Light here, two suns: 0.81 and 0.19 × the Earth’s sunlight');
  assert.equal(lightText(1.005, [0.98, 1 / 40]), 'Light here, two suns: 0.98 and 1/40 × the Earth’s sunlight');
  assert.equal(lightText(1, [0.99999, 3e-5]), 'Light here, two suns: 1 and 1/33,000 × the Earth’s sunlight');
  assert.equal(lightText(0.03, [0.02, 0.01]), 'Light here, two suns: 1/50 and 1/100 of the Earth’s sunlight');
  assert.equal(lightText(653, [380, 200, 73]), 'Light here, three suns: 380, 200 and 73 × the Earth’s sunlight');
  assert.equal(lightText(2, [1, 0.5, 0.2, 0.2, 0.1]), 'Light here, five suns: 2 × the Earth’s sunlight');
  assert.equal(lightText(1, [1]), 'Light here: the Earth’s sunlight');
});
