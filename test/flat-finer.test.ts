// (D8017) Finer heights where the user works from near: a small brush makes a shape as small as itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { heightsOf, beginStroke, strokeTo, showStroke, commitStroke, sculptGround, applyRecipe, hasFineGround, FINE_F } from '../src/domain/flat-ground.ts';
import { surfaceAt, surfaceField } from '../src/domain/flat-surface.ts';

function make(): { w: World; id: string } {
  const w = new World();
  cmd.seedProject(w, 'Finer');
  return { w, id: createFlatPlan(w, { name: 'Region', width: 500000, height: 350000, ground: true }).result };
}
const near = (x: number, y: number, mpp = 20) => ({ box: [x - 900 * mpp, y - 500 * mpp, x + 900 * mpp, y + 500 * mpp] as [number, number, number, number], mpp });

test('a small brush from near makes a shape as small as the brush; from afar the cells take its mean', () => {
  const { w, id } = make();
  const hs0 = heightsOf(w, id, null)!, cell = hs0.cell;
  assert.equal(cell, 500);
  const [before] = surfaceAt(hs0, 1250, 750);
  const st = beginStroke(w, id, { brush: 'raise', radius: 300, strength: 100 }, near(1250, 750))!;
  assert.ok(st.fine, 'a fine stroke');
  assert.equal(st.hs.cell, cell / FINE_F);
  strokeTo(st, [1200, 750]); showStroke(w, id, st, strokeTo(st, [1300, 750]));
  const live = heightsOf(w, id, null)!;
  assert.equal(live.h, hs0.h, 'the cells stay while the stroke is drawn');
  const [up] = surfaceAt(live, 1250, 750);
  assert.ok(up - before > 20, `shown while drawn (${up - before})`);
  commitStroke(w, id, st);
  const hs = heightsOf(w, id, null)!;
  assert.ok(hasFineGround(w, id));
  const [mid] = surfaceAt(hs, 1250, 750), [side] = surfaceAt(hs, 1250 + 450, 750);
  assert.ok(Math.abs(mid - up) < 1, `kept as shown (${mid} against ${up})`);
  assert.ok(mid - before > 20 && Math.abs(side - before) < 3, `as small as the brush (${mid - before}, ${side - before})`);
  // The cells hold the mean of what was added.
  let sum = 0; for (let i = 0; i < hs.h.length; i++) sum += hs.h[i] - hs0.h[i];
  assert.ok(sum > 2 && sum < 100, `the cells took the mean (${sum})`);
  // Without the finer heights a cell could not hold it: the same brush from afar is far lower and wider.
  const w2 = make();
  sculptGround(w2.w, w2.id, { brush: 'raise', radius: 300, strength: 100, points: [[1200, 750], [1300, 750]] });
  const hc = heightsOf(w2.w, w2.id, null)!;
  assert.ok(!hasFineGround(w2.w, w2.id));
  assert.ok(surfaceAt(hc, 1250, 750)[0] - before < 0.6 * (mid - before));
});

test('a fine stroke is one step: undone it is gone to the last metre, and a wide brush is as before', () => {
  const { w, id } = make();
  const h0 = new Float32Array(heightsOf(w, id, null)!.h);
  const st = beginStroke(w, id, { brush: 'hills', radius: 800, strength: 60, seed: 3 }, near(0, 0))!;
  for (let k = 0; k <= 10; k++) strokeTo(st, [k * 300, k * 100]);
  const rec = commitStroke(w, id, st);
  assert.ok(hasFineGround(w, id));
  w.applyDiffs(invertDiffs(rec.diffs));
  assert.ok(!hasFineGround(w, id));
  assert.deepEqual(heightsOf(w, id, null)!.h, h0);
  w.applyDiffs(rec.diffs);
  assert.ok(hasFineGround(w, id));
  // A wide brush, or a view from afar: the stroke on the map's cells, as it always was.
  assert.ok(!beginStroke(w, id, { brush: 'raise', radius: 4000, strength: 100 }, near(0, 0))!.fine);
  assert.ok(!beginStroke(w, id, { brush: 'raise', radius: 300, strength: 100 }, near(0, 0, 200))!.fine);
  assert.ok(!beginStroke(w, id, { brush: 'raise', radius: 300, strength: 100 })!.fine);
  assert.ok(!beginStroke(w, id, { brush: 'raise', radius: 300, strength: 100, from: 1900 }, near(0, 0))!.fine);
});

test('levelling from near levels; a wide level brush takes the finer heights with it; a new ground lets them go', () => {
  const { w, id } = make();
  let st = beginStroke(w, id, { brush: 'raise', radius: 300, strength: 100 }, near(1250, 750))!;
  strokeTo(st, [1250, 750]); strokeTo(st, [2250, 750]);
  commitStroke(w, id, st);
  const top = surfaceAt(heightsOf(w, id, null)!, 1750, 750)[0];
  // A second fine stroke starts from what the first left.
  st = beginStroke(w, id, { brush: 'flatten', radius: 600, strength: 100 }, near(1250, 750))!;
  strokeTo(st, [1250, 3000]); for (let k = 0; k < 6; k++) { strokeTo(st, [1250 + k * 200, 750]); strokeTo(st, [2250 - k * 200, 760]); }
  commitStroke(w, id, st);
  const hs = heightsOf(w, id, null)!, out = { v: new Float32Array(25), sx: null, sy: null };
  surfaceField(hs, 1550, 850, 100, 5, 5, out);
  const level = surfaceAt(hs, 1250, 3000)[0];
  assert.ok(top - level > 50);
  for (const v of out.v) assert.ok(Math.abs(v - level) < 0.02 * (top - level), `level (${v} against ${level})`);
  // A wide level brush from afar over a fine shape.
  const b = make();
  st = beginStroke(b.w, b.id, { brush: 'raise', radius: 300, strength: 100 }, near(1250, 750))!;
  strokeTo(st, [1250, 750]); commitStroke(b.w, b.id, st);
  const peak = surfaceAt(heightsOf(b.w, b.id, null)!, 1250, 750)[0];
  const pts: Array<[number, number]> = [[-30000, 750]]; for (let k = 0; k < 5; k++) pts.push([20000, 750], [-20000, 750]);
  sculptGround(b.w, b.id, { brush: 'flatten', radius: 10000, strength: 100, points: pts });
  const after = heightsOf(b.w, b.id, null)!;
  assert.ok(Math.abs(surfaceAt(after, 1250, 750)[0] - surfaceAt(after, -30000, 750)[0]) < 0.03 * (peak - 20), 'levelled, the fine shape too');
  applyRecipe(b.w, b.id, 'hills', 7, 300);
  assert.ok(!hasFineGround(b.w, b.id));
});

test('the finer heights go with the map: a copy has them, a start saved of the map has them, a deleted map leaves none', async () => {
  const { copyMap, deleteMap } = await import('../src/domain/map-ops.ts');
  const { startOf, startFrom, createFromStart } = await import('../src/domain/flat-pack.ts');
  const { w, id } = make();
  const st = beginStroke(w, id, { brush: 'raise', radius: 300, strength: 100 }, near(1250, 750))!;
  strokeTo(st, [1200, 750]); strokeTo(st, [1900, 750]); commitStroke(w, id, st);
  const at = (m: string) => surfaceAt(heightsOf(w, m, null)!, 1550, 750)[0], here = at(id);
  const copy = copyMap(w, id).result;
  assert.ok(hasFineGround(w, copy));
  assert.equal(at(copy), here);
  const start = startFrom(JSON.parse(JSON.stringify(startOf(w, id))))!;
  assert.ok(start.fine && start.fine.length > 0);
  const made = createFromStart(w, { name: 'From a start' }, start).result;
  assert.equal(at(made), here);
  deleteMap(w, id);
  assert.ok(!w.rows('flat_tile').some((t) => t.space_id.startsWith(`${id}#`) || t.space_id === id));
});
