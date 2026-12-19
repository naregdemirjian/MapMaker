// (D619, flatcity-92) The tools' boxes in the map's unit: metres untouched, feet on maps in feet or miles, yards, own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, unitOf, fieldUnit, toField, fromField } from '../src/domain/flat.ts';

test('the boxes\' unit follows the map\'s: metres as they were, feet for feet and miles, yards, an own unit', () => {
  const [m, mi, ft, yd] = UNITS;
  assert.deepEqual(fieldUnit(m), { short: 'm', metres: 1 });
  assert.deepEqual(fieldUnit(mi), { short: 'ft', metres: 0.3048 });
  assert.deepEqual(fieldUnit(ft), { short: 'ft', metres: 0.3048 });
  assert.deepEqual(fieldUnit(yd), { short: 'yd', metres: 0.9144 });
  assert.deepEqual(fieldUnit(null), { short: 'm', metres: 1 });
  const own = fieldUnit(unitOf({ id: 'own', name: 'cubit', short: 'cubit', metres: 0.45 }));
  assert.deepEqual(own, { short: 'cubit', metres: 0.45 });
  // Metres pass through untouched (no rounding on a map in metres).
  assert.equal(toField(3.14159, fieldUnit(m)), 3.14159);
  assert.equal(fromField(3.14159, fieldUnit(m)), 3.14159);
  // Feet: typed 12 is kept as 3.6576 m and shown again as 12.
  const f = fieldUnit(ft);
  assert.equal(fromField(12, f), 12 * 0.3048);
  assert.equal(toField(fromField(12, f), f), 12);
  assert.equal(toField(8, f), 26.25, 'a road 8 m wide reads 26.25 ft');
  assert.equal(toField(9, own), 20);
});

test('(D619, planets-38) the Planet Studio picture is worked out at the size it is shown, 720 to 1,440 across', async () => {
  const { pictureWidth } = await import('../src/ui/studio-size.ts');
  assert.equal(pictureWidth(400, 1), 720);
  assert.equal(pictureWidth(1262, 1), 1260);
  assert.equal(pictureWidth(1262, 2), 1440);
});
