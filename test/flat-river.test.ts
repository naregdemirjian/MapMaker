// (D8070, step L3) A river that finds its way: it ends in the sea, a lake, a river or at the edge, crosses no lake, runs
// nowhere straight for long, and reads the finest ground there is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, flatOf, frameOf, setFlat, thingsOf } from '../src/domain/flat.ts';
import { applyRecipe, heightAt, heightsOf, riverBed, sculptGround, waterMisfits, waterTol, writeTiles, type Heights } from '../src/domain/flat-ground.ts';
import { noLoops, riverGround, riverWay, type RiverWay } from '../src/domain/flat-river.ts';
import { frameSized, resizeFlat } from '../src/domain/flat-size.ts';
import { Tx } from '../src/world-model/world.ts';

type P = [number, number];
const CELL = 100, WIDE: [number, number] = [10, 60];
function map(recipe: 'mountains' | 'coast-west' | 'even', w = 30000, h = 20000, cell = CELL): { w: World; id: string } {
  const W = new World(); cmd.seedProject(W, 'R');
  const id = createFlatPlan(W, { name: 'M', width: w, height: h, ground: true }).result;
  setFlat(W, id, { ground: { cell, ...(recipe === 'even' ? { base: 40 } : {}) } });
  if (recipe !== 'even') applyRecipe(W, id, recipe, 7, 160);
  return { w: W, id };
}
const ring = (x: number, y: number, a: number, b: number, n = 28): number[] => Array.from({ length: n }, (_, k) => [x + a * Math.cos((k / n) * 2 * Math.PI), y + b * Math.sin((k / n) * 2 * Math.PI)]).flat();
const inside = (g: readonly number[], x: number, y: number): boolean => { let q = false; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if ((g[i + 1] > y) !== (g[j + 1] > y) && x < ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i]) q = !q; return q; };
/** A line in steps of half a cell. */
const steps = (l: readonly number[], cell = CELL): P[] => { const p: P[] = []; for (let i = 0; i + 2 < l.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / (0.5 * cell))); for (let k = 0; k < n; k++) p.push([l[i] + ((l[i + 2] - l[i]) * k) / n, l[i + 1] + ((l[i + 3] - l[i + 1]) * k) / n]); } p.push([l[l.length - 2], l[l.length - 1]]); return p; };
/** The longest stretch within a quarter of a cell of straight, cells. */
function straight(l: readonly number[], cell = CELL): number {
  const p = steps(l, cell); let most = 0;
  for (let a = 0; a + 2 < p.length; a += 2) for (let b = a + 2; b < p.length; b++) { const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], L = Math.hypot(dx, dy) || 1; let ok = true; for (let i = a; i < b && ok; i++) ok = Math.abs((p[i][0] - p[a][0]) * dy - (p[i][1] - p[a][1]) * dx) / L <= 0.25 * cell; if (!ok) break; most = Math.max(most, L / cell); }
  return most;
}
const springs = (n: number, w = 30000, h = 20000): P[] => Array.from({ length: n }, (_, k) => [w * (0.9 * ((k * 0.7548 + 0.17) % 1) - 0.45), h * (0.9 * ((k * 0.5698 + 0.41) % 1) - 0.45)]);
/** The river ends where it says, on the way it is in no lake and no sea, and it is nowhere long straight. */
function good(W: World, id: string, a: RiverWay, cell = CELL): void {
  const r = riverGround(W, id)!, n = a.line.length, x = a.line[n - 2], y = a.line[n - 1], [w, s, e, t] = r.frame, p = steps(a.line, cell);
  assert.ok(n >= 4 && a.line.every(Number.isFinite));
  if (a.end === 'edge') assert.ok(Math.min(x - w, e - x, y - s, t - y) < 1e-6, 'ends at the frame');
  if (a.end === 'sea') assert.ok(heightAt(r.hs, x, y) < r.sea, 'ends in the sea');
  if (a.end === 'lake') { const l = r.lakes.find((q) => q.id === a.into)!; assert.ok(l.geom.some((_, i) => i % 2 === 0 && Math.hypot(l.geom[i] - x, l.geom[i + 1] - y) < 1200), 'ends at its lake'); }
  if (a.end === 'river') assert.ok(r.rivers.some((q) => q.id === a.into && steps(q.geom, cell).some(([u, v]) => Math.hypot(u - x, v - y) < cell)), 'ends on its river');
  for (const [u, v] of p.slice(2, -2)) { assert.ok(heightAt(r.hs, u, v) >= r.sea - 0.5, 'no sea on the way'); for (const l of r.lakes) assert.ok(l.id === a.from || !inside(l.geom, u, v), 'no lake on the way'); }
  assert.ok(straight(a.line, cell) <= 11.5, `nowhere long straight (${straight(a.line, cell)} cells)`);
}

test('rivers from many springs: each comes to an end, crosses no lake, joins the river it meets, runs nowhere straight', () => {
  const ends = new Set<string>();
  for (const recipe of ['mountains', 'coast-west'] as const) {
    const { w, id } = map(recipe);
    addThings(w, id, [{ kind: 'lake', geom: ring(2000, 1500, 2600, 1500), props: {} }, { kind: 'lake', geom: ring(-4000, -5200, 1500, 900), props: {} }]);
    let made = 0;
    for (const [x, y] of springs(10)) {
      const r = riverGround(w, id)!;
      if (heightAt(r.hs, x, y) < 1 || r.lakes.some((l) => inside(l.geom, x, y))) continue;
      const a = riverWay(r, x, y, WIDE);
      assert.ok(a, `a way from ${x}, ${y}`);
      good(w, id, a); ends.add(a.end); made++;
      assert.deepEqual(riverWay(r, x, y, WIDE), a, 'the same spring, the same river');
      addThings(w, id, [{ kind: 'river', geom: a.line, props: { source: WIDE[0], mouth: WIDE[1] } }]);
    }
    assert.ok(made >= 6);
  }
  assert.deepEqual([...ends].sort(), ['edge', 'lake', 'river', 'sea'], 'every kind of end was met');
});

test('on level land a river winds; on a slope it runs down it, in any direction, not along eight', () => {
  const { w, id } = map('even'), a = riverWay(riverGround(w, id)!, 3000, 1000, WIDE)!;
  good(w, id, a);
  const long = steps(a.line).length * 0.5 * CELL, far = Math.hypot(a.line[0] - a.line[a.line.length - 2], a.line[1] - a.line[a.line.length - 1]);
  assert.ok(long > 1.12 * far, `winding (${long} for ${far})`);
  // An even slope falling to 22 degrees north of west.
  const hs = heightsOf(w, id)!, h = new Float32Array(hs.h), u = Math.cos((158 * Math.PI) / 180), v = Math.sin((158 * Math.PI) / 180);
  for (let r = 0; r < hs.rows; r++) for (let c = 0; c < hs.cols; c++) h[r * hs.cols + c] = 900 - 0.04 * ((c - hs.cols / 2) * u - (r - hs.rows / 2) * v) * CELL;
  const tx = new Tx(w); writeTiles(tx, id, hs, h, [0, 0, hs.cols - 1, hs.rows - 1], null); tx.finish();
  const b = riverWay(riverGround(w, id)!, 9000, -3000, WIDE)!;
  good(w, id, b);
  const at = steps(b.line)[Math.round(steps(b.line).length * 0.6)], turn = (Math.atan2(at[1] + 3000, at[0] - 9000) * 180) / Math.PI;
  assert.ok(Math.abs(turn - 158) < 6, `down the slope (${turn} degrees)`);
});

test('out of a lake it runs from the shore, by the lowest way; from the sea or on a river there is none', () => {
  const { w, id } = map('coast-west');
  addThings(w, id, [{ kind: 'lake', geom: ring(2000, 1500, 2600, 1500), props: {} }]);
  const r = riverGround(w, id)!, a = riverWay(r, 2400, 1400, WIDE)!;
  assert.equal(a.from, r.lakes[0].id);
  assert.notEqual(a.into, a.from);
  assert.ok(r.lakes[0].geom.some((_, i) => i % 2 === 0 && Math.hypot(r.lakes[0].geom[i] - a.line[0], r.lakes[0].geom[i + 1] - a.line[1]) < 400), 'it begins on the shore');
  for (const [x, y] of steps(a.line).slice(6)) assert.ok(!inside(r.lakes[0].geom, x, y), 'and does not come back');
  assert.equal(riverWay(r, -14500, 0, WIDE), null, 'the sea');
  addThings(w, id, [{ kind: 'river', geom: a.line, props: {} }]);
  const [x, y] = steps(a.line)[Math.floor(steps(a.line).length / 2)];
  assert.equal(riverWay(riverGround(w, id)!, x, y, WIDE), null, 'a river runs there already');
});

test('a river that must climb out of a hollow gets a bed in its own step; one that need not changes no ground', () => {
  const { w, id } = map('even'), rows = () => JSON.stringify(w.rows('flat_tile').map((t) => [t.id, t.data]).sort());
  // A slope to the east, and a hollow in it with a bank all round.
  const hs = heightsOf(w, id)!, h = new Float32Array(hs.h);
  for (let r = 0; r < hs.rows; r++) for (let c = 0; c < hs.cols; c++) { const x = hs.x0 + (c + 0.5) * CELL, y = hs.y0 - (r + 0.5) * CELL; h[r * hs.cols + c] = 400 - x / 150 + 60 * Math.exp(-(((Math.hypot(x + 3000, y - 500) - 3000) / 800) ** 2)); }
  const tx = new Tx(w); writeTiles(tx, id, hs, h, [0, 0, hs.cols - 1, hs.rows - 1], null); tx.finish();
  const line = riverWay(riverGround(w, id)!, -3000, 500, WIDE)!.line, t = { id: '', kind: 'river' as const, geom: line, props: { source: WIDE[0], mouth: WIDE[1] } }, before = rows();
  addThings(w, id, [t]);
  const list = () => thingsOf(w, id).filter((q) => q.kind === 'river');
  assert.equal(waterMisfits(w, id, list()).length, 1, 'it would climb over the bank');
  const bed = riverBed(w, id, t)!, tx2 = new Tx(w); writeTiles(tx2, id, bed.hs, bed.h, bed.box, null); const diffs = tx2.finish();
  assert.equal(waterMisfits(w, id, list()).length, 0, 'now it fits');
  const now = heightsOf(w, id)!; let far = 0;
  for (let r = 0; r < now.rows; r++) for (let c = 0; c < now.cols; c++) { const i = r * now.cols + c; assert.ok(now.h[i] <= h[i] + 1e-3); if (Math.abs(now.h[i] - h[i]) > 0.01) { const x = now.x0 + (c + 0.5) * CELL, y = now.y0 - (r + 0.5) * CELL; far = Math.max(far, Math.min(...steps(line).map(([u, v]) => Math.hypot(u - x, v - y)))); } }
  assert.ok(far < 4 * CELL, `only its bed was cut (${far} m away)`);
  w.applyDiffs(invertDiffs(diffs));
  assert.equal(rows(), before);
  const { w: w2, id: id2 } = map('even'), l2 = riverWay(riverGround(w2, id2)!, 3000, 1000, WIDE)!.line;
  assert.equal(riverBed(w2, id2, { id: '', kind: 'river' as const, geom: l2, props: {} }), null);
});

test('on a map grown past its cells a river follows what the old ground holds, finer than the cells of now', () => {
  const { w, id } = map('even', 6000, 4000, 5);
  // A narrow channel, 15 m wide and 4 m deep, bending across the old map.
  const way = (x: number): number => 500 * Math.sin(x / 700);
  const hs = heightsOf(w, id)!, h = new Float32Array(hs.h);
  for (let r = 0; r < hs.rows; r++) for (let c = 0; c < hs.cols; c++) { const x = hs.x0 + (c + 0.5) * 5, y = hs.y0 - (r + 0.5) * 5, d = Math.abs(y - way(x)); h[r * hs.cols + c] = 60 - 0.002 * x + (d < 9 ? -4 : 0.004 * Math.min(d, 600)); }
  const tx = new Tx(w); writeTiles(tx, id, hs, h, [0, 0, hs.cols - 1, hs.rows - 1], null); tx.finish();
  resizeFlat(w, id, frameSized(flatOf(w.get('map_space', id))!, 60000, 40000), { land: 'even' });
  const r = riverGround(w, id)!;
  assert.ok(r.hs.cell >= 20 && r.hs.kept?.length, `larger cells (${r.hs.cell} m), the old ground kept finer`);
  const a = riverWay(r, -2500, way(-2500), [2, 6])!, all = steps(a.line, 5), out = all.findIndex(([x]) => x > 2700), p = all.slice(20, out);
  assert.ok(out > 800, 'it runs to the end of the old map');
  const off = p.map(([x, y]) => Math.abs(y - way(x))).sort((m, n) => m - n);
  assert.ok(off[Math.floor(off.length * 0.9)] < 25, `in the channel (${off[Math.floor(off.length * 0.9)]} m off it)`);
  assert.equal(frameOf(flatOf(w.get('map_space', id))!)[2], 30000);
});

test('loops are cut out of a line; the ground\'s own tolerance is a 150th of the colours\' heights', () => {
  const l = noLoops([0, 0, 10, 0, 10, 10, 5, 10, 5, -10, 20, -10], 1);
  const n = l.length / 2; let crossings = 0;
  for (let i = 0; i + 1 < n; i++) for (let j = i + 2; j + 1 < n; j++) { const [ax, ay, bx, by, cx, cy, dx, dy] = [l[i * 2], l[i * 2 + 1], l[i * 2 + 2], l[i * 2 + 3], l[j * 2], l[j * 2 + 1], l[j * 2 + 2], l[j * 2 + 3]], s = (px: number, py: number) => Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax)), t = (px: number, py: number) => Math.sign((dx - cx) * (py - cy) - (dy - cy) * (px - cx)); if (s(cx, cy) * s(dx, dy) < 0 && t(ax, ay) * t(bx, by) < 0) crossings++; }
  assert.equal(crossings, 0);
  assert.deepEqual(l.slice(-2), [20, -10]);
  const { w, id } = map('even', 500000, 350000, 500);
  assert.equal(waterTol(flatOf(w.get('map_space', id))!), 20);
  void (heightsOf(w, id) as Heights); void sculptGround;
});
