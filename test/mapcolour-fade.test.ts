// Satellite colours close in (Map Studio, D4011): colours that arrive on a grid already drawn come in over a moment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coloursComeIn, COLOURS_IN_MS } from '../src/ui/mapcolour-fade.ts';
import type { DetailGrid } from '../src/terrain/detail.ts';

const grid = (): DetailGrid => ({ width: 2, height: 2, step: 1, data: new Float32Array(4), west: 0, north: 0, dLon: 1, dLat: 1, z: 5, key: 'g' }) as unknown as DetailGrid;

test('colours arriving on a grid already drawn come in over a moment; a grid first drawn with them has them at once', () => {
  const seen = grid(), fresh = grid(), under = grid();
  // Drawn without colours: nothing to come in, nothing to wait for.
  assert.deepEqual(coloursComeIn([seen, under], 1000), { fades: [1, 1], key: '', coming: false });
  // Its colours arrive; another grid is first drawn with its colours on.
  seen.colour = new Uint8Array(16); fresh.colour = new Uint8Array(16);
  const start = coloursComeIn([seen, fresh, under], 2000);
  assert.deepEqual(start.fades, [0, 1, 1]);
  assert.ok(start.coming && start.key.startsWith('|in:0,64'));
  const half = coloursComeIn([seen, fresh, under], 2000 + COLOURS_IN_MS / 2);
  assert.ok(Math.abs(half.fades[0] - 0.5) < 1e-9 && half.coming);
  const late = coloursComeIn([seen, fresh, under], 2000 + COLOURS_IN_MS / 2 + 50);
  assert.ok(late.fades[0] > half.fades[0] && late.key !== half.key, 'further in, another picture');
  assert.deepEqual(coloursComeIn([seen, fresh, under], 2000 + COLOURS_IN_MS), { fades: [1, 1, 1], key: '', coming: false });
  // Taken off (another colour choice) and put on again: they come in again; never more than three grids.
  delete seen.colour;
  coloursComeIn([seen], 5000);
  seen.colour = new Uint8Array(16);
  assert.equal(coloursComeIn([seen], 6000).fades[0], 0);
  assert.equal(coloursComeIn([fresh, fresh, fresh, fresh], 7000).fades.length, 3);
});
