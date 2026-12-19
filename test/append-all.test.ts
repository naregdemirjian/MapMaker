// (D606) Many changes held in one step: adding every country at once no longer overflows the stack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendAll } from '../src/ui/append-all.ts';

test('append all (D606): half a million items, where a spread push overflows', () => {
  const big = Array.from({ length: 500_000 }, (_, i) => i);
  assert.throws(() => { const a: number[] = []; a.push(...big); }, RangeError, 'the spread push overflows (as it did in the app)');
  const into = [-1];
  appendAll(into, big);
  assert.equal(into.length, 500_001);
  assert.equal(into[500_000], 499_999);
});
