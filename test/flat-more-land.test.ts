import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { worldSettings } from '../src/world-model/world-settings.ts';
import { flatOf, frameOf, createFlatPlan, type FlatSettings } from '../src/domain/flat.ts';
import { applyRecipe, heightAt, heightsFromPicture, heightsOf, recipeHeights, sculptGround, GROUND_RECIPES } from '../src/domain/flat-ground.ts';
import { createFlatStart, type StartId } from '../src/domain/flat-starts.ts';
import { recipeField, moreLand, type MadeLand } from '../src/domain/flat-more-land.ts';
import { resizeFlat, trimFlat } from '../src/domain/flat-size.ts';
import * as cmd from '../src/domain/commands.ts';

const f = (w: World, id: string): FlatSettings => flatOf(w.get('map_space', id))!;
const start = (s: StartId, width = 3000, height = 2000, seed = 7) => { const w = new World(); cmd.seedProject(w, 'Land'); return { w, id: createFlatStart(w, { name: 'A', width, height }, s, seed).result }; };
/** As a map made before D8068: no record of how its land was made. */
const forget = (w: World, id: string) => { const sp = w.get('map_space', id)!, st = worldSettings(sp) as { flat: { ground: { maker?: unknown } } }; delete st.flat.ground.maker; w.applyDiffs([{ table: 'map_space', op: 'update', before: sp, after: { ...sp, settings: JSON.stringify(st) } } as never]); };
/** The steepest step between two cells side by side, across the old edge and elsewhere. */
function steps(w: World, id: string, edge: number): { across: number; usual: number } {
  const hs = heightsOf(w, id)!, y = hs.y0 - hs.cell / 2;
  let across = 0, usual = 0;
  for (let r = 0; r < hs.rows; r++) for (let x = -900; x < 900; x += hs.cell) {
    const d = Math.abs(heightAt(hs, edge + x + hs.cell / 2, y - r * hs.cell) - heightAt(hs, edge + x - hs.cell / 2, y - r * hs.cell));
    if (Math.abs(x) < hs.cell / 2) across = Math.max(across, d); else usual = Math.max(usual, d);
  }
  return { across, usual };
}

test('every recipe asked anywhere gives on its first grid the heights it gave when the land was made', () => {
  const grid = { cols: 150, rows: 100, cell: 20 };
  for (const { id } of GROUND_RECIPES) {
    if (id === 'even') continue;
    const h = recipeHeights(grid, id, 41, 120, 20, 0), at = recipeField({ v: 1, recipe: id, seed: 41, relief: 120, base: 20, sea: 0, x0: -1500, y0: 1000, ...grid }, 20);
    let off = 0;
    for (let r = 0; r < grid.rows; r += 3) for (let c = 0; c < grid.cols; c++) off = Math.max(off, Math.abs(at(-1500 + (c + 0.5) * 20, 1000 - (r + 0.5) * 20) - h[r * grid.cols + c]));
    assert.ok(off < 0.001, `${id}: ${off}`);
    // Beyond it, and for cells eight times larger: heights of the same kind.
    const far = recipeField({ v: 1, recipe: id, seed: 41, relief: 120, base: 20, sea: 0, x0: -1500, y0: 1000, ...grid }, 160);
    for (let k = 0; k < 400; k++) { const z = far(-9000 + k * 45, Math.sin(k) * 9000); assert.ok(Number.isFinite(z) && z > -80 && z < 160, `${id}: ${z}`); }
  }
});

test('a new map remembers how its land was made; the Ground tool\'s land writes it anew, a picture\'s heights take it away', () => {
  const { w, id } = start('coast'), rec = f(w, id).ground!.maker as MadeLand;
  assert.equal(rec.recipe, 'coast-west');
  assert.deepEqual([rec.v, rec.seed, rec.cols * rec.cell, rec.rows * rec.cell, rec.x0, rec.y0], [1, 7, 3000, 2000, -1500, 1000]);
  assert.ok((f(start('open').w, 'x') ?? null) === null);
  const r = applyRecipe(w, id, 'hills', 3, 50);
  assert.deepEqual([(f(w, id).ground!.maker as MadeLand).recipe, (f(w, id).ground!.maker as MadeLand).seed], ['hills', 3]);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal((f(w, id).ground!.maker as MadeLand).recipe, 'coast-west');
  applyRecipe(w, id, 'even', 1, 50);
  assert.deepEqual(f(w, id).ground!.maker, { v: 1, recipe: 'even' });
  heightsFromPicture(w, id, new Float32Array(16).map((_, i) => i / 16), 4, 4, 0, 100);
  assert.equal(f(w, id).ground!.maker, undefined);
  const plain = new World(); cmd.seedProject(plain, 'P');
  assert.deepEqual(f(plain, createFlatPlan(plain, { name: 'B', width: 1000, height: 1000 }).result).ground!.maker, { v: 1, recipe: 'even' });
});

for (const known of [true, false]) test(`more of the same land, ${known ? 'by the record' : 'by pieces of its own'}: no step at the old edge, the old heights kept, one Undo`, () => {
  for (const s of ['landscape', 'coast', 'valley', 'open', 'island'] as const) {
    const { w, id } = start(s);
    if (!known) forget(w, id);
    const was = heightsOf(w, id)!, tiles = w.rows('flat_tile').map((t) => `${t.id} ${t.data}`).sort().join();
    const r = resizeFlat(w, id, [-2500, -1000, 2500, 1500], { land: 'same' }), hs = heightsOf(w, id)!;
    for (let k = 0; k < 300; k++) { const x = -1490 + (k * 97) % 2980, y = -990 + (k * 61) % 1980; assert.ok(Math.abs(heightAt(hs, x, y) - heightAt(was, x, y)) < 1e-3); }
    for (const edge of [1500, -1500]) { const q = steps(w, id, edge); assert.ok(q.across <= q.usual * 1.05 + 0.05, `${s}: ${q.across.toFixed(2)} m from cell to cell over the old edge, ${q.usual.toFixed(2)} elsewhere`); }
    assert.ok(hs.max < was.max + 0.35 * (was.max - was.min) && hs.min > was.min - 0.35 * (was.max - was.min), `${s}: ${hs.min} to ${hs.max}, was ${was.min} to ${was.max}`);
    w.applyDiffs(invertDiffs(r.diffs));
    assert.ok(w.rows('flat_tile').map((t) => `${t.id} ${t.data}`).sort().join() === tiles);
  }
});

test('what was shaped by hand at the edge goes on and dies away; even ground stays even farther out', () => {
  const w = new World(); cmd.seedProject(w, 'Land');
  const id = createFlatPlan(w, { name: 'A', width: 3000, height: 2000 }).result;
  sculptGround(w, id, { brush: 'raise', radius: 300, strength: 60, points: [[1480, 0]] });
  resizeFlat(w, id, [-1500, -1000, 4500, 1000], { land: 'same' });
  const hs = heightsOf(w, id)!, q = steps(w, id, 1500);
  assert.ok(heightAt(hs, 1520, 0) > 70 && heightAt(hs, 1520, 0) < 85);
  assert.ok(q.across <= q.usual + 0.05);
  assert.equal(heightAt(hs, 3000, 0), 20);
});

test('sea: the land runs down to the sea past the old edge, and all round it lies open sea', () => {
  const { w, id } = start('landscape');
  resizeFlat(w, id, [-6000, -5000, 6000, 5000], { land: 'sea' });
  const hs = heightsOf(w, id)!, q = steps(w, id, 1500);
  assert.ok(q.across <= q.usual * 1.05 + 0.05, `${q.across} and ${q.usual}`);
  for (const [x, y] of [[-5900, -4900], [5900, 4900], [0, 4900], [-5900, 0], [3800, 0], [0, -3300]]) assert.ok(heightAt(hs, x, y) < -10, `${x}, ${y}: ${heightAt(hs, x, y)}`);
});

test('the same growth gives the same land; land trimmed away and grown again goes on by the record as before', () => {
  const a = start('landscape'), b = start('landscape'), box: [number, number, number, number] = [-1500, -1000, 3000, 1000];
  resizeFlat(a.w, a.id, box, { land: 'same' });
  resizeFlat(b.w, b.id, [-1500, -1000, 500, 1000], { land: 'same' });
  trimFlat(b.w, b.id);
  resizeFlat(b.w, b.id, box, { land: 'same' });
  const p = heightsOf(a.w, a.id)!, q = heightsOf(b.w, b.id)!;
  for (let k = 0; k < 400; k++) { const x = -1480 + (k * 97) % 4460, y = -980 + (k * 61) % 1960; assert.ok(Math.abs(heightAt(p, x, y) - heightAt(q, x, y)) < 0.01, `${x}, ${y}`); }
  assert.equal(moreLand(a.w, a.id, { ...f(a.w, a.id), ground: null }, 'same'), null);
  assert.deepEqual(frameOf(f(b.w, b.id)).map(Math.round), box);
});
