// The drawn parts of a look (D631): water lining, compass rose, grid, measured lines, a glow on bright roads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, flatOf, setFlat, NO_MARKS, UNITS } from '../src/domain/flat.ts';
import { seaDistance } from '../src/domain/flat-ground.ts';
import { gridStep } from '../src/domain/flat-marks.ts';
import { lookKey } from '../src/render-engine/flat-draw.ts';

function map() {
  const w = new World(); cmd.seedProject(w, 'Marks');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  return { w, id, f: () => flatOf(w.get('map_space', id))! };
}

test('a map made before has no drawn parts; a map newly set to a look takes that look\'s; one already in it keeps its own', () => {
  const { w, id, f } = map();
  assert.deepEqual(f().marks, NO_MARKS);
  setFlat(w, id, { look: 'old' });
  assert.deepEqual(f().marks, { ...NO_MARKS, lining: true, rose: true, hachures: true });
  setFlat(w, id, { marks: { rose: false } });
  setFlat(w, id, { look: 'old' }); // already in it: nothing is turned on again
  assert.deepEqual(f().marks, { ...NO_MARKS, lining: true, hachures: true });
  setFlat(w, id, { look: 'blueprint' });
  assert.deepEqual(f().marks, { ...NO_MARKS, grid: true, measures: true });
  setFlat(w, id, { look: 'film' });
  assert.deepEqual(f().marks, { ...NO_MARKS, glow: true });
  setFlat(w, id, { look: 'topographic' });
  assert.deepEqual(f().marks, NO_MARKS);
});

test('settings kept without drawn parts, or with rubbish, read as all off', () => {
  const { w, id, f } = map();
  const sp = w.get('map_space', id)!, st = JSON.parse(sp.settings);
  delete st.flat.marks;
  const bad = { ...sp, settings: JSON.stringify({ ...st, flat: { ...st.flat, marks: { rose: 'yes', grid: 1, glow: true } } }) };
  assert.deepEqual(flatOf(bad)!.marks, { ...NO_MARKS, glow: true });
  assert.deepEqual(f().marks, NO_MARKS);
});

test('the glow is part of the look\'s word, so the pictures kept of the roads are drawn again', () => {
  const a = lookKey(null, { look: 'film', own: '' }), b = lookKey(null, { look: 'film', own: '', marks: { glow: true } });
  assert.notEqual(a, b);
  assert.equal(lookKey(null, { look: 'film', own: '', marks: { glow: false } }), a);
});

test('the grid keeps to round lengths of the unit, about as far apart as asked', () => {
  const m = UNITS[0];
  for (const mpp of [0.05, 0.3, 1, 7.7, 130]) {
    const s = gridStep(mpp, 56, m), px = s / mpp;
    assert.ok(px > 56 / 2.1 && px < 56 * 2.1, `${mpp}: ${px}`);
    const p = 10 ** Math.floor(Math.log10(s)); assert.ok([1, 2, 5].includes(Math.round(s / p)), `${s}`);
  }
});

test('the sea\'s distance from land: land -1, sea by its way to the nearest land', () => {
  const cols = 9, rows = 3, h = new Float32Array(cols * rows).fill(-10);
  for (let r = 0; r < rows; r++) h[r * cols] = 5; // land along the west edge
  const d = seaDistance({ cols, rows, cell: 10, h }, 0);
  assert.equal(d.h[0], -1);
  assert.ok(Math.abs(d.h[1] - 10) < 1e-3 && Math.abs(d.h[4] - 40) < 1e-3, `${d.h[1]} ${d.h[4]}`);
  assert.ok(Math.abs(d.max - 80) < 1e-3);
  assert.ok(seaDistance({ cols, rows, cell: 10, h: new Float32Array(cols * rows).fill(-1) }, 0).h[0] >= 1e7, 'no land: far');
});
