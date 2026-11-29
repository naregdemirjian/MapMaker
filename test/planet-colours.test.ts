// The colours of planets' land, measured from the real Earth (D273): on places of the Earth the fit never saw, the
// colours the app gives from the engine's climate match the Earth as photographed far better than the biomes' colours
// did; each kind of land in the colours it has on the Earth and kept to their range; plants under other stars
// recoloured as much as plants cover; and the pipeline's palette gives them to a planet of the second calculation with
// life, the biomes' colours as they were everywhere else, the picture of the land drawn in them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EARTH_COLOURS } from '../src/planet/life/earth-colours.data.ts';
import { COLOUR_INPUT_COUNT, MEASURED_KINDS, colourInputs, measuredColour } from '../src/planet/life/earth-colours.ts';
import { BIOME, BIOME_IDS, vegetationColour, type BiomeId } from '../src/planet/life/biomes.ts';
import { definitionFromPreset, newDefinition, type PlanetDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { STAGES, type StageParams } from '../src/planet/pipeline/stages.ts';

interface Check {
  kinds: string[]; agrees: number[]; inputs: number[][]; photo: number[][]; biomes: number[][];
  fit: { explained: number; biomesExplained: number; all: { explained: number; biomesExplained: number } };
}
const check = JSON.parse(readFileSync(new URL('./fixtures/earth-colours-check.json', import.meta.url), 'utf8')) as Check;
const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const;
const change = (d: PlanetDefinition, f: (d: PlanetDefinition) => void) => { const c = structuredClone(d); f(c); return c; };
const lum = (c: readonly number[]) => c[0] + c[1] + c[2];
/** What the model reads of a kind of land at its own climate on the Earth (the mean of its cells), with some inputs moved by `by` spreads. */
function atKind(kind: string, inputs: number[] = [], by = 0): number[] {
  const k = EARTH_COLOURS.kinds[kind];
  return k.at.map((z, d) => EARTH_COLOURS.mean[d] + (z + (inputs.includes(d) ? by : 0)) * EARTH_COLOURS.spread[d]);
}
/** The inputs that say how much rain a place has: against what could evaporate, in its wettest month, in its driest. */
const RAIN = [2, 3, 4];

/** How much of the photographed colours' variety some colours explain (1 − their error over the variety), and their error (of 255). */
function explained(given: readonly (readonly number[])[], photo: readonly (readonly number[])[]): { explained: number; error: number } {
  const mean = [0, 1, 2].map((ch) => photo.reduce((t, p) => t + p[ch], 0) / photo.length);
  let err = 0, vari = 0;
  photo.forEach((p, i) => { for (let ch = 0; ch < 3; ch++) { err += (given[i][ch] - p[ch]) ** 2; vari += (p[ch] - mean[ch]) ** 2; } });
  return { explained: 1 - err / vari, error: Math.sqrt(err / (3 * photo.length)) };
}

test('on places of the Earth the fit never saw, the measured colours match the photograph: where NASA\'s land cover agrees with the engine\'s kind of land, and on all the wild land', () => {
  assert.equal(check.kinds.length, check.photo.length);
  assert.ok(check.kinds.length >= 1000, `${check.kinds.length} places`);
  const given = check.kinds.map((k, i) => measuredColour(k, check.inputs[i]) ?? check.biomes[i]);
  const on = (idx: number[], colours: readonly (readonly number[])[]) => explained(idx.map((i) => colours[i]), idx.map((i) => check.photo[i]));
  // Where the land truly is of the kind the engine's climate makes there: the colours' own measure.
  const agreeing = check.kinds.map((_, i) => i).filter((i) => check.agrees[i]);
  assert.ok(agreeing.length >= 700, `${agreeing.length} agreeing`);
  const a = on(agreeing, given), aBefore = on(agreeing, check.biomes);
  assert.ok(a.explained >= 0.9 && a.explained - aBefore.explained >= 0.1, `${(100 * a.explained).toFixed(0)} % explained (error ${a.error.toFixed(1)}); the biomes' colours ${(100 * aBefore.explained).toFixed(0)} % (error ${aBefore.error.toFixed(1)})`);
  // On all the wild land: with the engine's climate's own errors (a rainforest where the Earth's land is dry...).
  const every = check.kinds.map((_, i) => i), w = on(every, given), wBefore = on(every, check.biomes);
  assert.ok(w.explained >= 0.7 && w.explained - wBefore.explained >= 0.08, `${(100 * w.explained).toFixed(0)} % explained (error ${w.error.toFixed(1)}); the biomes' colours ${(100 * wBefore.explained).toFixed(0)} % (error ${wBefore.error.toFixed(1)})`);
  // (As the fit measured them.)
  assert.ok(Math.abs(a.explained - check.fit.explained) < 0.03 && Math.abs(w.explained - check.fit.all.explained) < 0.03);
});

test('each kind of land in the colours it has on the Earth: forests dark green, ice white, deserts sand; drier land paler; the kinds not measured left to their biomes', () => {
  const kinds = Object.keys(EARTH_COLOURS.kinds);
  assert.ok(kinds.length >= 14 && kinds.every((k) => (MEASURED_KINDS as readonly string[]).includes(k)), kinds.join(', '));
  const at = (kind: string) => measuredColour(kind, atKind(kind))!;
  for (const kind of kinds) {
    // At its own climate on the Earth, a kind of land has its mean colour there (within its range).
    const k = EARTH_COLOURS.kinds[kind];
    assert.deepEqual(at(kind), [0, 1, 2].map((ch) => Math.round(255 * Math.max(k.lo[ch], Math.min(k.hi[ch], k.colour[ch])))), kind);
    assert.ok(k.cells >= 50, `${kind}: ${k.cells} cells`);
  }
  for (const forest of ['boreal', 'temperateForest', 'tropicalSeasonal', 'rainforest', 'swamp']) {
    const [r, g, b] = at(forest);
    assert.ok(r + g + b < 200 && g > r + 10 && g >= b, `${forest}: dark and green (${r}, ${g}, ${b})`);
  }
  assert.ok(at('ice').every((v) => v > 230), `ice white (${at('ice')})`);
  const [r, g, b] = at('desert');
  assert.ok(r > 180 && r > g && g > b, `desert sand (${r}, ${g}, ${b})`);
  // The drier the paler: desert over steppe over savanna over rainforest; and within the dry kinds, less rain.
  assert.ok(lum(at('desert')) > lum(at('steppe')) && lum(at('steppe')) > lum(at('savanna')) && lum(at('savanna')) > lum(at('rainforest')));
  for (const kind of ['savanna', 'steppe', 'desert', 'alpine']) {
    const drier = measuredColour(kind, atKind(kind, RAIN, -1))!, wetter = measuredColour(kind, atKind(kind, RAIN, 1))!;
    assert.ok(lum(drier) > lum(wetter) + 30, `${kind}: drier ${drier}, wetter ${wetter}`);
  }
  // Sea, lakes, bare and scorched rock, lava, salt and sea ice: not plants', snow's or ice's on land; their colours stay.
  for (const id of BIOME_IDS) if (!(MEASURED_KINDS as readonly string[]).includes(id)) assert.equal(measuredColour(id, atKind('desert')), null, id);
});

test('kept to the colours each kind of land has: whatever the climate, never outside them; what cannot be read is the kind\'s own', () => {
  const wild = [1e6, -1e6, 0, 300, -300];
  for (const [kind, k] of Object.entries(EARTH_COLOURS.kinds)) {
    for (let t = 0; t < 40; t++) {
      const x = Array.from({ length: COLOUR_INPUT_COUNT }, (_, d) => wild[(t + 3 * d + (t >> 2)) % wild.length]);
      const c = measuredColour(kind, x)!;
      for (let ch = 0; ch < 3; ch++) assert.ok(c[ch] >= Math.round(255 * k.lo[ch]) && c[ch] <= Math.round(255 * k.hi[ch]), `${kind} at ${x}: ${c}`);
    }
    const none = measuredColour(kind, new Array(COLOUR_INPUT_COUNT).fill(NaN))!;
    assert.deepEqual(none, measuredColour(kind, atKind(kind)), kind);
  }
});

test('what the model reads of a place: its warmest and coldest months, its rain against what could evaporate, its wettest and driest months, its frozen share, its ice', () => {
  const n = 3, c = 1, temp = new Float32Array(12 * n), rain = new Float32Array(12 * n);
  for (let m = 0; m < 12; m++) { temp[m * n + c] = m - 5; rain[m * n + c] = m === 6 ? 99 : 9; }
  const x = colourInputs(c, n, temp, rain, Float32Array.of(0, 0.3, 0), Float32Array.of(0, 218, 0), Float32Array.of(0, 999, 0));
  const year = 11 * 9 + 99;
  assert.deepEqual([...x].map((v) => +v.toFixed(6)), [6, -5, Math.log10(year / 218 + 0.01), 2, 1, 0.3, 3].map((v) => +v.toFixed(6)));
  // (Where next to nothing could evaporate, rain is weighed against the least that is: 50 mm a year.)
  assert.equal(colourInputs(c, n, temp, rain, Float32Array.of(0, 0.3, 0), Float32Array.of(0, 2, 0), Float32Array.of(0, 0, 0))[2], Math.log10(year / 50 + 0.01));
});

async function products(p: Pipeline, d: PlanetDefinition, params: StageParams = P) {
  const [B, C, W, L] = await Promise.all(['biomes', 'climate', 'water', 'palette'].map((st) => p.product(st, d, params)));
  return { B: B.data, C: C.data, W: W.data, palette: L.data.colour as Uint8Array };
}
/** The colours the palette should give a planet's cells: measured, its plants recoloured after its star; or the biomes'. */
function expected(d: PlanetDefinition, B: Record<string, unknown>, C: Record<string, unknown>, W: Record<string, unknown>) {
  const biome = B.biome as Uint8Array, custom = B.custom as Uint8Array, old = B.colour as Uint8Array, n = biome.length;
  const out = Uint8Array.from(old), x = new Float64Array(COLOUR_INPUT_COUNT);
  let measured = 0;
  for (let c = 0; c < n; c++) {
    const id = BIOME_IDS[biome[c]] as BiomeId;
    const rgb = custom[c] ? null : measuredColour(id, colourInputs(c, n, C.monthly as Float32Array, C.precipMonthly as Float32Array, C.ice as Float32Array, W.pet as Float32Array, W.ice as Float32Array, x));
    if (!rgb) continue;
    measured++;
    const t = d.life.vegetation === 'earth' ? 0 : BIOME[id].plants, v = vegetationColour(rgb, d.life.vegetation);
    for (let k = 0; k < 3; k++) out[3 * c + k] = Math.round(rgb[k] + (v[k] - rgb[k]) * t);
  }
  return { colour: out, measured };
}

test('the palette: a planet of the second calculation with life gets the measured colours, its plants recoloured after its star as much as plants cover; the planet\'s own biomes keep theirs', async () => {
  const p = new Pipeline(new LocalExecutor()), d = newDefinition('earthlike', 4);
  const earth = await products(p, d), want = expected(d, earth.B, earth.C, earth.W);
  assert.ok(want.measured > 200, `${want.measured} cells measured`);
  assert.deepEqual(earth.palette, want.colour);
  assert.notDeepEqual(earth.palette, earth.B.colour, 'not the biomes\' colours');
  // Under a red dwarf: forests dark red, the desert's sparse plants barely.
  const red = change(d, (c) => { c.life.vegetation = 'red-dwarf'; }), dwarf = await products(p, red);
  assert.deepEqual(dwarf.palette, expected(red, dwarf.B, dwarf.C, dwarf.W).colour);
  const biome = dwarf.B.biome as Uint8Array;
  const forest = biome.findIndex((b) => BIOME_IDS[b] === 'boreal' || BIOME_IDS[b] === 'rainforest' || BIOME_IDS[b] === 'temperateForest');
  assert.ok(forest >= 0 && dwarf.palette[3 * forest] > dwarf.palette[3 * forest + 1], `a forest red (${[...dwarf.palette.subarray(3 * forest, 3 * forest + 3)]})`);
  // The planet's own biomes, where their rules decide: their own colours.
  const own = change(d, (c) => { c.life.biomeSet = 'custom'; c.life.customBiomes = [{ id: 'warm', name: 'Warm moss', color: [255, 0, 255], priority: 1, tempC: [18, 60] }]; });
  const mine = await products(p, own), custom = mine.B.custom as Uint8Array;
  let moss = 0;
  for (let c = 0; c < custom.length; c++) if (custom[c]) { moss++; assert.deepEqual([...mine.palette.subarray(3 * c, 3 * c + 3)], [255, 0, 255]); }
  assert.ok(moss > 10, `${moss} cells of the planet's own`);
  assert.deepEqual(mine.palette, expected(own, mine.B, mine.C, mine.W).colour);
});

test('the palette elsewhere: the biomes\' colours as they were on a world with no life, no water left, seas frozen where they stand, and on every planet of the first calculation', async () => {
  const p = new Pipeline(new LocalExecutor()), d = newDefinition('earthlike', 4);
  const same = async (def: PlanetDefinition, params: StageParams = P) => { const r = await products(p, def, params); assert.deepEqual(r.palette, r.B.colour); return r; };
  await same(change(d, (c) => { c.life.vegetation = 'none'; }));
  const airless = change(d, (c) => { c.atmosphere.pressureBar = 0; });
  assert.equal((await p.product('sea', airless, P)).data.dry, true);
  await same(airless);
  const icy = change(airless, (c) => { c.orbit.semiMajorAu = 5.2; });
  assert.equal((await p.product('sea', icy, P)).data.fate, 'frozen');
  await same(icy);
  // The first calculation: its picture does not ask for a palette at all.
  const first = definitionFromPreset('earthlike', 4), firstP = { level: 4, durationMyr: 200, frameEveryMyr: 25 };
  await same(first, firstP);
  assert.deepEqual(STAGES.cover.deps(firstP), ['biomes']);
  assert.deepEqual(STAGES.cover.deps({ ...P }), ['biomes', 'palette']);
  // (Nor with heights given, D169, nor at a picture of the first calculation's past.)
  assert.deepEqual(STAGES.cover.deps({ level: 4, heights: new Int16Array(1) }), ['biomes']);
  assert.deepEqual(STAGES.cover.deps({ ...firstP, frame: 2 }), ['moment']);
});

test('the picture of the land is drawn in the palette\'s colours', async () => {
  const p = new Pipeline(new LocalExecutor()), d = newDefinition('earthlike', 4);
  const n = ((await p.product('biomes', d, P)).data.biome as Uint8Array).length;
  const magenta = new Uint8Array(3 * n);
  for (let c = 0; c < n; c++) magenta.set([255, 0, 255], 3 * c);
  p.adopt('magenta', [{ key: p.keyOf('palette', d, P), data: { colour: magenta } }]);
  const W = 128, H = 64, px = (await p.product('cover', d, { ...P, width: W, height: H, land: true })).data.pixels as Uint8Array;
  let land = 0;
  for (let i = 0; i < W * H; i++) {
    if (px[4 * i + 3] < 128) continue;
    land++;
    assert.deepEqual([px[4 * i], px[4 * i + 1], px[4 * i + 2]], [255, 0, 255], `pixel ${i}`);
  }
  assert.ok(land > 0.15 * W * H, `${land} pixels of land`);
});
