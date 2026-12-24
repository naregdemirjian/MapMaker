import test from 'node:test';
import assert from 'node:assert/strict';
import { WispBody, WISPS, wispAt } from '../src/space/galaxy6-wisps.ts';

test('the wisps share each column of the broad dust out over the heights and keep its mass, and begin again beside themselves without a seam (D3017)', () => {
  const W = { ...WISPS, n: 64 }, { n, high, top, most } = W, w = new WispBody(W); w.work(0, 5000); w.work(5000, w.cells - 5000);
  const b = w.shared(), at = (i: number, j: number, k: number): number => (b[(k * n + ((j + n) % n)) * n + ((i + n) % n)]! * most) / 255, height = (k: number): number => (((k + 0.5) / high) * 2 - 1) * top, bells = Array.from({ length: high }, (_, k) => Math.exp(-0.5 * height(k) ** 2)), all = bells.reduce((s, v) => s + v, 0);
  let spread = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let sum = 0, two = 0; for (let k = 0; k < high; k++) { const v = at(i, j, k); sum += (bells[k]! * v) / all; two += (bells[k]! * v * v) / all; }
    assert.ok(Math.abs(sum - 1) < 0.02, `column ${i}, ${j} holds ${sum}`); spread += Math.sqrt(Math.max(two - sum * sum, 0)) / (n * n);
  }
  assert.ok(spread > 0.3, `clouds at unequal heights (${spread})`);
  // over the edge a step is no larger than elsewhere
  const step = (i: number): number => { let s = 0; for (let k = 0; k < high; k++) for (let j = 0; j < n; j++) s += Math.abs(at(i + 1, j, k) - at(i, j, k)); return s / (high * n); }, within = [10, 20, 30, 40, 50].map(step), mean = within.reduce((s, v) => s + v, 0) / 5;
  assert.ok(step(n - 1) < 1.4 * mean, `a seam: ${step(n - 1)} against ${mean}`);
});

test('two galaxies have their wisps laid at another place and turn', () => {
  const a = wispAt(1), b = wispAt(2); assert.notDeepEqual(a, b); assert.deepEqual(a, wispAt(1));
  for (const [x, y, u, v] of [a, b]) { assert.ok(Math.abs(Math.hypot(x, y) * WISPS.side - 1) < 1e-9); assert.ok(u >= 0 && u < 1 && v >= 0 && v < 1); }
});
