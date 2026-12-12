// A number painted over the map (D405): how dense.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { heightsOf } from '../src/domain/flat-ground.ts';
import { paintOf, denseAt, builtAt, painted, paintDense, clearPaint, PAINT_CELLS } from '../src/domain/flat-paint.ts';

const project = (ground = false) => { const w = new World(); cmd.seedProject(w, 'Paint'); const id = createFlatPlan(w, { name: 'City', width: 4800, height: 2400, ground }).result; return { w, id }; };

test('unpainted: 100 everywhere; a stroke lowers the cells under it, softly at its edge; undo; clear', () => {
  const { w, id } = project();
  const p = paintOf(w, id)!;
  assert.deepEqual([p.cols, p.rows, p.cell, p.x0, p.y0, p.any], [PAINT_CELLS, PAINT_CELLS / 2, 50, -2400, 1200, false]);
  assert.equal(denseAt(p, 0, 0), 1);
  assert.equal(builtAt(p, 12, 34, 1), true);
  assert.equal(paintOf(w, 'none'), null);
  assert.equal(denseAt(null, 0, 0), 1);
  // A stroke 400 m wide along the middle, to 30 %.
  const r = paintDense(w, id, [[-1000, 0], [1000, 0]], 200, 30);
  assert.equal(r.label, 'Paint how dense: 30 %');
  const q = paintOf(w, id)!;
  assert.ok(q.any);
  assert.ok(Math.abs(denseAt(q, 0, 0) - 0.3) < 0.01, 'the middle of the stroke');
  assert.ok(Math.abs(denseAt(q, 900, 25) - 0.3) < 0.01);
  assert.equal(denseAt(q, 0, 600), 1, 'away from it nothing changed');
  assert.equal(denseAt(q, 2000, 0), 1);
  const edge = denseAt(q, 0, 175);
  assert.ok(edge > 0.35 && edge < 0.95, `soft at the edge (${edge})`);
  // A second stroke over it raises it again; 0 clears a place of buildings altogether.
  paintDense(w, id, [[0, 0]], 150, 100);
  assert.ok(denseAt(paintOf(w, id)!, 0, 0) > 0.99);
  paintDense(w, id, [[-2000, -900]], 200, 0);
  assert.equal(denseAt(paintOf(w, id)!, -2000, -900), 0);
  assert.equal(builtAt(paintOf(w, id)!, -2000, -900, 1), false);
  // One undo takes a stroke back; clearing takes all, and can be undone.
  w.applyDiffs(invertDiffs(paintDense(w, id, [[1500, 800]], 300, 10).diffs));
  assert.equal(denseAt(paintOf(w, id)!, 1500, 800), 1);
  const c = clearPaint(w, id);
  assert.equal(paintOf(w, id)!.any, false);
  w.applyDiffs(invertDiffs(c.diffs));
  assert.ok(Math.abs(denseAt(paintOf(w, id)!, 900, 25) - 0.3) < 0.01);
  clearPaint(w, id);
  assert.throws(() => clearPaint(w, id), /Nothing is painted/);
});

test('by lot: so many in a hundred are built, the same for the same place and try; the brush is never finer than the grid', () => {
  const { w, id } = project();
  paintDense(w, id, [[-2400, -1200], [2400, 1200], [2400, -1200], [-2400, 1200]], 5000, 40);
  const p = paintOf(w, id)!;
  let built = 0, n = 0;
  for (let x = -2000; x < 2000; x += 37) for (let y = -1000; y < 1000; y += 41) { n++; if (builtAt(p, x, y, 1)) built++; }
  assert.ok(Math.abs(built / n - 0.4) < 0.03, `near 40 in a hundred (${(built / n).toFixed(3)})`);
  assert.equal(builtAt(p, 10, 10, 1), builtAt(p, 10, 10, 1));
  let other = 0;
  for (let x = -2000; x < 2000; x += 37) if (builtAt(p, x, 0, 1) !== builtAt(p, x, 0, 2)) other++;
  assert.ok(other > 20, 'another try, another draw');
  // A brush of 1 m still paints the cell it is in.
  const v = painted(paintOf(w, id)!, [[25, 25]], 1, 0);
  assert.ok(v.some((x) => x < 40));
});

test('the paint is not the ground: a map with ground keeps its heights, and its paint', () => {
  const { w, id } = project(true);
  const before = heightsOf(w, id)!, h = Array.from(before.h.slice(0, 50));
  paintDense(w, id, [[0, 0]], 400, 20);
  const after = heightsOf(w, id)!;
  assert.deepEqual(Array.from(after.h.slice(0, 50)), h);
  assert.equal(after.cols, before.cols);
  assert.ok(Math.abs(denseAt(paintOf(w, id)!, 0, 0) - 0.2) < 0.01);
});
