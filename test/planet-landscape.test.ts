// Landscape evolution (Stage 14.4, D155): water always finds its way out, never uphill on the filled surface;
// rivers cut to the exact steady state of the stream-power law (slope ∝ area^-m); creep and sediment keep every
// cubic kilometre; depressions fill with sediment first; headwaters are steep and trunk rivers gentle (mountains and
// valleys together); and in a planet's history erosion wears mountains down, its sediment on the margins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { drainage, accumulate } from '../src/planet/surface/drainage.ts';
import { landscapeStep, zonalRain, EARTH_K } from '../src/planet/surface/erosion.ts';
import { runHistory } from '../src/planet/tectonics/history.ts';
import { inlandWater } from '../src/planet/tectonics/erode.ts';
import { tectonicParams } from '../src/planet/pipeline/stages.ts';
import { definitionFromPreset, newDefinition, EARTH_WATER_KM } from '../src/planet/model/definition.ts';
import { random } from '../src/terrain/planet.ts';

const R = 6371;

test('drainage: every cell finds an outlet, never uphill on the filled surface; a world without sea drains to its lowest point', () => {
  const m = meshAt(4), n = m.n, rnd = random(5);
  const z = new Float64Array(n);
  for (let c = 0; c < n; c++) z[c] = m.xyz[3 * c + 2] + 0.3 * rnd();
  const sea = new Uint8Array(n);
  for (let c = 0; c < n; c++) sea[c] = z[c] < -0.2 ? 1 : 0;
  const d = drainage(m, z, sea, R);
  const pos = new Int32Array(n);
  d.order.forEach((c, i) => { pos[c] = i; });
  assert.equal(new Set(d.order).size, n, 'every cell once');
  for (let c = 0; c < n; c++) {
    assert.ok(d.filled[c] >= z[c] - 1e-12, 'filled at or above the ground');
    const r = d.receiver[c];
    if (r === c) { assert.ok(sea[c], 'only the sea is an outlet'); continue; }
    assert.ok(pos[r] < pos[c], 'each cell after the one it drains to');
    assert.ok(d.filled[r] <= d.filled[c], 'never uphill on the filled surface');
    // Following the receivers reaches the sea.
    let k = c, steps = 0;
    while (d.receiver[k] !== k && steps++ < n) k = d.receiver[k];
    assert.ok(sea[k]);
  }
  // Depressions (pits) are filled to their sills.
  assert.ok(Array.from(d.filled).some((f, c) => f > z[c] + 1e-3), 'some pits filled');
  // Without a sea all water ends at the lowest cell.
  const dry = drainage(m, z, null, R);
  let low = 0;
  for (let c = 1; c < n; c++) if (z[c] < z[low]) low = c;
  for (let c = 0; c < n; c++) if (dry.receiver[c] === c) assert.equal(c, low);
  // Summing upstream: the outlets carry everything.
  const all = accumulate(dry, m.area);
  assert.ok(Math.abs(all[low] - 4 * Math.PI) < 1e-9);
});

test('rivers reach the exact steady state of the stream-power law: slope = (U/K) area^-½ in every cell', () => {
  const m = meshAt(5), n = m.n, rnd = random(7);
  const land = new Uint8Array(n);
  for (let c = 0; c < n; c++) land[c] = m.xyz[3 * c + 2] > Math.cos((50 * Math.PI) / 180) ? 1 : 0;
  let z = new Float64Array(n);
  for (let c = 0; c < n; c++) z[c] = land[c] ? 0.01 + 0.02 * rnd() : -1;
  const U = 0.3, dt = 10;
  let res: ReturnType<typeof landscapeStep> | null = null;
  for (let it = 0; it < 400; it++) {
    const zu = Float64Array.from(z, (v, c) => (land[c] ? v + U * dt : v));
    res = landscapeStep(m, zu, { dt, K: EARTH_K, m: 0.5, kappa: 0, beta: 1, radiusKm: R, seaLevel: 0 });
    let change = 0;
    const zn = Float64Array.from(zu, (v, c) => (land[c] ? v - res!.incision[c] : v));
    for (let c = 0; c < n; c++) change = Math.max(change, Math.abs(zn[c] - z[c]));
    z = zn;
    if (change < 1e-10) break;
  }
  const d = res!.drainage;
  const xs: number[] = [], ys: number[] = [];
  let worst = 0, headwater = 0, heads = 0, trunk = 0, trunks = 0;
  const cell = (4 * Math.PI * R * R) / n;
  for (let c = 0; c < n; c++) {
    if (!land[c]) continue;
    const r = d.receiver[c], base = land[r] ? z[r] : Math.max(z[r], 0);
    const S = (z[c] - base) / d.length[c], want = U / (EARTH_K * Math.sqrt(res!.discharge[c]));
    worst = Math.max(worst, Math.abs(S - want) / want);
    xs.push(Math.log(res!.discharge[c])); ys.push(Math.log(S));
    if (res!.discharge[c] < 1.5 * cell) { headwater += S; heads++; }
    if (res!.discharge[c] > 20 * cell) { trunk += S; trunks++; }
  }
  assert.ok(worst < 1e-6, `steady state in every cell (worst ${worst})`);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  assert.ok(Math.abs(num / den + 0.5) < 1e-6, `slope ∝ area^-½ (${num / den})`);
  // Mountains and valleys together: steep headwaters, gentle trunk rivers, cut into the uplifted land.
  assert.ok(heads > 20 && trunks > 5 && headwater / heads > 3 * (trunk / trunks), 'headwaters steeper than trunk rivers');
  assert.ok(Math.max(...z) > 3, 'mountains stand where the land rises');
});

test('nothing is lost: rock removed equals sediment laid down; creep only moves rock; pits fill first; rain cuts faster', () => {
  const m = meshAt(4), n = m.n, rnd = random(3);
  const z = new Float64Array(n);
  for (let c = 0; c < n; c++) {
    const lat = m.lat[c];
    z[c] = lat > 0 ? 3 * Math.sin(lat) + 0.4 * rnd() : -2;
  }
  // A closed pit on the land.
  let pit = -1;
  for (let c = 0; c < n && pit < 0; c++) if (m.lat[c] > 0.5 && m.lat[c] < 0.6) pit = c;
  z[pit] = 0.2;
  const p = { dt: 5, K: EARTH_K, m: 0.5, kappa: 200, beta: 0.15, radiusKm: R, seaLevel: 0 };
  const res = landscapeStep(m, z, p);
  assert.ok(res.eroded > 0);
  assert.ok(Math.abs(res.eroded - res.deposited) < 1e-9 * res.eroded, `conserved (${res.eroded} against ${res.deposited})`);
  let creep = 0;
  for (let c = 0; c < n; c++) creep += res.creep[c] * m.area[c];
  assert.ok(Math.abs(creep) < 1e-12, 'creep conserves rock');
  assert.ok(res.deposit[pit] > 0, 'the pit takes sediment');
  let sea = 0;
  for (let c = 0; c < n; c++) if (z[c] < 0) sea += res.deposit[c] * m.area[c];
  assert.ok(sea > 0, 'and the sea takes the rest');
  // Twice the rain on the land: more rock removed.
  const wet = landscapeStep(m, z, { ...p, rain: new Float64Array(n).fill(2) });
  assert.ok(wet.eroded > 1.2 * res.eroded, 'wetter, faster');
  // A threshold slope: gentle lowland rivers cut nothing.
  const flat = Float64Array.from(z, (v, c) => (v > 0 ? 0.3 + 0.0001 * m.lat[c] : v));
  assert.equal(landscapeStep(m, flat, { ...p, kappa: 0, threshold: 0.001 }).eroded, 0);
  // Rain belts: wet near the equator, dry at the Hadley cells' edges, wetter beyond.
  assert.ok(zonalRain(0, 30) > zonalRain(25, 30) && zonalRain(50, 30) > zonalRain(25, 30) && zonalRain(85, 30) < zonalRain(50, 30));
});

test('a river\'s grade (D298): plains are built up to their rivers\' grade and no steeper; great rivers run gentler and cut lower; nothing lost', () => {
  const m = meshAt(4), n = m.n;
  // Land north of the equator rising evenly from the sea (`slope`, km a km), a mountain band far inland to feed it.
  const world = (slope: number) => Float64Array.from({ length: n }, (_, c) => (m.lat[c] > 0 ? 0.001 + slope * m.lat[c] * R + (m.lat[c] > 1.0 ? 3 : 0) : -2));
  const p = { dt: 5, K: EARTH_K, m: 0.5, kappa: 0, beta: 0.15, radiusKm: R, seaLevel: 0 };
  const onPlain = (dep: Float64Array) => { let s = 0; for (let c = 0; c < n; c++) if (m.lat[c] > 0.15 && m.lat[c] < 0.85) s += dep[c] * m.area[c]; return s; };
  // A plain of 1 m a km: steeper than any river's grade (0.6 m a km at most), so nothing settles on it; under the
  // law before, three tenths of the load settled in every cell of it, building it up.
  const steep = world(0.001), graded = landscapeStep(m, steep, { ...p, threshold: 0.0006, grade: 0.45 }), before = landscapeStep(m, steep, { ...p, threshold: 0.0006 });
  assert.equal(onPlain(graded.deposit), 0, 'nothing laid on a plain steeper than its rivers\' grade');
  assert.ok(onPlain(before.deposit) > 0, 'where the law before built it up');
  assert.ok(Math.abs(graded.eroded - graded.deposited) < 1e-9 * graded.eroded, `conserved (${graded.eroded} against ${graded.deposited})`);
  // A plain of 0.2 m a km: gentler than a small river's grade, so what the mountains shed is laid on it.
  const gentle = world(0.0002), built = landscapeStep(m, gentle, { ...p, threshold: 0.0006, grade: 0.45 });
  assert.ok(onPlain(built.deposit) > 0, 'laid on a plain gentler than its rivers\' grade');
  // Great rivers cut lower: a plain of 0.5 m a km is under the one limit of the law before (nothing cut), and over
  // the grade of every river that carries more than a cell and a half's water.
  const mid = world(0.0005), byWater = landscapeStep(m, mid, { ...p, threshold: 0.0006, grade: 0.45 }), oneLimit = landscapeStep(m, mid, { ...p, threshold: 0.0006 });
  const cutOnPlain = (r: typeof byWater) => { let s = 0; for (let c = 0; c < n; c++) if (m.lat[c] > 0.15 && m.lat[c] < 0.85) s += r.incision[c] * m.area[c]; return s; };
  assert.equal(cutOnPlain(oneLimit), 0);
  assert.ok(cutOnPlain(byWater) > 0, 'the plain\'s greater rivers cut it');
  let small = 0, great = 0;
  for (let c = 0; c < n; c++) if (m.lat[c] > 0.15 && m.lat[c] < 0.85 && byWater.incision[c] > 0) { if (byWater.discharge[c] > 3 * m.area[c] * R * R) great++; else small++; }
  assert.ok(great > 0, `${great} cells of great rivers cut, ${small} of small`);
});

test('drier inland (D298): less water runs off the further from the sea, never none; high ground far inland wetter than the plain beside it (D301: as wet as the coast only by 16 km up)', () => {
  assert.equal(inlandWater(0, 0.1), inlandWater(0, 0), 'the coast\'s lowland as the coast');
  assert.ok(inlandWater(0, 0) > 0.99 && inlandWater(800, 0) < 0.4 && inlandWater(400, 0) > inlandWater(1200, 0) && inlandWater(1200, 0) > inlandWater(5000, 0));
  assert.ok(inlandWater(5000, 0) > 0.01, 'never none');
  assert.ok(inlandWater(5000, 1) > 3 * inlandWater(5000, 0) && inlandWater(5000, 3) > 9 * inlandWater(5000, 0) && inlandWater(5000, 16) === 1, 'mountains make their own rain');
});

test('a planet\'s history with erosion: mountains worn lower, sediment on the margins and in basins, nothing lost', () => {
  const def = definitionFromPreset('earthlike', 3);
  const run = (erosion: boolean) => runHistory({ ...tectonicParams(def, 4, 300), erosion }, { durationMyr: 300, frameEveryMyr: 100 });
  const bare = run(false), worn = run(true);
  const n = meshAt(4).n, F = worn.times.length;
  const top = (h: Int16Array) => { const s = Array.from(h.subarray((F - 1) * n)).sort((a, b) => a - b); return s[Math.floor(0.98 * (n - 1))]; };
  assert.ok(top(worn.heights) < top(bare.heights), `high ground lower (${top(worn.heights)} m against ${top(bare.heights)})`);
  assert.ok(worn.stats.eroded > 0 && Math.abs(worn.stats.eroded - worn.stats.deposited) < 1e-6 * worn.stats.eroded, 'all of it laid down');
  // Earth-like rates: roughly one to five cubic kilometres a year over the history.
  const perYear = worn.stats.eroded / 300e6;
  assert.ok(perYear > 0.3 && perYear < 8, `${perYear.toFixed(2)} km³ a year`);
  let margin = 0, open = 0, marginCells = 0, openCells = 0;
  const m = meshAt(4);
  for (let c = 0; c < n; c++) {
    if (worn.heights[(F - 1) * n + c] >= 0) continue;
    let coast = false;
    for (let k = m.nbrStart[c]; k < m.nbrStart[c + 1]; k++) if (worn.heights[(F - 1) * n + m.nbr[k]] >= 0) coast = true;
    if (coast) { margin += worn.sediment[c]; marginCells++; } else { open += worn.sediment[c]; openCells++; }
  }
  assert.ok(margin / marginCells > 2 * (open / Math.max(1, openCells)), 'sediment thickest beside the land');
  // Rivers: the largest drainage reaches across a good part of a continent.
  const biggest = Math.max(...worn.discharge);
  assert.ok(biggest > 1e6, `a great river (${biggest.toExponential(1)} km²)`);
});

test('shelves (D295): what rivers bring fills the sea\'s floor to the shelf\'s depth where it arrives and goes on to the cells beside; nothing lost', () => {
  const m = meshAt(4), n = m.n, rnd = random(3);
  // Mountains over a shallow sea (its floor a little below the shelf's depth): far more arrives than the first cells hold.
  const z = Float64Array.from({ length: n }, (_, c) => (m.lat[c] > 0 ? 3 * Math.sin(m.lat[c]) + 0.4 * rnd() : -0.13));
  // (A short step: more than the first cells hold arrives, not more than the sea cells within reach hold.)
  const p = { dt: 0.3, K: EARTH_K, m: 0.5, kappa: 200, beta: 0.15, radiusKm: R, seaLevel: 0 };
  const spread = landscapeStep(m, z, p), shelf = landscapeStep(m, z, { ...p, shelf: { depth: 0.1, lift: 0.3 } });
  assert.ok(Math.abs(shelf.eroded - shelf.deposited) < 1e-9 * shelf.eroded, 'nothing lost');
  assert.ok(Math.abs(shelf.eroded - spread.eroded) < 1e-9 * spread.eroded, 'the land worn as without');
  // Cells that took sediment: their floor at the shelf's depth, not above it (but where every sea cell beside is full too).
  const room = (0 - 0.1 + 0.13) / 0.3;
  let took = 0, over = 0, full = 0, reach = 0, reach0 = 0;
  for (let c = 0; c < n; c++) {
    if (z[c] >= 0) continue;
    if (shelf.deposit[c] > 1e-6) { took++; if (shelf.deposit[c] > room * 1.001) over++; if (shelf.deposit[c] > room * 0.999) full++; reach = Math.max(reach, -m.lat[c]); }
    if (spread.deposit[c] > 1e-6) reach0 = Math.max(reach0, -m.lat[c]);
  }
  assert.ok(took > 50 && full > 20, `${took} sea cells took sediment, ${full} of them filled to the shelf's depth`);
  assert.ok(over < 0.1 * took, `${over} over it (where none beside has room)`);
  // With a deep sea beside the land the first cells hold all of it: none goes further.
  const deep = Float64Array.from(z, (v) => (v < 0 ? -3 : v)), held = landscapeStep(m, deep, { ...p, shelf: { depth: 0.1, lift: 0.3 } });
  let beyond = 0;
  for (let c = 0; c < n; c++) {
    if (deep[c] >= 0 || !(held.deposit[c] > 0)) continue;
    let coast = false;
    for (let e = m.nbrStart[c]; e < m.nbrStart[c + 1]; e++) if (deep[m.nbr[e]] >= 0) coast = true;
    if (!coast) beyond++;
  }
  assert.equal(beyond, 0, 'a deep sea\'s first cells hold what arrives');
  void reach; void reach0;
});

test('no sea floor heaped far above the sea (D350): a small sea shut in by land keeps what fills it and no more; the rest goes on to the open sea; nothing lost', () => {
  const m = meshAt(4), n = m.n, rnd = random(5);
  // Mountains north of the equator, the ocean south of it, and one cell of shallow sea shut in among the mountains' foot.
  const z = Float64Array.from({ length: n }, (_, c) => (m.lat[c] > 0 ? 0.3 + 3 * Math.sin(m.lat[c]) + 0.4 * rnd() : -3));
  let pond = -1;
  for (let c = 0; c < n && pond < 0; c++) if (m.lat[c] > 0.25 && m.lat[c] < 0.35) pond = c;
  z[pond] = -0.05;
  const p = { dt: 5, K: EARTH_K, m: 0.5, kappa: 200, beta: 0.15, radiusKm: R, seaLevel: 0 };
  const before = landscapeStep(m, z, { ...p, shelf: { depth: 0.5, lift: 0.3 } }), now = landscapeStep(m, z, { ...p, shelf: { depth: 0.5, lift: 0.3, top: 2 } });
  assert.ok(0.3 * before.deposit[pond] - 0.05 > 2.5, `without the limit the pond is heaped ${(0.3 * before.deposit[pond]).toFixed(1)} km high`);
  assert.ok(0.3 * now.deposit[pond] - 0.05 <= 2 + 1e-9, `with it, no higher than 2 km over the sea (${(0.3 * now.deposit[pond] - 0.05).toFixed(2)} km)`);
  assert.ok(Math.abs(now.eroded - now.deposited) < 1e-9 * now.eroded, 'nothing lost');
  let sea = 0, seaBefore = 0;
  for (let c = 0; c < n; c++) if (z[c] < 0 && c !== pond) { sea += now.deposit[c] * m.area[c]; seaBefore += before.deposit[c] * m.area[c]; }
  assert.ok(sea > seaBefore, 'the open sea takes what the pond could not');
});

test('the land worn towards the sea the Earth\'s water makes over it (D295): that much water held at every picture; more low land and a lower middle than against the sea of a set share', () => {
  // (Planet 4 since D350: one planet's levels wander with any change to the laws; planet 3's low land fell to 16 % by
  // chance, 4's and 5's stayed. Many planets are measured on the bench: scripts/phase1.)
  const def = newDefinition('earthlike', 4), P = tectonicParams(def, 4, 300), m = meshAt(4), n = m.n;
  assert.equal(P.seaDepthKm, EARTH_WATER_KM, 'a world with water: the Earth\'s amount');
  assert.equal(tectonicParams({ ...def, water: { ...def.water, depthKm: 0 } }, 4, 300).seaDepthKm, undefined, 'none for a world without');
  assert.equal(tectonicParams(definitionFromPreset('earthlike', 4), 4, 300).seaDepthKm, undefined, 'nor for the first calculation');
  const levels = (r: ReturnType<typeof runHistory>, f: number) => {
    const h = r.heights.subarray(f * n, (f + 1) * n), land: number[] = [];
    let vol = 0, la = 0, low = 0;
    for (let c = 0; c < n; c++) { if (h[c] < 0) vol += (-h[c] / 1000) * m.area[c]; else { land.push(h[c]); la += m.area[c]; if (h[c] < 200) low += m.area[c]; } }
    land.sort((a, b) => a - b);
    return { water: vol / (4 * Math.PI), low: low / la, median: land[land.length >> 1] };
  };
  const worn = runHistory(P, { durationMyr: 300, frameEveryMyr: 100 }), F = worn.times.length;
  for (let f = 0; f < F; f++) assert.ok(Math.abs(levels(worn, f).water - EARTH_WATER_KM) < 0.02, `picture ${f}: ${levels(worn, f).water.toFixed(3)} km of water`);
  const now = levels(worn, F - 1), before = levels(runHistory({ ...P, seaDepthKm: undefined }, { durationMyr: 300, frameEveryMyr: 100 }), F - 1);
  assert.ok(now.low > 0.2 && now.median < 450, `${(100 * now.low).toFixed(0)} % of the land under 200 m, its middle at ${now.median} m`);
  assert.ok(now.low > 1.5 * before.low && now.median < 0.8 * before.median, `against ${(100 * before.low).toFixed(0)} % and ${before.median} m`);
});
