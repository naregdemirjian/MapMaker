// A country's label put by hand and turned (D566, looks-55): its place and turn kept with the country, checked; the
// box it takes; picking it up and its handle that turns it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelPlaceOf, turnedBox, onTurnedLabel, turnHandleAt, turnTowards, LABEL_PLACE_KEYS } from '../src/render-engine/label-style.ts';
import { groupStyle } from '../src/domain/group-looks.ts';

test('a label put by hand: its place and turn checked, anything broken left out', () => {
  assert.deepEqual(labelPlaceOf({ at: [12.5, 41.9], angle: 30 }), { at: [12.5, 41.9], angle: 30 });
  assert.deepEqual(labelPlaceOf({}), { at: null, angle: 0 });
  assert.deepEqual(labelPlaceOf(null), { at: null, angle: 0 });
  assert.equal(labelPlaceOf({ at: [0, 120] as [number, number] }).at, null, 'no latitude past the pole');
  assert.equal(labelPlaceOf({ at: ['x', 2] as unknown as [number, number] }).at, null);
  assert.equal(labelPlaceOf({ angle: 270 }).angle, -90, 'a turn kept between -180 and 180');
  assert.deepEqual([...LABEL_PLACE_KEYS], ['at', 'angle']);
});

test("a group's label settings never carry a place or a turn (each member's own)", () => {
  const g = groupStyle({ style: JSON.stringify({ label: { uppercase: true, at: [1, 2], angle: 20, text: 'X' } }) });
  assert.deepEqual(g.label, { uppercase: true });
});

test('a turned label: its box, picked up on it, its handle past its end', () => {
  assert.deepEqual(turnedBox(100, 50, 40, 10, 0), [80, 45, 120, 55]);
  const b = turnedBox(100, 50, 40, 10, 90);
  assert.ok(Math.abs(b[0] - 95) < 1e-9 && Math.abs(b[1] - 30) < 1e-9 && Math.abs(b[2] - 105) < 1e-9 && Math.abs(b[3] - 70) < 1e-9, 'turned upright');
  assert.ok(onTurnedLabel(100, 68, 100, 50, 40, 10, 90), 'on it, turned');
  assert.ok(!onTurnedLabel(118, 50, 100, 50, 40, 10, 90), 'beside it, turned');
  assert.ok(onTurnedLabel(118, 50, 100, 50, 40, 10, 0), 'on it, level');
  const h = turnHandleAt(100, 50, 40, 10, 0);
  assert.deepEqual(h, [130, 50]);
  const hv = turnHandleAt(100, 50, 40, 10, 90);
  assert.ok(Math.abs(hv[0] - 100) < 1e-9 && Math.abs(hv[1] - 80) < 1e-9, 'below it when turned a quarter');
  assert.equal(turnTowards(130, 52, 100, 50), 0, 'near level: level');
  assert.equal(turnTowards(100, 80, 100, 50), 90);
  assert.equal(turnTowards(130, 70, 100, 50, true), 30, 'in steps of 15° with Shift');
});
