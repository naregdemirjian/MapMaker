import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countryAt, pickedName, toPx, toLonLat, zoomAt, keepIn, WHOLE } from '../src/ui/country-pick.ts';
import type { CountryShape } from '../src/domain/countries.ts';

const sq = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const shape = (name: string, polygons: CountryShape['polygons'], of: string | null = null): CountryShape => ({ name, iso2: null, iso3: null, continent: 'Europe', subregion: '', nation: !of, of, colorGroup: 1, flag: null, polygons });

test('countries by place (D571): the country at a point, holes left out; a territory ticks its nation when listed with it', () => {
  // A country with a hole, a country in the hole, and an island territory of the first.
  const a = shape('Aland', [[sq(0, 0, 10, 10), sq(4, 4, 6, 6)]]);
  const b = shape('Bland', [[sq(4, 4, 6, 6)]]);
  const t = shape('Isle', [[sq(20, 0, 22, 2)], [sq(24, 0, 25, 1)]], 'Aland');
  const all = [a, b, t];
  assert.equal(countryAt(all, 1, 1)?.name, 'Aland');
  assert.equal(countryAt(all, 5, 5)?.name, 'Bland', 'in the hole: the other country');
  assert.equal(countryAt(all, 24.5, 0.5)?.name, 'Isle', 'its second island');
  assert.equal(countryAt(all, 15, 5), null, 'the sea');
  // Listed on their own, with their nation, or left out.
  assert.equal(pickedName(t, new Set(['Aland', 'Bland', 'Isle'])), 'Isle');
  assert.equal(pickedName(t, new Set(['Aland', 'Bland'])), 'Aland');
  assert.equal(pickedName(t, new Set(['Bland'])), null);
  assert.equal(pickedName(null, new Set(['Aland'])), null);
});

test("countries by place (D571): the small map's view: a place and its pixel agree; zooming keeps the pointer's place; never past the world", () => {
  const [x, y] = toPx(WHOLE, 420, 180, -52, -10);
  const [lon, lat] = toLonLat(WHOLE, 420, 180, x, y);
  assert.ok(Math.abs(lon + 52) < 1e-9 && Math.abs(lat + 10) < 1e-9);
  const z = zoomAt(WHOLE, 420, 180, x, y, 4);
  const [lon2, lat2] = toLonLat(z, 420, 180, x, y);
  assert.ok(z.k === 4 && Math.abs(lon2 + 52) < 1e-6 && Math.abs(lat2 + 10) < 1e-6, 'the place under the pointer stays');
  assert.deepEqual(keepIn({ k: 0.5, lon: 300, lat: 0 }, 420, 180), WHOLE, 'never smaller than the whole, nor moved off it');
  const far = keepIn({ k: 8, lon: 179, lat: 0 }, 420, 180);
  assert.ok(toPx(far, 420, 180, 180, 0)[0] >= 420 - 1e-9, 'the east edge not passed');
});
