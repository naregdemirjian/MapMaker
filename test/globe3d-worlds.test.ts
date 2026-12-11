// The worlds the globe shows (D404): the planets where they are (oppositions as observed), how they turn (seasons on the
// IAU's poles: the equinoxes of Mars, Saturn and Uranus), and the views and frames made for them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iauAxes, planetFromSun, subSolarOn, toOwn, toWorld, worldOf, EARTH, PLANETS, WORLDS } from '../src/globe3d/worlds.ts';
import { moment, normalize, dot, len, R_EARTH, type Vec3 } from '../src/globe3d/astro.ts';
import { makeFrame, earthAxes, lookAt } from '../src/globe3d/scene.ts';
import { presetView } from '../src/globe3d/view.ts';
import * as C from '../src/globe3d/camera.ts';
import { cleanSettings, presetsFor, PRESETS, GLOBE_WORLDS } from '../src/globe3d/settings.ts';

const RAD = Math.PI / 180;
const jd = (iso: string) => moment(new Date(iso)).jdTT;
const OBL = 23.4392911 * RAD;
/** On the ecliptic's axes (the world's are the Earth's equator's). */
const ecliptic = (v: Vec3): Vec3 => [v[0], v[1] * Math.cos(OBL) + v[2] * Math.sin(OBL), -v[1] * Math.sin(OBL) + v[2] * Math.cos(OBL)];
const lonOf = (v: Vec3) => Math.atan2(v[1], v[0]) / RAD;

test('a world turned by the IAU: its axes at right angles, its pole where the IAU puts it', () => {
  for (const [ra, dec, w] of [[317.27, 54.43, 123.4], [40.59, 83.54, -10], [257.31, -15.18, 300]]) {
    const { frame: f, pole } = iauAxes(ra, dec, w);
    const rows: Vec3[] = [[f[0], f[1], f[2]], [f[3], f[4], f[5]], [f[6], f[7], f[8]]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) assert.ok(Math.abs(dot(rows[i], rows[j]) - (i === j ? 1 : 0)) < 1e-12);
    const want: Vec3 = [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
    assert.ok(len([pole[0] - want[0], pole[1] - want[1], pole[2] - want[2]]) < 1e-12);
    // (Right-handed, and toWorld undoes toOwn.)
    const x = rows[0], y = rows[1];
    assert.ok(dot([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], pole) > 0.999999);
    const v: Vec3 = [0.3, -0.5, 0.8], back = toWorld(f, toOwn(f, v));
    assert.ok(len([back[0] - v[0], back[1] - v[1], back[2] - v[2]]) < 1e-12);
  }
});

test('the Earth as a world turns as the globe has always turned it, and its Sun stands where it did', () => {
  for (const iso of ['2026-03-20T12:00:00Z', '2026-12-10T06:30:00Z']) {
    const m = moment(new Date(iso));
    const a = EARTH.axes(m.jdTT).frame, b = earthAxes(m.gmst);
    // (Within 1e-5: a few tens of metres on the ground; the two reckon the clocks' difference, ΔT, from the year a little apart.)
    a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-5, `${iso}: ${i}: ${v - b[i]}`));
  }
  // On 10 December the Sun stands over 22.9° S, and at noon (UTC) a little west of Greenwich (the equation of time).
  const [lon, lat] = subSolarOn(EARTH, jd('2026-12-10T12:00:00Z'));
  assert.ok(Math.abs(lat + 22.93) < 0.1 && lon < 0 && lon > -3, `${lon}, ${lat}`);
});

test('the planets where they are: their oppositions, as observed, fall within a day', () => {
  // (At opposition a planet stands opposite the Sun in the sky: their ecliptic longitudes 180° apart, seen from here.)
  const seen: Array<[string, string]> = [
    ['mars', '2025-01-16T02:32:00Z'], ['jupiter', '2024-12-07T20:00:00Z'], ['jupiter', '2026-01-10T08:00:00Z'],
    ['saturn', '2025-09-21T04:00:00Z'], ['uranus', '2024-11-17T00:00:00Z'], ['neptune', '2025-09-23T00:00:00Z'],
  ];
  for (const [id, iso] of seen) {
    const t = jd(iso), p = planetFromSun(id as 'mars', t), e = planetFromSun('earth', t);
    const from = ecliptic([p[0] - e[0], p[1] - e[1], p[2] - e[2]]), sun = ecliptic([-e[0], -e[1], -e[2]]);
    const apart = ((lonOf(from) - lonOf(sun)) % 360 + 360) % 360;
    assert.ok(Math.abs(apart - 180) < 1, `${id} ${iso}: ${apart.toFixed(2)}°`);
  }
});

test('the planets turn on the right poles: their seasons (the Sun over the equator at their equinoxes)', () => {
  const lat = (id: string, iso: string) => subSolarOn(worldOf(id), jd(iso))[1];
  // Mars's northern spring began on 12 November 2024 (Mars year 38); by February the Sun stood well north.
  assert.ok(Math.abs(lat('mars', '2024-11-12T12:00:00Z')) < 1.5);
  assert.ok(lat('mars', '2025-02-20T00:00:00Z') > 12);
  // Saturn's equinoxes (its rings edge-on to the Sun): 11 August 2009 and 6 May 2025; since then lit from the south.
  assert.ok(Math.abs(lat('saturn', '2009-08-11T00:00:00Z')) < 0.5);
  assert.ok(Math.abs(lat('saturn', '2025-05-06T00:00:00Z')) < 0.5);
  assert.ok(lat('saturn', '2026-12-10T00:00:00Z') < -5);
  // Uranus's equinox of 7 December 2007; toward its northern solstice (2030) since.
  assert.ok(Math.abs(lat('uranus', '2007-12-07T00:00:00Z')) < 1);
  assert.ok(lat('uranus', '2026-12-10T00:00:00Z') > 60);
  // Jupiter and Venus lean little; Neptune's southern summer wanes.
  assert.ok(Math.abs(lat('jupiter', '2026-12-10T00:00:00Z')) < 3.2 && Math.abs(lat('venus', '2026-12-10T00:00:00Z')) < 2.7);
  assert.ok(lat('neptune', '2026-12-10T00:00:00Z') < -15);
});

test("each planet's views are lit, and Saturn's whole planet shows its rings whole, from the side the Sun lights", () => {
  const t = Date.parse('2026-12-10T00:00:00Z');
  for (const w of PLANETS) {
    const s = normalize(toOwn(w.axes(moment(new Date(t)).jdTT).frame, w.sun(moment(new Date(t)).jdTT)));
    const lit = (v: C.View) => dot(normalize(v.pos), s);
    assert.ok(lit(presetView('photo', t, w)) > 0.3, `${w.name}: the whole planet mostly day`);
    assert.ok(lit(presetView('down', t, w)) > 0.7, `${w.name}: looking down on the afternoon`);
    assert.ok(presetView('moon', t, w).pos.every((x, i) => x === presetView('photo', t, w).pos[i]), `${w.name}: no Moon, the whole planet`);
    for (const p of ['photo', 'station', 'down', 'sun'] as const) assert.ok(C.sound(presetView(p, t, w)), `${w.name} ${p}`);
  }
  const sat = worldOf('saturn'), v = presetView('photo', t, sat);
  const d = len(v.pos) / R_EARTH;          // (the camera in the Earth's units: the planet's radius 1)
  assert.ok(Math.asin(sat.ring!.outer / d) / RAD < v.fov / 2 * 0.9, 'the rings within the picture');
  const sun = toOwn(sat.axes(jd('2026-12-10T00:00:00Z')).frame, sat.sun(jd('2026-12-10T00:00:00Z')));
  assert.ok(Math.sign(v.pos[2]) === Math.sign(sun[2]) && Math.abs(v.pos[2] / len(v.pos)) > 0.3, 'seen open, from the lit side');
});

test('a frame of another world: its kind, size, turning and rings; no Moon; no air where it has none', () => {
  const date = new Date('2026-12-10T00:00:00Z');
  const cam = lookAt([0, -20000, 3000], [0, 0, 0]);
  const merc = worldOf('mercury');
  const f = makeFrame({ W: 64, H: 36, cam, date, world: merc, textures: {} });
  assert.equal(f.planet.kind, 5);
  assert.equal(f.atmosphere.on, false);
  assert.equal(f.atmosphere.Rg, merc.R);
  assert.equal(f.moon, null);
  const sat = worldOf('saturn');
  const g = makeFrame({ W: 64, H: 36, cam, date, world: sat, textures: {}, look: { ring: { inner: 1.24, outer: 2.27, opacity: 0.95, color: [1, 1, 1] } } });
  const a = sat.axes(moment(date).jdTT);
  assert.deepEqual(g.planet.pole, a.pole);
  assert.ok(g.look.ring && g.look.ring.outer === 2.27);
  // (Its Sun 9.5 to 10 au away: the Sun's disc a tenth of the Earth's.)
  assert.ok(g.atmosphere.sunAng < 0.00465 / 9 && g.atmosphere.sunAng > 0.00465 / 10.2, `${g.atmosphere.sunAng}`);
  // The Earth's frame as before: the Moon there, the sidereal axes.
  const e = makeFrame({ W: 64, H: 36, cam, date, textures: {} });
  assert.ok(e.moon && e.planet.kind === 0 && e.atmosphere.Rg === R_EARTH);
});

test("the studio's worlds: the Earth's six views, the others' four (three without air); a world kept is a world listed", () => {
  assert.deepEqual(presetsFor('earth'), PRESETS);
  for (const w of GLOBE_WORLDS.filter((x) => x.id !== 'earth')) {
    assert.deepEqual(presetsFor(w.id).map((p) => p.id), w.air ? ['photo', 'station', 'down', 'sun'] : ['photo', 'station', 'down']);
  }
  assert.deepEqual(WORLDS.map((w) => w.id), GLOBE_WORLDS.map((w) => w.id));
  assert.deepEqual(WORLDS.map((w) => !!w.air), GLOBE_WORLDS.map((w) => w.air));
  assert.equal(cleanSettings({ world: 'saturn' }, 0).world, 'saturn');
  assert.equal(cleanSettings({ world: 'pluto' }, 0).world, 'earth');
  assert.equal(cleanSettings({}, 0).world, 'earth');
});
