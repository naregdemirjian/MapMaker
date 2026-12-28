// (D8058 on, step L1) Sea and Land painted so that they fit the land around: the shore comes out of the ground, nothing
// outside the stroke's band changes, and the last stroke can be formed again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs, type RowDiff } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, setFlat, thingsOf } from '../src/domain/flat.ts';
import { applyRecipe, beginStroke, commitStroke, heightAt, heightsOf, recipeHeights, sculptGround, showStroke, strokeTo, waterMisfits, hasFineGround, type Heights } from '../src/domain/flat-ground.ts';
import { beginFit, endFit, fitReach, fitTo, refit, type Fit, type FitAsk } from '../src/domain/flat-fit.ts';
import { NoiseField, noise } from '../src/domain/flat-noise.ts';
import { keepForm, keepLive, reshape, standing } from '../src/domain/flat-reform.ts';
import { surfaceAt } from '../src/domain/flat-surface.ts';
import { DEFAULT_FLAT_TOOL, groundBrushNow } from '../src/ui/flat-tool-state.ts';
import { brushFor } from '../src/domain/flat.ts';

type P = [number, number];
const COLS = 300, ROWS = 210, CELL = 500;
/** A coast in the west, heights as a start of that size makes them. */
const coast = recipeHeights({ cols: COLS, rows: ROWS, cell: CELL }, 'coast-west', 7, 370, 0, 0);
const ground = (h = coast) => ({ cols: COLS, rows: ROWS, cell: CELL, h, sea: 0, at: [0, 0, 1] as [number, number, number], long: COLS });
const bay: P[] = [[40, 90], [60, 84], [80, 88], [100, 80], [118, 84]], isle: P[] = [[20, 150], [24, 162], [20, 172]];
const ask = (brush: 'sea' | 'land', o: Partial<FitAsk> = {}): FitAsk => ({ brush, radius: 4500, height: 60, rough: 0.5, seed: 7, ...o });
/** The way in short pieces, as a hand draws it. */
const pieces = (line: P[], n = 6): P[] => line.flatMap((p, i) => (i ? Array.from({ length: n }, (_, k): P => [line[i - 1][0] + ((p[0] - line[i - 1][0]) * (k + 1)) / n, line[i - 1][1] + ((p[1] - line[i - 1][1]) * (k + 1)) / n]) : [p]));
function paint(line: P[], o: FitAsk, h = coast): Fit { const f = beginFit(ground(h), o); for (const p of pieces(line)) fitTo(f, p); return f; }
const distance = (line: P[], c: number, r: number): number => { let d = Infinity; for (let i = 0; i + 1 < line.length; i++) { const [ax, ay] = line[i], dx = line[i + 1][0] - ax, dy = line[i + 1][1] - ay, t = Math.max(0, Math.min(1, ((c - ax) * dx + (r - ay) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(c - ax - dx * t, r - ay - dy * t)); } return d; };
/** The rise per metre just inland of the shore made by a stroke (all the shore without `was`): the middle of all its shore cells, over `d` cells; 0: how high the first land cell stands, metres. */
function shoreSlope(now: Float32Array, was: Float32Array | null, d = 3): number {
  const v: number[] = [];
  for (let r = 9; r < ROWS - 9; r++) for (let c = 9; c < COLS - 9; c++) {
    const i = r * COLS + c;
    if (now[i] < 0 || (now[i - 1] >= 0 && now[i + 1] >= 0 && now[i - COLS] >= 0 && now[i + COLS] >= 0) || (was && [i, i - 1, i + 1, i - COLS, i + COLS].every((j) => Math.abs(was[j] - now[j]) < 1))) continue;
    if (!d) { v.push(now[i]); continue; }
    let gx = 0, gy = 0;
    for (let k = -2; k <= 2; k++) { gx += now[i + k * COLS + 2] - now[i + k * COLS - 2]; gy += now[i + 2 * COLS + k] - now[i - 2 * COLS + k]; }
    const L = Math.hypot(gx, gy) || 1;
    v.push((now[Math.round(r + (gy / L) * d) * COLS + Math.round(c + (gx / L) * d)] - now[i]) / (d * CELL));
  }
  v.sort((a, b) => a - b);
  return v[v.length >> 1];
}
/** Pieces of water (4 neighbours), by their size, and whether each reaches the edge of the map. */
function waters(h: Float32Array): Array<{ n: number; edge: boolean; at: number }> {
  const seen = new Uint8Array(h.length), out: Array<{ n: number; edge: boolean; at: number }> = [];
  for (let s = 0; s < h.length; s++) {
    if (seen[s] || h[s] >= 0) continue;
    const q = [s]; let edge = false; seen[s] = 1;
    for (let k = 0; k < q.length; k++) {
      const i = q[k], c = i % COLS, r = (i - c) / COLS;
      if (!c || !r || c === COLS - 1 || r === ROWS - 1) { edge = true; }
      for (const [j, ok] of [[i - 1, c > 0], [i + 1, c < COLS - 1], [i - COLS, r > 0], [i + COLS, r < ROWS - 1]] as Array<[number, boolean]>) if (ok && !seen[j] && h[j] < 0) { seen[j] = 1; q.push(j); }
    }
    out.push({ n: q.length, edge, at: s });
  }
  return out.sort((a, b) => b.n - a.n);
}

test('the noise asked along a row is the noise of the starts, to the last bit', () => {
  for (const [size, seed] of [[7.3, 3], [40, 11], [222.2, -5]] as P[]) {
    const f = new NoiseField(size, seed);
    for (let k = 0; k < 4000; k++) { const x = (k % 97) * 1.37 - 40 + k * 0.01, y = Math.floor(k / 97) * 2.11 - 30; assert.equal(f.at(x, y), noise(x, y, size, seed)); }
  }
});

test('a bay: the sea comes in where the land is low, no wall, no pool; nothing changes outside the band; old sea never gets shallower', () => {
  const o = ask('sea'), f = paint(bay, o); endFit(f);
  const far = fitReach('sea') * f.R + 1;
  let wet = 0, dry = 0, under = 0, core = 0, lowWet = 0, lowDry = 0;
  for (let i = 0; i < coast.length; i++) {
    const c = i % COLS, d = distance(bay, c, (i - c) / COLS);
    if (d > far) assert.equal(f.h[i], coast[i], 'nothing changes outside the band');
    if (coast[i] < 0) assert.ok(f.h[i] <= coast[i], 'old sea is never shallower');
    else assert.ok(f.h[i] <= coast[i] + 1e-3, 'Sea raises no land');
    if (d < 0.3 * f.R) { core++; if (f.h[i] < 0) under++; }
    // A brush and a half out some land goes under and some stays: the lower.
    if (coast[i] >= 0 && d > 1.2 * f.R && d < 1.6 * f.R) { if (f.h[i] < 0) { wet++; lowWet += coast[i]; } else { dry++; lowDry += coast[i]; } }
  }
  assert.ok(under / core > 0.97, `sea all along the stroke (${under} of ${core})`);
  assert.ok(wet > 100 && dry > 100 && lowWet / wet < 0.75 * (lowDry / dry), `what went under was the lower land (${lowWet / wet} against ${lowDry / dry})`);
  assert.equal(waters(f.h).filter((w) => !w.edge).length, waters(coast).filter((w) => !w.edge).length, 'no pools');
  // The plain cut for comparison is a wall: the whole height of the land beside the sea.
  const plain = new Float32Array(coast); for (let i = 0; i < plain.length; i++) { const c = i % COLS, p = 1 - distance(bay, c, (i - c) / COLS) / f.R; if (p > 0) plain[i] = Math.min(plain[i], -60 * p * p * (3 - 2 * p)); }
  const s = shoreSlope(f.h, coast, 0), was = shoreSlope(plain, coast, 0);
  assert.ok(s < was / 10, `no wall at the shore (${s} m against ${was} m)`);
});

test('an island and a peninsula: hills, a shore as gentle as the map\'s own, no dome; the band holds; small pools are filled', () => {
  const own = shoreSlope(coast, null);
  for (const line of [isle, [[70, 40], [52, 36], [36, 40], [28, 52]] as P[]]) {
    const o = ask('land'), f = paint(line, o); endFit(f);
    let made = 0, top = 0, kept = 0;
    for (let i = 0; i < coast.length; i++) {
      const c = i % COLS, d = distance(line, c, (i - c) / COLS);
      if (d > fitReach('land') * f.R + 1) assert.equal(f.h[i], coast[i]);
      if (coast[i] >= 0) { assert.ok(f.h[i] >= coast[i] - 0.5, 'old land is not dug'); if (coast[i] > o.height) { kept++; assert.equal(f.h[i], coast[i], 'higher land stays as it was'); } }
      if (coast[i] < 0 && f.h[i] >= 0) { made++; top = Math.max(top, f.h[i]); }
    }
    assert.ok(made > 150 && kept > 1000, `land was made (${made} cells)`);
    assert.ok(top > 0.6 * o.height && top < 1.6 * o.height, `about as high as asked (${top} of ${o.height})`);
    const s = shoreSlope(f.h, coast);
    assert.ok(s < 3.5 * own, `the new shore is as gentle as the old (${s} against ${own})`);
    assert.equal(waters(f.h).filter((w) => !w.edge && w.n <= 0.6 * f.R * f.R).length, 0, 'no small pools');
  }
  // Not a dome: along the island's middle the ground goes up and down.
  const f = paint(isle, ask('land')); let turns = 0, last = 0;
  for (let r = 146; r < 176; r++) { const d = f.h[r * COLS + 21] - f.h[(r - 1) * COLS + 21]; if (d && Math.sign(d) !== last) { turns++; last = Math.sign(d); } }
  assert.ok(turns >= 3, `hills and hollows (${turns})`);
});

test('a ring of land keeps its lagoon; a hollow left by the way is filled', () => {
  const sea = new Float32Array(COLS * ROWS).fill(-20), ring: P[] = Array.from({ length: 25 }, (_, k): P => [150 + 34 * Math.cos((k / 24) * 2 * Math.PI), 105 + 34 * Math.sin((k / 24) * 2 * Math.PI)]);
  const f = paint(ring, ask('land', { rough: 0.2 }), sea); endFit(f);
  const inner = waters(f.h).filter((w) => !w.edge);
  assert.equal(inner.length, 1, 'one lagoon');
  assert.ok(f.h[105 * COLS + 150] < 0 && inner[0].n > 500);
  // Land with a deep pit beside the stroke: Sea sinks it below the sea, but no sea reaches it.
  const pit = new Float32Array(COLS * ROWS).fill(100);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { if (c < 60) pit[r * COLS + c] = -30; const d = Math.hypot(c - 120, r - 126) / 5; if (d < 1) pit[r * COLS + c] = 100 - 96 * (1 - d); }
  const g = paint([[50, 105], [120, 105]], ask('sea', { rough: 0 }), pit), i = 126 * COLS + 120;
  assert.ok(g.h[i] < 0, 'the pit went under');
  assert.ok(endFit(g) && g.h[i] >= 0, 'and is made land again');
});

test('piece by piece is the same as formed again at once; a roughness bends the shape; the lot gives another', () => {
  const f = paint(bay, ask('sea')); endFit(f);
  const first = new Float32Array(f.h);
  const land = (h: Float32Array) => h.reduce((n, v) => n + (v >= 0 ? 1 : 0), 0), differ = (a: Float32Array, b: Float32Array) => a.reduce((n, v, i) => n + ((v >= 0) !== (b[i] >= 0) ? 1 : 0), 0);
  refit(f, { rough: 1 });
  const rough = new Float32Array(f.h);
  assert.ok(differ(first, rough) > 60, 'another shape');
  refit(f, { rough: 0.5, seed: 8 });
  assert.ok(differ(first, f.h) > 60, 'another lot, another shape');
  assert.ok(Math.abs(land(first) - land(f.h)) < 900);
  refit(f, { height: 120 });
  assert.ok(Math.min(...f.h) <= Math.min(...first));
  const box = refit(f, { seed: 7, height: 60 });
  assert.deepEqual([...f.h].findIndex((v, i) => v !== first[i]), -1, 'back at its first numbers: the first shape, to the last bit');
  assert.ok(box && box[0] <= f.box![0] && box[2] >= f.box![2]);
  for (let i = 0; i < f.h.length; i++) { const c = i % COLS, r = (i - c) / COLS; if (c < box![0] || c > box![2] || r < box![1] || r > box![3]) assert.equal(f.h[i], coast[i]); }
});

test('on finer cells the same stroke makes the same land', () => {
  // A window of the map eight times finer, over the smooth surface.
  const hs = { cols: COLS, rows: ROWS, cell: CELL, x0: 0, y0: 0, h: coast }, c0 = 2, r0 = 130, W = 44, F = 8, h = new Float32Array(W * F * W * F);
  for (let r = 0; r < W * F; r++) for (let c = 0; c < W * F; c++) h[r * W * F + c] = surfaceAt(hs as Heights, (c0 + (c + 0.5) / F) * CELL, -(r0 + (r + 0.5) / F) * CELL)[0];
  const o = ask('land', { radius: 1500, height: 30 }), a = beginFit(ground(), o), b = beginFit({ cols: W * F, rows: W * F, cell: CELL / F, h, sea: 0, at: [c0, r0, 1 / F], long: COLS }, o);
  for (const p of pieces(isle)) { fitTo(a, p); fitTo(b, [(p[0] + 0.5 - c0) * F - 0.5, (p[1] + 0.5 - r0) * F - 0.5]); }
  let same = 0, all = 0;
  for (let r = 4; r < W - 4; r++) for (let c = 4; c < W - 4; c++) { let m = 0; for (let v = 0; v < F; v++) for (let u = 0; u < F; u++) m += b.h[(r * F + v) * W * F + c * F + u]; const mine = a.h[(r0 + r) * COLS + c0 + c]; if (mine >= 0 || m >= 0) { all++; if ((mine >= 0) === (m >= 0)) same++; } }
  assert.ok(all > 60 && same / all > 0.85, `the same land (${same} of ${all} cells)`);
});

// ---------------------------------------------------------------------------------------------- on a map

function region(recipe: 'coast-west' | 'even' = 'coast-west'): { w: World; id: string } {
  const w = new World();
  cmd.seedProject(w, 'Fit');
  const id = createFlatPlan(w, { name: 'Region', width: COLS * CELL, height: ROWS * CELL, ground: true }).result;
  setFlat(w, id, { ground: { cell: CELL, ...(recipe === 'even' ? { base: 40 } : {}) } });
  if (recipe !== 'even') applyRecipe(w, id, recipe, 7, 370);
  return { w, id };
}
const plan = (c: number, r: number): P => [-COLS * CELL / 2 + (c + 0.5) * CELL, ROWS * CELL / 2 - (r + 0.5) * CELL];
const ways = (line: P[]) => pieces(line).map(([c, r]) => plan(c, r));
const stroke = (w: World, id: string, brush: 'land' | 'sea', line: P[], o: Record<string, unknown> = {}) => { const st = beginStroke(w, id, { brush, radius: 4500, strength: 60, seed: 7, fit: true, ...o })!; for (const p of ways(line)) strokeTo(st, p); return st; };

test('a stroke on the map: shown while drawn, one step, one Undo; a map not painted keeps its ground', () => {
  const { w, id } = region(), hs = heightsOf(w, id, null)!, kept = () => JSON.stringify(w.rows('flat_tile').map((t) => [t.id, t.data]).sort()), rows = kept();
  const st = beginStroke(w, id, { brush: 'sea', radius: 4500, strength: 60, seed: 7, fit: true })!;
  for (const p of ways(bay)) showStroke(w, id, st, strokeTo(st, p));
  assert.ok(heightsOf(w, id, null)!.live, 'shown while it is drawn');
  assert.equal(kept(), rows, 'and nothing of it kept yet');
  const r = commitStroke(w, id, st), now = heightsOf(w, id, null)!;
  assert.equal(r.label, 'Paint sea');
  assert.ok(r.diffs.length && r.diffs.every((d) => d.table === 'flat_tile'));
  let changed = 0;
  for (let i = 0; i < hs.h.length; i++) { assert.equal(now.h[i], st.h[i], 'kept as it was shown'); if (now.h[i] !== hs.h[i]) changed++; }
  assert.ok(changed > 1500 && changed < 0.5 * hs.h.length);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(kept(), rows, 'one Undo takes it back whole');
});

test('with the sea at another level, the shore is at that level', () => {
  const { w, id } = region(); setFlat(w, id, { ground: { sea: 40 } });
  const hs = heightsOf(w, id, null)!, was = new Float32Array(hs.h), at = 162 * COLS + 23, mid = 84 * COLS + 60;
  assert.ok(was[at] < 40 && was[mid] > 60);
  commitStroke(w, id, stroke(w, id, 'sea', bay));
  commitStroke(w, id, stroke(w, id, 'land', isle, { seed: 3 }));
  const now = heightsOf(w, id, null)!.h;
  assert.ok(now[mid] < 40 - 30, `the sea is as deep as asked, from its own level (${now[mid]})`);
  let top = -Infinity; for (let r = 146; r < 178; r++) for (let c = 14; c < 32; c++) top = Math.max(top, now[r * COLS + c]);
  assert.ok(now[at] > 40 && top > 40 + 36 && top < 40 + 96, `hills from the sea's level up (${top})`);
});

test('without the switch Land and Sea are the plain cut they were', () => {
  const { w, id } = region(), hs = heightsOf(w, id, null)!;
  sculptGround(w, id, { brush: 'sea', radius: 4500, strength: 60, rough: 0, points: ways(bay) });
  const now = heightsOf(w, id, null)!;
  const [x, y] = plan(80, 88);
  assert.ok(Math.abs(heightAt(now, x, y) + 60) < 3, 'the depth asked, at the middle');
  for (let i = 0; i < hs.h.length; i++) { const c = i % COLS; if (distance(bay, c, (i - c) / COLS) > 9.6) assert.equal(now.h[i], hs.h[i]); }
});

test('formed again: one Undo each, from the ground before the stroke; Undo and Redo are followed; another change of the ground settles it', () => {
  const { w, id } = region(), hs = heightsOf(w, id, null)!;
  const st = stroke(w, id, 'land', isle), first = commitStroke(w, id, st), k = keepLive(id, st, first.diffs)!, a = new Float32Array(heightsOf(w, id, null)!.h);
  assert.deepEqual(standing(w, k), { height: 60, rough: 0.5, seed: 7 });
  // Shown while a slider moves, then kept.
  showStroke(w, id, k.st, reshape(k, { rough: 0.9 }));
  showStroke(w, id, k.st, reshape(k, { rough: 1 }));
  const shown = new Float32Array(heightsOf(w, id, null)!.h);
  const second = keepForm(w, k), b = heightsOf(w, id, null)!.h;
  assert.deepEqual([...b].findIndex((v, i) => v !== shown[i]), -1, 'kept as it was shown');
  assert.ok(second.diffs.length && a.some((v, i) => (v >= 0) !== (b[i] >= 0)));
  // The same as a stroke made so from the start.
  const other = region(), st2 = stroke(other.w, other.id, 'land', isle, { rough: 1 });
  commitStroke(other.w, other.id, st2);
  assert.deepEqual([...heightsOf(other.w, other.id, null)!.h].findIndex((v, i) => v !== b[i]), -1);
  reshape(k, { seed: 99 }); const third = keepForm(w, k);
  assert.deepEqual(standing(w, k), { height: 60, rough: 1, seed: 99 });
  // Undo: the form before stands, and can be formed from there; Undo of all: the ground before the stroke.
  w.applyDiffs(invertDiffs(third.diffs)); assert.deepEqual(standing(w, k), { height: 60, rough: 1, seed: 7 });
  w.applyDiffs(third.diffs); assert.deepEqual(standing(w, k), { height: 60, rough: 1, seed: 99 });
  w.applyDiffs(invertDiffs(third.diffs)); w.applyDiffs(invertDiffs(second.diffs));
  // Formed anew from a form that Undo brought back (a wide one was made between), and undone.
  reshape(k, { height: 200, rough: 1, seed: 5 }); const wide = keepForm(w, k); w.applyDiffs(invertDiffs(wide.diffs));
  reshape(k, { height: 30, rough: 0, seed: 7 }); const plainer = keepForm(w, k);
  assert.deepEqual(standing(w, k), { height: 30, rough: 0, seed: 7 }, 'known after Undo and another form');
  w.applyDiffs(invertDiffs(plainer.diffs));
  assert.deepEqual([...heightsOf(w, id, null)!.h].findIndex((v, i) => v !== a[i]), -1);
  assert.deepEqual(standing(w, k), { height: 60, rough: 0.5, seed: 7 });
  w.applyDiffs(invertDiffs(first.diffs));
  assert.equal(standing(w, k), null, 'undone: nothing to form again');
  assert.equal(keepForm(w, k).diffs.length, 0);
  assert.deepEqual([...heightsOf(w, id, null)!.h].findIndex((v, i) => v !== hs.h[i]), -1);
  w.applyDiffs(first.diffs);
  assert.ok(standing(w, k));
  // Ground changed elsewhere, or here, by anything else.
  const away = sculptGround(w, id, { brush: 'raise', radius: 2000, strength: 30, points: [plan(250, 30), plan(255, 30)] });
  assert.equal(standing(w, k), null, 'the ground was changed elsewhere');
  w.applyDiffs(invertDiffs(away.diffs)); assert.ok(standing(w, k));
  sculptGround(w, id, { brush: 'raise', radius: 2000, strength: 30, points: [plan(20, 160), plan(24, 160)] });
  assert.equal(standing(w, k), null);
});

test('a river across new land and a lake in a sinking band are fitted to the ground again, within the stroke\'s Undo', () => {
  const { w, id } = region('even'), rows = () => JSON.stringify(w.rows('flat_tile').map((t) => [t.id, t.data]).sort());
  // An even plain with a river, a lake, and an old misfit far off that must stay as it is.
  addThings(w, id, [{ kind: 'river', geom: [...plan(100, 60), ...plan(150, 105), ...plan(200, 150)], props: { mouth: 200 } }, { kind: 'lake', geom: [...plan(150, 60), ...plan(156, 60), ...plan(156, 66), ...plan(150, 66)], props: {} }, { kind: 'river', geom: [...plan(20, 20), ...plan(60, 20)], props: { mouth: 50 } }]);
  sculptGround(w, id, { brush: 'raise', radius: 3000, strength: 80, points: [plan(40, 16), plan(40, 24)] });
  const list = () => thingsOf(w, id).filter((t) => t.kind === 'lake' || t.kind === 'river'), old = waterMisfits(w, id, list());
  assert.equal(old.length, 1, 'the far river climbs already');
  const before = rows(), hill = new Float32Array(heightsOf(w, id, null)!.h);
  // Land painted across the river, higher than the plain.
  const st = stroke(w, id, 'land', [[130, 110], [150, 105], [170, 100]], { strength: 150 }), r = commitStroke(w, id, st, list());
  assert.deepEqual(waterMisfits(w, id, list()).map((m) => m.id), [old[0].id], 'the river fits; the far one is left');
  const now = heightsOf(w, id, null)!;
  for (let q = 16; q < 25; q++) assert.equal(now.h[q * COLS + 40], hill[q * COLS + 40]);
  assert.ok(heightAt(now, ...plan(150, 105)) < 43 && heightAt(now, ...plan(147, 105)) > 60, 'a bed through the new hills');
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(rows(), before, 'one Undo');
  // Sea beside the lake: its ground sinks unevenly, and is levelled under it.
  const s2 = stroke(w, id, 'sea', [[120, 78.6], [180, 78.6]], { strength: 120, rough: 0 }), alone = { ...now, h: s2.h };
  assert.ok(Math.abs(heightAt(alone, ...plan(153, 61)) - heightAt(alone, ...plan(153, 65))) > 8, 'it lay on a slope');
  commitStroke(w, id, s2, list());
  assert.deepEqual(waterMisfits(w, id, list()).map((m) => m.id), [old[0].id]);
});

test('from near a small brush fits finer cells, formed again too; one Undo each', () => {
  const { w, id } = region(), near = { box: [...plan(0, 180), ...plan(60, 140)] as [number, number, number, number], mpp: 20 };
  const rows = () => JSON.stringify(w.rows('flat_tile').map((t) => [t.id, t.data]).sort()), start = rows();
  const st = beginStroke(w, id, { brush: 'land', radius: 900, strength: 12, seed: 7, fit: true }, near)!;
  assert.ok(st.fine && st.fit);
  for (const p of ways([[18, 160], [24, 163]])) strokeTo(st, p);
  const first = commitStroke(w, id, st), k = keepLive(id, st, first.diffs)!, one = rows();
  assert.ok(hasFineGround(w, id));
  assert.ok(surfaceAt(heightsOf(w, id, null)!, ...plan(21, 161.5))[0] > 0, 'an islet smaller than the map\'s cells could hold');
  reshape(k, { height: 20, seed: 3 }); const second = keepForm(w, k);
  assert.ok(standing(w, k)!.seed === 3 && rows() !== one);
  w.applyDiffs(invertDiffs(second.diffs)); assert.equal(rows(), one);
  w.applyDiffs(invertDiffs(first.diffs)); assert.equal(rows(), start);
});

test('in a year: the painted sea is there from that year on, before it the land is as it was', () => {
  const { w, id } = region(), own = new Float32Array(heightsOf(w, id, null)!.h), hs = heightsOf(w, id, 1900)!;
  assert.equal(hs.year, 1900);
  const st = beginStroke(w, id, { brush: 'sea', radius: 4500, strength: 60, seed: 7, fit: true, from: 1900 })!;
  st.hs.year = 1900;
  for (const p of ways(bay)) strokeTo(st, p);
  const done = commitStroke(w, id, st), k = keepLive(id, st, done.diffs as RowDiff[])!, [x, y] = plan(100, 80);
  assert.equal(done.label, 'Paint sea from 1900');
  assert.ok(heightAt(heightsOf(w, id, 1900)!, x, y) < 0 && heightAt(heightsOf(w, id, 1899)!, x, y) > 0);
  reshape(k, { rough: 0 }); keepForm(w, k);
  assert.ok(heightAt(heightsOf(w, id, 1950)!, x, y) < 0);
  assert.deepEqual([...heightsOf(w, id, null)!.h].findIndex((v, i) => v !== own[i]), -1);
});

test('the brush opens at a size that fits what is seen; a size or a strength of the user\'s holds while it is of use', () => {
  const f = { width: 500000, height: 350000, ground: { cell: 500 } }, g = DEFAULT_FLAT_TOOL.ground;
  const seen = (km: number) => ({ w: km * 1000, h: km * 583, mpp: (km * 1000) / 1916 });
  const whole = brushFor(f.width, f.height), at = (km: number, o = {}) => { const { radius, strength } = groundBrushNow({ ...g, ...o }, f, seen(km)); return [radius, strength]; };
  // The whole map, or no view known: as before.
  assert.deepEqual([at(900), at(500).length], [[whole.radius, whole.strength], 2]);
  assert.equal(groundBrushNow(g, f).radius, whole.radius);
  assert.deepEqual([whole.radius, whole.strength], [20000, 200]);
  // From near, a brush for what is seen, and lower with it; never smaller than the ground can hold.
  assert.deepEqual([at(100), at(50), at(25)], [[5000, 50], [2000, 50], [1000, 20]]);
  assert.equal(at(0.5)[0], 200);
  for (const km of [400, 200, 90, 40, 15, 8]) { const ring = at(km)[0] / seen(km).mpp; assert.ok(ring > 40 && ring < 180, `a ring of ${ring} pixels at ${km} km`); }
  // Land and Sea open lower where the map's strength is rounded up far (22 m to 50 m on a map of 6 km).
  const town = { width: 6000, height: 4000 }, whole6 = groundBrushNow(g, town);
  assert.deepEqual([whole6.radius, whole6.strength, groundBrushNow({ ...g, brush: 'land' }, town).strength, groundBrushNow({ ...g, brush: 'land', fit: false }, town).strength, groundBrushNow({ ...g, brush: 'sea' }, f).strength], [200, 50, 20, 50, 200]);
  // The user's size: there where it was set, and on while its ring can be used; then one that fits, and theirs again.
  const mine = { radius: 9000, sizedFor: '500000x350000', sizedAt: seen(500).mpp };
  assert.deepEqual([at(500, mine)[0], at(100, mine)[0], at(20, mine)[0], at(500, mine)[0]], [9000, 9000, 1000, 9000]);
  assert.equal(at(20, { ...mine, radius: 60000, sizedAt: seen(20).mpp })[0], 60000, 'as it is typed, always');
  assert.equal(groundBrushNow({ ...g, ...mine }, { ...f, width: 6000 }, seen(500)).radius, brushFor(6000, 350000).radius, 'on a map of that size only');
  // The user's strength goes with its size.
  const high = { strength: 333, strengthFor: '500000x350000', strengthAt: 5000 };
  assert.deepEqual([at(100, high), at(50, high)], [[5000, 333], [2000, 50]]);
});
