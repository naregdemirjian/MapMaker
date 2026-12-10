// The globe's astronomy (D400): the Sun and the Moon where they really are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moment, shadowAxisHit, gmst, julianDay, R_EARTH, normalize } from '../src/globe3d/astro.ts';

const RAD = Math.PI / 180;
const kmBetween = (a: [number, number], b: [number, number]) => {
  const c = Math.sin(a[1] * RAD) * Math.sin(b[1] * RAD) + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((a[0] - b[0]) * RAD);
  return Math.acos(Math.min(1, c)) * R_EARTH;
};

test("a total eclipse's shadow falls where NASA puts its greatest eclipse (within 60 km)", () => {
  // NASA's points of greatest eclipse: time (UT), longitude, latitude.
  const cases: [string, number, number][] = [
    ['2024-04-08T18:17:20Z', -104.14, 25.29], ['2017-08-21T18:25:32Z', -87.67, 36.97],
    ['1999-08-11T11:03:04Z', 24.30, 45.07], ['2026-08-12T17:46:06Z', -25.24, 65.22],
  ];
  for (const [iso, lon, lat] of cases) {
    const hit = shadowAxisHit(moment(new Date(iso)));
    assert.ok(hit, `${iso}: the shadow's axis meets the Earth`);
    assert.ok(kmBetween(hit, [lon, lat]) < 60, `${iso}: ${kmBetween(hit, [lon, lat]).toFixed(0)} km off`);
  }
});

test('the Sun is over the tropics at the solstices and over the equator at the equinoxes', () => {
  const dec = (iso: string) => Math.asin(normalize(moment(new Date(iso)).sun)[2]) / RAD;
  assert.ok(Math.abs(dec('2026-06-21T08:24:00Z') - 23.44) < 0.05);
  assert.ok(Math.abs(dec('2026-12-21T20:50:00Z') + 23.44) < 0.05);
  assert.ok(Math.abs(dec('2026-03-20T14:46:00Z')) < 0.05);
});

test('sidereal time at the J2000 epoch, and the Moon at its distance', () => {
  assert.ok(Math.abs(gmst(2451545.0) / RAD - 280.46061837) < 1e-6);
  assert.equal(julianDay(new Date('2000-01-01T12:00:00Z')), 2451545.0);
  const r = Math.hypot(...moment(new Date('2026-12-10T00:00:00Z')).moon);
  assert.ok(r > 356000 && r < 407000, `the Moon at ${r.toFixed(0)} km`);
});
