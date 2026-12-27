// (D1001) The globe's light in true amounts: the star's size and colour from its light and temperature, the three
// cameras' rules, and that "Everything visible" (and a frame asked for no camera) is the picture as before, number for
// number: checked against a copy of the frame as it was made before this step, kept here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as A from '../src/globe3d/astro.ts';
import type { Vec3 } from '../src/globe3d/astro.ts';
import type { Atmosphere, Frame, Slot } from '../src/globe3d/renderer.ts';
import { makeFrame, starShare, lookAt, earthAxes, moonAxes, project, cover, angle, eclipsesPossible, EARTH_AIR, DEFAULT_LOOK, air, type FrameOptions, type LightOptions } from '../src/globe3d/scene.ts';
import { EARTH, PLANETS, inventedWorld, worldOf } from '../src/globe3d/worlds.ts';
import * as L from '../src/globe3d/light.ts';
import { trueColour } from '../src/globe3d/suns.ts';
import { farWeights } from '../src/globe3d/far.ts';
import { cleanSettings, cleanLooks, planetLookOf, lightText, DEFAULT_SETTINGS, PLANET_LOOK_KEYS, CAMERAS, TRUE_MARKS, TRUE_STOPS } from '../src/globe3d/settings.ts';

const RAD = Math.PI / 180;
const { add, sub, scale, dot, cross, len, normalize } = A;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
void add; void dot; void cross;

// ---------------------------------------------------------------- the frame as it was made before (D448's, kept as it was)
// (D1023) The last step, the film and the glow kept, is new for every camera by the user's choice: no part of the frame as before.
type Before = Omit<Frame, 'under' | 'glare' | 'starsTrue' | 'meter' | 'light' | 'spill' | 'sun' | 'film' | 'glowKept' | 'meterStar'> & { sun: Omit<Frame['sun'], 'cap' | 'contrast' | 'halo' | 'edge' | 'drown' | 'face'> };
function frameBefore(o: FrameOptions): Before {
  const { W, H, cam } = o;
  const m = A.moment(o.date);
  // (D447) Any world: the Earth as since G1 (its Sun and Moon by Meeus, its turning by sidereal time); another, as
  // its own model says.
  const w = o.world ?? EARTH, earth = w.id === 'earth';
  const P: Vec3 = [0, 0, 0], Rg = w.R;
  const sunReal = earth ? m.sun : w.sun(m.jdTT);
  const Sun: Vec3 = o.sunAt ? scale(normalize(o.sunAt), len(sunReal)) : sunReal;
  const M = o.moon === false || !w.moon ? null : m.moon;
  const axes = earth ? { frame: earthAxes(m.gmst), pole: [0, 0, 1] as Vec3 } : w.axes(m.jdTT);
  // (The planet's radius reaches the shader with its air: a world without air keeps its own.)
  const atmosphere: Atmosphere = o.air === null || (o.air === undefined && !earth) ? { ...EARTH_AIR, on: false, Rg, Rt: Rg + 100 } : (o.air ?? EARTH_AIR);
  const t = o.textures;
  const textures: Frame['textures'] = {};
  for (const k of ['u_day', 'u_night', 'u_clouds', 'u_nrm', 'u_overlay', 'u_stars', 'u_sunTex', 'u_ringTex', 'u_detail', 'u_ovDetail'] as Slot[]) if (t[k]) textures[k] = t[k];
  if (M && t.u_moonCol) { textures.u_moonCol = t.u_moonCol; if (t.u_moonNrm) textures.u_moonNrm = t.u_moonNrm; }
  // The Sun's light at the planet: 1 (the exposure sets the brightness); its surface's light from its size in the sky.
  const sunDist = len(sub(Sun, P)), sunAng = A.R_SUN / sunDist, omega = Math.PI * sunAng * sunAng;
  // (D447) Seen from far planets the Sun's disc is less than a pixel (at Neptune a quarter of one) and falls between
  // them: drawn at least 1.2 pixels round, as bright in all (not the Earth's: 13 pixels round at its widest view, and
  // its eclipses reckon with its true size). And no brighter than the picture's numbers hold (half floats, to 65,504):
  // from Jupiter on, it would be brighter still and drawn black. The Earth's Sun (1.5e4) is as it was.
  const camDist = len(sub(Sun, cam.eye)), Rs = earth ? A.R_SUN : Math.max(A.R_SUN, 1.2 * ((cam.fov * RAD) / W) * camDist);
  const Ls = Math.min((1 / omega) * (A.R_SUN / Rs) ** 2, 3e4);
  const E: Vec3 = o.sunHidden ? [0, 0, 0] : [1, 1, 1], L: Vec3 = o.sunHidden ? [0, 0, 0] : [Ls, Ls, Ls];
  // The Sun on the screen, and how much of it shows (for the lens's spikes).
  let sunScreen: Vec3 = [0, 0, 0], corona = 0, filter = 1;
  const sp = project(cam, W, H, Sun);
  if (!o.sunHidden && sp && sp[0] > -W * 0.2 && sp[0] < W * 1.2 && sp[1] > -H * 0.2 && sp[1] < H * 1.2) {
    const toS = sub(Sun, cam.eye), rs = A.R_SUN / len(toS);
    const toP = sub(P, cam.eye);
    let vis = 1 - cover(rs, Math.asin(Math.min(1, (Rg + (atmosphere.on ? 15 : 0)) / len(toP))), angle(toS, toP));
    let byMoon = 1;
    if (M) { const toM = sub(M, cam.eye); byMoon = 1 - cover(rs, Math.asin(Math.min(1, A.R_MOON / len(toM))), angle(toS, toM)); vis *= byMoon; }
    sunScreen = [sp[0], H - sp[1], vis];          // (the film pass counts rows from the bottom)
    if (!o.sunAt) {
      // (D446) The Sun hidden by the Moon (a total eclipse): its corona shows round it. (Not when the Earth hides it,
      // nor round a lamp.)
      corona = byMoon < 0.03 ? 1 - byMoon / 0.03 : 0;
      // (D446) Looked at close (its disc over 1.5 % of the picture across) while it shows: as through a Sun filter, the
      // exposure set for its disc, so the Moon's bite or ring is seen and not lost in glare. Off as totality comes.
      const across = (2 * rs) / (cam.fov * RAD);
      const on = smooth(0.015, 0.03, across) * smooth(0.03, 0.1, vis) * (sp[0] > 0 && sp[0] < W && sp[1] > 0 && sp[1] < H ? 1 : 0);
      if (on > 0) filter = Math.pow(Math.min(1, (2.4 * omega) / (o.exposure ?? 5.5)), on);
    }
  }
  const ecl = M ? eclipsesPossible(Sun, M) : { solar: false, lunar: false };
  return {
    width: W, height: H,
    atmosphere: { ...atmosphere, sunAng },
    camera: { right: cam.right, up: cam.up, fwd: cam.fwd, fov: cam.fov },
    planet: { c: sub(P, cam.eye), frame: axes.frame, pole: axes.pole, kind: w.kind },
    sun: { c: sub(Sun, cam.eye), p: sub(Sun, P), m: M ? sub(Sun, M) : [0, 0, 0], R: Rs, E, L },
    moon: M ? {
      c: sub(M, cam.eye), p: sub(M, P), pm: sub(P, M), R: A.R_MOON, frame: moonAxes(M, P, m.jdTT), albedo: 0.45, relief: 1.5,
      solarEclipse: ecl.solar, lunarEclipse: ecl.lunar,
    } : null,
    look: { ...DEFAULT_LOOK, ...o.look, coronaGain: Math.max(o.look?.coronaGain ?? 0, corona) },
    celestial: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    textures,
    exposure: (o.exposure ?? 5.5) * filter, bloom: o.bloom ?? 0.03, bloomClamp: o.bloomClamp ?? 3000, vignette: o.vignette ?? 0.22, grain: o.grain ?? 0.004,
    sunScreen, spikes: o.spikes ?? 0, detail: null, ovDetail: textures.u_ovDetail ? o.ovDetail ?? null : null,
  };
}

// ---------------------------------------------------------------- views to compare on
const D = (s: string) => new Date(s);
/** A camera `km` above a place on a world (its own axes at the date), looking at a point `ahead` degrees along and down. */
function camOver(R: number, lonDeg: number, latDeg: number, km: number, toward: Vec3 | null, fov: number) {
  const la = latDeg * RAD, lo = lonDeg * RAD;
  const up: Vec3 = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
  const eye = scale(up, R + km);
  return lookAt(eye, toward ?? [0, 0, 0], [0, 0, 1], fov);
}
/** A camera `km` above the place on a world where its star (at `sunAt`) stands `elevDeg` over the horizon, looking at the star. */
function camUnderStar(R: number, sunAt: Vec3, elevDeg: number, km: number, fov: number) {
  const s = normalize(sunAt), e = normalize(cross(Math.abs(s[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], s)), z = (90 - elevDeg) * RAD;
  const up = normalize(add(scale(s, Math.cos(z)), scale(e, Math.sin(z))));
  return lookAt(scale(up, R + km), sunAt, up, fov);
}
/** A camera on the Earth's ground in the middle of the Moon's shadow (where the line from the Sun through the Moon meets it), looking at the Sun. */
function camInShadow(date: Date, fov: number) {
  const m = A.moment(date), d = normalize(sub(m.moon, m.sun)), R = A.R_EARTH + 0.002;
  const b = dot(m.moon, d), c = dot(m.moon, m.moon) - R * R, disc = b * b - c;
  assert.ok(disc > 0, 'the shadow meets the Earth then');
  const eye = add(m.moon, scale(d, -b - Math.sqrt(disc)));
  return lookAt(eye, m.sun, normalize(eye), fov);
}
const WH = { W: 1916, H: 1118 };
/** What was in a frame before, of a frame now. */
function old(f: Frame): Before {
  const { glare, starsTrue, meter, light, spill, sun, film, glowKept, meterStar, under, ...rest } = f;
  void glare; void starsTrue; void meter; void light; void spill; void film; void glowKept; void meterStar; void under;
  const { cap, contrast, halo, edge, drown, face, ...s } = sun;
  void cap; void contrast; void halo; void edge; void drown; void face;
  return { ...rest, sun: s };
}
const visible: LightOptions = { camera: 'visible', S: 1, stops: 0, glare: 1, trueSky: false, stars: 1, lights: 1 };
const eye = (S: number, more: Partial<LightOptions> = {}): LightOptions => ({ camera: 'eye', S, stops: 0, glare: 1, trueSky: false, stars: 1, lights: 1, ...more });
const fixed = (S: number, stops: number): LightOptions => ({ camera: 'true', S, stops, glare: 1, trueSky: true, stars: 1, lights: 1 });

/** The Earth and the real planets seen in many ways (`more`: long lenses at the Sun from every world besides, and more moments of the eclipse). */
function realCases(more = false): Array<{ name: string; o: FrameOptions }> {
  const sun = (date: Date, w = EARTH) => (w.id === 'earth' ? A.moment(date).sun : w.sun(A.moment(date).jdTT));
  const cases: Array<{ name: string; o: FrameOptions }> = [];
  const noon = D('2026-06-21T12:00:00Z'), ecl = D('2026-08-12T17:46:00Z'), lunar = D('2026-03-03T11:33:00Z');
  const look = { starGain: 0.12, lights: 0.28, cloudGain: 1, relief: 1 };
  // The Earth: whole, low orbit toward the Sun, the night side, a narrow lens at the Sun in an eclipse, a lamp.
  cases.push({ name: 'the Earth whole', o: { ...WH, cam: camOver(A.R_EARTH, 10, 20, 20000, null, 40), date: noon, look, textures: {}, exposure: 5.5 } });
  cases.push({ name: 'low orbit toward the Sun', o: { ...WH, cam: camOver(A.R_EARTH, -60, 5, 400, sun(noon), 58), date: noon, look, textures: {} } });
  cases.push({ name: 'the night side', o: { ...WH, cam: camOver(A.R_EARTH, 180, 0, 9000, null, 40), date: noon, look, textures: {}, moon: false } });
  for (const [name, date] of [['an eclipse of the Sun', ecl], ['an hour before it', new Date(ecl.getTime() - 3600e3)], ['an eclipse of the Moon', lunar]] as Array<[string, Date]>) {
    for (const fov of [3, 0.9, 58]) cases.push({ name: `${name}, the Sun in a lens of ${fov} degrees`, o: { ...WH, cam: camUnderStar(A.R_EARTH, sun(date), 25, 0.002, fov), date, look, textures: {}, exposure: 5.5 * 1.3 } });
  }
  // In the Moon's shadow: totality (its corona), and the minutes before (the Sun filter with the Moon's bite).
  for (const min of [0, -4, -30]) for (const fov of [3, 58]) {
    const date = new Date(ecl.getTime() + min * 60e3);
    cases.push({ name: `in the Moon's shadow, ${min} minutes, ${fov} degrees`, o: { ...WH, cam: camInShadow(ecl, fov), date, look, textures: {} } });
  }
  cases.push({ name: 'the map lit by a lamp', o: { ...WH, cam: camOver(A.R_EARTH, 10, 20, 20000, null, 40), date: noon, look, textures: {}, sunAt: [0.3, -0.8, 0.5], exposure: 4.4 } });
  cases.push({ name: 'far out, the Sun hidden', o: { ...WH, cam: camOver(A.R_EARTH, 10, 20, 5e9, null, 40), date: noon, look, textures: {}, sunHidden: true } });
  // The real planets: whole, low toward the Sun, with and without air.
  for (const w of PLANETS) {
    const a = w.air ? air(w.R, w.air) : null;
    cases.push({ name: `${w.id} whole`, o: { ...WH, cam: camOver(w.R, 30, 10, 3 * w.R, null, 40), date: noon, look, textures: {}, world: w, air: a, exposure: w.exposure } });
    cases.push({ name: `${w.id}, low toward the Sun`, o: { ...WH, cam: camOver(w.R, 30, 10, 0.06 * w.R, w.sun(A.moment(noon).jdTT), 58), date: noon, look, textures: {}, world: w, air: a, exposure: w.exposure } });
    if (more) for (const fov of [0.5, 2, 8, 25]) cases.push({ name: `${w.id}, its Sun in a lens of ${fov} degrees`, o: { ...WH, cam: camUnderStar(w.R, w.sun(A.moment(noon).jdTT), 30, 0.01 * w.R, fov), date: noon, look, textures: {}, world: w, air: a, exposure: w.exposure } });
  }
  if (more) {
    for (const fov of [0.6, 1, 2, 5, 12, 20, 30, 45, 100]) for (const elev of [1, 25, 80]) cases.push({ name: `the Sun ${elev} degrees up in a lens of ${fov} degrees`, o: { ...WH, cam: camUnderStar(A.R_EARTH, sun(noon), elev, 0.002, fov), date: noon, look, textures: {} } });
    for (const min of [-1, 3]) for (const fov of [0.8, 12]) cases.push({ name: `in the Moon's shadow, ${min} minutes, ${fov} degrees`, o: { ...WH, cam: camInShadow(ecl, fov), date: new Date(ecl.getTime() + min * 60e3), look, textures: {} } });
    cases.push({ name: 'far out', o: { ...WH, cam: camOver(A.R_EARTH, 10, 20, 4.5e8, null, 40), date: noon, look, textures: {} } });
  }
  return cases;
}

test('everything visible, and a frame asked for no camera: number for number the frame as it was made before, on the Earth and the real planets', () => {
  const cases = realCases();
  assert.ok(cases.length > 25);
  let filtered = 0, corona = 0;
  for (const c of cases) {
    const was = frameBefore(c.o);
    assert.deepEqual(old(makeFrame(c.o)), was, `${c.name}: no camera asked`);
    const vis = makeFrame({ ...c.o, light: { ...visible, S: 7 } });
    assert.deepEqual(old(vis), was, `${c.name}: everything visible`);
    assert.equal(vis.glare, null); assert.equal(vis.starsTrue, null); assert.equal(vis.meter, false); assert.equal(vis.sun.face, null);
    assert.deepEqual([vis.sun.cap, vis.sun.contrast, vis.sun.halo, vis.spill, makeFrame(c.o).spill], [0, 1, [0, 0, 0], null, null]);
    for (const light of [eye(1), fixed(1, 0), visible]) {
      const now = makeFrame({ ...c.o, light });
      assert.deepEqual([now.spill, now.sun.drown[0]], [null, 0], `${c.name}: the real Sun's light does not spill, the sky's stars stay (${light.camera})`);
    }
    assert.deepEqual(vis.light, { camera: 'visible', gain: 1, stops: 0 });
    if (was.exposure < (c.o.exposure ?? 5.5)) filtered++;
    if (was.look.coronaGain > 0) corona++;
  }
  assert.ok(filtered >= 2, `the Sun filter of D446 was among them (${filtered})`);
  assert.ok(corona >= 1, `and a total eclipse's corona (${corona})`);
  // A lamp's light has no star to set a camera for: as before under every camera.
  const lamp = cases.find((c) => c.o.sunAt)!;
  assert.deepEqual(old(makeFrame({ ...lamp.o, light: eye(1) })), frameBefore(lamp.o));
});

// (D1006) The Earth and the real planets under the eye and with true brightness: their frames as step 1 was joined,
// kept as fingerprints (every bit of every number), so that a change to the light meant for invented worlds cannot
// move them unseen. (The frozen copy above holds only for everything visible. When these were made, the source as
// joined at 368d05a6 gave the same numbers: 12,064 frames compared one by one, after one had been found that did not.)
// To renew them (only with a decision entry saying why): GLOBE_LIGHT_FINGERPRINTS=write npm test -- test/globe3d-light.test.ts
test('the eye and true brightness on the Earth and the real planets: the frames as they were joined, by their fingerprints (D1006)', () => {
  const FILE = join(import.meta.dirname, 'fixtures', 'globe-light-fingerprints.json');
  const hash = (x: string) => createHash('sha256').update(x).digest('hex').slice(0, 24);
  const exact = (_k: string, v: unknown): unknown => (typeof v === 'number' ? (Object.is(v, -0) ? '-0' : v.toString(36) + ':' + v) : v);
  const lights: Record<string, LightOptions[]> = { eye: [], true: [] };
  for (const stops of [0, 6, 18]) for (const glare of [0, 1]) for (const trueSky of [false, true]) lights.eye.push(eye(1, { stops, glare, trueSky }));
  for (const stops of [-15, 0, 12]) for (const glare of [1, 3]) lights.true.push({ ...fixed(1, stops), glare, stars: 0.7, lights: 1.3 });
  // (A real world's light does not spill and drowns no stars: how far it would is no part of its picture. (D1254) Nor is
  // how far day stands over the camera: the eye goes by it between two frames, and every other number is as it was.)
  const told = (f: Frame) => ({ ...f, under: undefined, sun: { ...f.sun, drown: f.sun.drown[0] > 0 ? f.sun.drown : [0, 0] } });
  const now: Record<string, Record<string, string>> = {};
  for (const c of realCases(true)) {
    assert.ok(!(c.name in now), `named once: ${c.name}`);
    now[c.name] = Object.fromEntries(Object.entries(lights).map(([k, ls]) => [k, hash(JSON.stringify(ls.map((light) => told(makeFrame({ ...c.o, light }))), exact))]));
  }
  assert.ok(Object.keys(now).length > 80);
  if (process.env.GLOBE_LIGHT_FINGERPRINTS === 'write') {
    writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n');
    return;
  }
  const kept = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Record<string, string>>;
  assert.deepEqual(Object.keys(now), Object.keys(kept), 'the same views fingerprinted');
  const changed: string[] = [];
  for (const [name, f] of Object.entries(now)) for (const [k, v] of Object.entries(f)) if (kept[name][k] !== v) changed.push(`${name} (${k})`);
  assert.deepEqual(changed, [], `the real worlds' light changed (renew the fingerprints only with a decision entry): ${changed.slice(0, 12).join('; ')}`);
});

test("a star's size from its light and temperature, its colour by its temperature (white at the Sun's)", () => {
  assert.ok(Math.abs(L.starRadiusKm(1, L.SUN_TEFF) - 695700) < 1);
  // (A hot giant: 25,000 Suns' light at 12,000 K is 36.6 of the Sun's radii; a red dwarf: 0.02 at 3,200 K, 0.46.)
  assert.ok(Math.abs(L.starRadiusKm(25000, 12000) / 695700 - Math.sqrt(25000) * (5772 / 12000) ** 2) < 1e-9);
  assert.ok(Math.abs(L.starRadiusKm(0.02, 3200) / 695700 - 0.46) < 0.01);
  const lum = (c: Vec3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const sunC = L.starColour(L.SUN_TEFF);
  sunC.forEach((v) => assert.ok(Math.abs(v - 1) < 1e-9, `the Sun is white: ${sunC}`));
  for (const T of [2600, 3200, 4500, 7500, 12000, 30000]) {
    const c = L.starColour(T);
    assert.ok(Math.abs(lum(c) - 1) < 1e-9, `as bright whatever its colour: ${T}`);
    if (T < L.SUN_TEFF) assert.ok(c[0] > c[1] && c[1] > c[2], `a cool star is red: ${T} ${c}`);
    else assert.ok(c[2] > c[1] && c[1] > c[0], `a hot star is blue: ${T} ${c}`);
    c.forEach((v) => assert.ok(v > 0 && v < 6));
  }
  // (Half way to white, for the eye that lives in its light.)
  const red = L.starColour(3200), half = L.adaptedColour(red);
  assert.ok(Math.abs(lum(half) - 1) < 1e-9);
  assert.ok(half[0] > 1 && half[0] < red[0] && half[2] < 1 && half[2] > red[2]);
  assert.equal(L.lightAt(4, 2 * A.AU_KM), 1);
});

test("a star's face by rule: the same for a star always, cooler stars darker at the edge and spotted, hot ones smooth", () => {
  const a = L.starFace(3300, 7), b = L.starFace(3300, 7), c = L.starFace(3300, 8), hot = L.starFace(12000, 7), sun = L.starFace(L.SUN_TEFF, 1);
  assert.deepEqual(a, b, 'the same star, the same face');
  assert.notDeepEqual(a.spots, c.spots, 'another star, other spots');
  assert.ok(Math.abs(sun.limb - 0.6) < 0.02, `the Sun's own darkening: ${sun.limb}`);
  assert.ok(a.limb > sun.limb && sun.limb > hot.limb, 'cooler: darker toward the edge');
  assert.ok(a.limbTint[0] > a.limbTint[2], 'and redder there');
  assert.equal(hot.spots.length, 0, 'a hot star has no spots');
  assert.equal(hot.grain[1], 0, 'and no boiling skin: smooth (D1006)');
  assert.ok(a.grain[1] > 0 && sun.grain[1] > 0 && a.spots.length <= 6);
  assert.ok(a.spots.length > sun.spots.length - 3 && a.spots.every((s) => s[3] > 0.05), "a red dwarf's spots are large");
  assert.ok(sun.spots.every((s) => Math.abs(Math.asin(s[2])) > 0.13 && Math.abs(Math.asin(s[2])) < 0.57), "the Sun's lie in two belts beside its equator");
  // (D1006) Its grain by cause: a cell of its skin against its own width, by temperature times radius over mass. The
  // Sun's a thousandth (a thousand across its face: seen in no ordinary picture); a red dwarf's finer still; a red
  // supergiant's (3,500 K, 800 times the Sun's radius, 15 times its mass) a few dozen across. (D1090) Faint: no worms.
  assert.ok(Math.abs(L.cellShare(L.SUN_TEFF, 1, 1) - 0.001) < 1e-12);
  assert.ok(Math.abs(sun.grain[0] - 500) < 1e-6, `${sun.grain[0]} cells along the Sun's radius`);
  assert.ok(L.cellShare(3238, 0.38, 0.3) < 0.001);
  const giant = L.cellShare(3500, 800, 15), face = L.starFace(3500, 3, 800, 15);
  assert.ok(giant > 0.02 && giant < 0.05, `${giant}`);
  assert.ok(Math.abs(face.grain[0] - 0.5 / giant) < 1e-9 && face.grain[0] < 25 && face.grain[1] > 0.08 && face.grain[1] < 0.15);
  assert.deepEqual(L.starFace(3500, 3, 800, 15), face);
  assert.ok(Math.abs(L.massOfLight(1) - 1) < 1e-12 && L.massOfLight(0.014) < 0.4 && L.massOfLight(126) > 3);
  for (const s of [...a.spots, ...c.spots, ...sun.spots]) {
    assert.ok(Math.abs(Math.hypot(s[0], s[1], s[2]) - 1) < 1e-9, 'a spot is on the star');
    assert.ok(s[3] > 0.01 && s[3] < 0.35);
  }
});

test("the eye's camera: the sunlit Earth as before; used to the light most of the way, not all", () => {
  assert.equal(L.eyeGain(1), 1);
  // A world 315,000 times as lit: three or four times brighter to the eye than the Earth by day; one at 1/900: half as bright.
  const near = 315452 * L.eyeGain(315452), far = (1 / 900) * L.eyeGain(1 / 900);
  assert.ok(near > 2.5 && near < 6, `dazzling, not blank: ${near}`);
  assert.ok(far > 0.3 && far < 0.75, `a little dim: ${far}`);
  for (let s = -8; s < 8; s += 0.5) assert.ok(2 ** (s + 0.5) * L.eyeGain(2 ** (s + 0.5)) > 2 ** s * L.eyeGain(2 ** s), 'more light is always brighter');
  // The frame: the Earth's ground and air lit as before; the Sun's face in its true light, held where its shapes show.
  const date = D('2026-06-21T12:00:00Z');
  const o: FrameOptions = { ...WH, cam: camOver(A.R_EARTH, 10, 20, 20000, null, 40), date, look: { starGain: 0.12, lights: 0.28 }, textures: {} };
  const was = frameBefore(o), now = makeFrame({ ...o, light: eye(1) });
  assert.deepEqual(now.sun.E, [1, 1, 1]);
  assert.deepEqual(now.sun.L, was.sun.L, "the Sun's face in its true light is what it was drawn at before");
  assert.equal(now.sun.cap, L.FACE_SHOWN);
  assert.equal(now.exposure, was.exposure);
  assert.equal(now.look.starGain, 0.12, 'the stars never dimmer than the look has them');
  assert.equal(now.look.lights, 0.28, 'nor the lights at night');
  assert.deepEqual(now.atmosphere, was.atmosphere);
  assert.deepEqual(now.light, { camera: 'eye', gain: 1, stops: 0 });
  assert.equal(now.meter, true);
  // The stars and the lights at night as faint as they truly are, when asked: far below the look's.
  const faint = makeFrame({ ...o, light: eye(1, { trueSky: true }) });
  assert.ok(faint.look.starGain < 1e-6 && faint.look.lights < 1e-4, `${faint.look.starGain} ${faint.look.lights}`);
  assert.equal(faint.starsTrue!.floor, 0);
  assert.ok(now.starsTrue!.floor === 1 && now.starsTrue!.k < 1e-5, 'with the look\'s stars kept, a star is as the map has it until its true light is more');
  // Opened in the dark by 10 stops: everything 1,024 times brighter.
  const open = makeFrame({ ...o, light: eye(1, { trueSky: true, stops: 10 }) });
  assert.ok(Math.abs(open.sun.E[0] - 1024) < 1e-9 && Math.abs(open.look.lights / faint.look.lights - 1024) < 1e-6);
  assert.equal(open.light.gain, 1024);
});

test('true brightness: one fixed setting, whatever the world; at the setting for the Earth by day a far world is nearly dark', () => {
  const date = D('2026-06-21T12:00:00Z');
  const nep = worldOf('neptune'), S = nep.light(A.moment(date).jdTT);
  assert.ok(S > 1 / 950 && S < 1 / 850, `Neptune's light: 1/${1 / S}`);
  assert.equal(EARTH.light(0), 1);
  const o: FrameOptions = { ...WH, cam: camOver(nep.R, 30, 10, 3 * nep.R, null, 40), date, textures: {}, world: nep, air: air(nep.R, nep.air!) };
  const t0 = makeFrame({ ...o, light: fixed(S, 0) }), t10 = makeFrame({ ...o, light: fixed(S, 10) }), e = makeFrame({ ...o, light: eye(S) });
  assert.ok(Math.abs(t0.sun.E[0] - S) < 1e-12, 'its ground lit by what its Sun truly gives');
  assert.ok(Math.abs(t10.sun.E[0] / t0.sun.E[0] - 1024) < 1e-9);
  assert.ok(e.sun.E[0] > 0.3 && e.sun.E[0] < 0.75, `to the eye, a little dim: ${e.sun.E[0]}`);
  assert.equal(t0.meter, false, 'no meter: nothing adapts');
  assert.equal(t0.sun.cap, L.FACE_TRUE);
  // The Sun's face is as bright seen from anywhere (its light over the sky it covers): what Neptune gets less, its disc is smaller.
  const earthFace = makeFrame({ ...WH, cam: camOver(A.R_EARTH, 10, 20, 20000, null, 40), date, textures: {}, light: fixed(1, 0) }).sun.L[0];
  // (The Earth's light is called 1 all year; its Sun's distance on the day says how large its disc is.)
  const nepTrue = S / (Math.PI * (A.R_SUN / len(nep.sun(A.moment(date).jdTT))) ** 2);
  assert.ok(Math.abs(nepTrue / (1 / (Math.PI * (A.R_SUN / A.AU_KM) ** 2)) - 1) < 1e-9, `${nepTrue}`);
  assert.ok(Math.abs(nepTrue / earthFace - 1) < 0.05, `${nepTrue} ${earthFace}`);
  assert.ok(Math.abs(t0.sun.L[0] / nepTrue - 1) < 1e-9 || t0.sun.R > A.R_SUN, 'drawn so (unless its disc is drawn larger than it is, less than a pixel)');
});

test("an invented planet's own star: its size in the sky, its colour, its face; a giant that fills the sky does not close the eye", () => {
  // (The plan's trial: a star of 25,119 Suns' light at 12,005 K, its planet 0.28 au off: 315,000 times the Earth's sunlight.)
  const spec = { name: 'Near', R: 6371, tiltDeg: 20, dayHours: 24, yearDays: 40, au: 0.2822, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 };
  const S = 25119 / 0.2822 ** 2, w = inventedWorld({ ...spec, star: { lightSun: 25119, teffK: 12005, S, seed: 5 } });
  assert.ok(Math.abs(w.star!.R / 695700 - Math.sqrt(25119) * (5772 / 12005) ** 2) < 1e-6);
  assert.equal(w.light(0), S);
  const date = D('2026-06-21T12:00:00Z'), sunAt = w.sun(A.moment(date).jdTT);
  const o: FrameOptions = { ...WH, cam: camUnderStar(w.R, sunAt, 50, 400, 58), date, textures: {}, world: w, air: air(w.R) };
  const half = Math.asin(w.star!.R / len(sunAt));
  assert.ok(half > 30 * RAD && half < 45 * RAD, `its star's half-angle in the sky: ${half / RAD}`);
  for (const light of [undefined, eye(S), fixed(S, 0)]) {
    const f = makeFrame({ ...o, light });
    assert.ok(Math.abs(f.atmosphere.sunAng - half) < 1e-9, 'its true size in the sky reaches the air and the ground');
    assert.equal(f.sun.R, w.star!.R);
    assert.ok(f.sun.face && f.sun.face.spots.length % 4 === 0, 'its face by rule');
    assert.ok(f.sun.L[2] > f.sun.L[0], 'a hot star: blue');
  }
  // Looking away from its star (down at the ground), to the eye its planet's day is three or four times the Earth's.
  const down = makeFrame({ ...o, cam: lookAt(o.cam.eye, [0, 0, 0], [0, 0, 1], 58), light: eye(S) });
  const lumOf = (c: Vec3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  assert.ok(Math.abs(lumOf(down.sun.E) - S * L.eyeGain(S)) < 1e-9, `${lumOf(down.sun.E)}`);
  assert.ok(lumOf(down.sun.E) > 2.5 && lumOf(down.sun.E) < 6);
  // With the star filling the picture the eye closes a little: white ground bright, not burnt out, its world still
  // brighter than the Earth by day; no glare about a point. (D1006) Brilliance first: its face is not held where its
  // shapes show but burnt out, clean white at least (truly it is some three times white ground under it), its edge's
  // shade drawn strongly; its light spills, by the glare's setting; and the sky's stars of the look go out beside it.
  const f = makeFrame({ ...o, light: eye(S) }), lit = lumOf(f.sun.E), top = (c: Vec3) => Math.max(c[0], c[1], c[2]);
  assert.ok(starShare(o.cam, WH.W, WH.H, sub(sunAt, o.cam.eye), w.star!.R, scale(o.cam.eye, -1), w.R) > 0.5);
  assert.ok(Math.abs(lit - Math.PI * L.FACE_SHOWN) < 1e-9 && lit > 1, `${lit}`);
  assert.equal(f.glare, null, 'no glare about a point for a star that fills the picture');
  const faceTrue = (S / (Math.PI * (w.star!.R / len(sunAt)) ** 2)) * f.light.gain;
  assert.ok(faceTrue > 2 * (lit / Math.PI) && faceTrue < 4 * (lit / Math.PI) && faceTrue < L.FACE_WHITE, `its face truly some three times white ground: ${faceTrue}`);
  assert.ok(Math.abs(lumOf(f.sun.L) - L.FACE_WHITE) < 1e-9 && L.FACE_WHITE >= 3, `written past clean white: ${f.sun.L}`);
  assert.ok(lumOf(f.sun.L) > 4 * (lit / Math.PI), 'brighter than everything it lights');
  assert.equal(f.sun.cap, L.FACE_TRUE, 'not held');
  assert.equal(f.sun.contrast, L.FACE_EDGE);
  const spilt = (wide = L.SPILL.wide) => ({ below: L.SPILL.below, fall: L.SPILL.fall, veil: L.SPILL.veil, wide });
  assert.deepEqual(f.spill, spilt());
  // ...and a glow along its edge on the sky, as for a face of HALO.most times the picture's white, in its colour (D1090:
  // its true one, as a sun of several has it).
  const most = L.HALO.most * L.FACE_SHOWN, shown = L.adaptedColour(trueColour(12005));
  assert.ok(f.sun.halo.every((x, i) => Math.abs(x - shown[i] * most) < 1e-9), `${f.sun.halo}`);
  assert.ok(f.sun.drown[0] === 1 && Math.abs(f.sun.drown[1] - L.SPILL.stars * 58 * RAD) < 1e-12, `beside it the sky's stars are lost: ${f.sun.drown}`);
  const off = makeFrame({ ...o, light: eye(S, { glare: 0 }) }), more = makeFrame({ ...o, light: eye(S, { glare: 3 }) });
  assert.deepEqual([off.spill, lumOf(off.sun.L), off.sun.halo], [spilt(0), L.FACE_WHITE / 2, [0, 0, 0]], 'with the glare off: no veil, no glow at its edge, and its face just white');
  assert.ok(Math.abs(more.spill!.wide - 3 * L.SPILL.wide) < 1e-12 && Math.abs(lumOf(more.sun.L) - 2 * L.FACE_WHITE) < 1e-9, 'more glare: more veil, a brighter face');
  assert.ok(Math.abs(top(more.sun.halo) - 3 * top(f.sun.halo)) < 1e-9, 'and more glow at its edge');
  assert.ok(f.look.starGain < 1e-3 * down.look.starGain && down.look.starGain > 0, `the stars beside it: ${f.look.starGain} of ${down.look.starGain}`);
  assert.deepEqual([down.spill, down.sun.drown[0]], [null, 0], 'looking away from it the glow is as for any world, and the stars are there');
  // It goes by its size, wherever its middle is (D1005): turned half out of the picture the star still spills.
  const ds = normalize(sub(sunAt, o.cam.eye)), side = normalize(cross(ds, normalize(o.cam.eye)));
  const aside = lookAt(o.cam.eye, add(o.cam.eye, add(scale(ds, Math.cos(50 * RAD)), scale(side, Math.sin(50 * RAD)))), normalize(o.cam.eye), 58);
  const at = project(aside, WH.W, WH.H, sunAt);
  assert.ok(!at || at[0] < -0.2 * WH.W || at[0] > 1.2 * WH.W, `its middle is well outside the picture: ${at}`);
  assert.ok(starShare(aside, WH.W, WH.H, sub(sunAt, aside.eye), w.star!.R, scale(aside.eye, -1), w.R) > 0.05, 'and part of it inside');
  const fa = makeFrame({ ...o, cam: aside, light: eye(S) });
  assert.deepEqual(fa.spill, spilt(), 'its spill stays');
  assert.ok(fa.sun.cap === L.FACE_TRUE && lumOf(fa.sun.L) >= L.FACE_WHITE - 1e-9);
  // Through a long lens the eye closes for its face: there its shapes show (no spill, not raised to white).
  const long = makeFrame({ ...o, cam: { ...o.cam, fov: 12 }, light: eye(S) });
  assert.ok(Math.abs(top(long.sun.L) / top(L.adaptedColour(trueColour(12005))) - L.FACE_SHOWN) < 1e-9, `${long.sun.L}`);
  assert.deepEqual([long.spill?.wide, long.sun.contrast, long.sun.halo], [0, L.FACE_CONTRAST, [0, 0, 0]]);
  // With the camera of true brightness: its face as the setting has it (no white put under it), its spill with it.
  const dim = makeFrame({ ...o, light: fixed(S, -19) });
  assert.ok(lumOf(dim.sun.L) > 0.2 && lumOf(dim.sun.L) < 1 && dim.sun.contrast === L.FACE_CONTRAST, `${dim.sun.L}`);
  assert.equal(dim.sun.cap, 3000, 'bounded only by what the glow takes in (a small star, and the real Sun: FACE_TRUE)');
  assert.deepEqual([dim.spill, dim.sun.halo], [spilt(), [0, 0, 0]], 'set for its face: the sky black at its edge');
  const blank = makeFrame({ ...o, light: fixed(S, 0) });
  assert.ok(Math.abs(top(blank.sun.halo) - most * top(L.starColour(12005))) < 1e-9, `at the Earth's setting its edge glows: ${blank.sun.halo}`);
  // With everything visible, and for no camera asked: burnt out to clean white too (it was a pale flat disc there,
  // 0.88 of the picture's 1), its edge's shade strong, its light spilling; its planet lit as before.
  for (const light of [undefined, { ...eye(S), camera: 'visible' as const }]) {
    const v = makeFrame({ ...o, light });
    assert.ok(v.sun.cap === 0 && v.sun.contrast === L.FACE_EDGE, `${v.sun.cap} ${v.sun.contrast}`);
    assert.ok(Math.abs(top(v.sun.L) - L.FACE_WHITE) < 1e-9 && v.sun.L[2] > v.sun.L[0], `${v.sun.L}`);
    assert.deepEqual([v.spill, v.sun.drown[0]], [spilt(), 1]);
    assert.ok(Math.abs(top(v.sun.halo) - most * top(L.starColour(12005))) < 1e-9 && v.sun.halo[2] > v.sun.halo[0], `${v.sun.halo}`);
    assert.deepEqual([v.sun.E, v.exposure, v.light.gain, v.glare], [[1, 1, 1], 5.5, 1, null]);
  }
  // (A star small in the sky covers nothing of the picture: the Sun from the Earth.)
  assert.equal(starShare(o.cam, WH.W, WH.H, [A.AU_KM, 0, 0], A.R_SUN, scale(o.cam.eye, -1), w.R), 0);
  // At the setting for the Earth by day, the blank truth: 315,000 times white.
  assert.ok(makeFrame({ ...o, light: fixed(S, 0) }).sun.E[2] > 2e5);
  // Its grain and spots switched off: the face plain, still darker toward its edge.
  const plain = makeFrame({ ...o, light: eye(S), starGrain: false }).sun.face!;
  assert.deepEqual([plain.grain[1], plain.spots.length], [0, 0]);
  assert.ok(plain.limb > 0.3);
  // A generated planet's star is the Sun at the Earth's distance: the same light, air and size as before.
  const q = inventedWorld(spec.au === 1 ? spec : { ...spec, au: 1 });
  assert.ok(Math.abs(q.star!.R - A.R_SUN) < 400, `${q.star!.R} ${A.R_SUN}`);
  const fq = makeFrame({ ...o, world: q }), bq = frameBefore({ ...o, world: q });
  assert.ok(Math.abs(fq.atmosphere.sunAng / bq.atmosphere.sunAng - 1) < 1e-3);
  assert.ok(Math.abs(fq.sun.L[0] / bq.sun.L[0] - 1) < 2e-3 && fq.sun.E[0] === 1);
});

test("a red dwarf's sun in an ordinary view does not black its planet out; the Sun through a long lens still does (the Moon's bite shows)", () => {
  const spec = { name: 'Dwarf', R: 6371, tiltDeg: 0, dayHours: 24, yearDays: 12, au: 0.03, locked: true, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 };
  const S = 0.85, w = inventedWorld({ ...spec, star: { lightSun: S * 0.03 ** 2, teffK: 3100, S, seed: 2 } });
  const date = D('2026-06-21T12:00:00Z'), sunAt = w.sun(A.moment(date).jdTT);
  const o: FrameOptions = { ...WH, cam: camUnderStar(w.R, sunAt, 30, 400, 58), date, textures: {}, world: w, air: air(w.R) };
  const across = (2 * Math.asin(w.star!.R / len(sunAt))) / (58 * RAD);
  assert.ok(across > 0.015 && across < 0.06, `its sun is ${across} of the picture across: D446's filter came on`);
  assert.ok(frameBefore(o).exposure < 5.5 * 0.2, 'before: the filter darkened the picture');
  const f = makeFrame({ ...o, light: eye(S) });
  assert.equal(f.exposure, 5.5);
  assert.ok(Math.abs(f.light.gain - L.eyeGain(S)) < 1e-12, 'now the eye does not close');
  // With everything visible neither (the filter is the real Sun's alone now): its planet stays lit.
  assert.equal(makeFrame({ ...o, light: { ...eye(S), camera: 'visible' } }).exposure, 5.5);
  assert.equal(makeFrame(o).exposure, 5.5);
  // (A star this small keeps its glow there, as the Sun's: its face as bright as it is, no spill; under the eye held
  // where its shapes show, its light in its glare about a point.)
  assert.deepEqual([makeFrame(o).sun.cap, makeFrame(o).sun.contrast, makeFrame(o).sun.halo, makeFrame(o).spill], [0, 1, [0, 0, 0], null]);
  assert.deepEqual([f.sun.cap, f.spill, f.sun.halo, f.sun.drown[0]], [L.FACE_SHOWN, null, [0, 0, 0], 0]);
  assert.ok(f.glare && f.glare.E[0] > f.glare.E[2] && f.glare.E[0] > 0.3, `and its glare is that of its light, red: ${f.glare?.E}`);
  // The Earth's Sun through a 3 degree lens with the Moon before it: the eye closes as the filter did.
  const ecl = new Date(D('2026-08-12T17:46:00Z').getTime() - 1800e3);
  const g = makeFrame({ ...WH, cam: camInShadow(D('2026-08-12T17:46:00Z'), 3), date: ecl, textures: {}, light: eye(1) });
  assert.ok(frameBefore({ ...WH, cam: camInShadow(D('2026-08-12T17:46:00Z'), 3), date: ecl, textures: {} }).exposure < 0.01, 'as the filter did');
  assert.ok(g.light.gain < 2e-3, `the eye closed: ${g.light.gain}`);
  assert.ok(Math.abs(g.sun.L[0] - L.FACE_SHOWN) < 1e-6, "until the Sun's face shows its shapes");
  assert.equal(g.exposure, 5.5 , 'and no filter beside it');
  // ...and the picture is the Sun's face alone, as through the filter: no halo beside it, the sky's stars dimmed with it.
  const before = frameBefore({ ...WH, cam: camInShadow(D('2026-08-12T17:46:00Z'), 3), date: ecl, textures: {} });
  assert.deepEqual(g.sun.halo, [0, 0, 0], 'no halo through the long lens');
  assert.ok(g.look.starGain < 1e-3 * before.look.starGain, `the stars dimmed with the eye: ${g.look.starGain} of ${before.look.starGain}`);
  // The same Sun, as large in the picture, through an ordinary wide lens would not close it (no such view on the Earth; a larger sun's).
  assert.equal(makeFrame({ ...o, cam: { ...o.cam, fov: 40 }, light: eye(S) }).light.gain, L.eyeGain(S));
});

test("the eye in the dark: it opens until the brightest lit thing shows, no further than it may, and eases there by the clock", () => {
  assert.equal(L.darkTarget(1, 0, 8), 0, 'in daylight: not at all');
  assert.equal(L.darkTarget(L.DARK_BELOW, 0, 8), 0);
  assert.equal(L.darkTarget(0, 0, 8), 8, 'nothing lit: as far as it may');
  assert.equal(L.darkTarget(0, 0, 18), 18);
  // (D1023) With something sunlit still in view, half of the way; in the dark beyond, nine tenths of the rest.
  const t = L.darkTarget(L.DARK_BELOW / 16, 0, 18);
  assert.ok(Math.abs(t - 2) < 1e-9, `half of the way (of 4 stops): ${t}`);
  const far = L.darkTarget(L.DARK_BELOW / 2 ** 10, 0, 18);
  assert.ok(Math.abs(far - (0.5 * 6 + 0.9 * 4)) < 1e-9, `${far}`);
  assert.ok(L.darkTarget(0.999 * L.DARK_BELOW, 0, 18) < 0.01, 'no leap where it begins');
  // A reading taken with the eye already open says the same of the same scene.
  assert.ok(Math.abs(L.darkTarget((L.DARK_BELOW / 16) * 2 ** 2, 2, 18) - t) < 1e-9);
  // (D1024) A star's face in the picture: beside something lit the eye goes by that; with nothing lit beside it, by the star.
  assert.equal(L.besideStar(0.05, 9), 0.05);
  assert.ok(Math.abs(L.besideStar(0.001, 9) - 9) < 1e-9 && L.besideStar(0.3, 0.1) === 0.3);
  const mid = L.besideStar(0.01, 9);
  assert.ok(mid > 0.01 && mid < 9 && Math.abs(mid - Math.sqrt(0.09)) < 1e-9, `between, evenly: ${mid}`);
  // (D1254) On the ground by day it opens until the land and the sky there are as bright as by day, some stops at most: over ice, through
  // a long lens, from space and by night not at all.
  assert.ok(Math.abs(L.groundOpen(1, 84, L.GROUND.mid / 2) - 1) < 1e-9); assert.equal(L.groundOpen(1, 84, 1e-4), L.GROUND.most); assert.equal(L.groundOpen(1, 84, 0), L.GROUND.most);
  assert.equal(L.groundOpen(0.5, 84, 1e-4), L.GROUND.most / 2); assert.equal(L.groundOpen(1, 84, 0.25), 0, 'ice');
  assert.equal(L.groundOpen(0, 84, 1e-4), 0); assert.equal(L.groundOpen(1, 10, 1e-4), 0);
  const some = L.groundOpen(1, 26, 1e-4); assert.ok(some > 0.3 * L.GROUND.most && some < 0.7 * L.GROUND.most, `evenly between: ${some}`);
  // Easing: quicker to close than to open; there within some seconds; the same in sixty small steps as in one of a second.
  const up1 = L.easeEye(0, 8, 1), down1 = L.easeEye(8, 0, 1);
  assert.ok(up1 > 3 && up1 < 8 && 8 - down1 > up1, `${up1} ${down1}`);
  let x = 0; for (let i = 0; i < 60; i++) x = L.easeEye(x, 8, 1 / 60);
  assert.ok(Math.abs(x - up1) < 1e-6, `${x} ${up1}`);
  let y = 0, n = 0; while (y !== 8 && n < 2000) { y = L.easeEye(y, 8, 1 / 60); n++; }
  assert.ok(y === 8 && n < 600, `it arrives (${n} frames)`);
  assert.equal(L.easeEye(2, 2, 0.5), 2);
  // How far it may open: by the sky asked for; not at all where the solar system's map shows (its names are to be
  // read there, and the Sun's glare would lie over the inner planets); again among the nearby stars.
  assert.deepEqual([L.darkMost(false, 0), L.darkMost(true, 0), L.darkMost(true, 1), L.darkMost(false, 0.5)], [8, 18, 0, 4]);
  const most = (km: number) => L.darkMost(true, farWeights(km).solar);
  assert.equal(most(A.R_EARTH + 400), 18, 'in low orbit');
  assert.equal(most(384400), 18, "at the Moon's distance");
  assert.equal(most(4.5e8), 0, 'the inner planets on the map');
  assert.equal(most(9e9), 0, 'the whole solar system');
  assert.equal(most(4 * 9.4607e12), 18, 'among the nearby stars');
});

test("the star's glare: in proportion to its light where the camera is, dimmed by air and by what hides it, none in everything visible", () => {
  const date = D('2026-06-21T12:00:00Z'), sunAt = A.moment(date).sun;
  const base: FrameOptions = { ...WH, cam: camOver(A.R_EARTH, -60, 5, 40000, sunAt, 58), date, textures: {} };
  const g = makeFrame({ ...base, light: eye(1) }).glare!;
  assert.ok(g && Math.abs(g.E[0] - 1) < 0.01 && Math.abs(g.E[2] - 1) < 0.01, `in space, the Sun's light itself: ${g.E}`);
  assert.ok(Math.abs(g.at[0] - 958) < 1 && Math.abs(g.at[1] - 559) < 1, 'where the Sun is in the picture');
  assert.ok(Math.abs(g.rad - (2 * Math.tan(29 * RAD)) / 1916) < 1e-12);
  assert.equal(makeFrame({ ...base, light: eye(1, { glare: 0 }) }).glare, null, 'switched off');
  assert.ok(Math.abs(makeFrame({ ...base, light: eye(1, { glare: 2 }) }).glare!.E[1] - 2 * g.E[1]) < 1e-9, 'its strength');
  assert.equal(makeFrame({ ...base, light: visible }).glare, null);
  // Past the picture's edge it is gone within a tenth of its width; (D1174) on a flight in one's own system it leaves with its star.
  const past = (share: number, glareWide?: number) => {
    const at = camOver(A.R_EARTH, -60, 5, 40000, sunAt, 58), off = Math.atan((1 + 2 * share) * Math.tan(29 * RAD));
    return makeFrame({ ...base, cam: lookAt(at.eye, add(at.eye, add(scale(at.fwd, Math.cos(off)), scale(at.right, -Math.sin(off)))), [0, 0, 1], 58), light: eye(1), ...(glareWide === undefined ? {} : { system: { celestial: [1, 0, 0, 0, 1, 0, 0, 0, 1], glareWide } }) }).glare?.E[1] ?? 0;
  };
  assert.ok(past(0.05) > 0.4 && past(0.05) < 0.8 && past(0.14) === 0, `${past(0.05)} ${past(0.14)}`);
  assert.ok(past(0.14, 0.6) > 0.8 && past(0.3, 0.6) > 0.4 && past(0.3, 0.6) < 0.7 && past(0.5, 0.6) > 0.01 && past(0.8, 0.6) === 0, `${past(0.14, 0.6)} ${past(0.3, 0.6)} ${past(0.5, 0.6)} ${past(0.8, 0.6)}`);
  // Behind the Earth: none. Low over the horizon from the ground: less, and redder.
  const behind = makeFrame({ ...base, cam: lookAt(scale(normalize(sunAt), -20000), sunAt, [0, 0, 1], 58), light: eye(1) });
  assert.equal(behind.glare, null);
  // (A place where the Sun is a few degrees up: a quarter turn from under it, less a little.)
  const s = normalize(sunAt), east = normalize(cross([0, 0, 1], s)), up = normalize(add(scale(east, Math.cos(3 * RAD)), scale(s, Math.sin(3 * RAD))));
  const low = makeFrame({ ...base, cam: lookAt(scale(up, A.R_EARTH + 0.002), add(scale(up, A.R_EARTH + 0.002), s), up, 58), light: eye(1) }).glare!;
  assert.ok(low && low.E[0] < 0.9 && low.E[0] > 0.05 && low.E[0] > 2 * low.E[2], `the low Sun's glare through the air: ${low?.E}`);
  // From Neptune under the eye: the Sun small and still dazzling (its light there as the eye takes it).
  const nep = worldOf('neptune'), S = nep.light(A.moment(date).jdTT);
  const n = makeFrame({ ...WH, cam: camOver(nep.R, 30, 10, 3 * nep.R, nep.sun(A.moment(date).jdTT), 58), date, textures: {}, world: nep, air: null, light: eye(S) }).glare!;
  assert.ok(n && n.E[1] > 0.3 && n.E[1] < 0.75, `${n?.E}`);
});

test("the light a column of air lets through: none of it lost above the air, red left of the low Sun's", () => {
  const up: Vec3 = [0, 0, 1], eyeAt: Vec3 = [0, 0, A.R_EARTH + 0.002];
  const zen = L.throughAir(EARTH_AIR, eyeAt, up), hor = L.throughAir(EARTH_AIR, eyeAt, normalize([1, 0, 0.02]));
  assert.ok(zen[0] > 0.88 && zen[2] > 0.7 && zen[2] < zen[0], `overhead: ${zen}`);
  assert.ok(hor[0] < 0.6 && hor[2] < 0.1 * hor[0] + 0.05 && hor[0] > hor[1] && hor[1] > hor[2], `at the horizon: ${hor}`);
  assert.deepEqual(L.throughAir(EARTH_AIR, [0, 0, A.R_EARTH + 500], up), [1, 1, 1]);
  assert.deepEqual(L.throughAir({ ...EARTH_AIR, on: false }, eyeAt, up), [1, 1, 1]);
});

test('how bright it is there, in words', () => {
  assert.equal(lightText(1), 'Light here: the Earth’s sunlight');
  assert.equal(lightText(315452), 'Light here: 315,000 × the Earth’s sunlight');
  assert.equal(lightText(2.04), 'Light here: 2 × the Earth’s sunlight');
  assert.equal(lightText(0.43), 'Light here: 0.43 × the Earth’s sunlight');
  assert.equal(lightText(1 / 903), 'Light here: 1/900 of the Earth’s sunlight');
  assert.equal(lightText(0), '');
  assert.equal(lightText(NaN), '');
});

test("the camera's settings: kept and cleaned; a look kept before the cameras shows as it did (everything visible)", () => {
  assert.equal(DEFAULT_SETTINGS.camera, 'eye');
  assert.deepEqual(CAMERAS.map((c) => c.id), ['eye', 'true', 'visible']);
  const c = cleanSettings({ camera: 'true', trueStops: 99, glare: -3, trueSky: 1, starFace: false }, 0);
  assert.deepEqual([c.camera, c.trueStops, c.glare, c.trueSky, c.starFace], ['true', TRUE_STOPS.max, 0, DEFAULT_SETTINGS.trueSky, false]);
  assert.equal(cleanSettings({ camera: 'sunny' }, 0).camera, 'eye');
  assert.equal(cleanSettings({}, 0).camera, 'eye', 'settings kept before the cameras: the eye');
  for (const k of ['camera', 'trueStops', 'trueSky', 'glare', 'starFace'] as const) assert.ok((PLANET_LOOK_KEYS as readonly string[]).includes(k), k);
  const before = planetLookOf(DEFAULT_SETTINGS) as Record<string, unknown>;
  const { camera, trueStops, trueSky, glare, starFace, ...asKept } = before;
  void camera; void trueStops; void trueSky; void glare; void starFace;
  const looks = cleanLooks([{ name: 'Old', look: asKept }, { name: 'New', look: { ...asKept, camera: 'true', trueStops: 15 } }]);
  assert.equal(looks[0].look.camera, 'visible');
  assert.deepEqual([looks[1].look.camera, looks[1].look.trueStops], ['true', 15]);
  for (const m of TRUE_MARKS) assert.ok(m.stops >= TRUE_STOPS.min && m.stops <= TRUE_STOPS.max);
  assert.equal(TRUE_MARKS.find((m) => m.id === 'earth')!.stops, 0);
});
