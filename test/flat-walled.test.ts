// A wall round a fill, its gates, a square inside (D410).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, thingsOf, thingCount } from '../src/domain/flat.ts';
import { pointInRing, ringArea, lineLength } from '../src/domain/flat-things.ts';
import { fillTemplate, fillArea, fillOnMap, fillsOf, fillThings, takeOutFill, recipeFrom, saveRecipe, myRecipes, type Recipe } from '../src/domain/flat-fill.ts';
import { insetRing, toggleGate, ringDistance, gateWidth, wallRoom } from '../src/domain/flat-walled.ts';

const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
/** A town of 53 hectares (the middle of the 15 real ones), its wall of 16 corners. */
const town = () => { const R = Math.sqrt(530000 / Math.PI), out: number[] = []; for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * Math.PI, rr = R * (1 + 0.12 * Math.sin(3 * a + 1)); out.push(rr * Math.cos(a) * 1.15, (rr * Math.sin(a)) / 1.15); } return out; };
const round = (g: number[]) => { let p = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) p += Math.hypot(g[i] - g[j], g[i + 1] - g[j + 1]); return p; };
const mid = (g: number[]) => { let x = 0, y = 0; for (let i = 0; i < g.length; i += 2) { x += g[i]; y += g[i + 1]; } return [x / (g.length / 2), y / (g.length / 2)]; };

test('a ring moved inwards: so far inside all round, nothing folded in a hollow corner, none where there is no room', () => {
  const sq = insetRing(rect(0, 0, 100, 60), 7)!;
  assert.ok(Math.abs(ringArea(sq) - 86 * 46) < 3, `${ringArea(sq)} m²`);
  // An L: its hollow corner stays a corner, so far from both arms.
  const L = [0, 0, 200, 0, 200, 80, 80, 80, 80, 200, 0, 200], inL = insetRing(L, 10)!;
  for (let i = 0; i < inL.length; i += 2) { assert.ok(pointInRing(L, inL[i], inL[i + 1])); assert.ok(ringDistance(L, inL[i], inL[i + 1]) > 9.6, `${ringDistance(L, inL[i], inL[i + 1])} m from the outline`); }
  assert.ok(Math.abs(ringArea(inL) - (180 * 60 + 60 * 120)) < 60, `${ringArea(inL)} m²`);
  assert.equal(insetRing(rect(0, 0, 12, 12), 7), null);
  assert.deepEqual(insetRing(rect(0, 0, 12, 12), 0), rect(0, 0, 12, 12));
});

test('the old town inside a wall: as real ones are built; the wall on the outline, open at its gates, a street through each; a square', () => {
  const out = town(), r = fillTemplate('walled').recipe, P = round(out);
  for (const seed of [1, 2, 3]) {
    const m = fillArea(out, r, seed), ha = m.area / 1e4;
    // (The 15 real towns: 4.7 to 55 buildings a hectare, most 34 to 57 % built on, the usual footprint 77 to 470 m².)
    assert.ok(Math.abs(ha - 51.8) < 0.5);
    assert.ok(m.buildings.length / ha > 8.9 && m.buildings.length / ha < 24.5, `${seed}: ${(m.buildings.length / ha).toFixed(1)} a hectare`);
    assert.ok(m.covered / m.area > 0.34 && m.covered / m.area < 0.57, `${seed}: built on ${((m.covered / m.area) * 100).toFixed(1)} %`);
    assert.ok(m.usual > 97 && m.usual < 162, `${seed}: usual ${m.usual.toFixed(0)} m²`);
    // The wall: on the outline, all of it but the gates.
    const gates = m.gates!, wall = m.walls!.reduce((s, w) => s + lineLength(w.geom), 0);
    assert.equal(gates.length / 2, 5);
    assert.equal(m.walls!.length, 5);
    assert.ok(Math.abs(wall - (P - 5 * gateWidth(r))) < 1, `${seed}: ${wall.toFixed(0)} m of wall for ${P.toFixed(0)} m round`);
    for (const w of m.walls!) { assert.equal(w.props!.cls, 'wall'); for (let i = 0; i < w.geom.length; i += 2) assert.ok(ringDistance(out, w.geom[i], w.geom[i + 1]) < 0.02); }
    // The gates: on the wall, far apart, and a street through each, from outside to a street inside.
    for (let i = 0; i < gates.length; i += 2) {
      assert.ok(ringDistance(out, gates[i], gates[i + 1]) < 0.02);
      for (let k = i + 2; k < gates.length; k += 2) assert.ok(Math.hypot(gates[i] - gates[k], gates[i + 1] - gates[k + 1]) > P / 12, `${seed}: two gates close together`);
      const through = m.streets.filter((s) => s.geom.length === 6 && s.geom[2] === gates[i] && s.geom[3] === gates[i + 1]);
      assert.equal(through.length, 1, `${seed}: a street through gate ${i / 2}`);
      const g = through[0].geom;
      assert.ok(!pointInRing(out, g[0], g[1]) && pointInRing(out, g[4], g[5]));
      assert.ok(m.streets.some((s) => s !== through[0] && s.geom.some((_, k2) => k2 % 2 === 0 && k2 + 3 < s.geom.length && distSeg(g[4], g[5], s.geom[k2], s.geom[k2 + 1], s.geom[k2 + 2], s.geom[k2 + 3]) < 0.05)), `${seed}: gate ${i / 2} leads to a street`);
    }
    // Everything else inside the wall, off it.
    for (const b of m.buildings) for (let i = 0; i < b.geom.length; i += 2) assert.ok(pointInRing(out, b.geom[i], b.geom[i + 1]) && ringDistance(out, b.geom[i], b.geom[i + 1]) > wallRoom(r) - 0.5, `${seed}: a building at the wall`);
    // The square: a block's size, near the middle, nothing built on it.
    assert.equal(m.areas!.length, 1);
    const sq = m.areas![0].geom, c = mid(sq);
    assert.equal(m.areas![0].props!.cover, 'yard');
    assert.ok(ringArea(sq) > 2500 && ringArea(sq) < 9000 && Math.hypot(c[0], c[1]) < 120, `${seed}: a square of ${ringArea(sq).toFixed(0)} m², ${Math.hypot(c[0], c[1]).toFixed(0)} m from the middle`);
    assert.ok(m.buildings.every((b) => { const q = mid(b.geom); return !pointInRing(sq, q[0], q[1]); }));
  }
  // The same try, the same town; no wall and no square asked: as any fill (and nothing of them made).
  assert.deepEqual(fillArea(out, r, 2), fillArea(out, r, 2));
  const plain = fillArea(out, { ...r, wall: undefined, square: undefined }, 1);
  assert.deepEqual([plain.walls, plain.areas, plain.gates], [undefined, undefined, undefined]);
  assert.ok(plain.buildings.length > fillArea(out, r, 1).buildings.length);
  // No gates: one wall all round. No streets: still a wall, and the gates as asked.
  const shut = fillArea(out, { ...r, gates: 0 }, 1);
  assert.deepEqual([shut.walls!.length, shut.gates!.length, Math.round(lineLength(shut.walls![0].geom))], [1, 0, Math.round(P)]);
  const bare = fillArea(out, { ...r, streets: false, buildings: false, square: undefined, gates: 3 }, 1);
  assert.deepEqual([bare.walls!.length, bare.gates!.length / 2, bare.streets.length, bare.buildings.length], [3, 3, 0, 0]);
});

test('gates by a click on the wall: one more there; a click on a gate closes it; the last one closed, none', () => {
  const out = town(), r = fillTemplate('walled').recipe, m = fillArea(out, r, 1);
  // A click a little off the wall, at the corner of it furthest from every gate.
  let cx = 0, cy = 0, far = 0;
  for (let i = 0; i < out.length; i += 2) { let d = Infinity; for (let k = 0; k < m.gates!.length; k += 2) d = Math.min(d, Math.hypot(out[i] - m.gates![k], out[i + 1] - m.gates![k + 1])); if (d > far) { far = d; cx = out[i] + 3; cy = out[i + 1] - 2; } }
  assert.ok(far > 80);
  const more = toggleGate(out, r, m.gates!, cx, cy);
  assert.equal(more.gateAt!.length, 6);
  const m2 = fillArea(out, { ...r, ...more }, 1), g2 = m2.gates!;
  assert.equal(g2.length / 2, 6);
  let near = Infinity;
  for (let i = 0; i < g2.length; i += 2) near = Math.min(near, Math.hypot(g2[i] - cx, g2[i + 1] - cy));
  assert.ok(near < 26 + ringDistance(out, cx, cy), `the new gate ${near.toFixed(0)} m from the click`);
  // (The five that were there stay where they were.)
  for (let i = 0; i < m.gates!.length; i += 2) assert.ok(g2.some((_, k) => k % 2 === 0 && Math.hypot(g2[k] - m.gates![i], g2[k + 1] - m.gates![i + 1]) < 0.5));
  // A click on a gate closes it; and so on to none.
  let rec: Recipe = { ...r, ...more }, shown = g2;
  for (let left = 5; left >= 0; left--) {
    rec = { ...rec, ...toggleGate(out, rec, shown, shown[0] + 1, shown[1] - 1) };
    shown = fillArea(out, rec, 1).gates!;
    assert.equal(shown.length / 2, left);
  }
  assert.deepEqual([rec.gateAt, rec.gates], [undefined, 0]);
  assert.equal(fillArea(out, rec, 1).walls!.length, 1);
});

test('kept: the recipe keeps its wall, gates and square; a saved template not the clicks; on the map and remembered like any fill', () => {
  const r = fillTemplate('walled').recipe, clicked: Recipe = { ...r, gateAt: [0.1, 0.6] };
  const back = recipeFrom(JSON.parse(JSON.stringify(clicked)))!;
  assert.deepEqual([back.wall, back.gates, back.gateAt, back.square], ['wall', 5, [0.1, 0.6], true]);
  assert.deepEqual([recipeFrom({ ...r, wall: 'not a kind!', gates: -3, gateAt: [2, 'x'], square: 1 })!.wall, recipeFrom({ ...r, wall: 7, gates: -3, gateAt: [2, 'x'], square: 1 })!.gates], [undefined, undefined]);
  const w = new World(); cmd.seedProject(w, 'Walled');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  saveRecipe(w, 'My town', clicked);
  assert.deepEqual([myRecipes(w)[0].recipe.wall, myRecipes(w)[0].recipe.gateAt, myRecipes(w)[0].recipe.square], ['wall', undefined, true]);
  const out = town(), made = fillArea(out, clicked, 1), before = thingCount(w, id);
  assert.equal(made.gates!.length / 2, 2);
  const kept = fillOnMap(w, id, made, 'old town inside a wall', undefined, { template: 'walled', outline: out, inset: 0, recipe: clicked, seed: 1 });
  const all = thingsOf(w, id), f = fillsOf(w, id)[0];
  assert.equal(all.length - before, made.streets.length + made.buildings.length + 2 + 1);
  assert.equal(all.filter((t) => t.kind === 'road' && t.props.cls === 'wall').length, 2);
  assert.equal(all.filter((t) => t.kind === 'area' && t.props.cover === 'yard').length, 1);
  assert.deepEqual([f.recipe.wall, f.recipe.gateAt, f.recipe.square], ['wall', [0.1, 0.6], true]);
  assert.equal(fillThings(w, id, f).length, all.length - before);
  // Taken out: the wall and the square go with the rest. One undo each.
  const out1 = takeOutFill(w, id, f.id, () => true);
  assert.equal(thingCount(w, id), before);
  w.applyDiffs(invertDiffs(out1.diffs));
  w.applyDiffs(invertDiffs(kept.diffs));
  assert.deepEqual([thingCount(w, id), fillsOf(w, id).length], [before, 0]);
});

function distSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
