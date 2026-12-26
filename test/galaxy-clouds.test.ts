// Look 2's star clouds (D904; the Galaxy Studio's step 4b; the plan D488, section 4, "The look: texture at every scale"):
// sizes in light-years whatever the galaxy's size; glowing regions in chains on the arms' inner side, just outside the
// dust lanes; the arms drawn as chains of clouds carrying most of their young light; laid in slices. Only studio
// galaxies made at step 4b are drawn so (at step 5a, look 3: look 2's clouds and the dust they place, D905,
// test/galaxy-dust.test.ts; from step 5b on, look 4, D906, test/galaxy-camera.test.ts): today's galaxies, every older one
// and their drawing programs and keys are unchanged. Look 2
// is frozen once released: its fingerprints are renewed only with a decision entry
// (GALAXY_FINGERPRINTS=write npm test -- test/galaxy-clouds.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { starClouds, armsYoungLight, cloudSummary, CLOUD_FLOATS, CLOUD_KIND, SMOOTH_SHARE, MOST_CLOUDS } from '../src/space/galaxy-clouds.ts';
import { galaxyModel, galaxyLookOf, noiseSeedOf, type GalaxySettings, type StudioModel } from '../src/space/galaxy.ts';
import { newDesign, designOf, lookOf, shapeKeyOf, DESIGN_GEN, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { cloudData } from '../src/space/galaxy-content.ts';
import { pushAt } from '../src/space/galaxy-ride.ts';
import { cloudSlice } from '../src/space/galaxy-volume.ts';
import * as GLSL from '../src/space/galaxy-glsl.ts';
import { keyOf } from '../src/planet/state/hash.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
/** A studio galaxy of look 2 (made at step 4b: its record says look 2). */
const studio = (g: Omit<GalaxySettings, 'v' | 'design'> = SIX, names = 1): GalaxySettings => { const d = newDesign(g, names); return { ...g, v: 2, design: { ...d, gen: { ...d.gen, look: 2 } } }; };
const cloudsOf = (g: GalaxySettings, clusters = true) => starClouds(galaxyModel(g) as StudioModel, noiseSeedOf(g), clusters);
const sha = (x: string | ArrayBufferView): string => createHash('sha256').update(typeof x === 'string' ? x : new Uint8Array(x.buffer, x.byteOffset, x.byteLength)).digest('hex');
const median = (l: number[]): number => { const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const least = (l: number[]): number => l.reduce((a, b) => Math.min(a, b), Infinity), most = (l: number[]): number => l.reduce((a, b) => Math.max(a, b), -Infinity);
/** Each cloud: where, its size across (light-years), its kind, its light. */
function each(d: Float32Array): Array<{ x: number; y: number; size: number; kind: number; light: number }> {
  const out = [];
  for (let o = 0; o < d.length; o += CLOUD_FLOATS) {
    const a = d[o + 2], b = d[o + 3], lum = d[o + 4], kind = d[o + 5];
    out.push({ x: d[o], y: d[o + 1], size: 2 * Math.sqrt(a * b), kind, light: kind === CLOUD_KIND.ring ? lum * 1.519 * a * b : (lum * Math.PI * a * b) / 2 });
  }
  return out;
}
/** How far a drawn place lies across the nearest arm, in that arm's widths as the maps measure them (the push undone, as MAP_FS takes it). */
function acrossArm(m: StudioModel, x: number, y: number): number {
  const [dx, dy] = pushAt(m, x, y), wx = x + dx, wy = y + dy, R = m.radiusLy, RAD = Math.PI / 180;
  const r = Math.max(1, Math.hypot(wx, wy)), beta = (Math.PI - Math.atan2(wy, wx)) / RAD;
  let best = Infinity;
  for (const a of m.arms) for (let turn = -4; turn <= 1; turn++) {
    const b = beta + 360 * turn;
    if (b < a.from - 25 || b > a.to + 25) continue;
    const lnRa = Math.log(a.rRef) - (b - a.betaRef) * RAD * Math.tan(a.pitch * RAD), d = r * (Math.log(r) - lnRa) * Math.cos(a.pitch * RAD);
    const w = a.width * (0.6 + 0.5 * Math.min(1, r / (R * 0.5))) * (0.8 + 0.55 * a.weight);
    if (Math.abs(d / w) < Math.abs(best)) best = d / w;
  }
  return best;
}

test('look 2 for studio galaxies made at step 4b (look 3 at step 5a, look 4 from step 5b on); look 1 for today\'s and every one made before, their keys as they were (D904 to D906)', () => {
  assert.equal(DESIGN_GEN.look, 6);
  assert.equal(lookOf(newDesign(SIX, 1)), 6, 'a new studio galaxy (D3029: look 6)');
  assert.equal(galaxyLookOf({ ...SIX, v: 2, design: newDesign(SIX, 1) }), 5, 'and what draws it where look 6 cannot be drawn (D915: look 5)');
  // (D916: every older galaxy drawn as look 5, on its own shape; `lookOf` still says the look it was made with.)
  assert.equal(galaxyLookOf(studio()), 5, 'one made at step 4b');
  assert.equal(lookOf(studio().design), 2, 'made with look 2');
  assert.equal(galaxyLookOf(SIX), 5, 'today\'s galaxy of one\'s own');
  assert.equal(galaxyLookOf({ ...SIX, kind: 'milkyway' }), 5, 'the Milky Way');
  assert.equal(galaxyLookOf({ ...SIX, v: 2, design: newDesign(SIX, 1, 0) }), 5, 'an older galaxy brought into the studio');
  assert.equal(galaxyLookOf({ ...SIX, v: 2, design: newDesign(SIX, 1, 1) }), 5, 'step 3a\'s');
  // A galaxy made at step 3b (look 1, shape 1), kept as it was: look 1, its shape's key as before.
  const made3b: GalaxyDesign = { ...newDesign(SIX, 9), gen: { look: 1, shape: 1, systems: 1, names: 2 } };
  const g3b: GalaxySettings = { ...SIX, v: 2, design: made3b };
  assert.equal(galaxyLookOf(g3b), 5);
  assert.equal(lookOf(made3b), 1);
  const was = (d: GalaxyDesign) => `v2|${keyOf({ gen: d.gen.shape, dials: d.dials, look: d.seeds.look, parts: d.parts.map((p) => ({ id: p.id, type: p.type, values: p.values ?? {} })) })}`;
  assert.equal(shapeKeyOf(g3b), was(made3b), 'step 3b\'s shape key unchanged');
  assert.notEqual(shapeKeyOf(studio(SIX, 9)), shapeKeyOf(g3b), 'look 2\'s maps kept apart from look 1\'s');
  // A record that does not say which look made it is look 1; look 2 needs the studio's shape.
  const { gen, ...rest } = made3b;
  assert.equal(designOf({ ...rest, gen: { shape: 1, systems: 1, names: 2 } }, SIX).gen.look, 1);
  assert.equal(lookOf({ ...made3b, gen: { look: 2, shape: 0, systems: 0, names: 1 } }), 1);
  void gen;
});

test('today\'s drawing programs unchanged to the letter; look 2\'s maps differ from look 1\'s only in their light (D904)', () => {
  // (Recorded before step 4b's change: a change shows here.)
  const kept: Record<string, string> = {
    MAP_FS: 'a47e43ab97cebbfd85037c3b59903fcb37bfb0320d5afd7aaae7ec399f41c121',
    CLOUD_VS: 'ad657d1622877534e821501683c25b8cf146b10c16537c9bf12a415b1bd015f1',
    CLOUD_FS: '769085efcc7ccf35cc971192a93e9a0d4e25167d8ca79aa6f590fcc4de61e5d1',
    VOLUME_FS: 'eea79959043c93b60c3d8aa4b52c8a1fd427962e85c0477d106e1f8caeb6006f',
    QUICK_FS: '1f650a77390798219aa496070a3677ed7f6a553b199b374bdffc89d2e0530fe2',
    STARS_VS: '2942ff2993fde3dfe3bc3fbf30e4d8c321cceb8854a438f4bfdbc8177ef62f16',
    DISPLAY_FS: 'ddcacf4cf4292becb3b6881a341f3e69a6cf3eb74a66a6eb7dc5610314a8d593',
  };
  for (const [k, h] of Object.entries(kept)) assert.equal(sha((GLSL as unknown as Record<string, string>)[k]), h, k);
  const a = GLSL.MAP_FS, b = GLSL.MAP2_FS, head = a.indexOf('  // Light: young'), tail = a.indexOf('  // The old disc\'s own grain');
  assert.ok(head > 0 && tail > head);
  assert.ok(b.startsWith(a.slice(0, head)) && b.endsWith(a.slice(tail)), 'the same maps but for their light');
  // Look 2's 3D and quick picture: look 1's, but for where the young stars' and glowing gas's light lies (all of it in
  // the thin sheet at a slant: a compact cloud read along a slanted ray through the layers streaks along it) and how the
  // sheet is dimmed (by the dust truly in front of it, `dustColumn`, as much at any steps).
  const changed = (x: string, y: string) => x.split('\n').filter((l, i) => l !== y.split('\n')[i]);
  const own = (x: string) => { const a = x.indexOf('\nfloat dustColumn('), b = x.indexOf('\n}\n', a) + 3; assert.ok(a > 0 && b > a, 'the sheet\'s dust'); return x.slice(0, a) + x.slice(b); };
  const vol = own(GLSL.VOLUME2_FS), quick = own(GLSL.QUICK2_FS);
  assert.equal(vol.split('\n').length, GLSL.VOLUME_FS.split('\n').length);
  assert.equal(quick.split('\n').length, GLSL.QUICK_FS.split('\n').length);
  assert.equal(changed(vol, GLSL.VOLUME_FS).length, 5);
  assert.equal(changed(quick, GLSL.QUICK_FS).length, 7);
  assert.ok([...changed(vol, GLSL.VOLUME_FS), ...changed(quick, GLSL.QUICK_FS)].every((l) => /sheetL|dustColumn/.test(l)), 'only the light\'s share of the sheet and its dust');
  assert.equal([...changed(vol, GLSL.VOLUME_FS), ...changed(quick, GLSL.QUICK_FS)].filter((l) => /dustColumn\(|dustBefore\(0\.0/.test(l)).length, 3, 'the sheet dimmed by the dust in front of it');
});

test('star clouds of every size in light-years, whatever the galaxy\'s size (today\'s grow with it) (D904)', () => {
  const sized = (radiusLy: number) => {
    const g = studio({ ...SIX, radiusLy }), all = each(cloudsOf(g));
    const stars = all.filter((c) => c.kind === CLOUD_KIND.stars), glows = all.filter((c) => c.kind !== CLOUD_KIND.stars);
    return { complexes: stars.filter((c) => c.size >= 1000).map((c) => c.size), clusters: stars.filter((c) => c.size < 100).map((c) => c.size), groups: stars.filter((c) => c.size >= 140 && c.size < 1000).map((c) => c.size), all: stars.map((c) => c.size), glows: glows.map((c) => c.size) };
  };
  const a = sized(50000), b = sized(150000);
  for (const s of [a, b]) {
    assert.ok(least(s.complexes) >= 1000 && most(s.complexes) <= 6000, 'complexes of 1,000 to 6,000 light-years');
    assert.ok(least(s.all) >= 10, 'clusters from 10 light-years');
    assert.ok(s.clusters.length > 5000, `clusters of 10 to 100 light-years (${s.clusters.length})`);
    assert.ok(least(s.glows) >= 29 && most(s.glows) <= 3000, 'glowing regions of 30 to 3,000 light-years');
  }
  for (const k of ['complexes', 'groups', 'clusters', 'glows'] as const) {
    const ra = median(b[k]) / median(a[k]);
    assert.ok(Math.abs(ra - 1) < 0.15, `${k}: as large in a galaxy three times the size (${ra.toFixed(2)})`);
  }
  assert.ok(b.complexes.length > a.complexes.length * 2 && b.complexes.length < a.complexes.length * 4.5, `more of them along longer arms (${a.complexes.length}, ${b.complexes.length})`);
  // (Today's, look 1: its clouds scale with the galaxy.)
  const today = (radiusLy: number) => { const g = { ...SIX, radiusLy }, d = cloudData(galaxyModel(g), noiseSeedOf(g)), r: number[] = []; for (let o = 0; o < d.length; o += 6) r.push(d[o + 2]); return median(r); };
  assert.ok(Math.abs(today(150000) / today(50000) - 3) < 0.1, 'look 1\'s three times as large');
});

test('glowing regions in chains on the arms\' inner side, just outside the dust lane; the arms as chains of star clouds carrying most of their young light (D904)', () => {
  const g = studio(), m = galaxyModel(g) as StudioModel, all = each(cloudsOf(g));
  // The glowing regions near an arm: on its inner side, between its dust lane's middle (0.8 widths in) and its ridge.
  const glows = all.filter((c) => c.kind !== CLOUD_KIND.stars).map((c) => ({ ...c, d: acrossArm(m, c.x, c.y) })).filter((c) => Math.abs(c.d) < 1.5);
  const inner = glows.filter((c) => c.d > -0.75 && c.d < 0).length / glows.length;
  assert.ok(glows.length > 2000, `${glows.length} by the arms`);
  assert.ok(Math.abs(median(glows.map((c) => c.d)) + 0.42) < 0.12, `their middle ${median(glows.map((c) => c.d)).toFixed(2)} widths across`);
  assert.ok(inner > 0.75, `${(inner * 100).toFixed(0)} % on the inner side, outside the lane's middle`);
  // In chains: most have another within 600 light-years (as many at random along the arms would far less often).
  let near = 0;
  const cell = new Map<string, Array<{ x: number; y: number }>>(), key = (x: number, y: number) => `${Math.floor(x / 600)},${Math.floor(y / 600)}`;
  for (const c of glows) { const k = key(c.x, c.y); cell.set(k, [...(cell.get(k) ?? []), c]); }
  for (const c of glows) {
    let found = false;
    for (let i = -1; i <= 1 && !found; i++) for (let j = -1; j <= 1 && !found; j++) for (const o of cell.get(`${Math.floor(c.x / 600) + i},${Math.floor(c.y / 600) + j}`) ?? []) if (o !== c && Math.hypot(o.x - c.x, o.y - c.y) < 600) { found = true; break; }
    if (found) near++;
  }
  assert.ok(near / glows.length > 0.8, `${(near / glows.length * 100).toFixed(0)} % with another within 600 light-years`);
  // The complexes on the arms, about their ridge and outward from it.
  const complexes = all.filter((c) => c.kind === CLOUD_KIND.stars && c.size >= 1000).map((c) => acrossArm(m, c.x, c.y));
  const on = complexes.filter((d) => d > -0.6 && d < 2.1).length / complexes.length;
  assert.ok(on > 0.95, `${(on * 100).toFixed(0)} % of the complexes on their arm`);
  // Their young light: the arms' as look 1 draws it, less what stays smooth, and the knots about the disc besides.
  const young = cloudSummary(cloudsOf(g)).stars.light, arms = armsYoungLight(m);
  assert.ok(young > (1 - SMOOTH_SHARE) * arms * 0.85 && young < arms * 1.15, `the clouds' young light ${(young / arms).toFixed(2)} of the arms'`);
});

test('the same clouds every time; a small change of shape moves them rather than drawing others; drafts keep the light of the clusters they leave out (D904)', () => {
  const g = studio();
  assert.equal(sha(cloudsOf(g)), sha(cloudsOf(g)));
  const sizes = (gg: GalaxySettings) => each(cloudsOf(gg)).filter((c) => c.kind === CLOUD_KIND.stars && c.size >= 1000).map((c) => c.size.toFixed(3));
  const a = sizes(g), b = new Set(sizes({ ...g, pitch: 15 }));
  const kept = a.filter((s) => b.has(s)).length / a.length;
  assert.ok(kept > 0.8, `${(kept * 100).toFixed(0)} % of the complexes the same for 1° more winding`);
  const full = cloudSummary(cloudsOf(g)), draft = cloudSummary(cloudsOf(g, false));
  assert.ok(Math.abs(draft.stars.light / full.stars.light - 1) < 1e-6, 'the same young light');
  assert.ok(draft.stars.n < full.stars.n / 2 && least(draft.stars.sizes) >= 45, 'without the smallest clusters');
});

test('a galaxy without arms, a dwarf and a giant: clouds that fit, never more than the most (D904)', () => {
  const none = studio({ ...SIX, arms: 1 });
  (none.design!.parts.find((p) => p.type === 'arms')!.values as Record<string, number>).count = 0;
  const finite = (d: Float32Array) => d.every((v) => Number.isFinite(v));
  const d0 = cloudsOf({ ...none, arms: 0 } as GalaxySettings);
  assert.ok(finite(d0));
  const dwarf = studio({ ...SIX, radiusLy: 1000, arms: 1, pitch: 4 }), dd = cloudsOf(dwarf), dm = galaxyModel(dwarf);
  assert.ok(finite(dd) && dd.length > 0);
  assert.ok(each(dd).every((c) => c.size <= dm.radiusLy * 0.5), 'no cloud wider than half the dwarf');
  const giant = cloudsOf(studio({ ...SIX, radiusLy: 500000, arms: 8, pitch: 40, bar: false }));
  assert.ok(finite(giant) && giant.length / CLOUD_FLOATS <= MOST_CLOUDS);
});

test('look 2\'s clouds laid in slices: each within its share of texels, those beyond a close map nearly free (D904)', () => {
  const d = cloudsOf(studio()), n = d.length / CLOUD_FLOATS, whole: [number, number, number] = [-72000, -72000, 144000];
  let at = 0, slices = 0;
  while (at < n) {
    const s = cloudSlice(d, at, whole, 2048, 2e5);
    assert.ok(s.n >= 1 && (s.texels <= 2e5 || s.n === 1));
    at += s.n; slices++;
  }
  assert.equal(at, n);
  assert.ok(slices > 3, `${slices} slices`);
  // A close map of a corner of the disc: most of the clouds beyond it, a little each.
  const close = cloudSlice(d, 0, [50000, 50000, 4000], 2048, 1e12);
  assert.ok(close.texels < cloudSlice(d, 0, whole, 2048, 1e12).texels, 'cheaper where few clouds are');
});

test('look 2 frozen once released: its clouds and drawing programs fingerprinted (D904)', () => {
  const FILE = join(import.meta.dirname, 'fixtures', 'galaxy-look2-fingerprints.json');
  const galaxies: Array<[string, GalaxySettings]> = [
    ['the studio\'s new spiral', studio()],
    ['two arms, no bar, pattern 3', studio({ ...SIX, seed: 3, arms: 2, bar: false }, 5)],
    ['eight open arms, large', studio({ ...SIX, seed: 77, arms: 8, pitch: 32, radiusLy: 120000, bar: false }, 9)],
  ];
  const now: Record<string, string> = {
    MAP2_FS: sha(GLSL.MAP2_FS).slice(0, 24), CLOUD2_VS: sha(GLSL.CLOUD2_VS).slice(0, 24), CLOUD2_FS: sha(GLSL.CLOUD2_FS).slice(0, 24),
    VOLUME2_FS: sha(GLSL.VOLUME2_FS).slice(0, 24), QUICK2_FS: sha(GLSL.QUICK2_FS).slice(0, 24),
    ...Object.fromEntries(galaxies.map(([name, g]) => [name, sha(cloudsOf(g)).slice(0, 24)])),
  };
  if (process.env.GALAXY_FINGERPRINTS === 'write') { writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n'); return; }
  const kept = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>;
  const changed = Object.keys(now).filter((k) => kept[k] !== now[k]);
  assert.deepEqual(changed, [], `look 2 changed (renew the fingerprints only with a decision entry): ${changed.join('; ')}`);
});
