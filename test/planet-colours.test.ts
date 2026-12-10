// The colours of planets' land, measured from the real Earth (D273): on places of the Earth the fit never saw, the
// colours the app gives from the engine's climate match the Earth as photographed far better than the biomes' colours
// did; each kind of land in the colours it has on the Earth and kept to their range; plants under other stars
// recoloured as much as plants cover; and the pipeline's palette gives them to a planet of the second calculation with
// life, the biomes' colours as they were everywhere else, the picture of the land drawn in them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EARTH_COLOURS } from '../src/planet/life/earth-colours.data.ts';
import { COLOUR_INPUT_COUNT, MEASURED_KINDS, STEEP_SLOPE, colourInputs, measuredColour, steepGroundColour } from '../src/planet/life/earth-colours.ts';
import { BIOME, BIOME_IDS, bareRockColour, biomeOf, vegetationColour, type BiomeId, type Place } from '../src/planet/life/biomes.ts';
import { SOFT_RAIN, SOFT_TEMP, kindOf, kindsNear, type Kind, type KindPlace, type KindShares, type KindWorld } from '../src/planet/life/kind.ts';
import { WATER } from '../src/planet/water/hydrology.ts';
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
  const S = params.sea ? (await p.product('sea', d, params)).data : null;
  return { B: B.data, C: C.data, W: W.data, S, palette: L.data.colour as Uint8Array };
}
/**
 * The colours the palette should give a planet's cells: measured, its plants recoloured after its star; or the
 * biomes'. With the sea stage's product (`S`): near a limit between kinds of land, the mix of the kinds the cell would
 * be with somewhat less or more rain (D341), each as measured under the cell's own year.
 */
function expected(d: PlanetDefinition, B: Record<string, unknown>, C: Record<string, unknown>, W: Record<string, unknown>, S: Record<string, unknown> | null = null) {
  const biome = B.biome as Uint8Array, custom = B.custom as Uint8Array, old = B.colour as Uint8Array, n = biome.length;
  const out = Uint8Array.from(old), x = new Float64Array(COLOUR_INPUT_COUNT);
  const temp = C.monthly as Float32Array, rain = C.precipMonthly as Float32Array, frozen = C.ice as Float32Array, pet = W.pet as Float32Array, ice = W.ice as Float32Array;
  const T = new Float64Array(12), R = new Float64Array(12), place: Place = { temp: T, precip: R, pet: 0, height: 0, water: 0, ice: 0 };
  const rules = d.life.biomeSet === 'custom' ? [...d.life.customBiomes].sort((a, b) => a.priority - b.priority) : [];
  const world: KindWorld | null = S ? { second: true, dry: false, thin: false, life: d.life, bareRock: bareRockColour(S.pressureBar as number), rules } : null;
  const at: KindPlace = { frozenYear: 0, caps: false, dayHigh: -Infinity, crust: -1 }, near: KindShares = { count: 0, kinds: [], share: [] };
  /** A kind of land's colour under the year read into `x`, its plants recoloured after the star. */
  const landColour = (id: BiomeId): number[] | null => {
    const rgb = measuredColour(id, x);
    if (!rgb) return null;
    const t = d.life.vegetation === 'earth' ? 0 : BIOME[id].plants, v = vegetationColour(rgb, d.life.vegetation);
    return rgb.map((c, k) => Math.round(c + (v[k] - c) * t));
  };
  let measured = 0, mixed = 0;
  for (let c = 0; c < n; c++) {
    const id = BIOME_IDS[biome[c]] as BiomeId;
    colourInputs(c, n, temp, rain, frozen, pet, ice, x);
    const rgb = custom[c] ? null : landColour(id);
    if (!rgb) continue;
    measured++;
    if (world && S) {
      for (let m = 0; m < 12; m++) { T[m] = temp[m * n + c]; R[m] = rain[m * n + c]; }
      place.pet = pet[c]; place.height = (S.heights as Int16Array)[c]; place.water = (W.kind as Uint8Array)[c]; place.ice = ice[c];
      at.frozenYear = frozen[c]; at.caps = !!(C.caps as Uint8Array | undefined)?.[c]; at.dayHigh = C.dayHigh ? (C.dayHigh as Float32Array)[c] : -Infinity; at.crust = S.crust ? (S.crust as Uint8Array)[c] : -1;
      kindsNear(place, world, at, { biome: id, rgb: [old[3 * c], old[3 * c + 1], old[3 * c + 2]], custom: -1 }, near);
      if (near.count > 1) {
        mixed++;
        for (let k = 0; k < 3; k++) rgb[k] *= near.share[0];
        for (let q = 1; q < near.count; q++) {
          const kq = near.kinds[q], col = (kq.custom < 0 ? landColour(kq.biome) : null) ?? kq.rgb;
          for (let k = 0; k < 3; k++) rgb[k] += near.share[q] * col[k];
        }
      }
    }
    for (let k = 0; k < 3; k++) out[3 * c + k] = Math.round(rgb[k]);
  }
  return { colour: out, measured, mixed };
}

/** A year for the rules: even months of `tempC` and of rain adding up to `aridity` times what could evaporate. */
function yearOf(tempC: number, aridity: number, pet = 900): Place {
  return { temp: new Float64Array(12).fill(tempC), precip: new Float64Array(12).fill((aridity * pet) / 12), pet, height: 200, water: WATER.land, ice: 0 };
}
const EARTHLIKE: KindWorld = { second: true, dry: false, thin: false, life: { vegetation: 'earth' }, bareRock: [118, 106, 96], rules: [] };
const NOWHERE: KindPlace = { frozenYear: 0, caps: false, dayHigh: -Infinity, crust: -1 };

test('near a limit between kinds of land a place is coloured by both (D341): far from every limit one kind; at a limit of rain or of warmth half and half; the shares change evenly across it and add up to one', () => {
  const sharesAt = (tempC: number, aridity: number) => {
    const place = yearOf(tempC, aridity), own = kindOf(place, EARTHLIKE, NOWHERE);
    assert.equal(own.biome, biomeOf(place, true));
    const near = kindsNear(place, EARTHLIKE, NOWHERE, own, { count: 0, kinds: [], share: [] });
    let sum = 0;
    for (let q = 0; q < near.count; q++) sum += near.share[q];
    assert.ok(Math.abs(sum - 1) < 1e-9, `shares add up to ${sum}`);
    assert.equal(near.kinds[0], own, 'the place\'s own kind first');
    return { own: own.biome, of: (id: BiomeId) => { for (let q = 0; q < near.count; q++) if (near.kinds[q].biome === id) return near.share[q]; return 0; }, count: near.count };
  };
  // Far from every limit (warm land with four times the rain that could evaporate, or a twentieth of it): one kind.
  const wet = sharesAt(25, 4), dry = sharesAt(25, 0.05);
  assert.deepEqual([wet.own, wet.count, wet.of('rainforest')], ['rainforest', 1, 1]);
  assert.deepEqual([dry.own, dry.count, dry.of('desert')], ['desert', 1, 1]);
  // Temperate land (a mean of 12 °C): grassland under rain of three quarters of what could evaporate, forest above.
  const just = sharesAt(12, 0.7501), under = sharesAt(12, 0.7499);
  assert.deepEqual([just.own, under.own], ['temperateForest', 'grassland']);
  // (The drier half of the span reaches past grassland into steppe, under rain of half of what could evaporate.)
  assert.ok(Math.abs(just.of('temperateForest') - 0.5) < 0.02 && Math.abs(just.of('grassland') + just.of('steppe') - 0.5) < 0.02 && just.of('grassland') > 0.3, `at the limit ${just.of('temperateForest').toFixed(3)} forest, ${just.of('grassland').toFixed(3)} grassland, ${just.of('steppe').toFixed(3)} steppe`);
  assert.ok(Math.abs(under.of('temperateForest') - just.of('temperateForest')) < 0.02, 'no step at the limit itself');
  // Across the limit the forest's share rises evenly with the rain's logarithm, from none at e^-0.5 of the limit to
  // all of it at e^+0.5; beyond, one kind alone.
  let last = -1;
  for (let k = -12; k <= 12; k++) {
    // (Forest of either kind: the wettest end of the span reaches the temperate rainforest's limit.)
    const s = sharesAt(12, 0.75 * Math.exp((k / 10) * SOFT_RAIN)), forest = s.of('temperateForest') + s.of('temperateRainforest'), want = Math.max(0, Math.min(1, (k / 10 + 1) / 2));
    assert.ok(Math.abs(forest - want) < 0.03, `at e^${(k / 10 * SOFT_RAIN).toFixed(2)} of the limit: ${forest.toFixed(3)} forest (${want.toFixed(3)} expected)`);
    assert.ok(forest >= last - 1e-9, 'rising with the rain');
    last = forest;
  }
  // Where three kinds lie within the span (warm land: savanna to rain of 0.9, seasonal forest to 1.4, rainforest above): all three.
  const three = sharesAt(25, 1.12);
  assert.equal(three.own, 'tropicalSeasonal');
  assert.ok(three.count === 3 && three.of('savanna') > 0.02 && three.of('rainforest') > 0.02 && three.of('tropicalSeasonal') > 0.4, `${three.count} kinds: savanna ${three.of('savanna').toFixed(2)}, seasonal ${three.of('tropicalSeasonal').toFixed(2)}, rainforest ${three.of('rainforest').toFixed(2)}`);
  // A limit of warmth is as soft: wet land with a year's mean of 18 °C is half temperate rainforest, half the warm
  // lands' rainforest; the warm share rises evenly from none at 16.5 °C to all of it at 19.5 °C.
  let warmLast = -1;
  for (let k = -12; k <= 12; k++) {
    const s = sharesAt(18.0001 + (k / 10) * SOFT_TEMP, 5), warm = s.of('rainforest'), want = Math.max(0, Math.min(1, (k / 10 + 1) / 2));
    assert.ok(Math.abs(warm + s.of('temperateRainforest') - 1) < 1e-9 && Math.abs(warm - want) < 0.03, `at ${(18 + k / 10 * SOFT_TEMP).toFixed(2)} °C: ${warm.toFixed(3)} rainforest (${want.toFixed(3)} expected)`);
    assert.ok(warm >= warmLast - 1e-9, 'rising with the warmth');
    warmLast = warm;
  }
  // A place near a limit of rain and one of warmth at once: the kinds on every side of both.
  const corner = sharesAt(18.0001, 0.75);
  assert.ok(corner.count >= 4 && corner.of('savanna') > 0.1 && corner.of('grassland') + corner.of('steppe') > 0.1 && corner.of('temperateForest') > 0.1 && corner.of('tropicalSeasonal') + corner.of('savanna') > 0.3, `${corner.count} kinds at a corner`);
  // What neither decides stays one kind: ground far too cold for trees, the sea, a lake.
  assert.equal(sharesAt(-20, 1).count, 1);
  for (const water of [WATER.sea, WATER.lake]) {
    const place = { ...yearOf(12, 0.75), water }, own = kindOf(place, EARTHLIKE, NOWHERE);
    assert.equal(kindsNear(place, EARTHLIKE, NOWHERE, own, { count: 0, kinds: [], share: [] }).count, 1);
  }
});

test('(D370) the kinds near a place are the kinds kindOf gives the years tried, to the last bit: on either side of a limit itself', () => {
  // (kindsNear reads each rain and each warmth it tries once for all the kinds it asks of them, and must read them as
  // kindOf and biomeOf read a year. Here a year tried, with its rain e^±0.5 times or its months 1.5 °C warmer or
  // colder, lies on a limit to the neighbouring floating-point numbers; its months unlike one another, so that the order
  // of adding them shows.)
  const tried = (p: Place, s: number, tau: number): Place => ({ ...p, temp: Float64Array.from(p.temp, (t) => t + tau * SOFT_TEMP), precip: Float64Array.from(p.precip, (r) => r * Math.exp(s * SOFT_RAIN)) });
  const near = (p: Place) => {
    const n = kindsNear(p, EARTHLIKE, NOWHERE, kindOf(p, EARTHLIKE, NOWHERE), { count: 0, kinds: [], share: [] });
    return [...new Set(n.kinds.slice(0, n.count).map((k) => k.biome))].sort().join(' ');
  };
  const triedKinds = (p: Place) => [...new Set([-1, 0, 1].flatMap((s) => [-1, 0, 1].map((tau) => kindOf(tried(p, s, tau), EARTHLIKE, NOWHERE).biome)))].sort().join(' ');
  // What lies on its limit: the year's mean (°C) or, with `hot`, its warmest month's; its rain against what could
  // evaporate; the year tried (s, tau).
  const limits: Array<[string, number, boolean, number, number, number]> = [
    ['the warm lands\' mean, colder', 18 + SOFT_TEMP, false, 5, 0, -1],
    ['forest\'s rain, drier', 12, false, 0.75 * Math.exp(SOFT_RAIN), -1, 0],
    ['the temperate rainforest\'s rain, wetter', 12, false, 2 * Math.exp(-SOFT_RAIN), 1, 0],
    ['trees\' warmest month, warmer', 10 - SOFT_TEMP, true, 1.5, 0, 1],
    ['plants\' warmest month, warmer', 50 - SOFT_TEMP, true, 0.05, 0, 1],
  ];
  for (const [what, limit, hot, aridity, s, tau] of limits) for (let i = 0; i < 12; i++) {
    const cycle = Array.from({ length: 12 }, (_, m) => (3 + (i % 4)) * Math.cos((Math.PI * m) / 6 + i));
    const mean = limit - (hot ? Math.max(...cycle) : 0), pet = 900;
    // (The place's months moved by x degrees, its rain by k times, near the limit's own.)
    const place = (x: number, k: number): Place => ({
      temp: Float64Array.from(cycle, (c) => mean + x + c), precip: Float64Array.from(cycle, (_, m) => ((aridity * pet) / 12) * k * (1 + 0.6 * Math.sin((Math.PI * m) / 6 + 2 * i))),
      pet, height: 200, water: WATER.land, ice: 0,
    });
    const warmth = s === 0, placeAt = (v: number) => (warmth ? place(v, 1) : place(0, v)), kind = (v: number) => kindOf(tried(placeAt(v), s, tau), EARTHLIKE, NOWHERE).biome;
    let lo = warmth ? -0.5 : 0.9, hi = warmth ? 0.5 : 1.1;
    assert.notEqual(kind(lo), kind(hi), `${what}: a limit between`);
    for (let mid = (lo + hi) / 2; mid !== lo && mid !== hi; mid = (lo + hi) / 2) if (kind(mid) === kind(lo)) lo = mid; else hi = mid;
    for (const v of [lo, hi]) assert.equal(near(placeAt(v)), triedKinds(placeAt(v)), `${what} (${i}): at ${v} the kinds near are those of the years tried`);
  }
});

test('the Earth\'s held-out places with the kinds\' colours mixed near their limits (D341): nearer the photograph on all the wild land, within a point and a half where the land cover agrees', () => {
  // (The kinds each place would be with less or more rain, colder or warmer, are read from what the model reads of it: its warmest and
  // coldest months for its year's mean, its rain against what could evaporate; the rules as life/biomes.ts biomeOf.)
  const kindFrom = (x: number[], own: string): string => {
    const hot = x[0], mat = (x[0] + x[1]) / 2, ai = 10 ** x[2] - 0.01;
    if (own === 'swamp' || own === 'wetland') return own;
    if (10 ** x[6] - 1 > 50 || hot < 0) return 'ice';
    if (hot < 10) return own === 'alpine' || own === 'polarDesert' || own === 'tundra' ? own : 'tundra';
    if (mat < 10 && ai < 0.1) return 'desert';
    if (mat < 3) return ai < 0.25 ? 'steppe' : 'boreal';
    if (mat < 18) return ai < 0.2 ? (mat < 10 ? 'steppe' : 'desert') : ai < 0.5 ? 'steppe' : ai < 0.75 ? (own === 'mediterranean' ? own : 'grassland') : ai > 2 ? 'temperateRainforest' : 'temperateForest';
    return ai < 0.2 ? 'desert' : ai < 0.5 ? (mat >= 20 ? 'savanna' : 'steppe') : ai < 0.9 ? 'savanna' : ai < 1.4 ? 'tropicalSeasonal' : 'rainforest';
  };
  const hard: number[][] = [], soft: number[][] = [];
  let read = 0;
  check.kinds.forEach((kind, i) => {
    const x = check.inputs[i], base = measuredColour(kind, x) ?? check.biomes[i];
    hard.push(base);
    if (kindFrom(x, kind) !== kind) { soft.push(base); return; }
    read++;
    const mix = [0, 0, 0], N = 21, M = 9;
    for (let s = 0; s < N; s++) for (let t = 0; t < M; t++) {
      const by = ((s / (N - 1)) * 2 - 1) * SOFT_RAIN / Math.LN10, d = ((t / (M - 1)) * 2 - 1) * SOFT_TEMP;
      const col = measuredColour(kindFrom([x[0] + d, x[1] + d, x[2] + by, x[3], x[4], x[5], x[6]], kind), x) ?? base;
      for (let k = 0; k < 3; k++) mix[k] += col[k] / (N * M);
    }
    soft.push(mix);
  });
  assert.ok(read > 0.95 * check.kinds.length, `${read} of ${check.kinds.length} places' kinds read the same from what the model reads`);
  const every = check.kinds.map((_, i) => i), agreeing = every.filter((i) => check.agrees[i]);
  const on = (idx: number[], colours: number[][]) => explained(idx.map((i) => colours[i]), idx.map((i) => check.photo[i]));
  const all = on(every, soft), allHard = on(every, hard), agree = on(agreeing, soft), agreeHard = on(agreeing, hard);
  assert.ok(all.explained - allHard.explained > 0.012 && all.error < allHard.error - 1, `all the wild land: ${(100 * all.explained).toFixed(1)} % explained (error ${all.error.toFixed(1)}); with hard limits ${(100 * allHard.explained).toFixed(1)} % (${allHard.error.toFixed(1)})`);
  assert.ok(agree.explained > 0.9 && agreeHard.explained - agree.explained < 0.015, `where the land cover agrees: ${(100 * agree.explained).toFixed(1)} % (error ${agree.error.toFixed(1)}); with hard limits ${(100 * agreeHard.explained).toFixed(1)} % (${agreeHard.error.toFixed(1)})`);
});

test('the palette: a planet of the second calculation with life gets the measured colours, its plants recoloured after its star as much as plants cover; the planet\'s own biomes keep theirs', async () => {
  const p = new Pipeline(new LocalExecutor()), d = newDefinition('earthlike', 4);
  const earth = await products(p, d), want = expected(d, earth.B, earth.C, earth.W, earth.S);
  assert.ok(want.measured > 200, `${want.measured} cells measured`);
  // (D341) Its land near a limit between kinds is coloured by both (about half of it: 279 of 554 cells), the rest by one.
  assert.ok(want.mixed > 0.1 * want.measured && want.mixed < 0.7 * want.measured, `${want.mixed} of ${want.measured} cells coloured by more than one kind`);
  assert.deepEqual(earth.palette, want.colour);
  assert.notDeepEqual(earth.palette, expected(d, earth.B, earth.C, earth.W).colour, 'not the kinds\' colours with hard limits');
  assert.notDeepEqual(earth.palette, earth.B.colour, 'not the biomes\' colours');
  // Under a red dwarf: forests dark red, the desert's sparse plants barely.
  const red = change(d, (c) => { c.life.vegetation = 'red-dwarf'; }), dwarf = await products(p, red);
  assert.deepEqual(dwarf.palette, expected(red, dwarf.B, dwarf.C, dwarf.W, dwarf.S).colour);
  const biome = dwarf.B.biome as Uint8Array;
  const forest = biome.findIndex((b) => BIOME_IDS[b] === 'boreal' || BIOME_IDS[b] === 'rainforest' || BIOME_IDS[b] === 'temperateForest');
  assert.ok(forest >= 0 && dwarf.palette[3 * forest] > dwarf.palette[3 * forest + 1], `a forest red (${[...dwarf.palette.subarray(3 * forest, 3 * forest + 3)]})`);
  // The planet's own biomes, where their rules decide: their own colours.
  const own = change(d, (c) => { c.life.biomeSet = 'custom'; c.life.customBiomes = [{ id: 'warm', name: 'Warm moss', color: [255, 0, 255], priority: 1, tempC: [18, 60] }]; });
  const mine = await products(p, own), custom = mine.B.custom as Uint8Array;
  let moss = 0;
  for (let c = 0; c < custom.length; c++) if (custom[c]) { moss++; assert.deepEqual([...mine.palette.subarray(3 * c, 3 * c + 3)], [255, 0, 255]); }
  assert.ok(moss > 10, `${moss} cells of the planet's own`);
  assert.deepEqual(mine.palette, expected(own, mine.B, mine.C, mine.W, mine.S).colour);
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

test('steep ground (D347): each kind of land goes towards its own steep ground on the Earth, evenly with its slope; a dark red desert is no darker red on a slope', () => {
  const kinds = EARTH_COLOURS.kinds as Record<string, { steep?: readonly number[]; steepShare?: number }>;
  // Measured for the deserts, the steppe and the forests; not where the Earth's steep ground is as its level ground (ice, alpine land).
  for (const kind of ['desert', 'steppe', 'boreal', 'temperateForest', 'rainforest']) assert.ok(kinds[kind].steep && kinds[kind].steepShare! >= 0.1 && kinds[kind].steepShare! <= 1, kind);
  for (const kind of ['ice', 'alpine']) assert.equal(kinds[kind].steep, undefined, kind);
  const out = [0, 0, 0];
  for (const kind of MEASURED_KINDS) {
    const k = kinds[kind];
    if (!k) continue;
    for (const rgb of [[136, 85, 60], [250, 235, 154], [40, 60, 50]]) {
      // Level ground keeps its colour by the climate; so does a kind with no steep ground measured, at any slope.
      assert.deepEqual([...steepGroundColour(kind, rgb, 0, out)], rgb);
      if (!k.steep) { assert.deepEqual([...steepGroundColour(kind, rgb, 0.1, out)], rgb); continue; }
      const full = [...steepGroundColour(kind, rgb, STEEP_SLOPE, out)], half = [...steepGroundColour(kind, rgb, STEEP_SLOPE / 2, out)];
      assert.deepEqual([...steepGroundColour(kind, rgb, 3 * STEEP_SLOPE, out)], full);
      for (let ch = 0; ch < 3; ch++) {
        const steep: number = 255 * k.steep[ch];
        assert.ok(Math.abs(full[ch] - (rgb[ch] + k.steepShare! * (steep - rgb[ch]))) < 1e-9);
        assert.ok(Math.abs(half[ch] - (rgb[ch] + full[ch]) / 2) < 1e-9);
        assert.ok(full[ch] >= Math.min(rgb[ch], steep) - 1e-9 && full[ch] <= Math.max(rgb[ch], steep) + 1e-9);
      }
    }
  }
  // The darkest red the deserts have (the rings round the planets' desert mountains, D346): its slopes are rock's
  // grey brown, each channel no darker than before, where a share of its colour (D280) took a quarter off each.
  const ring = steepGroundColour('desert', [136, 85, 60], STEEP_SLOPE, out);
  assert.ok(ring[0] >= 136 && ring[1] > 85 + 25 && ring[2] > 60 + 20, `${[...ring]}`);
});
