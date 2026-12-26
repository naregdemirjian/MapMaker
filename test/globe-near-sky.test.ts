// (Step 7, D1186) What a solar system of the user's own sees where its links lead: which sky is made for it, from which place
// in which galaxy, and under which name it is kept; the stars of its star map as it sees them, each where it stands from
// there and as bright as it is from there; and among the real stars about the Sun the real sky, the Sun one star of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeStarPoints, starLight } from '../src/globe3d/assets.ts';
import { fromGalactic } from '../src/globe3d/outward.ts';
import { FAINTEST, seenPoints, starsSeen, teffOfType, withoutThose } from '../src/globe3d/sky-near.ts';
import { decodeStars } from '../src/space/catalogue.ts';
import { spaceScene } from '../src/space/scene.ts';
import { placeOf } from '../src/space/space-view.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';
import { instant } from '../src/core-time/index.ts';
import { World } from '../src/world-model/world.ts';
import { linkMap, renameMap } from '../src/domain/links.ts';
import { addOwnBody } from '../src/domain/own-system.ts';
import * as cmd from '../src/domain/commands.ts';
import { outwardOf } from '../src/ui/globe-outward.ts';
import { handOut, skyWanted } from '../src/ui/globe-place-sky.ts';

type V3 = [number, number, number];
const root = join(import.meta.dirname, '..'), RAD = Math.PI / 180, W = 4096, H = 2048, TEXEL = ((2 * Math.PI) / W) * (Math.PI / H);
const near = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} against ${b} (within ${tol})`);
const off = (a: readonly number[], b: readonly number[]) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / RAD;
const cat = decodeStars(JSON.parse(readFileSync(join(root, 'data', 'stars', 'nearby-50ly.json'), 'utf8')));
/** The real sky's bright stars as the worker reads them: six numbers each. */
async function realStars(): Promise<Float32Array> {
  const f = await decodeStarPoints(new Uint8Array(readFileSync(join(root, 'data', 'globe', 'sky-stars-earth.bin'))), (z) => new Uint8Array(inflateSync(z))), out = new Float32Array(6 * f.x.length), k = (((2 * Math.PI) / f.w) * (Math.PI / f.h)) / TEXEL;
  for (let i = 0; i < f.x.length; i++) { const ra = (0.5 - f.x[i] / f.w) * 2 * Math.PI, dec = (0.5 - f.y[i] / f.h) * Math.PI; out.set([Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec), k * starLight(f.light[3 * i]), k * starLight(f.light[3 * i + 1]), k * starLight(f.light[3 * i + 2])], 6 * i); }
  return out;
}

test('a star’s type tells its warmth', () => {
  for (const [type, T, tol] of [['G2V', 5800, 150], ['M5.5Ve', 3100, 250], ['A1V', 9450, 300], ['K0III', 4830, 200], ['DA2', 25200, 10], ['B8Ia', 12400, 1000], ['O5V', 38000, 2500], ['M1.5Iab', 3600, 200], ['', 5800, 0], ['T8', 800, 150]] as const) near(teffOfType(type), T, tol, type || 'nothing said');
  assert.ok(teffOfType('K0III') < teffOfType('K0V'), 'a giant is cooler than a dwarf of its class');
});

test('from a star near the Sun the Sun is one of the stars, as bright as it is there, and the system’s own star none', () => {
  const tau = cat.stars.find((s) => /τ Cet|Tau Ceti/.test(s.name))!, seen = starsSeen(cat.stars, [tau.x, tau.y, tau.z], new Set([tau.id])), sun = seen.find((s) => s.id === 0)!;
  // (The Sun from Tau Ceti: magnitude 2.6, in Bootes, straight away from where Tau Ceti stands to us.)
  near(sun.mag, 2.65, 0.1); near(sun.far, 11.9, 0.1); const d = Math.hypot(tau.x, tau.y, tau.z); assert.ok(off(sun.to, fromGalactic([-tau.x / d, -tau.y / d, -tau.z / d])) < 1e-3);
  assert.ok(!seen.some((s) => s.id === tau.id));
  const pts = seenPoints(seen, TEXEL); assert.equal(pts.length, 6 * seen.filter((s) => s.mag <= FAINTEST).length);
  const light = (i: number) => (0.2126 * pts[6 * i + 3] + 0.7152 * pts[6 * i + 4] + 0.0722 * pts[6 * i + 5]) * Math.hypot(pts[6 * i], pts[6 * i + 1]); assert.ok(light(0) > light(5) && light(5) > light(60), 'the brightest first');
});

test('among the real stars the near ones are taken out of the real sky, each once, before they are put where they stand from there', async () => {
  const real = await realStars(), here = starsSeen(cat.stars, [0, 0, 0], new Set([0])), rest = withoutThose(real, TEXEL, here), gone = (real.length - rest.length) / 6, bright = here.filter((s) => s.mag < 6);
  assert.ok(gone >= 0.85 * bright.length && gone <= here.filter((s) => s.mag < 7.2).length, `${gone} of ${bright.length} brighter than 6`);
  // Sirius, Alpha Centauri, Procyon, Vega and Altair: each found, and nothing as bright left at its place.
  const find = (pts: Float32Array, to: readonly number[], least: number): number => { let n = 0; for (let i = 0; i < pts.length / 6; i++) if (off([pts[6 * i], pts[6 * i + 1], pts[6 * i + 2]], to) < 0.35 && pts[6 * i + 4] * Math.hypot(pts[6 * i], pts[6 * i + 1]) > least) n++; return n; };
  const five = [...here].sort((a, b) => a.mag - b.mag).slice(0, 5), one = Math.min(...real.filter((_, i) => i % 6 === 4).sort().slice(-12));
  for (const s of five) assert.equal(find(rest, s.to, one / 3), 0, `${s.name} is still there`);
});

test('the links say which sky: a galaxy’s from the system’s place in it, the star map’s stars about it, the real one near the Sun; none without a link', () => {
  const w = new World(), row = (id: string) => w.get('map_space', id)!, scene = (id: string) => spaceScene(spaceSettingsOf(row(id))!, instant(0, 0)).cat!;
  const system = (name: string) => { const id = cmd.createSpaceMap(w, name, 'solar', undefined, undefined, true).result; addOwnBody(w, id, { kind: 'star', name: 'Asta', star: 'G' }); return id; }, a = system('Mine'), b = system('Another');
  assert.equal(skyWanted(outwardOf(w, row(a))), null, 'no link: the app’s own sky');
  const stars = cmd.createSpaceMap(w, 'The Near Stars', 'invented', { seed: 3, count: 300, radiusLy: 50, shape: 'sphere' }).result, s = scene(stars).stars[40], t = scene(stars).stars[90];
  linkMap(w, { spaceId: a, on: stars, link: { kind: 'star', body: s.id, name: s.name } }); linkMap(w, { spaceId: b, on: stars, link: { kind: 'star', body: t.id, name: t.name } });
  // A star map alone: the app's own sky with its stars in it, those of the system itself left out.
  let sky = skyWanted(outwardOf(w, row(a)))!; assert.equal(sky.galaxy, null); assert.equal(sky.bright, 'invented'); assert.equal(sky.near!.ask.real, null); assert.deepEqual(sky.near!.ask.maps[0].from, placeOf(s)); assert.ok(sky.near!.ask.maps[0].own.includes(s.id)); assert.equal(sky.near!.ask.maps[0].stars.length, 300);
  // That star map in a galaxy: all its systems share the galaxy's sky, each sees its neighbours from its own place.
  const galaxy = cmd.createSpaceMap(w, 'Vesper', 'galaxy', undefined, { seed: 7, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, kind: 'invented' }).result, g = scene(galaxy).stars.filter((x) => x.minor)[12];
  linkMap(w, { spaceId: stars, on: galaxy, link: { kind: 'system', body: g.id, name: g.name } });
  sky = skyWanted(outwardOf(w, row(a)))!; const other = skyWanted(outwardOf(w, row(b)))!;
  assert.deepEqual(sky.galaxy!.job.at, placeOf(g) as V3); assert.equal(sky.galaxy!.job.ours, false); assert.ok(sky.galaxy!.job.arms.length > 0); assert.equal(sky.galaxy!.key, other.galaxy!.key); assert.notEqual(sky.near!.key, other.near!.key);
  assert.deepEqual(JSON.parse(JSON.stringify(sky.galaxy!.job)), sky.galaxy!.job, 'plain numbers, for a worker');
  // Its name says what it is made from: another place, or another galaxy, another sky; another name of the galaxy, the same.
  const key = sky.galaxy!.key; renameMap(w, galaxy, 'Vesper Magna'); assert.equal(skyWanted(outwardOf(w, row(a)))!.galaxy!.key, key);
  const g2 = scene(galaxy).stars.filter((x) => x.minor)[13]; linkMap(w, { spaceId: stars, on: galaxy, link: { kind: 'system', body: g2.id, name: g2.name } }); assert.notEqual(skyWanted(outwardOf(w, row(a)))!.galaxy!.key, key);
  // Straight into the Milky Way: at the Sun's own place the real sky; elsewhere its sky from there.
  const milky = cmd.createSpaceMap(w, 'The Milky Way', 'galaxy', undefined, { seed: 1, systems: 600, arms: 4, pitch: 12, radiusLy: 60000, bar: true, kind: 'milkyway' }).result, far = scene(milky).stars.find((x) => x.id !== 0 && Math.hypot(...placeOf(x)) > 30000)!;
  linkMap(w, { spaceId: b, on: milky, link: { kind: 'system', body: 0, name: 'Sun' } }); sky = skyWanted(outwardOf(w, row(b)))!; assert.deepEqual([sky.galaxy, sky.near, sky.bright], [null, null, 'real']);
  linkMap(w, { spaceId: b, on: milky, link: { kind: 'system', body: far.id, name: far.name } }); sky = skyWanted(outwardOf(w, row(b)))!; assert.equal(sky.galaxy!.job.ours, true); assert.equal(sky.bright, 'invented');
});

test('the pieces of a sky go each to one worker, a worker’s own beside one another, and none waits while another has some left', () => {
  const next = handOut(4096, 2048, 128, 3), got: Array<Array<[number, number]>> = [[], [], []];
  // (The third is three times as quick as the others.)
  for (let i = 0; ; i++) { const w = [0, 2, 1, 2, 2][i % 5], p = next(w); if (!p) break; got[w].push(p); }
  const all = got.flat().map(([x, y]) => y * 4096 + x); assert.equal(all.length, 512); assert.equal(new Set(all).size, 512);
  assert.ok(got[2].length > 1.8 * got[0].length, 'the quick one takes over'); assert.deepEqual(got[0].slice(0, 3), [[0, 0], [128, 0], [256, 0]]); assert.deepEqual([next(0), next(1)], [null, null]);
});
