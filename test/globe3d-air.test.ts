// (D1065 to D1070) The air of every kind of world, by what it is made of (src/globe3d/air.ts): what clear gases
// scatter, the dust of dry ground, methane's haze, a hot planet's cloud deck, a gas giant's air, the lamp's cap; and
// the star's colour in the light the air is given.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airThickness, inventedAir, deckOver, mapAir, dustOf, dustShare, methaneHaze, DUST_DEPTH, METHANE_DEPTH, EARTH_GASES, type Gases } from '../src/globe3d/air.ts';
import { air, EARTH_AIR, DEFAULT_LOOK } from '../src/globe3d/scene.ts';
import { inventedWorld, PLANETS } from '../src/globe3d/worlds.ts';
import { HAZE_HIGH, HAZE_LAYER, ECLIPSE_SKY, starColour, adaptedColour } from '../src/globe3d/light.ts';
import { specOf, dryGround } from '../src/ui/globe-paint.ts';
import { photoFirst, PHOTO_LATER } from '../src/ui/globe-heat.ts';
import { newDefinition, canonicalDefinition, type PlanetDefinition, type PresetId } from '../src/planet/model/definition.ts';
import type { Atmosphere } from '../src/globe3d/renderer.ts';

const MARS: Gases = { co2: 0.95, ch4: 0, o2: 0.0013, ar: 0.019 }, VENUS: Gases = { co2: 0.965, ch4: 0, o2: 0, ar: 7e-5 };
const simSpace = (id: PresetId) => { const def: PlanetDefinition = newDefinition(id, 7); return { kind: 'sphere' as const, name: 'Aster', radius_m: def.body.radiusKm * 1000, settings: JSON.stringify({ sim: { definition: canonicalDefinition({ ...def, name: 'Aster' }) } }) }; };
const quick = (preset: string) => ({ kind: 'sphere' as const, name: 'Quick', radius_m: 6_371_000, settings: JSON.stringify({ planet: { preset, seed: 4 } }) });
/** The haze's column over the ground (its optical depth), by colour: its own depth and the high haze (shaders.ts MEDIUM). */
const hazeDepth = (a: Atmosphere): number[] => [0, 1, 2].map((c) => (a.mieScat[c] + a.mieAbs[c]) * (a.mieH + HAZE_HIGH * (0.5 + 1.1 * HAZE_LAYER) * a.rayleighH));
const airOf = (s: Parameters<typeof inventedWorld>[0]) => inventedAir(s.pressureBar, s.gravityEarth, s.scaleHeightKm, s.o2Bar, s);

test('what clear gases scatter: the measured cross-sections, molecule for molecule against air; the Earth 1, Mars 0.027, Venus 170', () => {
  // Nitrogen at 532 nm by the refractive index and King factor of He and others 2021, table 1 (Bates 1984): 5.30e-27 cm².
  const nu = 1e7 / 532, n1 = (5677.465 + 318.81874e12 / (1.44e10 - nu * nu)) * 1e-8, n = 1 + n1, N = 2.546899e19;
  const n2 = ((24 * Math.PI ** 3 * nu ** 4) / N ** 2) * ((n * n - 1) / (n * n + 2)) ** 2 * (1.034 + 3.17e-12 * nu * nu);
  assert.ok(Math.abs(n2 / 5.3e-27 - 1) < 0.01, String(n2));
  // Against air, a molecule each: nitrogen 1.03, oxygen 0.89, carbon dioxide 2.59, methane 2.20, argon 0.87 (the brief had 1.0, 0.9, 2.6, 2.2, 0.9).
  const only = (g: Partial<Gases>) => { const all = { co2: 0, ch4: 0, o2: 0, ar: 0, ...g }, molar = 28.013 + all.co2 * (44.01 - 28.013) + all.ch4 * (16.043 - 28.013) + all.o2 * (31.998 - 28.013) + all.ar * (39.948 - 28.013); return (airThickness(1.013, 1, all) * molar) / 28.967; };
  for (const [g, want] of [[{}, 1.03], [{ o2: 1 }, 0.89], [{ co2: 1 }, 2.59], [{ ch4: 1 }, 2.2], [{ ar: 1 }, 0.87]] as const) assert.ok(Math.abs(only(g) - want) < 0.012, `${JSON.stringify(g)} ${only(g)}`);
  assert.ok(Math.abs(airThickness(1.013, 1) - 1) < 1e-12 && Math.abs(airThickness(1.013, 1, EARTH_GASES) - 1) < 1e-12);
  assert.ok(Math.abs(airThickness(0.0063, 0.379, MARS) - 0.0274) < 0.001, String(airThickness(0.0063, 0.379, MARS)));
  assert.ok(Math.abs(airThickness(92, 0.904, VENUS) - 170) < 2, String(airThickness(92, 0.904, VENUS)));
  // Twice the pressure, twice the air; twice the gravity, half.
  assert.ok(Math.abs(airThickness(2, 2, MARS) / airThickness(1, 1, MARS) - 1) < 1e-12);
});

test("the Earth by the rule is the Earth's air; an Earth-like planet's, with the Earth's share of desert, has no dust beyond it", () => {
  assert.deepEqual(inventedAir(1.013, 1, 8), { k: 1, dust: 1, H: 8, top: 96, ozone: 1 });
  assert.deepEqual(inventedAir(1.013, 1, 8, undefined, { gases: EARTH_GASES, ground: { dry: 0.1, colour: [0.3, 0.22, 0.14] } }), inventedAir(1.013, 1, 8));
  const made = air(6371, inventedAir(1.013, 1, 8)!);
  assert.deepEqual({ ...made, Rg: EARTH_AIR.Rg, Rt: EARTH_AIR.Rt }, { ...EARTH_AIR, Rt: EARTH_AIR.Rt });
  assert.ok(Math.abs(made.Rt - made.Rg - 96) < 1e-9);
  // The app's own Earth-like planet: within a tenth of the Earth's clear air, whatever its dry ground.
  const s = specOf(simSpace('earthlike')), a = airOf({ ...s, ground: { dry: 0.07, colour: [0.3, 0.2, 0.1] } })!;
  assert.ok(Math.abs((a.k! * a.H!) / 8 - 1) < 0.1 && a.haze === undefined, JSON.stringify(a));
});

test("a world with Mars's air and all its ground bare and dry: dust as deep as Mars's (0.3), in the ground's colour, as deep as the air; none under air too thin to lift it", () => {
  const s = specOf(simSpace('inactive'));
  assert.ok(s.pressureBar < 0.01 && s.gases!.co2 > 0.9, JSON.stringify(s));
  const ground = { dry: 1, colour: [0.33, 0.18, 0.07] as [number, number, number] }, a = airOf({ ...s, ground })!, made = air(s.R, a), tau = hazeDepth(made);
  // (With the little of the Earth's own haze that so thin an air has.)
  assert.ok(Math.abs(tau[1] - DUST_DEPTH) < 0.01, String(tau));
  assert.ok(Math.abs((a.k! * a.H!) / 8 - airThickness(s.pressureBar, s.gravityEarth, s.gases)) < 1e-9 && (a.k! * a.H!) / 8 < 0.04);
  // Mars's dust scatters 0.97, 0.91, 0.77 of the light it meets (red, green, blue): tan.
  const share = [0, 1, 2].map((c) => made.mieScat[c] / (made.mieScat[c] + made.mieAbs[c]));
  for (const [c, want] of [[0, 0.97], [1, 0.9], [2, 0.765]] as const) assert.ok(Math.abs(share[c] - want) < 0.012, String(share));
  assert.ok(Math.abs(made.mieH - s.scaleHeightKm) < 0.5 && Math.abs(made.mieG - 0.7) < 0.01, `${made.mieH} ${made.mieG}`);
  // Grey ground, grey dust; brighter ground, brighter dust.
  assert.ok(dustShare(0.2) === dustShare(0.2) && dustShare(0.5) > dustShare(0.2) && dustShare(0.9) < 1);
  // No dust without wind to lift it, or without dry ground; half the dry ground (beyond the Earth's tenth), half the dust.
  assert.equal(dustOf(0.0003, 11, ground), null);
  assert.equal(dustOf(0.006, 11, { dry: 0.1, colour: ground.colour }), null);
  assert.equal(dustOf(0.006, 11), null);
  const half = dustOf(1, 8, { dry: 0.55, colour: ground.colour })!, all = dustOf(1, 8, ground)!;
  assert.ok(Math.abs((half.beta * (half.H + HAZE_HIGH * (0.5 + 1.1 * HAZE_LAYER) * 8)) / DUST_DEPTH - 0.5) < 1e-9 && half.H < all.H);
  // The app's real Mars keeps its air as it was drawn.
  assert.deepEqual(PLANETS.find((p) => p.id === 'mars')!.air, { k: 0.02, dust: 2.2, H: 11, top: 90, haze: [1.0, 0.62, 0.38], hazeAbs: [0.5, 1.4, 3.0], g: 0.65, ozone: 0 });
});

test("a hothouse has a closed cream deck with little air over it; a scorched or an Earth-like planet none; under the lamp no air hides the map", () => {
  const s = specOf(simSpace('hothouse')), deck = deckOver(s)!;
  assert.ok(s.surfaceK! > 600 && s.clouds === 1);
  assert.equal(deck.cover, 1);
  const over = air(s.R, deck.air), whole = air(s.R, airOf(s)!);
  // Over the deck: under a fifth of the Earth's clear air; the whole air: the most the globe draws.
  assert.ok((over.rayleigh[1] * over.rayleighH * Math.exp(-deck.cloudH / over.rayleighH)) / (EARTH_AIR.rayleigh[1] * 8) < 0.2);
  assert.ok(whole.rayleigh[1] / EARTH_AIR.rayleigh[1] === 40);
  // What is over it takes blue and leaves red: twice through it, straight down, 0.99, 0.96, 0.85 come back.
  const back = [0, 1, 2].map((c) => Math.exp(-2 * over.mieAbs[c] * Math.exp(-deck.cloudH / over.mieH) * (over.mieH + HAZE_HIGH * (0.5 + 1.1 * HAZE_LAYER) * over.rayleighH)));
  for (const [c, want] of [[0, 0.99], [1, 0.96], [2, 0.85]] as const) assert.ok(Math.abs(back[c] - want) < 0.01, String(back));
  // No deck: where rain can fall (the app makes weather there), under air that is not carbon dioxide's, where the air is too hot and thin to cool to cloud, with no cloud asked, on a gas giant.
  assert.equal(deckOver(specOf(simSpace('earthlike'))), null);
  assert.equal(deckOver(specOf(simSpace('scorched'))), null);
  assert.equal(deckOver({ ...s, gases: { ...s.gases!, co2: 0.01 } }), null);
  assert.equal(deckOver({ ...s, pressureBar: 1, surfaceK: 1500 }), null);
  assert.equal(deckOver({ ...s, clouds: 0 }), null);
  assert.equal(deckOver({ ...s, giant: true }), null);
  assert.ok(deckOver({ ...s, clouds: 0.5 })!.cover === 0.5);
  assert.equal(inventedWorld(s).deck!.cover, 1);
  assert.equal(inventedWorld(specOf(simSpace('earthlike'))).deck, null);
  // It opens as its map (its photograph shows none of it); the Earth-like as photographed, as before.
  assert.equal(photoFirst(simSpace('hothouse')), false);
  assert.equal(photoFirst(simSpace('earthlike')), true);
  // The lamp's looks: never more than the Earth's clear air and haze, a thinner air as it is.
  const lamp = air(s.R, mapAir(airOf({ ...s, ground: { dry: 1, colour: [0.2, 0.15, 0.1] } })!));
  assert.ok(Math.abs((lamp.rayleigh[1] * lamp.rayleighH) / (EARTH_AIR.rayleigh[1] * 8) - 1) < 1e-9);
  assert.ok(hazeDepth(lamp)[1] <= hazeDepth(EARTH_AIR)[1] * 1.0001, `${hazeDepth(lamp)} ${hazeDepth(EARTH_AIR)}`);
  const thin = airOf(specOf(simSpace('inactive')))!;
  assert.deepEqual(mapAir(thin), thin);
  assert.deepEqual(mapAir({}), { k: 1, dust: 1 });
});

test("a gas giant's air is the app's own Jupiter's, as deep against its size; it opens as photographed", () => {
  const jupiter = PLANETS.find((p) => p.id === 'jupiter')!, s = specOf(quick('gas'));
  assert.equal(s.giant, true);
  const a = airOf(s)!, f = jupiter.R / s.R;
  assert.ok(Math.abs((a.k! * a.H!) / (jupiter.air!.k! * jupiter.air!.H!) - 1) < 1e-9 && Math.abs((a.dust! * a.H!) / (jupiter.air!.dust! * jupiter.air!.H!) - 1) < 1e-9);
  assert.ok(Math.abs(a.H! * f - 27) < 1e-9 && Math.abs(a.top! * f - 600) < 1e-9 && a.ozone === 0);
  assert.deepEqual(inventedAir(1, 1, 8, 0, { giant: true, R: jupiter.R }), jupiter.air);
  assert.equal(inventedWorld(s).deck, null);
  assert.equal(specOf(quick('earthlike')).giant, undefined);
  assert.ok(!PHOTO_LATER.includes('gas') && photoFirst(quick('gas')) && !photoFirst(quick('ice')) && !photoFirst(quick('volcanic')));
});

test("methane's haze: from a tenth as much methane as carbon dioxide, thick from a fifth, none with oxygen; Titan's as deep as measured, orange", () => {
  const air0 = { co2: 0.01, ch4: 0, o2: 0, ar: 0 };
  assert.equal(methaneHaze({ ...air0, ch4: 0.001 }, 1), 0);
  assert.ok(methaneHaze({ ...air0, ch4: 0.0015 }, 1) > 0.4 && methaneHaze({ ...air0, ch4: 0.0015 }, 1) < 0.6);
  assert.equal(methaneHaze({ ...air0, ch4: 0.002 }, 1), 1);
  assert.equal(methaneHaze({ ...air0, ch4: 0.002, o2: 0.01 }, 1), 0);
  assert.equal(methaneHaze(EARTH_GASES, 1.013), 0);
  assert.equal(methaneHaze(undefined, 1), 0);
  const titan = air(2575, inventedAir(1.5, 0.138, 20, 0, { gases: { co2: 1e-6, ch4: 0.05, o2: 0, ar: 0 } })!), tau = hazeDepth(titan);
  // (With the Earth's own low haze, which so much air has too: 0.17.)
  assert.ok(Math.abs(tau[1] - METHANE_DEPTH - 0.17) < 0.05 && tau[2] > tau[1] && tau[1] > tau[0], String(tau));
  assert.ok(titan.mieScat[0] / (titan.mieScat[0] + titan.mieAbs[0]) > 0.95 && titan.mieScat[2] / (titan.mieScat[2] + titan.mieAbs[2]) < 0.65 && titan.mieH > 35);
  // Under the Earth's gravity, thinner (it falls out sooner): a third or so of Titan's.
  const early = hazeDepth(air(6371, inventedAir(1, 1, 8, 0, { gases: { ...air0, ch4: 0.003 } })!))[1];
  assert.ok(early > 1.4 && early < 1.9, String(early));
});

test("the star's colour is in the light the air is given: a red dwarf's red, a hot star's blue, the Sun's white", () => {
  const red = starColour(3238), hot = starColour(10781), sun = starColour(5772);
  assert.ok(red[0] > 1.25 && red[2] < 0.55 && hot[2] > 1.35 && hot[0] < 0.87, `${red} ${hot}`);
  for (const c of sun) assert.ok(Math.abs(c - 1) < 1e-9);
  // What clear air scatters of it, blue against red: the Sun's 4.7 times; a red dwarf's 1.8, pale; a hot star's 8.
  const blueness = (c: number[]) => (c[2] * EARTH_AIR.rayleigh[2]) / (c[0] * EARTH_AIR.rayleigh[0]);
  assert.ok(Math.abs(blueness(sun) - 4.68) < 0.01 && blueness(red) < 2 && blueness(hot) > 7.5, `${blueness(red)} ${blueness(hot)}`);
  // As the eye sees it (half used to the star's colour): 2.9 and 6.1.
  assert.ok(Math.abs(blueness(adaptedColour(red)) - 2.9) < 0.15 && Math.abs(blueness(adaptedColour(hot)) - 6.1) < 0.2, `${blueness(adaptedColour(red))} ${blueness(adaptedColour(hot))}`);
});

test("a planet's bare dry ground read from its picture: land neither green nor white, by the share of its face", () => {
  const W = 8, H = 4, px = new Uint8ClampedArray(W * H * 4), water = new Uint8ClampedArray(W * H * 4);
  const set = (x: number, y: number, c: number[], sea = false) => { const o = 4 * (y * W + x); px.set([...c, 255], o); if (sea) water[o] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) x < 2 ? set(x, y, [10, 30, 80], true) : x < 4 ? set(x, y, [40, 80, 30]) : x < 6 ? set(x, y, [240, 240, 245]) : set(x, y, [180, 140, 90]);
  const g = dryGround(px, water, W, H);
  assert.ok(Math.abs(g.dry - 0.25) < 1e-9, String(g.dry));
  assert.ok(g.colour[0] > g.colour[1] && g.colour[1] > g.colour[2] && Math.abs(g.colour[0] - ((180 / 255 + 0.055) / 1.055) ** 2.4) < 1e-6);
  assert.equal(dryGround(new Uint8ClampedArray(W * H * 4).fill(255), new Uint8ClampedArray(W * H * 4).fill(255), W, H).dry, 0);
});

test("(D1071, D1072) the day's edge in the scene's program: a cloud lit where its top stands and by the side it shows the eye, only where the star stands low; the sky's light left in the Moon's shadow", async () => {
  const { compositeShader, airShader } = await import('../src/globe3d/shaders.ts');
  // (D1083: an invented planet's clouds with height are in its kind's twin.)
  const src = compositeShader('earth'), invented = compositeShader('inventedDeep');
  // (D1081: the rule stands in for height from afar alone; a cloud with true height, close in, is lit at its own top: `high` 1.)
  assert.match(invented, /float edge = \(1\.0 - smoothstep\(0\.08, 0\.25, mu\)\) \* \(1\.0 - high\);/);
  assert.match(invented, /shadeCloud\(xt, rd, l, low\.z, tiltL, 1\.0, lit\)/); assert.match(invented, /shadeCloud\(xc, rd, l, c, tilt, 0\.0, 1\.0\)/);
  assert.match(airShader('earth'), /\(sR \+ sM\) \* ms \* eclipseSky\(ecl\)/);
  // (By day nothing of a cloud's light changes: the edge's weight is 0 from a star 14.5 degrees up, and every new term is times it.)
  assert.match(src, /float edge = \(1\.0 - smoothstep\(0\.08, 0\.25, mu\)\) \* \(1\.0 - high\);/);
  assert.match(src, /float rt = r \+ edge \* u_cloudH \* \(1\.4 \* c - 0\.6\);/);
  assert.match(src, /tilt \+= edge \* \(/);
  const edge = (mu: number) => { const t = Math.min(1, Math.max(0, (mu - 0.08) / 0.17)); return 1 - t * t * (3 - 2 * t); };
  assert.equal(edge(0.25), 0); assert.equal(edge(0.9), 0); assert.equal(edge(0.05), 1); assert.equal(edge(-0.1), 1);
  // (The side a rough layer shows: looked at flatly with the light at the day's edge, lit as by a star 28 degrees up; against the light, shaded; straight down, as before.)
  const seen = (mu: number, flat: number, withLight: number) => { const lean = Math.min(1, 0.3 * flat); return (mu + lean * withLight * Math.sqrt(1 - mu * mu)) / Math.sqrt(1 + lean * lean); };
  assert.ok(seen(0, 2, 1) > 0.45 && seen(0, 2, 1) < 0.55 && seen(0, 2, -1) < 0 && seen(0.05, 0, 1) === 0.05);
  // (The Moon's shadow: no sunlight, two thousandths of the sky's own light; outside it and by day exactly as it was.)
  assert.match(src, /float eclipseSky\(float ecl\) \{ return ecl \+ \(1\.0 - ecl\) \* u_eclSky; \}/);
  // (By measure in true light; eight times that in the look, whose eye opens less far than a real one.)
  assert.equal(ECLIPSE_SKY.true, 0.002); assert.equal(ECLIPSE_SKY.look, 8 * ECLIPSE_SKY.true);
  assert.equal(DEFAULT_LOOK.eclSky, ECLIPSE_SKY.look);
  const sky = (ecl: number, k: number) => ecl + (1 - ecl) * k;
  assert.equal(sky(1, ECLIPSE_SKY.look), 1); assert.equal(sky(0, ECLIPSE_SKY.look), 0.016);
});
