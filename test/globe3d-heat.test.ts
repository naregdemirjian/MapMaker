// Hot ground's own light on the globe (step 2 of the overhaul, D1008): a black body's light on the picture's one
// scale of true brightness, held to Planck's law under the eye's weighting; the ground's temperature by place and
// hour, held to the Planet Studio's own model of the ground's day and bounded by what its star gives; and what the
// app tells the globe of a planet's heat, held to what the Planet Studio says of the same planet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SIGMA, SUN_FACE, GLOW_FROM, GLOW_HUE, GLOW_TERMS, DAY_STEPS, DAY_ROWS, RED_HOT, JUST_SEEN, glowPower, glowLight, glowColour, dayCurve, storedHeat, noonK, groundK, takenAt, glows, monthsAt, placePicture,
  declinationAt, type HeatSpec,
} from '../src/globe3d/heat.ts';
import { starColour, SUN_TEFF } from '../src/globe3d/light.ts';
import { compositeShader, airShader } from '../src/globe3d/shaders.ts';
import { cleanLooks, cleanSettings, planetLookOf, DEFAULT_SETTINGS, HEAT_GLOWS, PLANET_LOOK_KEYS, heatGlowName } from '../src/globe3d/settings.ts';
import { makeFrame, lookAt } from '../src/globe3d/scene.ts';
import { inventedWorld } from '../src/globe3d/worlds.ts';
import { adaptedColour, eyeGain, DARK_BELOW, DARK_LIT, DARK_STOPS, GLOW_READ, darkTarget, darkMost, darkMore, glowSeen } from '../src/globe3d/light.ts';
import { dayCycle, dayCycles } from '../src/planet/climate/diurnal.ts';
import { orbitAt, type Sunlight } from '../src/planet/climate/insolation.ts';
import { newDefinition, type PlanetDefinition, type PresetId } from '../src/planet/model/definition.ts';
import { derive } from '../src/planet/model/physics.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { BIOME_IDS, MOLTEN_FROM } from '../src/planet/life/biomes.ts';
import { dayMeans, heatFrom, heatSteps, mayGlow, HEAT_W, HEAT_H, BAKED_FROM, PAINT_FROM, PAINT_SPAN } from '../src/ui/globe-heat.ts';
import { specOf } from '../src/ui/globe-paint.ts';

const lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// ---------------------------------------------------------------- the light
/** Planck's law under the eye's sensitivity (CIE 1931's y, by Wyman, Sloan and Shirley's fit), summed over the visible. */
function eyeWeighed(T: number): number {
  let s = 0;
  for (let l = 360; l <= 830; l += 0.5) {
    const a = (l - 568.8) * (l < 568.8 ? 0.0213 : 0.0247), b = (l - 530.9) * (l < 530.9 ? 0.0613 : 0.0322);
    const y = 0.821 * Math.exp(-0.5 * a * a) + 0.286 * Math.exp(-0.5 * b * b);
    s += y / (l ** 5 * (Math.exp(1.438777e7 / (l * T)) - 1));
  }
  return s;
}
/**
 * A black body's colour in the picture's colours (linear sRGB) with the Sun's light white: Planck's law under the CIE
 * 1931 observer (the same fit of its three curves), each of red, green and blue against the Sun's.
 */
function trueColour(T: number): [number, number, number] {
  const lobe = (l: number, mu: number, s1: number, s2: number) => Math.exp(-0.5 * ((l - mu) / (l < mu ? s1 : s2)) ** 2);
  const of = (t: number) => {
    let X = 0, Y = 0, Z = 0;
    for (let l = 360; l <= 830; l += 1) {
      const B = 1 / (l ** 5 * (Math.exp(1.438777e7 / (l * t)) - 1));
      X += B * (1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2));
      Y += B * (0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1));
      Z += B * (1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8));
    }
    return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
  };
  const c = of(T), sun = of(SUN_TEFF);
  return [c[0] / sun[0], c[1] / sun[1], c[2] / sun[2]];
}

test('a black body\'s light is Planck\'s law as the eye weighs it, on the picture\'s scale: the Sun\'s face 14,718 (D1008)', () => {
  // The Sun's face: the Earth's sunlight (1) over the sky its disc covers; a body as hot is as bright.
  assert.ok(Math.abs(SUN_FACE - 14718) < 1);
  assert.ok(Math.abs(glowLight(SUN_TEFF) / SUN_FACE - 1) < 1e-9);
  assert.ok(Math.abs(GLOW_TERMS.reduce((s, [, w]) => s + w, 0) - 1) < 1e-12);
  // Against the integral, from where glowing begins to a hot star's face: within 3 %.
  const sun = eyeWeighed(SUN_TEFF);
  let worst = 0;
  for (const T of [850, 900, 1000, 1100, 1200, 1373, 1500, 1800, 2000, 2203, 2500, 3000, 4000, 5000, 7000, 9044, 12005, 20000]) {
    const truly = (SUN_FACE * eyeWeighed(T)) / sun, d = Math.abs(glowLight(T) / truly - 1);
    worst = Math.max(worst, d);
    assert.ok(d < 0.03, `${T} K: ${glowLight(T)} against ${truly}`);
  }
  assert.ok(worst > 0.001, 'a fit, not the integral itself');
  // (The first trial's one term at 555 nm: three times too dark at 1,000 K. Not kept.)
  assert.ok((1.38e6 * Math.exp(-25924 / 1000)) / ((SUN_FACE * eyeWeighed(1000)) / sun) < 0.4);
  // In figures: molten rock at 1,100 degrees a seventieth of the Earth's daylight on white paper; a lava world's
  // noon at 1,930 degrees 37 times it.
  assert.ok(Math.abs(glowLight(1373.15) / (1 / Math.PI) - 0.0434) < 0.004);
  assert.ok(Math.abs(glowLight(2203) / (1 / Math.PI) - 36.2) < 1.5);
});

test('nothing glows below about 550 degrees; then dull red, orange, yellow, white, blue-white (D1008)', () => {
  // Draper's point: nothing under 760 K, all of it from 830 K, rising all the way.
  for (const T of [0, 300, 500, 700, 760]) assert.equal(glowLight(T), 0);
  assert.ok(glowLight(800) > 0 && glowLight(800) < 1e-6);
  let before = 0;
  for (let T = 765; T <= 20000; T += 5) { const l = glowLight(T); assert.ok(l > before, `rises at ${T} K`); before = l; }
  // Its colour, as bright as white each: red far over green over blue when dull; white at the Sun's; blue over red hotter.
  for (const T of [600, 800, 1000, 1500, 2000, 3000, 4500, 5772, 8000, 12000]) assert.ok(Math.abs(lum(glowColour(T)) - 1) < 1e-9, `${T} K`);
  const dull = glowColour(850), orange = glowColour(1500), yellow = glowColour(3000), white = glowColour(SUN_TEFF), blue = glowColour(12000);
  assert.ok(dull[0] > 4 && dull[1] === 0 && dull[2] === 0, 'at 580 degrees: red alone');
  assert.ok(orange[0] > 3 * orange[1] && orange[1] > 5 * orange[2]);
  assert.ok(yellow[0] > yellow[1] && yellow[1] > 2 * yellow[2]);
  for (const v of white) assert.ok(Math.abs(v - 1) < 1e-9);
  assert.ok(blue[2] > blue[1] && blue[1] > blue[0]);
  // A black body's true colour in the picture's colours: its green and its blue against its red within 0.015 of
  // Planck's law under the CIE observer, from where glowing begins to a hot star's face.
  for (const T of [800, 850, 900, 1000, 1200, 1373, 1500, 1800, 2000, 2203, 2600, 3000, 4000, 5000, 5772, 7000, 9044, 12005]) {
    const truly = trueColour(T), ours = glowColour(T);
    for (const k of [1, 2]) assert.ok(Math.abs(ours[k] / ours[0] - Math.max(0, truly[k] / truly[0])) < 0.015, `${T} K, ${k === 1 ? 'green' : 'blue'}: ${ours[k] / ours[0]} against ${truly[k] / truly[0]}`);
  }
  // Molten rock at 1,100 degrees: orange-red, no blue in it; a lava world's noon at 1,930 degrees: a third as much
  // green as red. (The stars' rule of step 1, Planck's law at three wavelengths, has half as much: tan for orange.)
  const lava = glowColour(1373.15), noon = glowColour(2203), pale = starColour(2203);
  assert.ok(lava[2] === 0 && Math.abs(lava[1] / lava[0] - 0.13) < 0.02);
  assert.ok(Math.abs(noon[1] / noon[0] - 0.357) < 0.01 && noon[2] / noon[0] < 0.04 && pale[1] / pale[0] > 0.48 && pale[2] / pale[0] > 0.12);
  assert.ok(GLOW_HUE[0][1] < GLOW_HUE[1][1]);
});

test('the scene\'s program reckons the glow with the same numbers (D1008)', () => {
  const src = compositeShader('hot'), air = airShader('hot');
  for (const [k, w] of GLOW_TERMS) {
    assert.ok(src.includes(`exp(${k.toFixed(1)} / T)`), `the term at ${k}`);
    assert.ok(src.includes((w * (Math.exp(k / SUN_TEFF) - 1)).toFixed(5)));
  }
  assert.ok(src.includes(SUN_FACE.toFixed(2)) && src.includes(`smoothstep(${GLOW_FROM[0].toFixed(1)}, ${GLOW_FROM[1].toFixed(1)}, T)`));
  for (const [off, k] of GLOW_HUE) assert.ok(src.includes((1 + off).toFixed(4)) && src.includes(k.toFixed(1)) && src.includes(off.toFixed(4)));
  assert.ok(src.includes(`float u = ${(1 / SUN_TEFF).toExponential(8)} - 1.0 / T;`));
  // The table of stored heat is read at its rows' middles (19 rows from pole to pole).
  assert.ok(src.includes(((DAY_ROWS - 1) / DAY_ROWS).toFixed(6)) && src.includes((0.5 / DAY_ROWS).toFixed(6)));
  // The glow is added to the ground's light (so the air dims and colours it on its way, and it glows, glares and
  // is metered as all the scene's light), and the air is lit from below: in both passes that march the air.
  // (By the light the ground takes here and now, its slope's too: the same share as the star's light on it is drawn with.)
  assert.ok(src.includes('vec3 diffuse = albedo / PI * E * max(muN + (muT - muS), 0.0);'));
  assert.ok(src.includes('g_glow = glowOf(groundHeat(b, l, heat.r, vis * max(muN + (muT - muS), 0.0))) * u_heatGain;') && src.includes('col += g_glow;'));
  // The more of the rock is melt (its picture's paint: all of it at the Planet Studio's mark for molten rock), the
  // less it has of rough rock's matt reflection; before the map is laid over it, which stays lit.
  assert.equal(PAINT_FROM + PAINT_SPAN, MOLTEN_FROM);
  const takes = 'albedo = mix(albedo, u_heatRock.rgb * heat.b, smoothstep(0.0, 0.1, heat.g)) * (1.0 - smoothstep(0.1, 1.0, heat.g));';
  assert.ok(src.includes(takes) && src.indexOf(takes) < src.indexOf('vec2 wGrad = vec2(dFdx(wRaw), dFdy(wRaw));'));
  // The eye's meter is told less of glowing ground's light, by the glow's share of a dot's: the eye opens to the
  // glow as to a day (the frame's `seen`: light.ts glowSeen), not as to the dark (GLOW_READ: D1023).
  assert.ok(src.includes(`lit *= ${GLOW_READ.toFixed(4)} / mix(${GLOW_READ.toFixed(4)}, max(u_heatSeen, ${GLOW_READ.toFixed(4)}), glowShare);`));
  for (const other of ['earth', 'planet', 'invented', 'all'] as const) assert.ok(!compositeShader(other).includes('glowShare'));
  for (const s of [src, air]) assert.ok(s.includes('vec3 lit = (sR + sM) * under * (2.0 + 3.0 * above) / (4.0 + 3.0 * depthAll);'));
  // Molten ground is level: it takes the light, and glows, without the land's slopes.
  assert.ok(src.includes('muN = mix(muN, muS, smoothstep(0.9, 1.0, heat.g));') && src.indexOf('muN = mix(muN, muS') < src.indexOf('vec3 diffuse = albedo / PI'));
  // A world without air is bare grey rock all over: its picture is taken to that rock's hue, as bright as it was, and
  // only there (u_heatRock's alpha); then ground painted with glow reflects as dark rock. Before the map is laid over it.
  const grey = 'albedo = mix(albedo, u_heatRock.rgb * (dot(albedo, heatLum) / max(dot(u_heatRock.rgb, heatLum), 1e-6)), u_heatRock.a);';
  assert.ok(src.includes(grey) && src.indexOf(grey) < src.indexOf('albedo = mix(albedo, u_heatRock.rgb * heat.b,'));
  assert.ok(src.indexOf('albedo = mix(albedo, u_heatRock.rgb * heat.b, smoothstep(0.0, 0.1, heat.g)) * (1.0 - smoothstep(0.1, 1.0, heat.g));') > 0);
  assert.ok(src.indexOf('u_heatRock.rgb * heat.b') < src.indexOf('The map laid over the ground'));
});

// ---------------------------------------------------------------- the ground's own day
test('the ground\'s day is the Planet Studio\'s own, hour by hour (D1008)', () => {
  // (Light with the star overhead, W/m² after the albedo; latitude; the star's declination; the day; the inertia; the hold.)
  const cases: Array<[number, number, number, number, number, number]> = [
    [1512407 * 0.88, 0, 0, 50.4 * 3600, 60, 1], [1512407 * 0.88, 1.0, 0.3, 50.4 * 3600, 60, 1], [1361 * 0.88, 0.5, -0.4, 86400, 60, 1],
    [600 * 0.75, 0.2, 0.1, 88775, 250, 1.1], [9126 * 0.88, -0.3, 0.05, 4222.6 * 3600, 60, 1],
  ];
  for (const [overhead, lat, dec, day, inertia, hold] of cases) {
    const theirs = dayCycle(overhead, lat, dec, day, inertia, hold), ours = dayCurve(overhead, lat, dec, day, inertia, hold)!;
    // (To a third of a degree: this one solves each step to its end, the Studio's stops after six rounds.)
    for (const k of ['mean', 'max', 'min', 'even'] as const) assert.ok(Math.abs(theirs[k] - ours[k]) < 0.35, `${k}: ${theirs[k]} and ${ours[k]}`);
    // The hours written down are a day left alone after those: within a few degrees of them, and without a step at midnight.
    assert.ok(Math.abs(Math.max(...ours.T) - ours.max) < 0.004 * ours.max && Math.abs(Math.min(...ours.T) - ours.min) < 0.03 * ours.min, `${Math.max(...ours.T)} ${ours.max}; ${Math.min(...ours.T)} ${ours.min}`);
    if (ours.q[DAY_STEPS - 1] === 0 && ours.q[0] === 0) assert.ok(ours.T[0] < ours.T[DAY_STEPS - 1] && ours.T[DAY_STEPS - 1] - ours.T[0] < 1.6 * (ours.T[DAY_STEPS - 2] - ours.T[DAY_STEPS - 1]) + 0.5, `midnight: ${ours.T[DAY_STEPS - 2]}, ${ours.T[DAY_STEPS - 1]}, ${ours.T[0]}, ${ours.T[1]}`);
    assert.equal(ours.T.length, DAY_STEPS);
    // The hours: coldest before sunrise, hottest a little after noon; never above what the star overhead can make.
    const top = noonK({ overheadW: overhead, hold });
    let hottest = 0, coldest = 0;
    for (let k = 0; k < DAY_STEPS; k++) { if (ours.T[k] > ours.T[hottest]) hottest = k; if (ours.T[k] < ours.T[coldest]) coldest = k; assert.ok(ours.T[k] <= top + 0.5); }
    assert.ok(hottest >= DAY_STEPS / 2 - 1 && hottest < DAY_STEPS * 0.75, `hottest at step ${hottest}`);
    assert.ok(ours.q[coldest] === 0 || coldest < DAY_STEPS / 2, `coldest at step ${coldest}`);
  }
  // Where the star does not rise all day: no day.
  assert.equal(dayCurve(1200, 1.5, -0.4, 86400, 60), null);
  assert.deepEqual(dayCycle(1200, 1.5, -0.4, 86400, 60), { mean: 0, max: 0, min: 0, even: 0 });
});

test('no ground is hotter than its star can make it, whatever the Planet Studio\'s figure (D1000, D1008)', () => {
  // A planet 0.02 AU from a star of 3 Suns: 315,000 times the Earth's light. The Studio's day reaches 27,000 K at the
  // first lit step (its solver stops early), over twice its star's face; the same model solved to its end stays in
  // balance with the light.
  const overhead = 4.29383e8 * 0.88, day = 35.6 * 3600;
  const theirs = dayCycle(overhead, 0, 0, day, 60), ours = dayCurve(overhead, 0, 0, day, 60)!, top = noonK({ overheadW: overhead, hold: 1 });
  assert.ok(theirs.max > 20000 && theirs.max > 2 * 12005);
  assert.ok(Math.abs(top - 9035) < 10);
  assert.ok(ours.max <= top + 0.5 && ours.max > 0.99 * top);
  // The scene's rule: in balance with the light taken in, with what was stored, and under the star's face always.
  assert.ok(Math.abs(groundK(0, 1, top, 1, 0, 12005) - top) < 1e-6);
  assert.equal(groundK(0, 1, 30000, 1, 0, 12005), 12005);
  assert.equal(groundK(15000, 0, top, 1, 0, 12005), 12005);
  assert.ok(Math.abs(groundK(0, 1, 2000, 0.5, 1000, 9000) - (0.5 * 2000 ** 4 + 1000 ** 4) ** 0.25) < 1e-6);
  // Under thick air the evened figure alone; between, by the share.
  assert.equal(groundK(1800, 0, 4000, 1, 500, 9000), 1800);
  assert.ok(Math.abs(groundK(1000, 0.25, 2000, 1, 0, 9000) - (750 + 0.25 * 2000)) < 1e-9);
  // In the dark with nothing stored: cold. (A locked world's far side.)
  assert.equal(groundK(0, 1, 2200, 0, 0, 5772), 0);
});

test('the heat stored by day shows at dusk and in the night, by latitude and hour (D1008)', () => {
  const g = { overheadW: 1512407 * 0.88, daySeconds: 50.4 * 3600, inertia: 60, hold: 1 };
  const t = storedHeat(g, 0);
  assert.equal(t.length, DAY_STEPS * DAY_ROWS);
  const row = (lat: number) => Math.round((90 - lat) / 10), at = (lat: number, k: number) => t[row(lat) * DAY_STEPS + k];
  const equator = dayCurve(g.overheadW, 0, 0, g.daySeconds, g.inertia)!;
  for (let k = 0; k < DAY_STEPS; k++) {
    // At night: the ground's own temperature. By day: only what it has over its balance with the light (the afternoon).
    if (equator.q[k] === 0) assert.ok(Math.abs(at(0, k) - equator.T[k]) < 0.01);
    else assert.ok(Math.abs((g.overheadW * (equator.q[k] / g.overheadW) / SIGMA + at(0, k) ** 4) ** 0.25 - Math.max(equator.T[k], (equator.q[k] / SIGMA) ** 0.25)) < 0.5);
  }
  // Nothing stored at noon; some after; most just after sunset, falling through the night.
  assert.equal(at(0, DAY_STEPS / 2 - 1), 0);
  const sunset = DAY_STEPS * 0.75;
  assert.ok(at(0, sunset) > 700 && at(0, sunset) < 900, `just after sunset ${at(0, sunset)}`);
  for (let k = sunset + 1; k < DAY_STEPS; k++) assert.ok(at(0, k) < at(0, k - 1));
  assert.ok(at(0, 0) < at(0, DAY_STEPS - 1) && at(0, DAY_STEPS / 4 - 1) > 450, `cooling on past midnight, never to nothing: ${at(0, DAY_STEPS - 1)}, ${at(0, 0)}, ${at(0, DAY_STEPS / 4 - 1)}`);
  // The same both sides of the equator at the equinox; with the star north, the south pole's night has nothing.
  for (let k = 0; k < DAY_STEPS; k += 7) assert.ok(Math.abs(at(40, k) - at(-40, k)) < 0.01);
  const north = storedHeat(g, 0.3);
  for (let k = 0; k < DAY_STEPS; k++) assert.equal(north[(DAY_ROWS - 1) * DAY_STEPS + k], 0);
  // What the Planet Studio tells of this planet (a lava world that turns: "days reach 1,921 degrees, nights fall to 233").
  assert.ok(Math.abs(equator.max - 273.15 - 1924) < 8 && Math.abs(equator.min - 273.15 - 233) < 8);
});

// ---------------------------------------------------------------- the pictures by place
const spec = (over: Partial<HeatSpec> = {}): HeatSpec => {
  const W = 4, H = 2, months = Array.from({ length: 12 }, (_, m) => Float32Array.from({ length: W * H }, (_, i) => 1000 + 100 * m + i));
  return {
    W, H, months, lambda: Array.from({ length: 12 }, (_, m) => orbitAt((m + 0.5) / 12, 0, 0).lambda), thin: 0, locked: false, tilt: 0.4, starK: 5772,
    overheadW: 1e5, daySeconds: 86400, inertia: 60, hold: 1, paint: Float32Array.from({ length: W * H }, (_, i) => i / 8), shade: new Float32Array(W * H).fill(0.9),
    rock: [0.02, 0.01, 0.004], bare: 0, mostK: 2100, leastK: 0, ...over,
  };
};

test('the picture by place is the Planet Studio\'s months, blended by where the planet is on its orbit (D1008)', () => {
  const h = spec();
  // The months lie in order round the orbit, a twelfth of the year apart, the first in the southern summer.
  for (let m = 0; m < 12; m++) {
    const d = (((h.lambda[(m + 1) % 12] - h.lambda[m]) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    assert.ok(Math.abs(d - Math.PI / 6) < 1e-9);
  }
  assert.ok(declinationAt(h, h.lambda[0]) < -0.3 && declinationAt(h, h.lambda[6]) > 0.3);
  assert.ok(Math.abs(declinationAt(h, Math.PI / 2) - 0.4) < 1e-12 && Math.abs(declinationAt(h, 0)) < 1e-12);
  // At a month's own place: that month; half way: half and half; all the way round, the last to the first.
  for (let m = 0; m < 12; m++) {
    const at = monthsAt(h.lambda, h.lambda[m] + 1e-9);
    assert.equal(at.a, m); assert.ok(at.t < 1e-6);
    const mid = monthsAt(h.lambda, h.lambda[m] + Math.PI / 12);
    assert.equal(mid.a, m); assert.equal(mid.b, (m + 1) % 12); assert.ok(Math.abs(mid.t - 0.5) < 1e-9);
  }
  for (const at of [-7, -0.1, 0, 3, 6.2, 6.3, 40]) { const m = monthsAt(h.lambda, at); assert.ok(m.t >= 0 && m.t <= 1 && m.b === (m.a + 1) % 12); }
  const p = placePicture(h, h.lambda[3] + Math.PI / 24);
  assert.equal(p.length, h.W * h.H * 4);
  for (let i = 0; i < h.W * h.H; i++) {
    assert.ok(Math.abs(p[4 * i] - (1300 + i + 25)) < 1e-3);
    assert.ok(Math.abs(p[4 * i + 1] - i / 8) < 1e-6 && Math.abs(p[4 * i + 2] - 0.9) < 1e-6 && p[4 * i + 3] === 1);
  }
  // The share the air evens out alone (the rest is the ground's own day, reckoned where it is drawn); never over the star's face.
  const thin = placePicture(spec({ thin: 0.75 }), h.lambda[0]);
  assert.ok(Math.abs(thin[0] - 250) < 1e-3);
  assert.equal(placePicture(spec({ starK: 1100 }), h.lambda[5])[0], 1100);
  assert.equal(placePicture(spec({ thin: 1 }), 1)[0], 0);
  // Whether anything of a planet glows at all.
  assert.ok(glows(h) && !glows(spec({ mostK: 700 })) && !glows(null));
});

// ---------------------------------------------------------------- the frame and the setting
test('the glow goes through the camera as the star\'s light does; the setting makes it stronger, or none (D1008)', () => {
  const own = (S: number, teffK: number) => inventedWorld({ name: 'Hot', R: 6000, tiltDeg: 0, dayHours: 30, yearDays: 20, au: 0.1, locked: false, pressureBar: 0, gravityEarth: 1, scaleHeightKm: 8, star: { lightSun: S * 0.01, teffK, S, seed: 3 } });
  const cam = lookAt([0, -30000, 0], [0, 0, 0], [0, 0, 1], 40), date = new Date('2026-06-21T12:00:00Z'), picture = {} as WebGLTexture;
  const heat = { noonK: 2200, thin: 1, starK: 5772, turns: true, rock: [0.02, 0.01, 0.004] as [number, number, number], bare: 1, mostK: 2200, leastK: 0, strength: 1 };
  const frame = (S: number, teffK: number, camera: 'eye' | 'true' | 'visible' | null, strength = 1, stops = 0) => makeFrame({
    W: 640, H: 360, cam, date, world: own(S, teffK), textures: { u_heat: picture, u_heatDay: picture }, heat: { ...heat, strength },
    ...(camera ? { light: { camera, S, stops, glare: 1, trueSky: false, stars: 1, lights: 1 } } : {}),
  });
  // True brightness: the camera's gain, as on the star's light; a star as the Sun: no colour of its own.
  const t = frame(1111, 5772, 'true', 1, -8).heat!;
  for (const v of t.gain) assert.ok(Math.abs(v - 2 ** -8) < 1e-12);
  assert.deepEqual([t.noonK, t.thin, t.starK, t.turns, t.rock, t.bare], [2200, 1, 5772, true, heat.rock, 1]);
  // As the eye: the eye's gain for the world's day; stronger by the setting.
  const e = frame(1111, 5772, 'eye').heat!, e8 = frame(1111, 5772, 'eye', 8).heat!;
  assert.ok(Math.abs(e.gain[1] - eyeGain(1111)) < 1e-12 && Math.abs(e8.gain[1] / e.gain[1] - 8) < 1e-9);
  // ...and under a red star the eye sees the glow as it sees its star's light: half way to white.
  const red = frame(50, 3200, 'eye').heat!, tint = starColour(3200), seen = adaptedColour(tint), fair = frame(50, 3200, 'true').heat!;
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(red.gain[k] / eyeGain(50) - seen[k] / tint[k]) < 1e-9);
  assert.ok(red.gain[2] > red.gain[1] && red.gain[1] > red.gain[0] && fair.gain[0] === fair.gain[2]);
  // Everything visible (every world's day drawn alike, whatever its light): the planet's hottest ground as white
  // ground is drawn (1/pi), ground just red hot at a ninetieth of it (a dark red: seen), the rest between by the same
  // power of its light. The other cameras leave it as it is.
  for (const f of [frame(1111, 5772, 'visible'), frame(1111, 5772, null), frame(3, 5772, null)]) for (const v of f.heat!.gain) {
    const at = (T: number) => v * glowLight(T) ** f.heat!.power * Math.PI;
    assert.ok(Math.abs(at(2200) - 1) < 1e-12 && Math.abs(at(RED_HOT) - JUST_SEEN) < 1e-9 && f.heat!.power < 0.4, `${f.heat!.power}`);
    assert.ok(at(1200) > at(1000) && at(1600) > 2 * at(1200) && at(1600) < 0.5, 'in its order');
  }
  assert.ok(t.power === 1 && e.power === 1);
  // A planet's own range: beside a giant star it is far wider; hot ground under thick air lies within what is seen, and
  // keeps its true proportions (its cooler ground a clear shade darker); so does ground that hardly glows.
  assert.ok(glowPower(9035, 0) < 0.2 && glowPower(9035, 0) > 0.15 && glowPower(2100, 1700) === 1 && glowPower(880, 0) === 1 && glowPower(700, 0) === 1);
  // The eye before glowing ground. Its meter is told of the glow as of a day's light (`seen`: what white ground
  // under the world's star is drawn at), so the dark's own rule takes glowing ground as it takes white ground under a
  // star that gives the same light: dull red ground dim, white-hot ground dazzling, whatever the star.
  assert.ok(Math.abs(e.seen - (eyeGain(1111) * 1111) / Math.PI) < 1e-12 && Math.abs(glowSeen(1) - 1 / Math.PI) < 1e-12);
  for (const S of [1, 1111, 315452]) for (const T of [1000, 1350, 2200, 5000]) {
    const L = glowLight(T), told = (L * eyeGain(S) * GLOW_READ) / glowSeen(S), stops = darkTarget(told, 0, 99);
    const shown = L * eyeGain(S) * 2 ** stops, asDay = L * eyeGain(Math.PI * L);
    // (D1023) The eye's new way in half light: before ground that glows as bright as its star's day it opens by a
    // stop and a third; before dim glow (a tenth of that and less) as it did, to a hundredth.
    if (stops > DARK_LIT.share * DARK_LIT.stops) assert.ok(Math.abs(shown / asDay - 1) < 0.01, `${S} ${T}: ${shown} ${asDay}`);
    else if (stops > 0) assert.ok(shown >= asDay * (1 - 1e-9) && shown <= 2.53 * asDay, `${S} ${T}: ${shown} ${asDay}`);
    else assert.ok(shown >= asDay * (1 - 1e-9), 'brighter than its star\'s day: the eye stays at the day\'s setting');
  }
  assert.ok(Math.abs(DARK_LIT.share * DARK_LIT.stops - 0.9 * (DARK_LIT.stops - Math.log2(DARK_BELOW / GLOW_READ))) < 0.01, 'the two ways meet');
  assert.ok(glowLight(1000) * eyeGain(Math.PI * glowLight(1000)) < 0.13 && glowLight(5000) * eyeGain(Math.PI * glowLight(5000)) > 0.8);
  // ...and it may open further before a glowing world, by as much as its day's setting lies under the Earth's: from
  // the night of a planet beside a giant star as far as from the Earth's night.
  assert.equal(darkMore(1, 0), 0); assert.equal(darkMore(0.01, 0), 0);
  assert.ok(Math.abs(darkMore(315452, 0) - 0.9 * Math.log2(315452)) < 1e-9 && darkMore(315452, 1) === 0);
  assert.ok(Math.abs(eyeGain(315452) * 2 ** (darkMost(false, 0) + darkMore(315452, 0)) - 2 ** DARK_STOPS.look) < 1e-6);
  // None: the frame says nothing of heat, and is the invented planet's as before the glow.
  const off = frame(1111, 5772, 'eye', 0), plain = makeFrame({ W: 640, H: 360, cam, date, world: own(1111, 5772), textures: {}, light: { camera: 'eye', S: 1111, stops: 0, glare: 1, trueSky: false, stars: 1, lights: 1 } });
  assert.deepEqual(off, plain);
  assert.ok(!('heat' in off) && off.scene === 'invented' && !off.textures.u_heat);
  // Without the table of stored heat on the card the ground's day is its light alone.
  assert.equal(makeFrame({ W: 640, H: 360, cam, date, world: own(1111, 5772), textures: { u_heat: picture }, heat }).heat!.turns, false);
});

test('the setting: true by default, stronger by doublings, off; a look kept before shows as it did (D1008)', () => {
  assert.equal(DEFAULT_SETTINGS.heatGlow, 1);
  assert.deepEqual(HEAT_GLOWS, [0, 1, 2, 4, 8, 16, 32, 64]);
  assert.deepEqual(HEAT_GLOWS.map(heatGlowName), ['Off', 'True', '× 2', '× 4', '× 8', '× 16', '× 32', '× 64']);
  assert.ok((PLANET_LOOK_KEYS as readonly string[]).includes('heatGlow'));
  assert.equal(cleanSettings({}, 0).heatGlow, 1);
  assert.equal(cleanSettings({ heatGlow: 8 }, 0).heatGlow, 8);
  assert.equal(cleanSettings({ heatGlow: 1e9 }, 0).heatGlow, 64);
  assert.equal(cleanSettings({ heatGlow: -3 }, 0).heatGlow, 0);
  assert.equal(cleanSettings({ heatGlow: 'much' }, 0).heatGlow, 1);
  // A look kept before the glow: no glow, the ground as its map paints it; one kept since keeps its own.
  const before = planetLookOf(DEFAULT_SETTINGS) as Record<string, unknown>;
  delete before.heatGlow;
  const looks = cleanLooks([{ name: 'Old', look: before }, { name: 'New', look: { ...before, heatGlow: 4 } }, { name: 'True', look: planetLookOf(DEFAULT_SETTINGS) }]);
  assert.deepEqual(looks.map((l) => l.look.heatGlow), [0, 4, 1]);
});

// ---------------------------------------------------------------- what the app tells of a planet's heat
const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const;
const mesh = meshAt(4);
async function heatOf(p: Pipeline, preset: PresetId, change: (d: PlanetDefinition) => void = () => {}) {
  const def = newDefinition(preset, 7);
  change(def);
  const sea = (await p.product('sea', def, P)).data, climate = (await p.product('climate', def, P)).data, biomes = (await p.product('biomes', def, P)).data;
  return { def, sea, climate, biomes, heat: heatFrom(def, 4, sea, climate, biomes) };
}
/** The share of a picture by place (rows from the north) where `f` holds, by the sphere's area. */
function share(W: number, H: number, f: (i: number, lon: number, lat: number) => boolean): number {
  let s = 0, all = 0;
  for (let y = 0; y < H; y++) {
    const lat = Math.PI / 2 - ((y + 0.5) / H) * Math.PI, w = Math.cos(lat);
    for (let x = 0; x < W; x++) { all += w; if (f(y * W + x, ((x + 0.5) / W) * 2 * Math.PI - Math.PI, lat)) s += w; }
  }
  return s / all;
}

test('a planet that cannot glow asks nothing of its model (D1008)', () => {
  assert.equal(mayGlow(newDefinition('earthlike', 7)), false);
  for (const cold of ['desert', 'frozen', 'airless', 'ocean', 'tidally-locked'] as PresetId[]) assert.equal(mayGlow(newDefinition(cold, 7)), false, cold);
  const mercury = newDefinition('airless', 7); mercury.orbit.semiMajorAu = 0.39;
  assert.equal(mayGlow(mercury), false, 'Mercury\'s kind: 430 degrees at noon');
  assert.equal(mayGlow(newDefinition('scorched', 7)), false, 'its seas boiled away: 196 degrees at most by its climate, not 2,039 (D1017)');
  assert.equal(mayGlow(newDefinition('lava', 7)), true);
  // (A quick rule from the planet's settings alone, to the safe side: a hothouse at 450 degrees is asked, and its
  // model then says that nothing glows: the test of the thick air below.)
  assert.equal(mayGlow(newDefinition('hothouse', 7)), true);
});

test('a hot world\'s heat is reckoned in small steps, its table of days the Studio\'s own number for number (D1174)', async () => {
  for (const [S, tilt, ecc, albedo, hours, inertia, hold] of [[14_000, 0.41, 0.05, 0.12, 30, 70, 1], [1361, 0, 0, 0.1, 700, 300, 1.2], [90_000, 1.2, 0.3, 0.3, 9, 2000, 1.9]]) {
    const sun: Sunlight = { S, companion: 0, tilt, eccentricity: ecc, perihelionDeg: 102, locked: false }, steps = dayMeans(sun, albedo, hours * 3600, inertia, hold);
    let n = 0, s = steps.next();
    while (!s.done) { n++; s = steps.next(); }
    const whole = dayCycles(sun, albedo, hours * 3600, inertia, hold);
    assert.deepEqual(s.value, { lats: whole.lats, mean: whole.mean });
    assert.equal(n, 12 * 19, 'one latitude of one month at a time');
  }
  const { def, sea, climate, biomes, heat } = await heatOf(new Pipeline(new LocalExecutor()), 'lava', (d) => { d.body.tidallyLocked = false; d.body.tiltDeg = 20; });
  assert.ok(heat && !heat.locked && heat.thin > 0, 'a hot world that turns: the table is asked for');
  const steps = heatSteps(def, 4, sea, climate, biomes);
  let s = steps.next(), longest = 0;
  for (let t = performance.now(); !s.done; t = performance.now()) { s = steps.next(); longest = Math.max(longest, performance.now() - t); }
  assert.deepEqual(s.value, heat);
  assert.ok(longest < 40, `the longest step ${longest.toFixed(1)} ms`);
});

test('a tidally locked lava world: molten where the Planet Studio says molten, its far side cold (D1008)', async () => {
  const { def, biomes, heat } = await heatOf(new Pipeline(new LocalExecutor()), 'lava');
  assert.ok(heat && glows(heat));
  const h = heat!;
  assert.equal(h.W, HEAT_W); assert.equal(h.H, HEAT_H);
  assert.ok(h.locked && h.thin === 1 && h.daySeconds === 0);
  assert.equal(h.starK, derive(def).stars[0].teffK);
  // The ground in balance under its star: the Studio's hottest month within a degree or two.
  const noon = noonK(h);
  assert.ok(Math.abs(noon - 273.15 - 1928) < 3 && Math.abs(h.mostK - noon) < 1e-6, `noon ${noon - 273.15}`);
  // The Studio's "molten rock 42 %": the cover's share of molten rock; the globe's ground is as hot as melting over
  // the same share (its balance with the star's light at each place: the star over longitude 0 on the equator).
  const lava = BIOME_IDS.indexOf('lava'), cells = biomes.biome as Uint8Array;
  let molten = 0;
  for (let c = 0; c < mesh.n; c++) if (cells[c] === lava) molten += mesh.area[c] / (4 * Math.PI);
  const hot = share(h.W, h.H, (_, lon, lat) => groundK(0, h.thin, noon, Math.max(0, Math.cos(lat) * Math.cos(lon)), 0, h.starK) >= MOLTEN_FROM + 273.15);
  assert.ok(Math.abs(molten - 0.42) < 0.02 && Math.abs(hot - molten) < 0.02, `molten ${molten}, as hot as melting ${hot}`);
  // The same ground is painted as glowing rock in its picture, and reflects as dark rock on the globe instead.
  const painted = share(h.W, h.H, (i) => h.paint[i] > 0.99);
  assert.ok(Math.abs(painted - molten) < 0.03, `painted ${painted}`);
  // (Dark, and of the airless rock's own grey, as all its ground: through the globe's land colours, the Earth's soils,
  // it came out olive.)
  assert.equal(h.bare, 1);
  assert.ok(lum(h.rock) > 0.004 && lum(h.rock) < 0.03 && h.rock[0] >= h.rock[1] && h.rock[1] >= h.rock[2] && h.rock[0] < 1.1 * h.rock[2], `rock ${h.rock}`);
  for (let i = 0; i < h.shade.length; i++) assert.ok(h.shade[i] > 0.5 && h.shade[i] < 1.2);
  // Its far side: no light, nothing stored: cold and dark.
  assert.equal(groundK(0, h.thin, noon, 0, 0, h.starK), 0);
  // The edge of its day. Its star is 18 degrees wide in its sky: the ground under its setting half is lit, and baked
  // (700 degrees where the star's middle stands on the horizon). The Studio's picture has cold grey rock from 90
  // degrees on (its star a point); lit by the star's rim it was a pale band beside the glowing rock. Such ground
  // reflects as baked rock too, by the temperature the globe gives it; where the star's rim hardly reaches, as before.
  const rho = Math.asin(695700 / (def.orbit.semiMajorAu * 149597870.7));
  assert.ok(Math.abs((rho * 180) / Math.PI - 8.92) < 0.05);
  const edge = noon * takenAt(0, rho) ** 0.25 - 273.15;
  assert.ok(edge > PAINT_FROM && edge < 760, `${edge} degrees at the day's edge`);
  const at = (lonDeg: number) => h.paint[(HEAT_H / 2) * HEAT_W + Math.round(((lonDeg + 180) / 360) * HEAT_W - 0.5)];
  for (const lon of [88, 90, -90]) assert.ok(at(lon) >= 0.1, `dark rock at ${lon}: ${at(lon)}`);
  // (Past the edge darker by degrees, as the Studio's rock is the more it is baked: at 630 degrees all but wholly,
  // at 180 degrees by a third of the way in the paint's tenth.)
  for (const lon of [91, -91]) assert.ok(at(lon) > 0.09 && at(lon) < 0.11, `at ${lon}: ${at(lon)}`);
  for (const lon of [96, -96]) assert.ok(at(lon) > 0.02 && at(lon) < 0.06, `at ${lon}: ${at(lon)}`);
  for (const lon of [99.5, 120, 179, -100]) assert.equal(at(lon), 0, `as its picture at ${lon}`);
  assert.ok(BAKED_FROM === 100 && PAINT_FROM === 650);
});

test('the light of a star large in the sky, as the scene\'s program takes it (D1001, D1008)', () => {
  const rho = (8.92 * Math.PI) / 180;
  // Overhead all of it; with its middle on the horizon half its disc, from the middle of that half; none once it has set.
  assert.ok(Math.abs(takenAt(Math.PI / 2, rho) - 1) < 1e-12);
  assert.ok(Math.abs(takenAt(0, rho) - 0.5 * Math.sin(rho / 2)) < 1e-12);
  assert.equal(takenAt(-rho, rho), 0); assert.equal(takenAt(-1, rho), 0);
  let before = -1;
  for (let e = -0.2; e <= Math.PI / 2; e += 0.01) { const t = takenAt(e, rho); assert.ok(t >= before && t <= 1); before = t; }
  // High in the sky: the sine of its height, as for a small star (the Sun: a quarter of a degree).
  for (const e of [0.4, 0.9, 1.3]) { assert.ok(Math.abs(takenAt(e, rho) - Math.sin(e)) < 1e-12); assert.ok(Math.abs(takenAt(e, 0.0047) - Math.sin(e)) < 1e-12); }
  assert.ok(Math.abs(takenAt(0, 0.0047) - 0) < 1e-12 && takenAt(0.5, 0) === Math.sin(0.5) && takenAt(-0.1, 0) === 0);
  // The program's own words for the same.
  const src = compositeShader('hot');
  assert.ok(src.includes('return smoothstep(-u_sunAng, u_sunAng, elev);') && src.includes('if (u_sunAng < 0.05) return mu;') && src.includes('return hi > lo ? sin(0.5 * (lo + hi)) : mu;'));
});

test('a lava world that turns: its days and nights as the Planet Studio tells them; a giant star\'s planet bounded (D1008)', async () => {
  const p = new Pipeline(new LocalExecutor());
  const turning = (await heatOf(p, 'lava', (d) => { d.body.tidallyLocked = false; })).heat!;
  assert.ok(!turning.locked && turning.thin === 1 && Math.abs(turning.daySeconds / 3600 - 50.4) < 0.5);
  const day = dayCurve(turning.overheadW, 0, 0, turning.daySeconds, turning.inertia, turning.hold)!;
  // ("At the equator its days reach 1,921 degrees and its nights fall to 233.")
  assert.ok(Math.abs(day.max - 273.15 - 1921) < 10 && Math.abs(day.min - 273.15 - 233) < 10, `${day.max - 273.15}, ${day.min - 273.15}`);
  // Its poles, where its star goes round half under the horizon, are baked by its light on the globe (the Studio's
  // picture, its star a point, has cold rock there, or the edge of its glowing paint): dark rock as by a day's edge.
  const pole = (j: number) => { let least = Infinity; for (let k = 0; k < HEAT_W; k++) least = Math.min(least, turning.paint[j * HEAT_W + k]); return least; };
  assert.ok(pole(0) >= 0.1 && pole(HEAT_H - 1) >= 0.1, `the poles' rows: ${pole(0)}, ${pole(HEAT_H - 1)}`);
  assert.ok(pole(HEAT_H / 2) > 0.99, 'molten at the equator, by the Studio\'s own word');
  // So its night side is dark but for the hour after sunset: by midnight the ground is under 550 degrees.
  const stored = storedHeat(turning, 0), equator = (DAY_ROWS - 1) / 2 * DAY_STEPS;
  assert.ok(stored[equator + DAY_STEPS * 0.75] > GLOW_FROM[0] && stored[equator] < GLOW_FROM[0]);
  // Beside a giant star (3 Suns of mass, 0.02 AU: 315,000 times the Earth's light; its air cannot stay).
  const { def, sea, climate, heat } = await heatOf(p, 'earthlike', (d) => { d.star.stars[0].massSun = 3; d.orbit.semiMajorAu = 0.02; });
  const giant = heat!, starK = derive(def).stars[0].teffK;
  assert.equal(sea.pressureBar, 0);
  assert.ok(giant.thin === 1 && giant.starK === starK);
  // The Studio's days there are hotter than the star's own face; the globe's ground is in balance with its light.
  const high = climate.dayHigh as Float32Array;
  let most = -Infinity;
  for (let c = 0; c < mesh.n; c++) most = Math.max(most, high[c]);
  assert.ok(most + 273.15 > starK + 3000, `the Studio's hottest day ${most}`);
  assert.ok(giant.mostK < starK && Math.abs(giant.mostK - noonK(giant)) < 1e-6 && Math.abs(giant.mostK - 9035) < 15, `${giant.mostK}`);
  const curve = dayCurve(giant.overheadW, 0, 0, giant.daySeconds, giant.inertia, giant.hold)!;
  assert.ok(curve.max <= giant.mostK + 0.5);
  // ...and the globe draws no sky over it: its air as it is.
  const space = { kind: 'sphere' as const, name: 'Giant', radius_m: def.body.radiusKm * 1000, settings: JSON.stringify({ sim: { definition: def } }) };
  assert.equal(def.atmosphere.pressureBar, 1.013);
  assert.equal(specOf(space).pressureBar, 0);
  // (A planet that holds its air is told with it, as before.)
  const earthlike = newDefinition('earthlike', 7);
  assert.equal(specOf({ ...space, settings: JSON.stringify({ sim: { definition: earthlike } }) }).pressureBar, earthlike.atmosphere.pressureBar);
});

test('a hot world under thick air: evened by its air, day and night alike (D1008)', async () => {
  const { def, sea, climate, heat } = await heatOf(new Pipeline(new LocalExecutor()), 'hothouse', (d) => { d.orbit.semiMajorAu = 0.0946; d.body.radiusKm = 16000; });
  const h = heat!;
  assert.ok((sea.pressureBar as number) > 50 && h.thin === 0 && !h.locked);
  // By place and month: the Studio's own figures (K), nothing of the ground's own day.
  const monthly = climate.monthly as Float32Array;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 12 * mesh.n; i++) { lo = Math.min(lo, monthly[i]); hi = Math.max(hi, monthly[i]); }
  for (const m of h.months) for (let i = 0; i < m.length; i += 97) assert.ok(m[i] >= lo + 273.15 - 0.5 && m[i] <= hi + 273.15 + 0.5);
  assert.ok(lo > 1500 && Math.abs(h.mostK - (hi + 273.15)) < 0.5, `${lo} to ${hi} degrees`);
  const picture = placePicture(h, 2);
  for (let i = 0; i < h.W * h.H; i += 53) assert.ok(Math.abs(groundK(picture[4 * i], h.thin, noonK(h), 1, 0, h.starK) - picture[4 * i]) < 1e-9);
  assert.ok(mayGlow(def));
  // The hothouse as it comes (Venus's kind, 405 to 480 degrees by its model): hot, and under the glow's start: no heat told.
  const plain = await heatOf(new Pipeline(new LocalExecutor()), 'hothouse');
  let top = -Infinity;
  for (const v of plain.climate.monthly as Float32Array) top = Math.max(top, v);
  assert.ok(top > 400 && top + 273.15 < GLOW_FROM[0], `${top} degrees`);
  assert.equal(plain.heat, null);
});
