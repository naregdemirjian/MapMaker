// Look 4 (D906; the Galaxy Studio's step 5b; the plan D488, section 4, "One exposure per design", "Cameras and
// developing"): look 3 through a Hubble-like camera (stars in front with their spikes, the sky's level and its grain in
// the light before the stretch), one exposure for a design whatever the view, the dust in flat clouds (as look 3's seen
// from above, dimming every colour nearly alike edge on), its clumps never repeating. Only studio galaxies made from step
// 5b on are drawn so: every older galaxy keeps its programs. Look 4 is frozen once released: its fingerprints are renewed
// only with a decision entry (GALAXY_FINGERPRINTS=write npm test -- test/galaxy-camera.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CAMERA4, DUST4, FRONT_CELLS, FRONT_FLOATS, FRONT_STARS, bornIn, dustLawAt, frontCellCones, frontCellOf, frontCellStarts, frontReach, frontStars, grainSeedOf } from '../src/space/galaxy-camera.ts';
import { CAMERA } from '../src/space/galaxy-ages.ts';
import { galaxyModel, galaxyLookOf, noiseSeedOf, type GalaxySettings } from '../src/space/galaxy.ts';
import { newDesign, shapeKeyOf, DESIGN_GEN } from '../src/space/galaxy-design.ts';
import { volumeParams, noiseVolume, DEFAULT_APPEARANCE } from '../src/space/galaxy-content.ts';
import * as GLSL from '../src/space/galaxy-glsl.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
/** A studio galaxy made now (look 4). */
const studio = (g: Omit<GalaxySettings, 'v' | 'design'> = SIX, names = 1): GalaxySettings => ({ ...g, v: 2, design: newDesign(g, names) });
/** The same, as made at step 5a (look 3). */
const made5a = (g: GalaxySettings): GalaxySettings => ({ ...g, design: { ...g.design!, gen: { ...g.design!.gen, look: 3 } } });
/** (D915) A galaxy as made from step 5b to 8a: look 4. */
const made5b = (g: GalaxySettings): GalaxySettings => ({ ...g, design: { ...g.design!, gen: { ...g.design!.gen, look: 4 } } });
const sha = (x: string | ArrayBufferView): string => createHash('sha256').update(typeof x === 'string' ? x : new Uint8Array(x.buffer, x.byteOffset, x.byteLength)).digest('hex');

test('look 4 for studio galaxies made from step 5b on; look 3 and older keep theirs, their maps kept apart (D906; D915: drawn as look 5 where they have arms)', () => {
  assert.equal(DESIGN_GEN.look, 6, '(D3029: those made now; look 5 is for those before)');
  const g = made5b(studio());
  assert.equal(galaxyLookOf(g), 5, 'a look 4 spiral drawn with the new way of drawing arms (decision 1: looks follow the app)');
  assert.equal(galaxyLookOf(made5a(g)), 5, 'one made at step 5a drawn as look 5 too (D916)');
  assert.equal(galaxyLookOf(SIX), 5, 'today\'s too (D916)');
  assert.notEqual(shapeKeyOf(g), shapeKeyOf(made5a(g)), 'look 4\'s pictures and renders kept apart from look 3\'s');
  // Look 4's numbers of the parts are look 3's (its colours from star ages, the dust's law seen straight down).
  const m = galaxyModel(g);
  assert.deepEqual(volumeParams(m, DEFAULT_APPEARANCE, 4), volumeParams(m, DEFAULT_APPEARANCE, 3));
});

test('look 4\'s programs made from look 2\'s and 3\'s, each change found once; the older programs untouched (D906)', () => {
  // The 3D and the quick picture: look 2's (look 3's) but for the dust's clumps (two lookups, turned, bent) and its law.
  for (const [four, two] of [[GLSL.VOLUME4_FS, GLSL.VOLUME2_FS], [GLSL.QUICK4_FS, GLSL.QUICK2_FS]] as const) {
    assert.ok(four.includes('vec2 dustNoise(vec3 p)') && four.includes('vec3 kap = kappaAt(rz);'));
    assert.ok(four.split('u_kappa * ').length === 2 && four.includes('(1.0 - exp(-u_kappa * t))') && two.includes('u_kappa * '), 'every use of the dust\'s law through its flat clouds (but their own)');
    assert.ok(!four.includes('texture(u_noise, p / u_dust.z).r'), 'no lookup of the clumps that repeats');
    assert.ok(!two.includes('dustNoise') && !two.includes('kappaAt'));
  }
  assert.ok(GLSL.STARS4_VS.includes('vec3 kap = kappaAt(abs(to.z));') && !GLSL.STARS_VS.includes('kappaAt'));
  // The developing: look 1's, with the camera's sky before the stretch.
  assert.ok(GLSL.DISPLAY4_FS.includes('grainAt(s)') && GLSL.DISPLAY4_FS.includes('u_front') && !GLSL.DISPLAY_FS.includes('grainAt'));
  const strip = GLSL.DISPLAY4_FS.replace(/\nuniform sampler2D u_front;\n[\s\S]*?u_frontGain;[^\n]*\n/, '\n')
    .replace(/\nuvec3 pcg3[\s\S]*?return sum \* 1\.7320508;\n\}\n/, '\n').replace(/\n {2}if \(u_sky\.w > 0\.5\) \{[\s\S]*?\n {2}\}\n/, '\n');
  assert.equal(strip, GLSL.DISPLAY_FS, 'the rest as look 1\'s developing');
});

test('the dust\'s law through its flat clouds: look 3\'s straight down, nearly alike in every colour edge on, the visual kept (D906)', () => {
  const k = CAMERA.kappa;
  assert.deepEqual(dustLawAt(k, 1), [...k], 'straight down: look 3\'s');
  const at = (deg: number) => dustLawAt(k, Math.sin((deg * Math.PI) / 180));
  let last = at(90);
  for (const deg of [60, 28, 10, 6, 3, 1, 0.5]) {
    const l = at(deg);
    assert.equal(l[1], 1, 'the visual as before');
    assert.ok(l[0] >= last[0] && l[2] <= last[2], `greyer toward edge on (${deg}°)`);
    last = l;
  }
  assert.ok(Math.abs(at(28)[2] - k[2]) < 0.05, 'tilted as the studio\'s views: hardly changed');
  assert.ok(at(3)[2] / at(3)[0] < 1.3, 'three degrees from edge on: nearly grey (no orange cast)');
  assert.ok(at(0.5)[2] / at(0.5)[0] < 1.05, 'edge on: grey');
  assert.ok(DUST4.flat > 0 && DUST4.flat < 0.2);
  // The young stars' and glowing gas's light out of their birth clouds: all of it straight down, most kept in edge on.
  assert.equal(bornIn(1), 1);
  assert.ok(bornIn(Math.sin((28 * Math.PI) / 180)) > 0.95, 'tilted as the studio\'s views: hardly any kept in');
  assert.ok(bornIn(Math.sin((0.5 * Math.PI) / 180)) < 0.1, 'edge on: most kept in');
});

test('look 4\'s dust clumps never repeat: look 1\'s block of noise read as look 4 reads it (two lookups turned and bent) loses its lattice (D906)', () => {
  // The block of noise as the card reads it (64 texels each way, wrapping, read between texels), its two numbers.
  const N = 64, vol = noiseVolume(N, 5);
  const tex = (x: number, y: number, z: number, ch: number): number => {
    const u = x * N - 0.5, v = y * N - 0.5, w = z * N - 0.5, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w);
    const fu = u - i, fv = v - j, fw = w - k, at = (a: number, b: number, c: number) => vol[((((c % N) + N) % N) * N * N + (((b % N) + N) % N) * N + (((a % N) + N) % N)) * 2 + ch] / 255;
    let s = 0;
    for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) s += at(i + a, j + b, k + c) * (a ? fu : 1 - fu) * (b ? fv : 1 - fv) * (c ? fw : 1 - fw);
    return s;
  };
  const turn = (c: number, sn: number, q: number[]) => [c * q[0] - sn * q[1], sn * q[0] + c * q[1], q[2]];
  // In the plane, in clumps' sizes (the period Z = 1): look 1's working detail (look 3's), and look 4's (the programs' dustNoise).
  const one = (x: number, y: number) => tex(x, y, 0, 0);
  const four = (x: number, y: number) => {
    const big = [tex(x / 2.3 + 0.71, y / 2.3 + 0.71, 0.71, 0), tex(x / 2.3 + 0.71, y / 2.3 + 0.71, 0.71, 1)];
    const q = [x + 0.8506508 * (big[0] - 0.5) * 1.8, y + 0.5257311 * (big[0] - 0.5) * 1.8, 0];
    const a = turn(0.8775826, 0.4794255, q), b = turn(-0.3232896, 0.9463001, q).map((v) => v * 3.41 + 0.37);
    return tex(a[0], a[1], a[2], 0) * 0.62 + tex(b[0], b[1], b[2], 1) * 0.38;
  };
  const corr = (f: (x: number, y: number) => number, dx: number, dy: number): number => {
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
    for (let y = 0; y < 6; y += 1 / 9) for (let x = 0; x < 6; x += 1 / 9) {
      const a = f(x, y), b = f(x + dx, y + dy);
      sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; n++;
    }
    return (sab / n - (sa / n) * (sb / n)) / Math.sqrt((saa / n - (sa / n) ** 2) * (sbb / n - (sb / n) ** 2));
  };
  assert.ok(corr(one, 1, 0) > 0.999 && corr(one, 0, 2) > 0.999, 'look 1\'s clumps repeat every clump size');
  for (const [dx, dy] of [[1, 0], [0, 1], [2, 0], [1, 1], [3, 2]]) {
    const c = corr(four, dx, dy);
    assert.ok(Math.abs(c) < 0.35, `look 4's clumps ${dx}, ${dy} sizes apart: correlated ${c.toFixed(2)}`);
  }
});

test('the stars in front: the same from a seed, each galaxy its own field; evenly over the sky; brighter ones rarer as the counts say (D906)', () => {
  const a = frontStars(7), b = frontStars(7), c = frontStars(8);
  assert.equal(sha(a), sha(b));
  assert.notEqual(sha(a), sha(c));
  const n = a.length / FRONT_FLOATS;
  assert.equal(n, FRONT_STARS.count);
  let sx = 0, sy = 0, sz = 0;
  const lights: number[] = [];
  for (let i = 0; i < n; i++) {
    const o = i * FRONT_FLOATS, [x, y, z, light, r, g, bl] = a.subarray(o, o + FRONT_FLOATS);
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-5, 'a way on the sky');
    sx += x; sy += y; sz += z;
    assert.ok(light >= FRONT_STARS.faintest - 1e-6 && light <= FRONT_STARS.brightest);
    assert.ok(Math.abs(0.2126 * r + 0.7152 * g + 0.0722 * bl - 1) < 1e-5, 'its colour of brightness 1');
    lights.push(light);
  }
  for (const s of [sx, sy, sz]) assert.ok(Math.abs(s / n) < 0.03, 'evenly over the sky');
  // The number brighter than a light falls as its power (slope 1): ten times brighter, a tenth as many.
  const over = (f: number) => lights.filter((l) => l > f).length;
  const r10 = over(FRONT_STARS.faintest * 10) / n, r100 = over(FRONT_STARS.faintest * 100) / n;
  assert.ok(r10 > 0.08 && r10 < 0.12, `${r10}`);
  assert.ok(r100 > 0.006 && r100 < 0.014, `${r100}`);
  // A frame of the whole galaxy (about 0.9 of the sky's 12.6 steradians): a few past white with spikes (a light of 200: its
  // core over three times white).
  const frame = 0.9 / (4 * Math.PI);
  assert.ok(over(200) * frame > 2 && over(200) * frame < 8, `${over(200) * frame} with spikes a frame`);
  // Kept by the sky's cells, so that a view draws only those it shows.
  const starts = frontCellStarts(a), cones = frontCellCones();
  assert.equal(starts.length, 6 * FRONT_CELLS * FRONT_CELLS + 1);
  assert.equal(starts[starts.length - 1], n);
  for (let c = 0; c < starts.length - 1; c++) {
    assert.ok(starts[c + 1] >= starts[c]);
    for (let i = starts[c]; i < starts[c + 1]; i += 97) {
      const o = i * FRONT_FLOATS;
      assert.equal(frontCellOf(a[o], a[o + 1], a[o + 2]), c);
      const cos = a[o] * cones[c * 4] + a[o + 1] * cones[c * 4 + 1] + a[o + 2] * cones[c * 4 + 2];
      assert.ok(Math.acos(Math.min(1, cos)) <= cones[c * 4 + 3] + 1e-6, 'within its cell\'s cone');
    }
  }
});

test('the camera\'s numbers: the core in the picture\'s own pixels, the halo and spikes growing with the picture; the grain\'s numbers from what a picture shows (D906)', () => {
  assert.ok(frontReach(1000, 3832) > frontReach(1000, 1916) * 1.9, 'twice the picture, twice the spikes');
  assert.ok(frontReach(1000, 1916) > frontReach(10, 1916), 'brighter, further');
  assert.equal(frontReach(0.2, 240), frontReach(0.2, 120), 'a faint star\'s core alone, the same at any size');
  assert.equal(grainSeedOf('a|b'), grainSeedOf('a|b'));
  assert.notEqual(grainSeedOf('a|b'), grainSeedOf('a|c'));
  // The sky's level about 7 levels in 255, as the twins' sky (5 to 12); its grain about one level, more with light.
  assert.ok(CAMERA4.sky.level * 255 > 5 && CAMERA4.sky.level * 255 < 12);
  const sd = (v: number) => Math.sqrt(CAMERA4.sky.photon * (v + CAMERA4.sky.level) + CAMERA4.sky.floor ** 2) * 255;
  assert.ok(sd(0) > 1 && sd(0) < 4, `the sky's grain ${sd(0)}`);
  assert.ok(sd(1) > sd(0) * 2, 'photon noise grows with the light');
});

test('look 4 frozen once released: its programs, camera, stars in front and dust fingerprinted (D906)', () => {
  const FILE = join(import.meta.dirname, 'fixtures', 'galaxy-look4-fingerprints.json');
  const g = studio();
  const now: Record<string, string> = {
    VOLUME4_FS: sha(GLSL.VOLUME4_FS).slice(0, 24), QUICK4_FS: sha(GLSL.QUICK4_FS).slice(0, 24), STARS4_VS: sha(GLSL.STARS4_VS).slice(0, 24),
    FRONT_VS: sha(GLSL.FRONT_VS).slice(0, 24), FRONT_FS: sha(GLSL.FRONT_FS).slice(0, 24), DISPLAY4_FS: sha(GLSL.DISPLAY4_FS).slice(0, 24),
    camera: sha(JSON.stringify({ CAMERA4, FRONT_STARS, DUST4 })).slice(0, 24),
    'stars in front of the studio\'s new spiral': sha(frontStars(noiseSeedOf(g))).slice(0, 24),
  };
  if (process.env.GALAXY_FINGERPRINTS === 'write') { writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n'); return; }
  const kept = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>;
  const changed = Object.keys(now).filter((k) => kept[k] !== now[k]);
  assert.deepEqual(changed, [], `look 4 changed (renew the fingerprints only with a decision entry): ${changed.join('; ')}`);
});
