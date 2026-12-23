// A date drawn to the nearest of some (D201).
import test from 'node:test';
import assert from 'node:assert/strict';
import { snap } from '../src/ui/timeline-layout.ts';

test('timeline: a value snaps to the nearest of some values within reach, else stays', () => {
  const at = [10, 50, 53, 200];
  assert.equal(snap(12, at, 5), 10);
  assert.equal(snap(51.4, at, 5), 50);
  assert.equal(snap(51.6, at, 5), 53);
  assert.equal(snap(100, at, 5), 100);
  assert.equal(snap(204, at, 5), 200);
  assert.equal(snap(7, [], 5), 7);
});
