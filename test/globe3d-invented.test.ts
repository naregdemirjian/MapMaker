// The project's invented planet on the globe (D447): which maps are of one, its size, day, year, tilt and air from its
// settings, its sea painted in by depth (frozen sea white), and the world made of it: its seasons, its star over a locked
// planet's longitude 0, its air.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airless, asItIsNow, bareGround, bareMap, isInventedMap, specOf, rampAt, forGlobe, globeLand, globeSea } from '../src/ui/globe-paint.ts';
import { photoFirst } from '../src/ui/globe-heat.ts';
import { inventedWorld, inventedAir, ozoneOver, subSolarOn } from '../src/globe3d/worlds.ts';
import { cleanSettings, cleanLooks, openingLook, planetLookOf, presetsFor, hexLinear, EARTH_SKY, DEFAULT_SETTINGS, PLANET_LOOK_KEYS } from '../src/globe3d/settings.ts';
import { air, EARTH_AIR } from '../src/globe3d/scene.ts';
import { newDefinition, canonicalDefinition, definitionFromPreset, PRESETS, type PlanetDefinition, type PresetId } from '../src/planet/model/definition.ts';
import { derive } from '../src/planet/model/physics.ts';
import { SEA_FROM_SPACE } from '../src/terrain/look.ts';
import type { ElevationGrid } from '../src/terrain/grid.ts';
import { PLANET_PRESETS } from '../src/terrain/planet.ts';
import * as cmd from '../src/domain/commands.ts';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { gregorian } from '../src/core-time/index.ts';

const simSpace = (def: PlanetDefinition, name = 'Aster') => ({
  kind: 'sphere' as const, name, radius_m: def.body.radiusKm * 1000,
  settings: JSON.stringify({ sim: { definition: canonicalDefinition({ ...def, name }) } }),
});
const planetSpace = { kind: 'sphere' as const, name: 'Quick', radius_m: 5_000_000, settings: JSON.stringify({ planet: { preset: 'earthlike', seed: 4 } }) };
const earthSpace = { kind: 'sphere' as const, name: 'Earth', radius_m: 6_371_008.8, settings: JSON.stringify({ basemap: 'natural-earth' }) };

test('which maps are of an invented planet: a simulated one or a generated one, not the Earth or a flat map', () => {
  assert.equal(isInventedMap(simSpace(newDefinition('earthlike', 3))), true);
  assert.equal(isInventedMap(planetSpace), true);
  assert.equal(isInventedMap(earthSpace), false);
  assert.equal(isInventedMap({ ...planetSpace, kind: 'plane' as const }), false);
  assert.equal(isInventedMap(null), false);
});

test('(D1013) a map still as it was made: nothing drawn at any date, in any storyline or in the notes, coloured as it came', () => {
  const world = new World();
  cmd.seedProject(world, 'Planets');
  const id = cmd.createSimPlanet(world, 'New', newDefinition('earthlike', 4)).result, bare = (n?: Parameters<typeof bareMap>[2]) => bareMap(world, id, n);
  assert.ok(bare(), 'as made');
  assert.ok(bareMap(world, cmd.createSimPlanet(world, 'Old', definitionFromPreset('earthlike', 4)).result), 'one of the first calculation, by its heights');
  for (const k of Object.keys(PLANET_PRESETS) as Array<keyof typeof PLANET_PRESETS>) assert.ok(bareMap(world, cmd.createPlanet(world, k, 5000, { ...PLANET_PRESETS[k].params, seed: 9, preset: k }).result), `a quick planet, ${k}`);
  // Another map's lands are not this one's; its own sea and its hidden terrain leave it bare; an old chart does not.
  cmd.setWorldSeaLevel(world, id, [{ day: 0, ms: 0, m: -50 }]);
  assert.ok(bare(), 'another level of the sea');
  for (const look of [{ palette: 'atlas' as const }, { strength: 2 }, { relief: false }, { lightFrom: 90 }]) { const r = cmd.setWorldTerrain(world, id, look); assert.ok(!bare(), JSON.stringify(look)); world.applyDiffs(invertDiffs(r.diffs)); assert.ok(bare(), 'undone'); }
  cmd.setWorldTerrain(world, id, null);
  assert.ok(bare(), 'its terrain hidden');
  // The plan's notes: something drawn on this map counts, words alone or another map's do not.
  const map = { space: id, branch: 'main', layer: '', day: 0, ms: 0, lands: [], words: [], arrows: [] }, arrow = { id: 'a1', from: [0, 0], bend: [1, 1], to: [2, 0], raw: [] } as never;
  assert.ok(bare([{}, { map }]), 'notes without a drawing');
  assert.ok(!bare([{ map: { ...map, arrows: [arrow] } }]), 'an arrow in a note');
  assert.ok(bare([{ map: { ...map, space: 'other', arrows: [arrow] } }]), "another map's");
  // One person, only in another storyline, a hundred years on.
  const Y = (year: number) => gregorian.fromCivil({ year, month: 1, day: 1 });
  world.branch = cmd.createBranch(world, { name: 'What if', from: Y(2900) }).result;
  const who = cmd.createEntity(world, { type_id: 'character', name: 'Ilse' }).result, eventId = cmd.createEvent(world, { name: 'Lands', start: Y(3000) }).result;
  assert.ok(bare(), 'someone who is nowhere on the map');
  cmd.placeCharacter(world, { spaceId: id, entity: who, lon: 10, lat: 10, mode: { kind: 'new', eventId } });
  world.branch = 'main';
  assert.ok(!bare(), 'on the map, in another storyline');
});

test('(D1013, D1062, D1067, D1068) opened as photographed with nothing drawn on it: a planet with weather of its own, one whose ground may glow, one without air, not one under a closed cloud deck; of the quick ones not an Ice or a Volcanic', () => {
  const made = (Object.keys(PRESETS) as PresetId[]).filter((k) => photoFirst(simSpace(newDefinition(k, 5))));
  // (The scorched planet: too hot for clouds of water, not hot enough to glow, and it has air: its map, as before.)
  // (D1067: and the hothouse, whose photograph is its closed deck: none of its map.)
  assert.deepEqual(made.sort(), (Object.keys(PRESETS) as PresetId[]).filter((k) => k !== 'scorched' && k !== 'hothouse').sort(), 'of the Planet Studio\'s kinds');
  const quick = Object.keys(PLANET_PRESETS).filter((preset) => photoFirst({ ...planetSpace, settings: JSON.stringify({ planet: { preset, seed: 4 } }) }));
  // (Two quick kinds' photograph is not their map's equal yet: their land by the climate models. D1068: a gas giant's is, in its own air.)
  assert.deepEqual(quick, Object.keys(PLANET_PRESETS).filter((k) => !['ice', 'volcanic'].includes(k)), 'of the quick planets');
  assert.deepEqual(quick, ['earthlike', 'desert', 'ocean', 'moon', 'gas']);
  // (A planet whose clouds are set to none, whose ground does not glow and which has air: its map, as before. So a map that is no planet.)
  const clear = newDefinition('earthlike', 5); clear.atmosphere.clouds = 0;
  assert.equal(photoFirst(simSpace(clear)), false, 'a planet without clouds of its own');
  assert.equal(photoFirst({ ...planetSpace, settings: '{}' }), false, 'a map that is no planet');
  // (And only while nothing is drawn on it, and no look was chosen for it: openingLook.)
  assert.equal(openingLook({ last: 'map', own: true, bare: true }), 'photo');
  assert.equal(openingLook({ last: 'map', own: true, bare: false }), 'map');
  assert.equal(openingLook({ chosen: 'map', last: 'photo', own: true, bare: true }), 'map');
  assert.equal(openingLook({ last: 'map', own: false, bare: true }), 'map');
});

test("an invented planet's size, day, year, tilt and air: a simulated one's from its settings, a generated one's the Earth's", () => {
  const def = newDefinition('earthlike', 3), d = derive(def), s = specOf(simSpace(def));
  assert.equal(s.name, 'Aster');
  assert.equal(s.R, def.body.radiusKm);
  assert.equal(s.tiltDeg, def.body.tiltDeg);
  assert.equal(s.dayHours, def.body.dayHours);
  assert.equal(s.yearDays, d.yearDays);
  assert.equal(s.au, def.orbit.semiMajorAu);
  assert.equal(s.pressureBar, def.atmosphere.pressureBar);
  assert.equal(s.locked, false);
  assert.ok(s.scaleHeightKm > 4 && s.scaleHeightKm < 15, `${s.scaleHeightKm}`);
  assert.equal(specOf(simSpace(newDefinition('tidally-locked', 3))).locked, true, 'a locked planet stays locked');
  const q = specOf(planetSpace);
  assert.deepEqual(q, { name: 'Quick', R: 5000, tiltDeg: 23.44, dayHours: 23.934, yearDays: 365.25, au: 1, locked: false, pressureBar: 1.013, gravityEarth: 1, scaleHeightKm: 8.5, star: { lightSun: 1, teffK: 5772, S: 1, seed: 1 } });
  // (D1017) Its air as deep as the planet is hot now: dry where its seas have boiled away, as its own climate has it
  // (108 degrees and 11.2 km; with the seas still in the balance 2,039 and 68); else, and where they are kept by hand,
  // as the model says; and the first calculation's planets, which keep theirs, as before.
  const deep = (d2: PlanetDefinition) => specOf(simSpace(d2)).scaleHeightKm, near9 = newDefinition('earthlike', 3), kept = newDefinition('scorched', 3), first = definitionFromPreset('scorched', 3);
  near9.orbit.semiMajorAu = 0.9; kept.water.keep = true;
  assert.ok(Math.abs(deep(newDefinition('scorched', 3)) - 11.4) < 0.3 && Math.abs(deep(near9) - 8) < 0.3, `${deep(newDefinition('scorched', 3))}, ${deep(near9)}`);
  for (const as of [newDefinition('earthlike', 3), newDefinition('hothouse', 3), kept, first]) { assert.equal(asItIsNow(as), as); assert.equal(deep(as), derive(as).air.scaleHeightKm); }
  // (D1001) Its star: the planet's main star's light and temperature, the light the planet gets, and the planet's own
  // lot; (D1006) its mass too (for the size of its skin's cells).
  assert.deepEqual(s.star, { lightSun: d.stars[0].luminositySun, teffK: d.stars[0].teffK, S: d.insolationEarth, seed: def.seed, massSun: d.stars[0].massSun });
});

test("the sea's colours by depth: the map's stops, straight between them", () => {
  const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  assert.deepEqual(rampAt(SEA_FROM_SPACE, -11000), hex(SEA_FROM_SPACE[0][1]), 'below the deepest stop, its colour');
  assert.deepEqual(rampAt(SEA_FROM_SPACE, 50), hex(SEA_FROM_SPACE[SEA_FROM_SPACE.length - 1][1]));
  for (const [m, c] of SEA_FROM_SPACE) assert.deepEqual(rampAt(SEA_FROM_SPACE, m).map(Math.round), hex(c));
  const [[m0, c0], [m1, c1]] = [SEA_FROM_SPACE[2], SEA_FROM_SPACE[3]];
  const mid = rampAt(SEA_FROM_SPACE, (m0 + m1) / 2), a = hex(c0), b = hex(c1);
  mid.forEach((v, k) => assert.ok(Math.abs(v - (a[k] + b[k]) / 2) < 1e-9));
});

test("the map's colours as the globe's photograph has them: the land darker and less blue, snow kept, the deep sea the Earth's", () => {
  // (The Earth's own in the two photographs, on the land: a forest, a desert; snow.)
  const near = (a: number[], b: number[], d: number) => a.every((v, k) => Math.abs(v - b[k]) <= d);
  assert.ok(near(globeLand(49, 64, 53), [49, 55, 25], 6), `a forest: ${globeLand(49, 64, 53)}`);
  assert.ok(near(globeLand(176, 142, 104), [126, 107, 74], 16), `a desert: ${globeLand(176, 142, 104)}`);
  assert.deepEqual(globeLand(235, 238, 240), [235, 238, 240], 'snow and ice as they are');
  // (D1025) ...which are white: bright sand has a colour, and is ground like any other (darker than snow, its hue kept).
  const sand = globeLand(255, 255, 186);
  assert.ok(sand[0] < 180 && sand[0] > 150 && sand[2] < sand[0] - 30, `bright sand: ${sand}`);
  assert.deepEqual(globeLand(224, 233, 240), [224, 233, 240], 'sea ice as it is');
  // (D1015) Bare rock: as bright, in its own grey; snow as it is.
  const light = (c: number[]) => 0.2126 * (c[0] / 255) ** 2.2 + 0.7152 * (c[1] / 255) ** 2.2 + 0.0722 * (c[2] / 255) ** 2.2;
  for (const [r, g, b] of [[84, 83, 82], [30, 30, 30], [150, 148, 146]]) {
    const soil = globeLand(r, g, b), rock = globeLand(r, g, b, 1);
    assert.ok(Math.max(...rock) - Math.min(...rock) <= 4, `grey rock stays grey: ${rock}`);
    assert.ok(Math.max(...soil) - Math.min(...soil) > 10 && Math.abs(light(rock) / light(soil) - 1) < 0.06, `and as bright: ${soil}, ${rock}`);
  }
  assert.ok(near(globeLand(235, 238, 240, 1), [235, 238, 240], 1), 'ice without air as it is');
  assert.deepEqual([airless(0), airless(0.003), airless(0.006), airless(1)], [1, 0.5, 0, 0]);
  // Which worlds' ground is such rock: under hardly any air, and where the rock is baked dry; by degrees less to a tenth
  // of the Earth's air. A world whose seas boiled away and is mild since (0.9 AU, some 0 degrees) has the Earth's kinds
  // of ground; so have the first calculation's worlds, however hot.
  const bareBy = (def: PlanetDefinition) => bareGround(def, specOf(simSpace(def)).pressureBar), near9 = newDefinition('earthlike', 7);
  near9.orbit.semiMajorAu = 0.9;
  for (const id of Object.keys(PRESETS) as PresetId[]) {
    const rock = ['airless', 'lava', 'scorched', 'hothouse', 'inactive'].includes(id), b = bareBy(newDefinition(id, 7));
    assert.ok(rock ? b > 0.97 : b === 0, `${id}: ${b}`);
  }
  assert.deepEqual([bareBy(near9), bareBy(definitionFromPreset('scorched', 7))], [0, 0]);
  assert.ok(bareGround(null, 0) === 1 && Math.abs(bareGround(null, 0.0245) - 0.5) < 0.01 && bareGround(null, 0.1) === 0 && bareGround(null, 1.013) === 0);
  assert.equal(specOf({ ...planetSpace, settings: JSON.stringify({ planet: { preset: 'moon', seed: 4 } }) }).pressureBar, 0, 'a quick barren moon has no air');
  // (Brighter stays brighter.)
  for (let v = 1; v < 256; v += 3) assert.ok(globeLand(v, v, v)[1] >= globeLand(v - 1, v - 1, v - 1)[1]);
  // (The deep sea as the Blue Marble's, 3, 5, 20; the shallows lighter.)
  assert.ok(near(globeSea(-4500), [3, 5, 20], 2), `${globeSea(-4500)}`);
  const sh = globeSea(-20), deep = globeSea(-6000);
  assert.ok(sh[0] + sh[1] + sh[2] > deep[0] + deep[1] + deep[2]);
});

test('the colours for the globe: open sea by its depth and wet, frozen sea white and dry, land as the globe has it, heights above the sea', () => {
  // (Two cells by two: land, shallow sea; deep sea, deep sea. The colours twice as fine.)
  const grid: ElevationGrid = { width: 2, height: 2, step: 10, data: Int16Array.from([50, -5, -300, -300]) };
  const W = 4, H = 4, px = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) px.set([100, 120, 60, 0], 4 * i);
  // (Frozen: the cover's alpha high, in the deep sea's right half.)
  for (const [x, y] of [[2, 2], [3, 2], [2, 3], [3, 3]]) px[4 * (y * W + x) + 3] = 255;
  const sea = 100, { water, km } = forGlobe(grid, { width: W, height: H, pixels: px, ice: true }, sea);
  [0.4, -0.15, -3.1, -3.1].forEach((v, i) => assert.ok(Math.abs(km[i] - v) < 1e-6, `km above the sea: ${km[i]}`));
  const at = (x: number, y: number) => [...px.slice(4 * (y * W + x), 4 * (y * W + x) + 4)];
  const wet = (x: number, y: number) => water[4 * (y * W + x)];
  assert.deepEqual(at(0, 0), [...globeLand(100, 120, 60), 255], 'land as the globe has it');
  assert.equal(wet(0, 0), 0);
  assert.deepEqual(at(3, 0), [...globeSea(-150), 255], 'shallow sea by its depth');
  assert.equal(wet(3, 0), 255);
  assert.deepEqual(at(0, 3), [...globeSea(-3100), 255], 'deep sea by its depth');
  assert.equal(wet(0, 3), 255);
  assert.deepEqual(at(3, 3), [224, 233, 240, 255], 'frozen sea white');
  assert.equal(wet(3, 3), 0, 'no water shines from ice');
  for (let i = 0; i < W * H; i++) assert.equal(water[4 * i + 3], 255);
  // (Ice only where the cover says it marks ice; a world without a sea is all land.)
  const px2 = new Uint8ClampedArray(W * H * 4).fill(255);
  forGlobe(grid, { width: W, height: H, pixels: px2, ice: false }, sea);
  assert.deepEqual([...px2.slice(4 * 15, 4 * 16)], [...globeSea(-3100), 255]);
  const px3 = new Uint8ClampedArray(W * H * 4).fill(7), dry = forGlobe({ ...grid, noSea: true }, { width: W, height: H, pixels: px3 }, 0);
  const seven = globeLand(7, 7, 7);
  assert.ok([...px3].every((v, i) => v === (i % 4 === 3 ? 255 : seven[i % 4])), 'nothing painted on a world with no sea');
  assert.ok([...dry.water].every((v, i) => v === (i % 4 === 3 ? 255 : 0)));
});

const spec = { name: 'Aster', R: 7000, tiltDeg: 30, dayHours: 20, yearDays: 400, au: 1.2, locked: false, pressureBar: 1.013, gravityEarth: 1, scaleHeightKm: 8 };
const J2000 = 2451545;

test('an invented planet as a world: its seasons by its tilt, its day by its turning, its star over a locked one', () => {
  const w = inventedWorld(spec);
  assert.equal(w.id, 'invented');
  assert.equal(w.R, 7000);
  assert.equal(w.kind, 0, 'drawn from its own pictures, as the Earth');
  assert.equal(w.moon, false);
  const lat = (jd: number) => subSolarOn(w, jd)[1];
  assert.ok(Math.abs(lat(J2000)) < 1e-6, 'its northern spring at J2000');
  assert.ok(Math.abs(lat(J2000 + 100) - 30) < 1e-6, 'its northern midsummer a quarter of its year on');
  assert.ok(Math.abs(lat(J2000 + 300) + 30) < 1e-6, 'its southern midsummer three quarters on');
  // (Its star a long way off: its year's distance.)
  const s = w.sun(J2000 + 37);
  assert.ok(Math.abs(Math.hypot(...s) / 1.495978707e8 - 1.2) < 1e-9);
  // (Half a day on, its star over the other side, less the little it moved along its year.)
  const lon = (jd: number) => subSolarOn(w, jd)[0];
  const half = 10 / 24, moved = ((lon(J2000 + 7 + half) - lon(J2000 + 7) + 540) % 360) - 180;
  assert.ok(Math.abs(Math.abs(moved) - 180) < 1, `${moved}`);
  // (Locked: its star over longitude 0 all year, its seasons as its tilt gives them.)
  const locked = inventedWorld({ ...spec, locked: true, dayHours: 400 * 24 });
  for (const jd of [J2000, J2000 + 33, J2000 + 100, J2000 + 271.5]) {
    const [l, b] = subSolarOn(locked, jd);
    assert.ok(Math.abs(l) < 1e-6, `${jd}: ${l}`);
    assert.ok(Math.abs(b - lat(jd)) < 1e-6);
  }
});

test("an invented planet's air: none when there is next to none, the Earth's like the Earth's, a thick one capped", () => {
  assert.equal(inventedAir(0), null);
  assert.equal(inventedAir(0.0004), null);
  assert.deepEqual(inventedAir(1.013, 1, 8), { k: 1, dust: 1, H: 8, top: 96, ozone: 1 });
  // Its ozone: as much as its oxygen makes, however deep its air; none without oxygen.
  assert.ok(Math.abs(inventedAir(1.013, 1, 16)!.ozone! - 0.5) < 1e-9 && inventedAir(92, 0.9, 15, 0)!.ozone === 0);
  assert.ok(ozoneOver(0.2122) === 1 && ozoneOver(1) === 1 && Math.abs(ozoneOver(0.02122) - 169 / 279) < 1e-6 && ozoneOver(8e-6) === 0);
  const thin = inventedAir(0.006, 0.38, 11)!;
  assert.ok(thin.k! > 0.005 && thin.k! < 0.02 && thin.dust! < 0.02, JSON.stringify(thin));
  const thick = inventedAir(92, 0.9, 15)!;
  assert.equal(thick.k, 40);
  assert.equal(thick.dust, 3);
  assert.equal(thick.top, 180, 'its air rises as far as its scale height');
  assert.equal(inventedAir(1, 1, 500)!.H, 60, 'the scale height within reason');
  assert.equal(inventedWorld({ ...spec, pressureBar: 0 }).air, null);
});

test('the invented planet kept as the world shown; its views with a sunrise only when it has air', () => {
  assert.equal(cleanSettings({ world: 'invented' }, 0).world, 'invented');
  assert.equal(cleanSettings({ world: 'pluto' }, 0).world, 'earth');
  assert.deepEqual(presetsFor('invented', 'Aster', true).map((p) => p.id), ['photo', 'station', 'down', 'sun']);
  assert.deepEqual(presetsFor('invented', 'Aster', false).map((p) => p.id), ['photo', 'station', 'down']);
});

test("your planet's look: colours and rings kept valid, the Earth's sky by default, a sky of another colour scattering it", () => {
  const d = DEFAULT_SETTINGS;
  assert.equal(d.seaStrength, 0, 'the sea as made at first');
  assert.equal(d.landStrength, 0, 'the land as made at first');
  assert.equal(d.rings, false);
  const sky = hexLinear(EARTH_SKY), want = EARTH_AIR.rayleigh.map((v) => v / EARTH_AIR.rayleigh[2]);
  sky.forEach((v, k) => assert.ok(Math.abs(v - want[k]) < 0.01, `the Earth's sky: ${sky} against ${want}`));
  const s = cleanSettings({ seaColour: '#12AB34', seaStrength: 3, landColour: 'red', skyColour: '#ff0000', rings: true, ringInner: 2.5, ringOuter: 2.2, ringOpacity: -1 }, 0);
  assert.equal(s.seaColour, '#12ab34');
  assert.equal(s.seaStrength, 1);
  assert.equal(s.landColour, d.landColour, 'a colour not written as #rrggbb is not kept');
  assert.equal(s.skyColour, '#ff0000');
  // (D1022) A look kept with the Earth's sky as it was written before the air's numbers were mended has the Earth's sky still.
  assert.equal(cleanSettings({ skyColour: '#74abff' }, 0).skyColour, EARTH_SKY);
  assert.equal(s.rings, true);
  assert.equal(s.ringInner, 2.5);
  assert.ok(Math.abs(s.ringOuter - 2.55) < 1e-9, 'the outer edge beyond the inner');
  assert.equal(s.ringOpacity, 0);
  // (A red sky scatters red as the Earth's scatters blue, as strongly.)
  const red = air(6371, { sky: [1, 0.2, 0.05] }), blue = air(6371);
  assert.ok(Math.abs(red.rayleigh[0] - blue.rayleigh[2]) < 1e-12);
  assert.ok(red.rayleigh[2] < red.rayleigh[0] / 10);
  assert.deepEqual(blue.rayleigh, EARTH_AIR.rayleigh);
  const c = hexLinear('#ffffff');
  assert.deepEqual(c, [1, 1, 1]);
  assert.ok(Math.abs(hexLinear('#808080')[0] - 0.2158605) < 1e-6);
});

test("your planet's looks kept by name: its look's settings only, made valid, names unique", () => {
  const s = cleanSettings({ rings: true, seaColour: '#000000', mapLook: 'atlas', exposure: 1 }, 0), look = planetLookOf(s);
  assert.deepEqual(Object.keys(look).sort(), [...PLANET_LOOK_KEYS].sort());
  assert.equal(look.rings, true);
  assert.equal(look.exposure, 1);
  assert.ok(!('mapLook' in look) && !('world' in look) && !('time' in look), 'not the map, the world or the time');
  const kept = cleanLooks([
    { name: '  Rusty  ', look: { ...look, ringOpacity: 9 } }, { name: 'Rusty', look }, { name: '', look }, { look }, 'x',
    { name: 'A very long name that goes on and on beyond forty letters', look: { landColour: '#abcdef' } },
  ]);
  assert.deepEqual(kept.map((l) => l.name), ['Rusty', 'A very long name that goes on and on bey']);
  assert.equal(kept[0].look.ringOpacity, 1, 'made valid');
  assert.equal(kept[1].look.landColour, '#abcdef');
  assert.equal(kept[1].look.rings, false, 'what was not kept is as at first');
  assert.deepEqual(cleanLooks(null), []);
  assert.equal(cleanLooks(Array.from({ length: 30 }, (_, i) => ({ name: `L${i}`, look }))).length, 24);
});
