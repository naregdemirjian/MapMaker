// The Lake brush (step L3, D8074): the shore is a height line of the sunk land, the water stands no higher than its
// rim, a river runs out of it, waters there were are taken up, and one Undo takes all of it back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, setFlat, thingsOf, type Thing } from '../src/domain/flat.ts';
import { applyRecipe, beginStroke, heightAt, heightsOf, planX, planY, riverBed, strokeTo, waterMisfits, waterTol, writeTiles } from '../src/domain/flat-ground.ts';
import { atLake, keepLake, lakeShore } from '../src/domain/flat-lake.ts';
import { inRing, nearest, riverGround, riverWay } from '../src/domain/flat-river.ts';
import { flatOf } from '../src/domain/flat.ts';

type P = [number, number];
const CELL = 20;
function map(recipe: 'mountains' | 'coast-west' | null = 'mountains'): { w: World; id: string } {
  const w = new World();
  cmd.seedProject(w, 'L');
  const id = createFlatPlan(w, { name: 'L', width: 8000, height: 5600, ground: true }).result;
  setFlat(w, id, { ground: { cell: CELL } });
  if (recipe) applyRecipe(w, id, recipe, 7, 260);
  return { w, id };
}
/** The project's ground and things as they stand (their order in the tables does not matter). */
const rows = (w: World): string => JSON.stringify([w.rows('flat_tile'), w.rows('flat_thing')].map((t) => [...t].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))));
const waters = (w: World, id: string): Thing[] => thingsOf(w, id).filter((t) => t.kind === 'lake' || t.kind === 'river');
/** A lake painted along places. `near`: seen from so near that it works on finer cells. */
function lake(w: World, id: string, line: P[], o: { radius?: number; depth?: number; rough?: number; seed?: number; near?: { box: [number, number, number, number]; mpp: number } } = {}) {
  const st = beginStroke(w, id, { brush: 'lake', radius: o.radius ?? 260, strength: o.depth ?? 20, rough: o.rough ?? 0.5, seed: o.seed ?? 7, lakes: waters(w, id).filter((t) => t.kind === 'lake') }, o.near)!;
  line.forEach((p, i) => { if (!i) strokeTo(st, p); else for (let k = 1; k <= 6; k++) strokeTo(st, [line[i - 1][0] + ((p[0] - line[i - 1][0]) * k) / 6, line[i - 1][1] + ((p[1] - line[i - 1][1]) * k) / 6]); });
  const live = lakeShore(st), r = keepLake(w, id, st, { waters: waters(w, id), widths: [2, 12] });
  return { st, r, live, lake: waters(w, id).find((t) => t.id === r.result) };
}
/** What must hold of any lake painted. */
function sound(w: World, id: string, t: Thing, name: string) {
  const hs = heightsOf(w, id)!, level = Number(t.props.level), tol = waterTol(flatOf(w.get('map_space', id))!), g = t.geom;
  assert.ok(g.length >= 12 && Number.isFinite(level) && level > 0, `${name}: a shore and a level`);
  // The shore is a height line; the land beside it is higher, but where its river leaves.
  let off = 0, edge = 0;
  for (let i = 0; i < g.length; i += 2) { if (Math.abs(g[i]) > 3990 || Math.abs(g[i + 1]) > 2790) { edge++; continue; } if (Math.abs(heightAt(hs, g[i], g[i + 1]) - level) > tol) off++; }
  assert.ok(off <= 0.06 * (g.length / 2), `${name}: ${off} of ${g.length / 2} places of the shore are not at the water's height`);
  let wet = 0, low = 0, n = 0;
  for (let r = 0; r < hs.rows; r++) for (let c = 0; c < hs.cols; c++) {
    const x = planX(hs, c), y = planY(hs, r), v = hs.h[r * hs.cols + c];
    if (inRing(g, x, y)) { n++; assert.ok(v < level + tol, `${name}: no ground stands in it`); assert.ok(v > 0, `${name}: its bed stays over the sea`); if (v < level) wet++; } else if (nearest(g, x, y, true).d < 1.5 * CELL && v < level - tol) low++;
  }
  assert.ok(n > 60 && wet > 0.97 * n, `${name}: it is under water`);
  assert.ok(low < 0.05 * (g.length / 2) + 6, `${name}: the water does not stand over the land beside it (${low} cells)`);
  return { level, edge };
}

test('a lake on any land: its shore a height line, its level its rim, its river down to an end; one Undo; the same again', () => {
  for (const [name, line] of [['on a slope', [[-1500, 300], [-1100, 500]]], ['long, over hills', [[-2600, -1500], [-1500, -1300], [-600, -1700]]], ['a press', [[1200, 900]]]] as Array<[string, P[]]>) {
    const { w, id } = map(), before = rows(w), a = lake(w, id, line);
    assert.equal(a.r.label, 'Paint a lake');
    assert.ok(a.lake && a.live, `${name}: there is a lake, shown while it is painted`);
    sound(w, id, a.lake!, name);
    const rivers = waters(w, id).filter((t) => t.kind === 'river');
    assert.equal(rivers.length, 1, `${name}: one river runs out of it`);
    const g = rivers[0].geom, end = riverGround(w, id)!;
    assert.ok(nearest(a.lake!.geom, g[0], g[1], true).d < CELL, `${name}: from its shore`);
    assert.ok(heightAt(end.hs, g[g.length - 2], g[g.length - 1]) < 0 || Math.abs(g[g.length - 2]) > 3999 || Math.abs(g[g.length - 1]) > 2799, `${name}: to the sea or the edge`);
    for (let i = 4; i < g.length; i += 2) assert.ok(!inRing(a.lake!.geom, g[i], g[i + 1]), `${name}: not back into it`);
    assert.deepEqual(waterMisfits(w, id, waters(w, id)), [], `${name}: all fits the ground`);
    for (const d of invertDiffs(a.r.diffs)) w.applyOne(d);
    assert.equal(rows(w), before, `${name}: one Undo takes all of it back`);
    assert.deepEqual(lake(w, id, line).lake!.geom, a.lake!.geom, `${name}: the same strokes make the same lake`);
  }
});

test('waters there were: a river ends at the shore and runs on from it; a lake painted on grows and stays that lake, lower where the new land is', () => {
  const { w, id } = map(), way = riverWay(riverGround(w, id)!, -2800, 1700, [2, 12])!, props = { source: 2, mouth: 12, carve: 0 }, [rid] = addThings(w, id, [{ kind: 'river', name: 'Old river', props, geom: way.line }]).result;
  const bed = riverBed(w, id, { id: '', kind: 'river', geom: way.line, props });
  if (bed) cmd.run(w, 'bed', (tx) => writeTiles(tx, id, bed.hs, bed.h, bed.box));
  const k = 2 * Math.floor(way.line.length / 4), at: P = [way.line[k], way.line[k + 1]], a = lake(w, id, [[at[0] - 150, at[1]], [at[0] + 150, at[1] + 60]], { radius: 180 }), rivers = waters(w, id).filter((t) => t.kind === 'river');
  sound(w, id, a.lake!, 'across a river');
  assert.equal(rivers.length, 2, 'the river there was, in two; no other');
  const up = rivers.find((t) => t.id === rid)!, down = rivers.find((t) => t.id !== rid)!, d = (t: Thing, i: number) => nearest(a.lake!.geom, t.geom.at(i)!, t.geom.at(i + 1)!, true).d;
  assert.ok(up.name === 'Old river' && down.name === 'Old river' && up.geom[0] === Math.round(way.line[0] * 100) / 100 && d(up, -2) < 0.1 && d(down, 0) < 0.1, 'down to the shore, and on from it');
  assert.ok(Number(up.props.mouth) === Number(down.props.source) || Number(up.props.mouth) < Number(down.props.source), 'as wide as it was there');
  // Larger: the same lake, its name kept.
  cmd.run(w, 'name', (tx) => tx.patch('flat_thing', a.lake!.id, { name: 'My lake' }));
  const g = a.lake!.geom, cx = g.filter((_, i) => !(i % 2)).reduce((s, v) => s + v, 0) / (g.length / 2), cy = g.filter((_, i) => i % 2).reduce((s, v) => s + v, 0) / (g.length / 2), before = rows(w), hs = heightsOf(w, id)!, old = new Float32Array(hs.h);
  const b = lake(w, id, [[cx, cy], [cx + 500, cy - 300]], { radius: 180 });
  assert.equal(b.r.label, 'Make the lake larger');
  assert.equal(b.r.result, a.lake!.id); assert.equal(b.lake!.name, 'My lake'); assert.equal(waters(w, id).filter((t) => t.kind === 'lake').length, 1);
  assert.ok(Number(b.lake!.props.level) <= Number(a.lake!.props.level) + 0.01, 'no higher than it was');
  sound(w, id, b.lake!, 'made larger');
  // All that was water is water still; no step is left where the old shore was.
  const now = heightsOf(w, id)!;
  for (let i = 0; i < now.h.length; i++) { const c = i % now.cols, x = planX(now, c), y = planY(now, (i - c) / now.cols); if (inRing(g, x, y) && nearest(g, x, y, true).d > CELL) assert.ok(inRing(b.lake!.geom, x, y), 'the old lake is in it'); }
  const steep = (h: Float32Array) => { let m = 0; for (let r = 1; r < now.rows; r++) for (let c = 1; c < now.cols; c++) { const x = planX(now, c), y = planY(now, r); if (nearest(g, x, y, true).d < 60 && !inRing(b.lake!.geom, x, y)) m = Math.max(m, Math.abs(h[r * now.cols + c] - h[r * now.cols + c - 1]), Math.abs(h[r * now.cols + c] - h[(r - 1) * now.cols + c])); } return m; };
  assert.ok(steep(now.h) < 2.5 * steep(old) + 2, `no step along the old shore (${steep(now.h)} m a cell, was ${steep(old)})`);
  for (const d2 of invertDiffs(b.r.diffs)) w.applyOne(d2);
  assert.equal(rows(w), before);
});

test('by the sea there is a lake or none, never one joined to it; the map\'s edge holds the water; close in the brush works finer', () => {
  const { w, id } = map('coast-west'), hs = heightsOf(w, id)!;
  // In the sea: nothing is made or changed.
  let sx = 0, sy = 0; for (let i = 0; i < hs.h.length; i++) if (hs.h[i] < -20) { sx = planX(hs, i % hs.cols); sy = planY(hs, Math.floor(i / hs.cols)); break; }
  const none = lake(w, id, [[sx, sy]]);
  assert.ok(none.r.result === null && !none.r.diffs.length && !none.live);
  // Inland, against the map's edge: held by it, with no river of its own there.
  const e = lake(w, id, [[3900, 600], [3990, 900]]);
  if (e.lake) { const { edge } = sound(w, id, e.lake, 'at the edge'); assert.ok(edge > 0, 'it reaches the edge'); assert.equal(waters(w, id).filter((t) => t.kind === 'river').length, 0); }
  const m = map(), near = lake(m.w, m.id, [[600, 500], [650, 520]], { radius: 40, depth: 4, near: { box: [300, 250, 950, 750], mpp: 1 } });
  assert.ok(near.st.fine, 'on finer cells');
  assert.ok(near.lake && near.lake.geom.length > 20, 'a small lake close in');
  // (Its shore lies at the water's height on the finer ground it was painted on.)
  const f = { ...near.st.hs, h: near.st.h }, g = near.lake!.geom;
  assert.ok(f.cell < CELL / 2);
  for (let i = 0; i < g.length; i += 2) assert.ok(Math.abs(heightAt(f, g[i], g[i + 1]) - Number(near.lake!.props.level)) < 0.5, 'its shore is at its water\'s height');
});

test('a river and a lake that crosses it', () => {
  const ring = [0, 0, 100, 0, 100, 100, 0, 100];
  assert.equal(atLake([-50, 200, 150, 200], ring), null);
  assert.deepEqual(atLake([-50, 50, 150, 50], ring), { into: [-50, 50, 0, 50], out: [100, 50, 150, 50], a: 0.25, b: 0.75 });
  assert.deepEqual(atLake([50, 50, 150, 50], ring), { into: null, out: [100, 50, 150, 50], a: 0.5, b: 0.5 });
  assert.deepEqual(atLake([-50, 50, 50, 50], ring), { into: [-50, 50, 0, 50], out: null, a: 0.5, b: 0.5 });
  assert.deepEqual(atLake([20, 50, 80, 50], ring), { into: null, out: null, a: 0, b: 1 });
});
