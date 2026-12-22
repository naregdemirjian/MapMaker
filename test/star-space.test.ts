// (D6005) Deep space, the realistic view of a star map: its sums (light, brightness, layers, the lot that places the
// dust), its settings, its template, and what stands in for it where it cannot be drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIELDS, FIELD, CATEGORIES, categoryShown } from '../src/star-look/fields.ts';
import { THEMES, THEME_BY_ID, DEFAULT_THEME, NEW_MAP_THEME, themeProblem } from '../src/star-look/themes.ts';
import { galleryGroups, newMapLook, parseLook } from '../src/star-look/look.ts';
import { SPACE_FIELDS, SPACE_BACKGROUND_FIELDS, SPACE_STAR_FIELDS, SPACE_VALUES, SPACE_ITEM_DEFAULTS, SPACE_SHORT, REGION_CLOUD, regionFieldFor, cloudSizeFor, nextArrangement, deepStandIn } from '../src/star-look/space-fields.ts';
import {
  srgbToLinear, linearToSrgb, luminosity, dustLight, lightAt, hollowSize, usualLight, lightHeldBack, starFlux, starReach, asLayer, layOver, pcg, hash2, seedOf, digest,
  latticeAt, regionMask, autoStep, QUALITY_SCALE, generationWeight, generationsAt, type RGB,
} from '../src/star-look/space-math.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('the template "Deep space": first in the gallery, whole, and new maps still start as they did', () => {
  assert.equal(THEMES[0].id, 'deep-space');
  const deep = THEME_BY_ID.get('deep-space')!;
  assert.ok(!themeProblem(deep));
  assert.deepEqual([deep.values['space.kind'], deep.values['stars.kind'], deep.values['territory.kind']], ['deep', 'lights', 'light']);
  const groups = galleryGroups(THEMES);
  assert.deepEqual([groups[0].title, groups[0].themes[0].id, groups[1].title, groups[1].themes.length], ['Templates', 'deep-space', 'Classic looks', 10]);
  assert.equal(DEFAULT_THEME, 'deep-field');
  assert.equal(NEW_MAP_THEME, 'deep-field', 'new maps change only in L5');
  assert.equal(newMapLook(), undefined);
  // No classic look draws Deep space, so none of them changes.
  for (const t of groups[1].themes) assert.deepEqual([t.values['space.kind'], t.values['stars.kind'], t.values['territory.kind']].map((v) => v === 'deep' || v === 'lights' || v === 'light'), [false, false, false], t.id);
});

test('every number of Deep space is a setting with a value, a range and plain words; its pages show only for it', () => {
  const all = [...SPACE_FIELDS, ...SPACE_BACKGROUND_FIELDS, ...SPACE_STAR_FIELDS];
  assert.ok(all.length >= 60);
  for (const f of all) {
    assert.equal(FIELD.get(f.key), f, `${f.key} is in the list of settings`);
    // (D6012) A region's own settings are no part of a theme: they have a value of their own until the region sets one.
    if (f.itemOnly) { assert.ok(f.key in SPACE_ITEM_DEFAULTS && !(f.key in SPACE_VALUES), `${f.key} has a value of its own`); continue; }
    assert.ok(f.key in SPACE_VALUES, `${f.key} has a value`);
    assert.ok(f.label && f.hint && !/[a-z][A-Z]|_/.test(f.label), `${f.key} is named in plain words`);
    assert.ok(f.when, `${f.key} shows only where Deep space is chosen`);
    if (f.type === 'num') { const v = Number(SPACE_VALUES[f.key]); assert.ok(v >= f.min! && v <= f.max!, `${f.key}: ${v} within ${f.min} to ${f.max}`); }
  }
  assert.equal(new Set(FIELDS.map((f) => f.key)).size, FIELDS.length, 'no setting twice');
  const get = (values: Record<string, unknown>) => (k: string) => values[k] as string | number | boolean | undefined;
  const shown = (values: Record<string, unknown>) => CATEGORIES.filter((c) => categoryShown(c.id, get(values))).map((c) => c.id);
  const classic = shown(THEME_BY_ID.get('deep-field')!.values), deep = shown(THEME_BY_ID.get('deep-space')!.values);
  assert.equal(classic.length, 10, 'a classic look has the ten pages it had');
  assert.deepEqual(deep.filter((c) => !classic.includes(c)), ['dust', 'light', 'lens']);
});

test('where Deep space cannot be drawn, plain space and dots stand in', () => {
  const deep = THEME_BY_ID.get('deep-space')!.values;
  assert.deepEqual(deepStandIn(deep), { 'space.kind': 'plain', 'stars.kind': 'dots', 'stars.size': 1, 'stars.glow': 1 });
  assert.equal(deepStandIn(THEME_BY_ID.get('deep-field')!.values), null, 'a classic look needs no stand-in');
  assert.deepEqual(deepStandIn({ ...THEME_BY_ID.get('deep-field')!.values, 'space.kind': 'deep' }), { 'space.kind': 'plain' });
});

test('light: the inverse square with clear space by the star, an end, and the bright held back', () => {
  // Far from the star the light falls with the square of the distance.
  assert.ok(Math.abs(lightAt(10, 0, 1.25, 400) / lightAt(20, 0, 1.25, 400) - 4) < 0.15);
  // Right beside the star there is less than a little way out: the star has cleared its surroundings.
  assert.ok(lightAt(0, 0, 1.25, 40) < lightAt(1.25, 0, 1.25, 40));
  assert.equal(lightAt(40, 0, 1.25, 40), 0);
  assert.ok(lightAt(21, 0, 1.25, 40) > 0 && lightAt(30, 0, 1.25, 40) < lightAt(30, 0, 1.25, 400));
  assert.ok(lightAt(5, 20, 1.25, 40) < lightAt(5, 0, 1.25, 40), 'a star high over the map lights it less');
  // A star a hundred times as luminous throws about five times the light at contrast 0.36, the same at 0.
  assert.ok(Math.abs(luminosity(4.83) - 1) < 1e-12 && Math.abs(luminosity(-0.17) - 100) < 1e-9);
  assert.ok(Math.abs(dustLight(-0.17, 1, 0.36) / dustLight(4.83, 1, 0.36) - Math.pow(100, 0.36)) < 1e-9);
  assert.equal(dustLight(-0.17, 1, 0), dustLight(12, 1, 0));
  // A map of many bright stars is held back to the usual level; a faint one is left alone.
  const ring = (n: number, mag: number) => Array.from({ length: n }, (_, i) => ({ x: 20 * Math.cos(i), y: 20 * Math.sin(i * 1.7), height: 0, L: dustLight(mag, 1, 0.36), reach: 40 }));
  const faint = usualLight(ring(40, 9), 1.25), bright = usualLight(ring(400, 1), 1.25);
  assert.ok(bright > 10 * faint && faint > 0);
  assert.equal(usualLight([], 1.25), 0);
  assert.equal(lightHeldBack(faint, 10 * faint, 1), 1);
  assert.ok(Math.abs(lightHeldBack(bright, 0.2, 1) * bright - 0.2) < 1e-12);
  assert.equal(lightHeldBack(bright, 0.2, 0), 1);
  assert.equal(usualLight(ring(400, 1), 1.25), bright, 'the same map, the same number');
  // (D6006) A star has blown a hollow clear round itself: wider the brighter it is, none where the setting is 0.
  assert.ok(hollowSize(1.42, 0.5, 0.36) > 1.5 * hollowSize(4.83, 0.5, 0.36) && hollowSize(4.83, 0.5, 0.36) > 2 * hollowSize(12, 0.5, 0.36));
  assert.equal(hollowSize(1.42, 0, 0.36), 0);
});

test('stars as lights: brightness from true brightness, a floor for the faint, more when zoomed in', () => {
  const sun = starFlux(4.83, 1, 0.36, 0.5, 1, 0.5), sirius = starFlux(1.42, 1, 0.36, 0.5, 1, 0.5), dwarf = starFlux(22, 1, 0.36, 0.5, 1, 0.5);
  assert.ok(sirius > sun && sun > dwarf);
  assert.equal(dwarf, 0.5, 'the faintest are still seen');
  assert.ok(Math.abs(starFlux(4.83, 1, 0.36, 0.5, 4, 0.5) / sun - 2) < 1e-9);
  assert.equal(starFlux(4.83, 1, 0.36, 0.5, 4, 0), sun);
  assert.equal(starFlux(4.83, 1, 0.36, 0.5, 1000, 0.5), starFlux(4.83, 1, 0.36, 0.5, 8, 0.5), 'not without end');
  assert.ok(starReach(sirius) > starReach(dwarf) && starReach(1e9) === 260);
});

test('layers: light handed on as a layer gives the same picture back, to the last step of 8 bits', () => {
  const to8 = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  let seed = 7, worst = 0;
  const next = () => { seed = pcg(seed); return seed / 4294967296; };
  for (let i = 0; i < 4000; i++) {
    const before: RGB = [next(), next(), next()];
    const after: RGB = i % 3 ? [Math.min(1, before[0] + next() * 0.6), Math.min(1, before[1] + next() * 0.6), Math.min(1, before[2] + next() * 0.6)] : [next(), next(), next()];
    const layer = asLayer(before, after), back = layOver(before, layer);
    assert.ok(layer[3] >= 0 && layer[3] <= 1 && layer.every((v) => v >= -1e-9 && v <= 1 + 1e-9));
    for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(to8(back[c]) - to8(after[c])));
  }
  assert.equal(worst, 0);
  assert.deepEqual(asLayer([0.2, 0.3, 0.4], [0.2, 0.3, 0.4])[3], 0, 'nothing added: an empty layer');
  for (const v of [0, 0.001, 0.2, 0.5, 1]) assert.ok(Math.abs(srgbToLinear(linearToSrgb(v)) - v) < 1e-9);
});

test('the same picture on every machine: lots drawn from whole numbers only, no clock and no Math.random', () => {
  // Fixed values: any machine must give these.
  assert.deepEqual([pcg(0), pcg(1), pcg(123456789), hash2(1, 2, 3), seedOf('Veil of Ash')], [129708002, 2831084092, 4272394698, 3847790828, 2799163394]);
  assert.notEqual(hash2(1, 2, 3), hash2(2, 1, 3));
  assert.equal(hash2(4294967295, 0, 9), hash2(-1, 0, 9), 'cells left of the map count on round the ring of whole numbers');
  assert.equal(seedOf('Veil of Ash'), seedOf('Veil of Ash'));
  assert.notEqual(seedOf('Veil of Ash'), seedOf('Veil of Ask'));
  assert.notEqual(digest([1, 2, 3]), digest([1, 3, 2]));
  // A place far from the middle keeps its fraction of a cell exactly (the dust does not turn to blocks when zoomed far in).
  const at = latticeAt(-123456.625, 98765.25);
  assert.deepEqual(at.part, [0.375, 0.25]);
  assert.deepEqual(at.cell, [(-123457) >>> 0, 98765]);
  for (const file of ['src/render-engine/star-space.ts', 'src/render-engine/star-space-shaders.ts', 'src/star-look/space-math.ts', 'src/star-look/space-fields.ts']) {
    const code = readFileSync(join(root, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/Math\.random|Date\.now|new Date/.test(code), `${file}: no lot from the machine, no date`);
    if (/shaders/.test(file)) assert.ok(!/\bsin\s*\(|\bfract\s*\(/.test(code), 'the lots in the shaders are hashes of whole numbers, not sines');
  }
});

test('a region the user drew becomes a soft mask with no outline left; the quality steps', () => {
  const m = regionMask([[0, 0], [20, 0], [20, 10], [0, 10]])!;
  assert.ok(m.cols <= 96 && m.rows <= 96 && m.x < 0 && m.x + m.w > 20, 'the mask reaches past the outline');
  const at = (x: number, y: number) => m.data[Math.min(m.rows - 1, Math.floor(((y - m.y) / m.h) * m.rows)) * m.cols + Math.min(m.cols - 1, Math.floor(((x - m.x) / m.w) * m.cols))];
  assert.ok(at(10, 5) > 0.8 && at(m.x + 0.01, m.y + 0.01) < 0.03);
  const edge = at(0, 5);
  assert.ok(edge > 0.2 && edge < 0.75, `the edge is a slope, not a step (${edge})`);
  assert.equal(regionMask([[0, 0], [1, 1]]), null);
  assert.deepEqual(QUALITY_SCALE, { fine: 1, medium: 0.75, coarse: 0.5 });
  // Automatic: slow frames step down, one step at a time; fast rest frames step up again.
  assert.equal(autoStep('fine', { moving: 60 }), 'medium');
  assert.equal(autoStep('coarse', { moving: 80 }), 'carry');
  assert.equal(autoStep('carry', { moving: 80 }), 'carry');
  assert.equal(autoStep('fine', { moving: 10 }), 'fine');
});

test('far in: the same clouds again, smaller each time; a kept look that names the clumps of an earlier build still opens', () => {
  // (D6007) A generation counts nothing while its clouds are small on the picture, and comes in smoothly.
  const from = Number(SPACE_VALUES['dust.againFrom']), to = Number(SPACE_VALUES['dust.againTo']), by = Number(SPACE_VALUES['dust.againStep']);
  assert.deepEqual([from, to, by, SPACE_VALUES['dust.again'], SPACE_VALUES['dust.againFloor'], SPACE_VALUES['dust.againMost']], [53, 170, 8, 1, 0.12, 5]);
  assert.equal(generationWeight(from, from, to), 0);
  assert.equal(generationWeight(to, from, to), 1);
  let last = 0;
  for (let p = from; p <= to; p += 1) { const w = generationWeight(p, from, to); assert.ok(w >= last && w - last < 0.02, 'no jump'); last = w; }
  // The whole trial map (clouds of 24 light-years, 8.84 points to one) and the plan's close-up are the design's own dust.
  assert.equal(generationWeight((24 * 8.84) / by, from, to), 0);
  assert.ok(generationWeight((24 * 8.84 * 2.3) / by, from, to) < 0.02);
  assert.ok(generationWeight((24 * 8.84 * 6.4) / by, from, to) > 0.999);
  assert.deepEqual([1, 8, 64, 2 ** 11.5].map((z) => generationsAt(24 * 8.84 * z, by, from)), [1, 2, 3, 5]);
  // No hollow round a star unless the look asks; the two settings of round 2 are gone and are dropped on reading.
  assert.equal(SPACE_VALUES['light.hollow'], 0);
  assert.ok(!FIELD.has('dust.clumps') && !FIELD.has('dust.clumpSize'));
  const kept = parseLook({ theme: 'deep-space', set: { 'dust.clumps': 0.36, 'dust.clumpSize': 1.5, 'dust.amount': 0.8 } });
  assert.deepEqual(kept.set, { 'dust.amount': 0.8 });
  for (const f of SPACE_FIELDS.filter((x) => x.key.startsWith('dust.again'))) assert.ok(f.label && f.hint && f.when, f.key);
});
