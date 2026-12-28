// (D8072, step L3) The brushes that fit beside Sea and Land: what they build runs out into the land that was there, comes
// out the same however it is drawn, and stays live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, setFlat } from '../src/domain/flat.ts';
import { applyRecipe, beginStroke, commitStroke, heightsOf, recipeHeights, sculptGround, strokeTo } from '../src/domain/flat-ground.ts';
import { beginFit, endFit, fitReach, fitTo, refit, type Fit, type FitAsk, type FitBrush } from '../src/domain/flat-fit.ts';
import { keepForm, keepLive, reshape, standing } from '../src/domain/flat-reform.ts';
import { DEFAULT_FLAT_TOOL, groundBrushNow, groundFits } from '../src/ui/flat-tool-state.ts';

type P = [number, number];
const COLS = 300, ROWS = 210, CELL = 500;
const land = recipeHeights({ cols: COLS, rows: ROWS, cell: CELL }, 'mountains', 7, 600, 0, 0);
const ground = (h = land) => ({ cols: COLS, rows: ROWS, cell: CELL, h, sea: 0, at: [0, 0, 1] as P & [number, number, number], long: COLS });
const LINE: P[] = [[90, 110], [130, 96], [170, 112], [210, 100]];
const ask = (brush: FitBrush, o: Partial<FitAsk> = {}): FitAsk => ({ brush, radius: 7000, height: 700, rough: 0.5, seed: 7, ...o });
const pieces = (line: P[], n = 5): P[] => line.flatMap((p, i) => (i ? Array.from({ length: n }, (_, k): P => [line[i - 1][0] + ((p[0] - line[i - 1][0]) * (k + 1)) / n, line[i - 1][1] + ((p[1] - line[i - 1][1]) * (k + 1)) / n]) : [p]));
function paint(line: P[], o: FitAsk, h = land): Fit { const f = beginFit(ground(h), o); for (const p of pieces(line)) fitTo(f, p); endFit(f); return f; }
const distance = (line: P[], c: number, r: number): number => { let d = Infinity; for (let i = 0; i + 1 < line.length; i++) { const [ax, ay] = line[i], dx = line[i + 1][0] - ax, dy = line[i + 1][1] - ay, t = Math.max(0, Math.min(1, ((c - ax) * dx + (r - ay) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(c - ax - dx * t, r - ay - dy * t)); } return d; };
/** The steepest rise between two cells side by side (metres), of those a test takes. */
const steepest = (h: ArrayLike<number>, of: (c: number, r: number) => boolean): number => { let m = 0; for (let r = 1; r < ROWS; r++) for (let c = 1; c < COLS; c++) if (of(c, r)) m = Math.max(m, Math.abs(h[r * COLS + c] - h[r * COLS + c - 1]), Math.abs(h[r * COLS + c] - h[(r - 1) * COLS + c])); return m; };
const BUILD: FitBrush[] = ['ridge', 'hills'];

test('Range and Hills: nothing outside the band, no ground dug, the foot runs out without a step', () => {
  for (const brush of BUILD) {
    const f = paint(LINE, ask(brush)), up = f.h.map((v, i) => v - land[i]), far = fitReach(brush) * f.R * 1.1 + 2;
    let top = 0;
    for (let i = 0; i < up.length; i++) { const c = i % COLS, d = distance(LINE, c, (i - c) / COLS); if (d > far) assert.equal(up[i], 0, 'nothing changes outside the band'); assert.ok(up[i] >= 0, 'nothing is dug'); top = Math.max(top, up[i]); }
    assert.ok(top > 0.7 * 700 && top < 1.6 * 700, `${brush}: about as high as asked (${top})`);
    // Where the band ends the ground added is all but level: no edge of the brush.
    const rim = steepest(up, (c, r) => { const i = r * COLS + c; return up[i] === 0 || up[i - 1] === 0 || up[i - COLS] === 0; }), inside = steepest(up, () => true);
    assert.ok(rim < 0.012 * 700 && rim < 0.15 * inside, `${brush}: no step at its edge (${rim} m a cell, inside ${inside})`);
  }
});

test('a range: a crest with peaks and passes, spurs that reach far out beside valleys that end early', () => {
  const f = paint([[70, 105], [230, 105]], ask('ridge', { rough: 0.5 }), new Float32Array(COLS * ROWS)), h = f.h;
  // Along the crest (the highest of each column) the height goes up and down; half way down the flank far more so.
  const crest: number[] = [], flank: number[] = [];
  for (let c = 90; c < 210; c++) { let m = 0, at = 0; for (let r = 60; r < 150; r++) if (h[r * COLS + c] > m) { m = h[r * COLS + c]; at = r; } crest.push(m); flank.push(h[(at + Math.round(0.8 * f.R)) * COLS + c]); }
  const spread = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return (s[Math.floor(0.9 * s.length)] - s[Math.floor(0.1 * s.length)]) / (s[s.length >> 1] || 1); };
  assert.ok(spread(crest) > 0.12 && spread(crest) < 0.9, `peaks and passes (${spread(crest)})`);
  assert.ok(spread(flank) > 1.3 * spread(crest), `spurs and valleys on the flank (${spread(flank)})`);
  // Roughness 0: a smooth ridge.
  const plain = paint([[70, 105], [230, 105]], ask('ridge', { rough: 0 }), new Float32Array(COLS * ROWS)).h, bumps = (a: Float32Array) => { let n = 0; for (let r = 80; r < 130; r++) for (let c = 100; c < 200; c++) n += Math.abs(a[r * COLS + c - 1] - 2 * a[r * COLS + c] + a[r * COLS + c + 1]); return n; };
  assert.ok(bumps(plain) < 0.35 * bumps(h), 'Roughness 0 leaves the flanks smooth');
});

test('piece by piece, all at once, and formed again: the same ground to the last bit', () => {
  for (const brush of BUILD) {
    const o = ask(brush), a = paint(LINE, o), b = beginFit(ground(), o);
    for (const p of pieces(LINE)) fitTo(b, p);
    refit(b, { height: 300, rough: 0.9, seed: 21 }); refit(b, { height: o.height, rough: o.rough, seed: o.seed });
    assert.deepEqual(b.h, a.h, brush);
    assert.notDeepEqual(paint(LINE, { ...o, seed: 8 }).h, a.h);
  }
});

test('on cells eight times finer it is the same ground', () => {
  for (const brush of BUILD) {
    // A window of finer cells over a level map: the middles of the finer cells against the map's own.
    const flat = new Float32Array(COLS * ROWS).fill(20), o = ask(brush, { radius: 6000 }), whole = paint([[150, 105], [170, 112]], o, flat), F = 4, w = 100, n = 90, c0 = 110, r0 = 65;
    const f = beginFit({ cols: w * F, rows: n * F, cell: CELL / F, h: new Float32Array(w * F * n * F).fill(20), sea: 0, at: [c0, r0, 1 / F], long: COLS }, o), fine = ([c, r]: P): P => [(c - c0 + 0.5) * F - 0.5, (r - r0 + 0.5) * F - 0.5];
    for (const p of pieces([[150, 105], [170, 112]])) fitTo(f, fine(p));
    endFit(f);
    const off: number[] = [];
    for (let r = r0 + 5; r < r0 + n - 5; r += 2) for (let c = c0 + 5; c < c0 + w - 5; c += 2) { let m = 0; for (let v = 0; v < F; v++) for (let u = 0; u < F; u++) m += f.h[((r - r0) * F + v) * w * F + (c - c0) * F + u] / (F * F); if (whole.h[r * COLS + c] > 21) off.push(Math.abs(m - whole.h[r * COLS + c])); }
    off.sort((x, y) => x - y);
    assert.ok(off.length > 300 && off[Math.floor(off.length * 0.9)] < 0.12 * o.height, `${brush}: the same shapes (${off[Math.floor(off.length * 0.9)]} m apart)`);
  }
});

function map(): { w: World; id: string } {
  const w = new World(); cmd.seedProject(w, 'F');
  const id = createFlatPlan(w, { name: 'M', width: 6000, height: 4000, ground: true }).result;
  setFlat(w, id, { ground: { cell: 20 } }); applyRecipe(w, id, 'mountains', 7, 160);
  return { w, id };
}
const WAY: P[] = [[-1800, 300], [-600, 700], [900, 200]];

test('one Undo each; the last stroke is formed again with other numbers; the plain brushes are as they were', () => {
  for (const brush of BUILD) {
    const { w, id } = map(), rows = () => JSON.stringify(w.rows('flat_tile').map((t) => [t.id, t.data]).sort()), before = rows();
    const st = beginStroke(w, id, { brush, radius: 300, strength: 80, seed: 5, fit: true })!;
    for (const p of WAY) strokeTo(st, p);
    const r = commitStroke(w, id, st), k = keepLive(id, st, r.diffs)!, first = rows();
    assert.ok(k && standing(w, k)); assert.notEqual(first, before);
    reshape(k, { height: 40 }); const again = keepForm(w, k);
    assert.match(again.label, brush === 'ridge' ? /mountain range/ : /hills/);
    assert.notEqual(rows(), first); assert.equal(standing(w, k)!.height, 40);
    w.applyDiffs(invertDiffs(again.diffs)); assert.equal(rows(), first, 'the form before'); assert.equal(standing(w, k)!.height, 80);
    w.applyDiffs(invertDiffs(r.diffs)); assert.equal(rows(), before, 'the ground before'); assert.equal(standing(w, k), null);
  }
  // Fit off: to the last millimetre what the brushes made before this step.
  const { w, id } = map(), sums: number[] = [];
  for (const brush of BUILD) { sculptGround(w, id, { brush, radius: 300, strength: 60, seed: 5, points: WAY }); let s = 0; for (const v of heightsOf(w, id)!.h) s = (Math.imul(s, 31) + Math.round(v * 1000)) | 0; sums.push(s); }
  assert.deepEqual(sums, [-1602623634, 2078848006]);
});

test('each opens at a height of its own; one typed for a range is not the hills\'', () => {
  const g = { ...DEFAULT_FLAT_TOOL.ground }, f = { width: 500000, height: 350000, ground: { cell: 500 } };
  const tall = (brush: FitBrush, o = {}) => groundBrushNow({ ...g, brush, ...o }, f);
  assert.ok(tall('ridge').strength >= 2 * tall('hills').strength && tall('hills').strength > tall('land').strength);
  assert.ok(groundFits({ brush: 'ridge' }) && !groundFits({ brush: 'ridge', fit: false }) && !groundFits({ brush: 'raise' }));
  const typed = { strength: 1234, strengthFor: tall('ridge').key, strengthAt: tall('ridge').radius, strengthOf: 'ridge' };
  assert.equal(tall('ridge', typed).strength, 1234);
  assert.equal(tall('hills', typed).strength, tall('hills').strength);
});
