// "Carry it on" (step L3, D8075): a river and a lake that an edge of the map cut off, once the map has grown past it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, flatOf, frameOf, setFlat, thingsOf, type Thing } from '../src/domain/flat.ts';
import { applyRecipe, beginStroke, heightAt, heightsOf, riverBed, strokeTo, waterMisfits, waterTol, writeTiles } from '../src/domain/flat-ground.ts';
import { carryOn, openEnd } from '../src/domain/flat-carry.ts';
import { keepLake } from '../src/domain/flat-lake.ts';
import { inRing, nearest, riverGround, riverWay } from '../src/domain/flat-river.ts';
import { resizeFlat } from '../src/domain/flat-size.ts';

const CELL = 20, waters = (w: World, id: string): Thing[] => thingsOf(w, id).filter((t) => t.kind === 'lake' || t.kind === 'river');
const rows = (w: World): string => JSON.stringify([w.rows('flat_tile'), w.rows('flat_thing')].map((t) => [...t].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))));
/** A map with a lake against its east edge and a river that leaves by it, 8 × 5.6 km. */
function cutMap(seed: number) {
  const w = new World();
  cmd.seedProject(w, 'C');
  const id = createFlatPlan(w, { name: 'C', width: 8000, height: 5600, ground: true }).result;
  setFlat(w, id, { ground: { cell: CELL } });
  applyRecipe(w, id, 'mountains', seed, 200);
  const st = beginStroke(w, id, { brush: 'lake', radius: 320, strength: 15, rough: 0.5, seed: 7, lakes: [] })!;
  for (let q = 0; q <= 6; q++) strokeTo(st, [3500 + 70 * q, 700 + 20 * q]);
  // (Under an id of its own: a lake's new shore is drawn by its id, which is made by lot, and a test must say the same twice.)
  const made = keepLake(w, id, st, { waters: [], widths: [2, 12] }).result!, lake = 'ft_the_lake', row = w.get('flat_thing', made)!;
  cmd.run(w, 'its id', (tx) => { tx.remove('flat_thing', made); tx.insert('flat_thing', { ...row, id: lake }); });
  let river = '';
  for (let q = 0; q < 80 && !river; q++) {
    const v = riverWay(riverGround(w, id)!, 1800 + 2000 * ((q * 0.618) % 1), -2600 + 5200 * ((q * 0.377) % 1), [2, 12]);
    if (!v || v.end !== 'edge' || v.line[v.line.length - 2] < 3990) continue;
    const props = { source: 2, mouth: 12, carve: 0 };
    river = addThings(w, id, [{ kind: 'river', name: 'Cut river', props, geom: v.line }]).result[0];
    const bed = riverBed(w, id, { id: '', kind: 'river', geom: v.line, props });
    if (bed) cmd.run(w, 'bed', (tx) => writeTiles(tx, id, bed.hs, bed.h, bed.box));
  }
  const of = (i: string) => waters(w, id).find((t) => t.id === i)!, keep = () => ({ waters: waters(w, id), widths: [2, 12] as [number, number] });
  const grow = () => { const f = frameOf(flatOf(w.get('map_space', id))!); resizeFlat(w, id, [f[0], f[1], f[2] + 4000, f[3]], { land: 'same' }); };
  return { w, id, lake, river, of, keep, grow };
}

test('a river cut by the old edge runs on to an end, its old part as it was; a lake gets an end beyond it and keeps its water; one Undo each', () => {
  for (const seed of [7, 21]) {
    const m = cutMap(seed), { w, id } = m;
    assert.ok(m.lake && m.river, 'a lake and a river at the edge');
    // Before the map grows nothing is open: both end at its edge.
    assert.equal(openEnd(w, id, m.of(m.lake)), null); assert.equal(openEnd(w, id, m.of(m.river)), null);
    assert.equal(carryOn(w, id, m.river, m.keep()).diffs.length, 0);
    m.grow();
    // The river.
    assert.equal(openEnd(w, id, m.of(m.river)), 'river');
    const was = m.of(m.river), before = rows(w), r = carryOn(w, id, m.river, m.keep()), now = m.of(m.river), n = was.geom.length;
    assert.equal(r.result, 'river'); assert.equal(now.name, 'Cut river');
    assert.deepEqual(now.geom.slice(0, n), was.geom, 'its old line is as it was');
    assert.ok(now.geom.length > n && openEnd(w, id, now) === null, 'it ends at the sea, a lake, a river or the edge');
    // As wide where the old edge was as before.
    const len = (g: number[]) => { let s = 0; for (let i = 2; i < g.length; i += 2) s += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); return s; }, at = 2 + (Number(now.props.mouth) - 2) * Math.sqrt(len(was.geom) / len(now.geom));
    assert.ok(Math.abs(at - 12) < 0.1 || Number(now.props.mouth) === 60, `as wide there as it was (${at.toFixed(2)} m)`);
    assert.deepEqual(waterMisfits(w, id, waters(w, id)).filter((x) => x.id === m.river), []);
    for (const d of invertDiffs(r.diffs)) w.applyOne(d);
    assert.equal(rows(w), before);
    // The lake.
    const lake = m.of(m.lake), cuts = openEnd(w, id, lake);
    assert.ok(Array.isArray(cuts) && cuts.length === 1 && Math.abs(cuts[0][0] - 4000) < CELL, 'cut where the edge was');
    const b = carryOn(w, id, m.lake, m.keep()), then = m.of(m.lake), g = then.geom, hs = heightsOf(w, id)!, level = Number(then.props.level), tol = waterTol(flatOf(w.get('map_space', id))!);
    assert.equal(b.result, 'lake'); assert.equal(b.label, 'Carry the lake on');
    assert.equal(level, Number(lake.props.level), 'its water stands as high as it did');
    assert.equal(openEnd(w, id, then), null, 'no straight cut is left');
    assert.ok(Math.max(...g.filter((_, i) => !(i % 2))) > 4000 + 3 * CELL, 'it reaches beyond the old edge');
    // (Of 60 lakes drawn by lot the worst had 22 % of its shore off by more than one and a half tolerances, no place by more than 2.6.)
    let off = 0, most = 0;
    for (let i = 0; i < g.length; i += 2) { const d = Math.abs(heightAt(hs, g[i], g[i + 1]) - level) / tol; most = Math.max(most, d); if (d > 1.5) off++; }
    assert.ok(off < 0.25 * (g.length / 2) && most < 3, `its shore is a height line (${off} of ${g.length / 2} places are not, the farthest by ${most.toFixed(1)} tolerances)`);
    for (let i = 0; i < lake.geom.length; i += 2) if (lake.geom[i] < 3900) assert.ok(inRing(g, lake.geom[i], lake.geom[i + 1]) || nearest(g, lake.geom[i], lake.geom[i + 1], true).d < 2 * CELL, 'the shore there was stays');
    for (const d of invertDiffs(b.diffs)) w.applyOne(d);
    assert.equal(rows(w), before);
    // Locked, neither is touched.
    cmd.run(w, 'lock', (tx) => tx.patch('flat_thing', m.lake, { props: JSON.stringify({ ...lake.props, locked: true }) }));
    assert.equal(carryOn(w, id, m.lake, m.keep()).diffs.length, 0);
  }
});

test('water does not run in a circle: not back over the river\'s own course, nor into one that feeds it', () => {
  const m = cutMap(7), { w, id } = m;
  m.grow();
  carryOn(w, id, m.lake, m.keep());
  const r = carryOn(w, id, m.river, m.keep()), g = m.of(m.river).geom, n = g.length / 2;
  assert.ok(r.result);
  const cross = (a: number, b: number): boolean => { const [ax, ay, bx, by, cx, cy, dx, dy] = [g[a * 2], g[a * 2 + 1], g[a * 2 + 2], g[a * 2 + 3], g[b * 2], g[b * 2 + 1], g[b * 2 + 2], g[b * 2 + 3]], s = (px: number, py: number, qx: number, qy: number, x: number, y: number) => Math.sign((qx - px) * (y - py) - (qy - py) * (x - px)); return s(ax, ay, bx, by, cx, cy) * s(ax, ay, bx, by, dx, dy) < 0 && s(cx, cy, dx, dy, ax, ay) * s(cx, cy, dx, dy, bx, by) < 0; };
  for (let a = 0; a + 1 < n; a++) for (let b = a + 2; b + 1 < n; b++) assert.ok(!cross(a, b), 'it never crosses itself');
  // Followed from river to river and through lakes, the water comes to the sea or the edge.
  const f = frameOf(flatOf(w.get('map_space', id))!);
  let t = m.of(m.river); const seen = new Set<string>();
  for (;;) {
    assert.ok(!seen.has(t.id), 'no circle'); seen.add(t.id);
    const x = t.geom.at(-2)!, y = t.geom.at(-1)!, all = waters(w, id), lake = all.find((o) => o.kind === 'lake' && (inRing(o.geom, x, y) || nearest(o.geom, x, y, true).d < 1.5 * CELL)), next = lake ? all.find((o) => o.kind === 'river' && nearest(lake.geom, o.geom[0], o.geom[1], true).d < 1.5 * CELL) : all.find((o) => o.kind === 'river' && o.id !== t.id && nearest(o.geom, x, y).d < 1.5 * CELL);
    if (!next) { assert.ok(lake || heightAt(heightsOf(w, id)!, x, y) < 0 || Math.min(x - f[0], f[2] - x, y - f[1], f[3] - y) < CELL); break; }
    t = next;
  }
});
