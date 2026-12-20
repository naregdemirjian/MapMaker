// Look 3 (D905; the Galaxy Studio's step 5a; the plan D488, section 4, "The look: texture at every scale"): dust placed
// by the star clouds (lanes on the arms' inner edges hugging the chains of complexes, feathers, dark clouds, a web into
// the middle, a bar's lanes, the middle's spiral), with widths in light-years whatever the galaxy's size; colours from
// star ages (galaxy-ages.ts). Only studio galaxies made at step 5a are drawn so (look 4's from step 5b on: look 3's maps,
// clouds and colours through a camera, D906): today's galaxies and look 2's keep
// their programs, clouds and colours. Look 3 is frozen once released: its fingerprints are renewed only with a decision
// entry (GALAXY_FINGERPRINTS=write npm test -- test/galaxy-dust.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { starClouds, CLOUD_FLOATS, MOST_CLOUDS, type Complex } from '../src/space/galaxy-clouds.ts';
import { cloudsAndDust, dustPieces, DUST_KIND } from '../src/space/galaxy-dust.ts';
import { AGE_TABLE, CAMERA, POPULATIONS, PART_POPULATIONS, mixColour, populationColour } from '../src/space/galaxy-ages.ts';
import { galaxyModel, galaxyLookOf, noiseSeedOf, type GalaxySettings, type StudioModel } from '../src/space/galaxy.ts';
import { newDesign, shapeKeyOf } from '../src/space/galaxy-design.ts';
import { volumeParams, DEFAULT_APPEARANCE } from '../src/space/galaxy-content.ts';
import { cloudSlice } from '../src/space/galaxy-volume.ts';
import * as GLSL from '../src/space/galaxy-glsl.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
/** A studio galaxy made at step 5a (look 3: its record says so; new ones are look 4's since D906). */
const studio = (g: Omit<GalaxySettings, 'v' | 'design'> = SIX, names = 1): GalaxySettings => { const d = newDesign(g, names); return { ...g, v: 2, design: { ...d, gen: { ...d.gen, look: 3 } } }; };
const modelOf = (g: GalaxySettings) => galaxyModel(g) as StudioModel;
const sha = (x: string | ArrayBufferView): string => createHash('sha256').update(typeof x === 'string' ? x : new Uint8Array(x.buffer, x.byteOffset, x.byteLength)).digest('hex');
const RAD = Math.PI / 180;
/** Each piece of dust: where, its long and short half-axes, depth, kind, angle. */
function dustOf(d: Float32Array): Array<{ x: number; y: number; a: number; b: number; depth: number; kind: number; angle: number }> {
  const out = [];
  for (let o = 0; o < d.length; o += CLOUD_FLOATS) if (d[o + 5] > 2.5) out.push({ x: d[o], y: d[o + 1], a: d[o + 2], b: d[o + 3], depth: d[o + 4], kind: d[o + 5], angle: d[o + 6] });
  return out;
}
const median = (l: number[]): number => { const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

test('look 3 for studio galaxies made at step 5a (look 4 from step 5b on); look 2 and today\'s keep theirs; its maps and clouds made from look 2\'s, each change found once (D905, D906)', () => {
  const g = studio();
  assert.equal(galaxyLookOf(g), 5, 'drawn as look 5 from step 9c (D916)');
  assert.equal(galaxyLookOf({ ...g, design: newDesign(SIX, 1) }), 5, 'one made now: look 5 (D915)');
  const d2 = { ...g.design!, gen: { ...g.design!.gen, look: 2 } };
  assert.equal(galaxyLookOf({ ...g, design: d2 }), 5, 'one made at step 4b: look 5 (D916)');
  assert.equal(galaxyLookOf(SIX), 5, 'today\'s: look 5 (D916)');
  assert.notEqual(shapeKeyOf(g), shapeKeyOf({ ...g, design: d2 }), 'look 3\'s maps kept apart from look 2\'s');
  // The maps: look 2's but for the dust they paint themselves (one statement); the clouds' programs: look 2's with the dust.
  const lines = (x: string) => x.split('\n');
  const a = lines(GLSL.MAP2_FS), b = lines(GLSL.MAP3_FS);
  const at = a.findIndex((l) => l.startsWith('  float tau = dustEnv'));
  assert.ok(at > 0);
  assert.deepEqual(b.slice(0, at), a.slice(0, at));
  assert.deepEqual(b.slice(at + 1), a.slice(at + 3), 'the dust\'s three lines become one, the rest as look 2\'s');
  assert.ok(!/swirl|lane \*|threads \*/.test(b[at]), 'no swirl into the middle, no lanes of noise, no threads');
  assert.ok(GLSL.CLOUD3_FS.includes('if (v_kind > 2.5)') && !GLSL.CLOUD2_FS.includes('v_kind > 2.5'));
  assert.equal(GLSL.CLOUD3_FS.replace(/\n  if \(v_kind > 2\.5\) \{[\s\S]*?\n    return;\n  \}\n/, '\n').replace(', v_w;', ';').replace(', v_b;', ';').replace('\nuniform float u_px;', ''), GLSL.CLOUD2_FS);
});

test('colours from star ages: the table, the four populations, each part\'s mix, the camera\'s bands and the dust dimming each (D905)', () => {
  // (Older populations redder in B-V; past the red supergiants' 10 million years, in V-I too.)
  for (let i = 1; i < AGE_TABLE.length; i++) {
    assert.ok(AGE_TABLE[i].age > AGE_TABLE[i - 1].age && AGE_TABLE[i].bv >= AGE_TABLE[i - 1].bv);
    if (AGE_TABLE[i - 1].age >= 1e8) assert.ok(AGE_TABLE[i].vi >= AGE_TABLE[i - 1].vi);
  }
  const br = (c: number[]) => c[2] / c[0];
  const pops = (['newborn', 'young', 'middle', 'old'] as const).map((k) => br(populationColour(POPULATIONS[k])));
  for (let i = 1; i < pops.length; i++) assert.ok(pops[i] < pops[i - 1], 'older, redder');
  const mid = populationColour(POPULATIONS.middle);
  assert.ok(Math.abs(mid[0] - mid[1]) < 1e-9 && Math.abs(mid[1] - mid[2]) < 1e-9, 'the middle-aged shown white');
  // The parts: the middle cream (blue over red about 0.8, as Hubble's twins show it where not burnt white), the arms' young light blue.
  const bulge = br(mixColour(PART_POPULATIONS.bulge)), young = br(mixColour(PART_POPULATIONS.young));
  assert.ok(bulge > 0.78 && bulge < 0.9, `the middle ${bulge}`);
  assert.ok(young > 1.5 && young < 2.1, `the young light ${young}`);
  assert.ok(CAMERA.kappa[0] < CAMERA.kappa[1] && CAMERA.kappa[1] < CAMERA.kappa[2], 'the dust dims blue most, near-infrared least');
  // volumeParams: look 3's colours from the populations, each part as bright as before; look 1's and 2's as they were.
  const m = galaxyModel(studio());
  const q1 = volumeParams(m, DEFAULT_APPEARANCE), q2 = volumeParams(m, DEFAULT_APPEARANCE, 2), q3 = volumeParams(m, DEFAULT_APPEARANCE, 3);
  assert.deepEqual(q2, q1);
  const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  for (const k of Object.keys(PART_POPULATIONS) as Array<keyof typeof PART_POPULATIONS>) {
    assert.ok(Math.abs(lum(q3.colours[k]) - lum(q1.colours[k])) < 1e-9, `${k} as bright`);
    const want = mixColour(PART_POPULATIONS[k]);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(q3.colours[k][i] / lum(q3.colours[k]) - want[i]) < 1e-9, k);
  }
  assert.deepEqual(q3.colours.hii, q1.colours.hii, 'the glowing gas as before');
  assert.deepEqual(q3.kappa, CAMERA.kappa);
  assert.deepEqual({ ...q3, colours: q1.colours, kappa: q1.kappa }, q1, 'nothing else changed');
});

test('dust placed by the star clouds: look 2\'s clouds untouched, lanes on the arms\' inner side hugging the complexes, feathers more open, a bar\'s lanes on its leading side, the middle\'s spiral (D905)', () => {
  const g = studio(), m = modelOf(g), seed = noiseSeedOf(g);
  const seen: Complex[] = [];
  const plain = starClouds(m, seed), recorded = starClouds(m, seed, true, seen);
  assert.equal(sha(recorded), sha(plain), 'recording the complexes changes no cloud');
  assert.ok(seen.length > 50);
  const all = cloudsAndDust(m, seed);
  assert.equal(sha(all.subarray(0, plain.length)), sha(plain), 'look 3: look 2\'s clouds, then the dust');
  const dust = dustOf(all.subarray(plain.length));
  assert.equal(dust.length * CLOUD_FLOATS, all.length - plain.length, 'only dust after the clouds');
  assert.ok(dust.every((p) => Number.isFinite(p.x + p.y + p.a + p.b + p.depth + p.angle) && p.depth > 0 && Math.hypot(p.x, p.y) < m.radiusLy * 1.25));
  // Lanes and filaments: about as wound as the arms, a share as open as feathers (about 50 degrees to the circle).
  const pitchOf = (p: { x: number; y: number; angle: number }) => {
    const round = Math.atan2(p.y, p.x) + Math.PI / 2, d = Math.abs(((p.angle - round) % Math.PI + 1.5 * Math.PI) % Math.PI - Math.PI / 2);
    return d / RAD;
  };
  const sharp = dust.filter((p) => p.kind === DUST_KIND.piece && Math.hypot(p.x, p.y) > m.radiusLy * 0.2);
  const tight = sharp.filter((p) => pitchOf(p) < 25).length / sharp.length, open = sharp.filter((p) => pitchOf(p) > 35 && pitchOf(p) < 65).length / sharp.length;
  assert.ok(tight > 0.4, `wound as the arms: ${tight}`);
  assert.ok(open > 0.1, `as open as feathers: ${open}`);
  // A complex's lane lies inside it: the deepest pieces near each complex on its inner side (toward the middle).
  let inside = 0, near = 0;
  for (const c of seen.filter((c) => c.D > 2000)) {
    const r = Math.hypot(c.x, c.y);
    const close = sharp.filter((p) => Math.hypot(p.x - c.x, p.y - c.y) < c.D * 1.5 && p.b * 2 >= 250);
    if (!close.length) continue;
    near++;
    const deepest = close.reduce((a, b) => (b.depth > a.depth ? b : a));
    if (Math.hypot(deepest.x, deepest.y) < r) inside++;
  }
  assert.ok(near > 20 && inside / near > 0.6, `lanes inside the complexes: ${inside} of ${near}`);
  // A bar's lanes on its leading side (the galaxy turning against the arms' outward winding).
  const bar = m.bar!, th = Math.PI - bar.angle * RAD, ax = [Math.cos(th), Math.sin(th)], nx = [-Math.sin(th), Math.cos(th)];
  const inBar = dust.filter((p) => {
    const along = p.x * ax[0] + p.y * ax[1], across = p.x * nx[0] + p.y * nx[1];
    return p.kind !== DUST_KIND.cloud && Math.abs(along) > m.bulge * 1.6 && Math.abs(along) < bar.half && Math.abs(across) < bar.width * 0.6 && p.b * 2 > 400;
  });
  const leading = inBar.filter((p) => (p.x * ax[0] + p.y * ax[1]) * (p.x * nx[0] + p.y * nx[1]) < 0).length;
  assert.ok(inBar.length > 10 && leading / inBar.length > 0.8, `the bar's lanes on its leading side: ${leading} of ${inBar.length}`);
  assert.ok(dust.filter((p) => Math.hypot(p.x, p.y) < m.bulge * 1.6).length > 10, 'the middle\'s spiral');
});

test('the dust\'s widths in light-years whatever the galaxy\'s size; none wider than an eightieth of its radius; every size of galaxy made (D905)', () => {
  const widths = (radiusLy: number) => dustOf(cloudsAndDust(modelOf(studio({ ...SIX, radiusLy })), noiseSeedOf(studio({ ...SIX, radiusLy })))).filter((p) => p.kind === DUST_KIND.piece).map((p) => 2 * p.b);
  const a = median(widths(50000)), b = median(widths(150000));
  assert.ok(a > 120 && a < 600, `the lanes' and filaments' widths: ${a} light-years`);
  assert.ok(Math.abs(b / a - 1) < 0.15, `the same in a galaxy three times as large: ${a}, ${b}`);
  for (const g of [studio({ ...SIX, radiusLy: 5000 }), studio({ ...SIX, arms: 0, bar: false }), studio({ ...SIX, radiusLy: 500000, arms: 8, pitch: 40, bar: false })]) {
    const m = modelOf(g), d = cloudsAndDust(m, noiseSeedOf(g)), dust = dustOf(d);
    assert.ok(d.every(Number.isFinite));
    assert.ok(dust.length > 0, 'dust in every galaxy (the web and the middle\'s spiral without arms)');
    assert.ok(dust.every((p) => 2 * p.b <= m.radiusLy / 80 * 1.6 + 1), 'no wider than an eightieth of the radius (a soft filament\'s 1.6 of it)');
    assert.ok(d.length / CLOUD_FLOATS <= MOST_CLOUDS + 200_000);
  }
});

test('look 3 made quickly and laid in slices: each within its share of texels (D905)', () => {
  const g = studio(), m = modelOf(g);
  const t0 = performance.now();
  const d = cloudsAndDust(m, noiseSeedOf(g));
  const ms = performance.now() - t0;
  assert.ok(ms < 1500, `${ms.toFixed(0)} ms`);
  const n = d.length / CLOUD_FLOATS, whole: [number, number, number] = [-72000, -72000, 144000];
  let at = 0;
  while (at < n) {
    const s = cloudSlice(d, at, whole, 2048, 2e5);
    assert.ok(s.n >= 1 && (s.texels <= 2e5 || s.n === 1));
    at += s.n;
  }
  assert.equal(at, n);
});

test('look 3 frozen once released: its programs, clouds, dust and colours fingerprinted (D905)', () => {
  const FILE = join(import.meta.dirname, 'fixtures', 'galaxy-look3-fingerprints.json');
  const galaxies: Array<[string, GalaxySettings]> = [
    ['the studio\'s new spiral', studio()],
    ['two arms, no bar, pattern 3', studio({ ...SIX, seed: 3, arms: 2, bar: false }, 5)],
    ['eight open arms, large', studio({ ...SIX, seed: 77, arms: 8, pitch: 32, radiusLy: 120000, bar: false }, 9)],
  ];
  const now: Record<string, string> = {
    MAP3_FS: sha(GLSL.MAP3_FS).slice(0, 24), CLOUD3_VS: sha(GLSL.CLOUD3_VS).slice(0, 24), CLOUD3_FS: sha(GLSL.CLOUD3_FS).slice(0, 24),
    VOLUME2_FS: sha(GLSL.VOLUME2_FS).slice(0, 24), QUICK2_FS: sha(GLSL.QUICK2_FS).slice(0, 24),
    colours: sha(JSON.stringify(volumeParams(galaxyModel(studio()), DEFAULT_APPEARANCE, 3).colours)).slice(0, 24),
    kappa: sha(JSON.stringify(CAMERA.kappa)).slice(0, 24),
    ...Object.fromEntries(galaxies.map(([name, g]) => [name, sha(cloudsAndDust(modelOf(g), noiseSeedOf(g))).slice(0, 24)])),
    'dust alone': sha(dustPieces(modelOf(studio()), noiseSeedOf(studio()), (() => { const s: Complex[] = []; starClouds(modelOf(studio()), noiseSeedOf(studio()), true, s); return s; })())).slice(0, 24),
  };
  if (process.env.GALAXY_FINGERPRINTS === 'write') { writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n'); return; }
  const kept = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>;
  const changed = Object.keys(now).filter((k) => kept[k] !== now[k]);
  assert.deepEqual(changed, [], `look 3 changed (renew the fingerprints only with a decision entry): ${changed.join('; ')}`);
});
