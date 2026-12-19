// Strokes of the sculpting brush chosen again (D565, mapstudio-56): which one a click finds, and moving or resizing
// one whole.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strokeAtScreen, strokeDistance, movedPath, scaledStroke, strokeCentre, resizeHandle } from '../src/terrain/stroke-edit.ts';
import type { TerrainStamp, SculptTool } from '../src/terrain/sculpt.ts';

// A plain projection: 10 pixels a degree, east to the right, north up.
const proj = ([lon, lat]: [number, number]): [number, number] => [500 + lon * 10, 500 - lat * 10];
const st = (id: string, tool: SculptTool, path: Array<[number, number]>, radiusKm = 50): TerrainStamp => ({ id, tool, path, radiusKm, strength: 1000, seed: 1, from: null });

test('a click finds the stroke near its line, the last made on top, and leaves rivers and craters of disasters out', () => {
  const range = st('range', 'mountains', [[0, 0], [10, 0]]);
  const island = st('island', 'coast-land', [[20, 0], [30, 0], [30, 10], [20, 10]]);
  const river = st('river', 'river', [[0, 0], [10, 0]]);
  const pxPerKm = 10 / 111;
  assert.equal(strokeAtScreen([range], proj, proj([5, 0.3]), pxPerKm), 'range');
  assert.equal(strokeAtScreen([range], proj, proj([5, 3]), pxPerKm), null, 'far from its line');
  assert.equal(strokeAtScreen([range, island], proj, proj([25, 5]), pxPerKm), 'island', 'inside an outline');
  assert.equal(strokeDistance(island, proj, proj([25, 5])), 0);
  assert.equal(strokeAtScreen([range, river], proj, proj([5, 0]), pxPerKm), 'range', 'the river is passed over');
  const later = st('later', 'raise', [[5, 0]]);
  assert.equal(strokeAtScreen([range, later], proj, proj([5, 0]), pxPerKm), 'later', 'the last made is on top');
  assert.equal(strokeAtScreen([range, later], proj, proj([5, 0]), pxPerKm, new Set(['later'])), 'range', 'a crater of a disaster is left out');
  // (A wide brush is found further from its line: two fifths of its width.)
  assert.equal(strokeAtScreen([st('wide', 'raise', [[0, 0]], 500)], proj, proj([1.5, 0]), pxPerKm), 'wide');
  assert.equal(strokeAtScreen([range], () => null, [0, 0], pxPerKm), null, 'out of sight');
});

test('a stroke moved keeps its shape; across the date line too', () => {
  assert.deepEqual(movedPath([[0, 0], [10, 5]], 3, -2), [[3, -2], [13, 3]]);
  const m = movedPath([[175, 0], [-175, 0]], 10, 0);
  assert.deepEqual(m, [[-175, 0], [-165, 0]]);
  assert.ok(movedPath([[0, 85]], 0, 20)[0][1] < 90, 'kept off the pole');
});

test('a stroke resized grows about its middle, its brush with it', () => {
  assert.deepEqual(strokeCentre([[0, 0], [10, 4]]), [5, 2]);
  const r = scaledStroke([[0, 0], [10, 4]], 50, 2);
  assert.deepEqual(r.path, [[-5, -2], [15, 6]]);
  assert.equal(r.radiusKm, 100);
  const across = scaledStroke([[170, 0], [-170, 0]], 50, 0.5);
  assert.deepEqual(across.path.map(([lon]) => Math.round(lon)), [175, -175], 'about its middle at the date line');
  assert.equal(scaledStroke([[0, 0]], 2, 0.1).radiusKm, 1, 'a brush of at least a kilometre');
  const h = resizeHandle([[0, 0], [10, 0]], proj, 20)!;
  assert.ok(h[0] > proj([10, 0])[0] && h[1] > proj([10, 0])[1], 'the handle below and right of it');
});
