// Satellite colours on a simulated planet close in (Map Studio, D4009): its climate as the rule's picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { climatePictureOf, climatePictureMaker, ownRock, tintsMeanwhile, CRUST_TONE, type ClimateSource } from '../src/ui/mapcolour-source.ts';
import { kindOf } from '../src/planet/life/kind.ts';
import { rockColour } from '../src/planet/life/biomes.ts';
import { CRUST } from '../src/planet/tectonics/plates.ts';
import { definitionFromPreset, newDefinition, PRESETS, type PlanetDefinition, type PresetId } from '../src/planet/model/definition.ts';
import { climateCells, growingWarmth, ownRockAt, snowLineOf, SNOW_FLOOR } from '../src/terrain/mapcolour-climate.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';

/** A small planet's foundation: warm at its equator and cold at its poles, a season of 8 °C, 900 mm a year; its northern half 2 km high. */
function source(more: Partial<ClimateSource> = {}): ClimateSource {
  const level = 4, mesh = meshAt(level), n = mesh.n, temp = new Float32Array(12 * n), precip = new Float32Array(12 * n), height = new Float32Array(n), iceM = new Float32Array(n);
  for (let c = 0; c < n; c++) {
    const z = mesh.xyz[3 * c + 2];
    height[c] = z > 0 ? 2000 : 0;
    for (let m = 0; m < 12; m++) { temp[m * n + c] = 28 - 45 * z * z - (6.5 * height[c]) / 1000 + 8 * Math.cos((2 * Math.PI * (m - 6.5)) / 12); precip[m * n + c] = 75; }
    if (z < -0.95) iceM[c] = 800;
  }
  return { meshLevel: level, radiusKm: 6371, height, iceM, caps: null, temp, precip, lapse: 6.5, bare: null, bareMean: null, world: { thin: false, life: { vegetation: 'earthlike' } }, ...more } as ClimateSource;
}
const at = (pic: { width: number; height: number }, lon: number, lat: number): number => Math.floor(((90 - lat) / 180) * pic.height) * pic.width + Math.floor(((lon + 180) / 360) * pic.width);

test('a planet\'s climate picture: warmth brought to sea level, the snow line from its months, lasting ice, in slices as at once', () => {
  const src = source(), pic = climatePictureOf(src, null, 128, 64);
  assert.equal(pic.mean.length, 128 * 64);
  // Brought to sea level: the high northern half reads as warm as the low southern one at the same latitude.
  for (const j of [12, 16, 24]) {
    const lat = 90 - ((j + 0.5) * 180) / 64, x = 75, north = pic.mean[j * 128 + x], south = pic.mean[(63 - j) * 128 + x], z = Math.sin((lat * Math.PI) / 180);
    assert.ok(Math.abs(north - south) < 0.6, `${lat}°: ${north.toFixed(1)} north, ${south.toFixed(1)} south`);
    assert.ok(Math.abs(south - (28 - 45 * z * z)) < 1.2, `${lat}°: ${south.toFixed(1)} beside ${(28 - 45 * z * z).toFixed(1)}`);
    assert.ok(Math.abs(pic.grow[(63 - j) * 128 + x] - growingWarmth(south, south + 8)) < 0.6);
    assert.ok(Math.abs(pic.rain[j * 128 + x] - 900) < 1);
  }
  // The snow line: high at the equator, low towards the poles, as the months say.
  const eq = pic.snow[at(pic, 0, -3)], mid = pic.snow[at(pic, 0, -50)];
  assert.ok(eq > 4500 && eq < 5700 && mid < eq - 2000, `the equator's ${Math.round(eq)} m, 50°'s ${Math.round(mid)} m`);
  const months = Array.from({ length: 12 }, (_, m) => 28 + 8 * Math.cos((2 * Math.PI * (m - 6.5)) / 12));
  assert.ok(Math.abs(eq - snowLineOf(months, Array(12).fill(75), 6.5)) < 250);
  // Lasting ice at the southern pole alone; there the rule's snow line lies at the ground.
  assert.ok(pic.ice[at(pic, 0, -88)] > 0.8 && pic.ice[at(pic, 0, 0)] === 0 && pic.ice[at(pic, 0, 88)] === 0);
  assert.equal(climateCells(pic)[10 * at(pic, 0, -88) + 9], SNOW_FLOOR);
  assert.ok(pic.plants && pic.lapse === 6.5 && pic.radiusKm === 6371 && !pic.rock);
  const m = climatePictureMaker(src, null, 128, 64);
  for (let j = 0; j < 64; j += 7) m.rows(j, j + 7);
  assert.deepEqual(m.picture.mean, pic.mean); assert.deepEqual(m.picture.snow, pic.snow);
});

test('a planet\'s climate picture: nothing grows without life or with thin air; the rock\'s tone where the planet has one', () => {
  assert.equal(climatePictureOf(source({ world: { thin: false, life: { vegetation: 'none' } } }), null, 32, 16).plants, false);
  assert.equal(climatePictureOf(source({ world: { thin: true, life: { vegetation: 'earthlike' } } }), null, 32, 16).plants, false);
  const n = meshAt(4).n, bare = new Float32Array(3 * n);
  for (let c = 0; c < n; c++) bare.set([0.6, 0.3, 0.2], 3 * c);
  const pic = climatePictureOf(source({ bare, bareMean: [0.5, 0.4, 0.3] } as Partial<ClimateSource>), null, 32, 16);
  assert.ok(pic.rock && pic.rock[0] > 1.05 && pic.rock[1] < 0.9 && pic.rock[2] < 0.85, `redder than the mean: ${pic.rock?.slice(0, 3)}`);
});

test('satellite colours, planets: (D4015) a world of bare rock no climate has coloured keeps its own rock\'s colours', () => {
  const rock = (Object.keys(PRESETS) as PresetId[]).filter((id) => ownRock(definitionFromPreset(id, 11)));
  assert.deepEqual(rock.sort(), ['airless', 'hothouse', 'lava', 'scorched']);
  // By what the planet is, not by its name: the Earth-like one without its air.
  const def = definitionFromPreset('earthlike', 11);
  def.atmosphere.pressureBar = 0.001;
  assert.equal(ownRock(def), true);
});

test('(D4018) while a planet\'s colours are worked out, a dead or frozen world is not tinted in an Earth\'s greens', () => {
  const by = Object.fromEntries((Object.keys(PRESETS) as PresetId[]).map((id) => [id, tintsMeanwhile(definitionFromPreset(id, 11))]).filter(([, p]) => p));
  assert.deepEqual(by, { inactive: 'moon', airless: 'moon', frozen: 'ice', hothouse: 'volcanic', scorched: 'volcanic', lava: 'volcanic' });
  // An Earth-like world with its seas and nothing growing: sand, and its seas blue.
  const def = definitionFromPreset('earthlike', 11);
  def.life.vegetation = 'none';
  assert.equal(tintsMeanwhile(def), 'desert');
});

test('(D4019) a planet whose seas have boiled away is judged as it is now: a dry desert, not baked rock, until it is that hot', () => {
  const at = (id: PresetId, au: number, change: (d: PlanetDefinition) => void = () => {}) => { const d = newDefinition(id, 11); d.orbit.semiMajorAu = au; change(d); return d; };
  // An Earth nearer its star than its seas can stand: 61, 37, 17 and 0 °C now, by its first balance 1,729 to 1,362.
  // Not green while it waits either, though its settings still have the Earth's plants.
  for (const au of [0.6, 0.7, 0.8, 0.9]) { const d = at('earthlike', au); assert.ok(!ownRock(d), `${au}`); assert.equal(tintsMeanwhile(d), 'moon', `${au}`); }
  // Nearer still most of its ground is past 100 °C in the warmest month: its own rock, as a scorched world.
  for (const au of [0.4, 0.5]) { const d = at('earthlike', au); assert.ok(ownRock(d), `${au}`); assert.equal(tintsMeanwhile(d), 'volcanic', `${au}`); }
  // Its seas standing: as before; frozen over: ice; the seas kept by hand in that heat: the heat they give.
  for (const au of [0.95, 1, 1.1]) { const d = at('earthlike', au); assert.ok(!ownRock(d)); assert.equal(tintsMeanwhile(d), null); }
  assert.equal(tintsMeanwhile(at('earthlike', 1.3)), 'ice');
  assert.ok(ownRock(at('earthlike', 0.8, (d) => { d.water.keep = true; })));
  // Hot under heavy air (74 and 90 °C), its seas still standing: not baked, as before.
  assert.ok(!ownRock(at('young-volcanic', 1.3, (d) => { d.atmosphere.pressureBar = 30; })));
  assert.ok(!ownRock(at('desert', 1, (d) => { d.atmosphere.pressureBar = 30; })));
  // Given no water at all it is the same dry world.
  assert.equal(tintsMeanwhile(at('earthlike', 1, (d) => { d.water.depthKm = 0; d.water.oceanFraction = 0; })), 'moon');
  // The app's own kinds of worlds, made new: as they were.
  const kinds = Object.keys(PRESETS) as PresetId[], given = Object.fromEntries(kinds.map((id) => [id, newDefinition(id, 11)]));
  assert.deepEqual(kinds.filter((id) => ownRock(given[id])).sort(), ['airless', 'hothouse', 'lava', 'scorched']);
  assert.deepEqual(Object.fromEntries(kinds.map((id) => [id, tintsMeanwhile(given[id])]).filter(([, p]) => p)), { inactive: 'moon', airless: 'moon', frozen: 'ice', hothouse: 'volcanic', scorched: 'volcanic', lava: 'volcanic' });
});

test('(D4022) a planet\'s own rock in its climate\'s picture: none where seas stand and no month is hot; a dry world\'s old sea floors dark, as its own look has them', () => {
  const n = meshAt(4).n, mesh = meshAt(4);
  // Seas, nowhere hot: neither, whatever its crust, so its colours stay as they were.
  const crust = Uint8Array.from({ length: n }, (_, c) => (mesh.xyz[3 * c] > 0 ? CRUST.oceanic : CRUST.continental));
  const wet = climatePictureOf(source({ crust, noSea: false }), null, 64, 32);
  assert.ok(!wet.tone && !wet.baked);
  assert.deepEqual(climateCells(wet), climateCells(climatePictureOf(source(), null, 64, 32)));
  // No seas: the floors' basalt under 1, the continents over it, laid on the ground after the band of lightness.
  const dry = climatePictureOf(source({ crust, noSea: true }), null, 64, 32), plain = climatePictureOf(source({ noSea: true }), null, 64, 32);
  const floor = at(dry, 0, 0), land = at(dry, 179, 0);
  assert.ok(dry.tone && !dry.baked && !plain.tone);
  assert.ok(Math.abs(dry.tone[floor] - 0.76) < 0.01 && Math.abs(dry.tone[land] - 1.08) < 0.01, `${dry.tone[floor]}, ${dry.tone[land]}`);
  const a = climateCells(dry), b = climateCells(plain);
  for (let q = 0; q < 6; q++) {
    assert.ok(Math.abs(a[10 * floor + q] - 0.76 * b[10 * floor + q]) < 1e-6);
    assert.ok(Math.abs(a[10 * land + q] - Math.min(1, 1.08 * b[10 * land + q])) < 1e-6);
  }
  for (let q = 6; q < 10; q++) assert.equal(a[10 * floor + q], b[10 * floor + q]);
  // The tones are the planet's own look's (life/kind.ts): bare rock on each crust beside the same rock on a continent's.
  const world = { second: true, dry: true, thin: false, life: { vegetation: 'none' as const }, bareRock: [118, 106, 96], rules: [] };
  const rock = (c: number) => kindOf({ temp: Array(12).fill(20), precip: Array(12).fill(0), pet: 1000, height: 100, water: 0, ice: 0 }, world, { frozenYear: 0, caps: false, dayHigh: -Infinity, crust: c }).rgb;
  for (const c of [CRUST.oceanic, CRUST.arc, CRUST.continental]) assert.ok(Math.abs(rock(c)[0] / 118 - CRUST_TONE[c]) < 0.006, `crust ${c}: ${rock(c)[0] / 118} beside ${CRUST_TONE[c]}`);
  // From afar the same, read smoothly between the picture's cells.
  const own = [0, 0, 0, 0, 0];
  assert.ok(ownRockAt(dry, 0.5 + 0.02, 0.5, own) && Math.abs(own[0] - 0.76) < 0.01 && own[4] === 0);
  assert.ok(!ownRockAt(wet, 0.5, 0.5, own));
});

test('(D4022) ground scorched dry takes its own rock\'s colour, softly from ten degrees under boiling to ten over, on any world', () => {
  const n = meshAt(4).n, mesh = meshAt(4), base = source(), temp = Float32Array.from(base.temp);
  // One face of the planet hot: its warmest month 60 °C at its edge, 240 at its middle.
  for (let c = 0; c < n; c++) { const x = mesh.xyz[3 * c]; if (x > 0) for (let m = 0; m < 12; m++) temp[m * n + c] = 60 + 180 * x - (m === 3 ? 0 : 5); }
  const crust = new Uint8Array(n).fill(CRUST.continental), pic = climatePictureOf(source({ temp, crust, noSea: false }), null, 64, 32);
  assert.ok(pic.baked && !pic.tone);
  const mid = at(pic, 0, 0), far = at(pic, 179, 0), cells = climateCells(pic), rgb = rockColour(240);
  assert.ok(pic.baked[4 * mid + 3] > 0.99 && pic.baked[4 * far + 3] === 0);
  for (let q = 0; q < 3; q++) for (const o of [0, 3]) assert.ok(Math.abs(cells[10 * mid + o + q] - (rgb[q] * 1.08) / 255) < 0.02, `${cells[10 * mid + o + q]} beside ${(rgb[q] * 1.08) / 255}`);
  assert.deepEqual([...cells.subarray(10 * far, 10 * far + 6)], [...climateCells(climatePictureOf(source(), null, 64, 32)).subarray(10 * far, 10 * far + 6)]);
  // Between: a share of each, growing with the heat.
  let last = -1, between = 0;
  for (let lon = 85; lon >= 40; lon -= 3) { const w: number = pic.baked[4 * at(pic, lon, 0) + 3]; assert.ok(w >= last - 1e-6, `${lon}°: ${w} after ${last}`); if (w > 0.05 && w < 0.95) between++; last = w; }
  assert.ok(between >= 1 && last > 0.99);
});
