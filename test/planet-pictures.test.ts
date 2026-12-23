// (D693) Which pictures of a planet's history a shot shows: its climates and colours are worked out for those alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { picturesShown } from '../src/presentation/export-driver.ts';
import { defaultShot, type ShotSettings } from '../src/presentation/sequence.ts';
import { instantOfAge } from '../src/terrain/paleo.ts';
import { gregorian } from '../src/core-time/index.ts';
import type { Instant } from '../src/core-time/index.ts';

const set = { ages: [0, 25, 50, 75, 100] };
const shot = (from: Instant, to: Instant, seconds: number): ShotSettings => defaultShot('map', { lon: 0, lat: 0, zoom: 1, rotation: 0, projection: 'equirectangular' }, from, to, 24, seconds);
const seen = (s: ShotSettings | null) => picturesShown(set, s).map((x) => (x ? 1 : 0)).join('');
const year = (y: number) => gregorian.fromCivil({ year: y });

test('a still or a film in a story\'s years shows the planet\'s today alone', () => {
  assert.equal(seen(shot(year(1431), year(1431), 0)), '10000');
  assert.equal(seen(shot(year(-3000), year(2000), 10)), '10000');
});
test('a moment of its history shows the pictures either side of it; a film through it every one it passes', () => {
  assert.equal(seen(shot(instantOfAge(60), instantOfAge(60), 0)), '10110', 'today\'s too, to fall back on');
  assert.equal(seen(shot(instantOfAge(60), instantOfAge(0), 5)), '11110');
  assert.equal(seen(null), '11111', 'with no shot, all of them');
});
