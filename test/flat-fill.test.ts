// Fill (D400): an area filled with streets and buildings from a recipe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, thingsOf, thingsIn, thingCount } from '../src/domain/flat.ts';
import { pointInRing, ringsOverlap, blockAt } from '../src/domain/flat-things.ts';
import { FILL_TEMPLATES, fillTemplate, fillArea, fillOnMap, joinEnds, lengthOf, plainRing } from '../src/domain/flat-fill.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Fill'); const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000 }).result; return { w, id }; };
const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
const sides = (g: number[]) => [Math.hypot(g[2] - g[0], g[3] - g[1]), Math.hypot(g[4] - g[2], g[5] - g[3])];

test('a rectangle: streets a block apart inside it, the long sides along its length; nothing outside', () => {
  const r = fillTemplate('rows').recipe, out = rect(-300, -116, 300, 116);
  assert.equal(lengthOf(out), 90);
  const made = fillArea(out, r, 1);
  // 600 m by 232 m, blocks 58 by 150: four blocks along and four across, so three streets each way.
  assert.equal(made.streets.length, 6);
  assert.equal(made.blocks.length, 16);
  const along = made.streets.filter((s) => Math.abs(s.geom[1] - s.geom[3]) < 0.01), across = made.streets.filter((s) => Math.abs(s.geom[0] - s.geom[2]) < 0.01);
  assert.deepEqual(along.map((s) => s.geom[1]).sort((a, b) => a - b), [-58, 0, 58]);
  assert.deepEqual(across.map((s) => s.geom[0]).sort((a, b) => a - b), [-150, 0, 150]);
  for (const s of made.streets) assert.deepEqual([s.kind, s.props!.cls], ['road', 'street']);
  assert.ok(made.buildings.length > 300);
  for (const b of made.buildings) for (let i = 0; i < 8; i += 2) assert.ok(pointInRing(out, b.geom[i], b.geom[i + 1]));
  // The area turned by hand: the long sides run north.
  const turned = fillArea(out, { ...r, turn: 0 }, 1);
  assert.equal(turned.streets.filter((s) => Math.abs(s.geom[0] - s.geom[2]) < 0.01).length, 9);
  // The same try is the same; another try is another.
  assert.deepEqual(fillArea(out, r, 1).buildings, made.buildings);
  assert.notDeepEqual(fillArea(out, r, 2).buildings, made.buildings);
  // A street round the edge; one part only.
  assert.equal(fillArea(out, { ...r, edge: true }, 1).streets.length, 7);
  assert.equal(fillArea(out, { ...r, buildings: false }, 1).buildings.length, 0);
  const only = fillArea(out, { ...r, streets: false }, 1);
  assert.deepEqual([only.streets.length, only.blocks.length], [0, 1]);
});

test('how the buildings stand: fronts where the recipe says, off the streets and off each other', () => {
  const out = rect(-420, -330, 420, 330);
  for (const t of FILL_TEMPLATES) {
    const r = t.recipe, made = fillArea(out, { ...r, turn: 90 }, 3);
    assert.ok(made.buildings.length > 100, t.id);
    const half = r.fronts / 2;
    // No corner nearer a street's middle than the recipe's fronts; fronts on it for most.
    let onFront = 0;
    for (const b of made.buildings) {
      let near = Infinity;
      for (let i = 0; i < 8; i += 2) for (const s of made.streets) {
        const [ax, ay, bx, by] = s.geom, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, q = Math.max(0, Math.min(1, ((b.geom[i] - ax) * dx + (b.geom[i + 1] - ay) * dy) / l2));
        near = Math.min(near, Math.hypot(b.geom[i] - ax - q * dx, b.geom[i + 1] - ay - q * dy));
      }
      assert.ok(near > half - 0.05, `${t.id}: a building ${near.toFixed(2)} m from a street's middle`);
      if (near < half + 0.05) onFront++;
    }
    assert.ok(onFront > made.buildings.length * 0.7, `${t.id}: ${onFront} of ${made.buildings.length} on the front`);
    // No two overlap (a sample: each against the next forty).
    for (let i = 0; i < made.buildings.length; i += 7) for (let j = i + 1; j < Math.min(made.buildings.length, i + 40); j++) assert.ok(!ringsOverlap(made.buildings[i].geom, made.buildings[j].geom, -0.2), `${t.id}: ${i} and ${j} overlap`);
    const w = made.buildings.map((b) => sides(b.geom)[0]).sort((a, b) => a - b), mid = w[Math.floor(w.length / 2)];
    assert.ok(Math.abs(mid - r.width) < r.width * 0.35, `${t.id}: usual width ${mid.toFixed(1)}`);
    if (r.stand === 'row') {
      // Wall to wall: most have a neighbour's corner on their own.
      const key = (x: number, y: number) => `${Math.round(x * 5)}:${Math.round(y * 5)}`, seen = new Map<string, number>();
      for (const b of made.buildings) for (let i = 0; i < 8; i += 2) seen.set(key(b.geom[i], b.geom[i + 1]), (seen.get(key(b.geom[i], b.geom[i + 1])) ?? 0) + 1);
      let shared = 0;
      for (const b of made.buildings) { let any = false; for (let i = 0; i < 8; i += 2) if (seen.get(key(b.geom[i], b.geom[i + 1]))! > 1) any = true; if (any) shared++; }
      assert.ok(shared > made.buildings.length * 0.9, `rows: ${shared} of ${made.buildings.length} share a wall`);
    }
  }
});

test('an odd outline: streets and buildings stay inside it; streets are cut where they may not pass; buildings where they may not stand', () => {
  const out = [-400, -200, 100, -300, 420, 0, 150, 330, -350, 250], r = fillTemplate('lots').recipe;
  const made = fillArea(out, r, 1);
  assert.ok(made.streets.length >= 4 && made.buildings.length > 100);
  for (const s of made.streets) { const mx = (s.geom[0] + s.geom[2]) / 2, my = (s.geom[1] + s.geom[3]) / 2; assert.ok(pointInRing(out, mx, my)); }
  for (const b of made.buildings) for (let i = 0; i < 8; i += 2) assert.ok(pointInRing(out, b.geom[i], b.geom[i + 1]));
  // A pond in the middle: no street passes it, no building stands in it.
  const pond = (x: number, y: number) => Math.hypot(x, y) < 60;
  const round = fillArea(out, r, 1, { streetFree: (x, y) => !pond(x, y), keepBuilding: (g) => { for (let i = 0; i < g.length; i += 2) if (pond(g[i], g[i + 1])) return false; return true; } });
  assert.ok(round.streets.length > made.streets.length && round.buildings.length < made.buildings.length);
  for (const s of round.streets) for (let q = 0; q <= 20; q++) assert.ok(!pond(s.geom[0] + ((s.geom[2] - s.geom[0]) * q) / 20, s.geom[1] + ((s.geom[3] - s.geom[1]) * q) / 20));
  for (const b of round.buildings) for (let i = 0; i < 8; i += 2) assert.ok(!pond(b.geom[i], b.geom[i + 1]));
  // Too small an area, or no area: nothing, and no error.
  assert.equal(fillArea(rect(0, 0, 8, 8), r, 1).buildings.length, 0);
  assert.equal(fillArea([0, 0, 5, 5], r, 1).streets.length, 0);
});

test('a block between roads: the fronts stand back from the roads\' middles; the streets inside end on the roads', () => {
  const { w, id } = project();
  // Four roads round a block 300 by 232 m (middle to middle), 8 m wide: the block's edge 5.5 m inside their middles.
  addThings(w, id, [[-150, -116, 150, -116], [150, -116, 150, 116], [150, 116, -150, 116], [-150, 116, -150, -116]].map((g) => ({ kind: 'road' as const, props: { cls: 'road', straight: true }, geom: g })));
  // The block as the map finds it, traced cell by cell, made plain: its four corners, 5.5 m inside the roads' middles.
  const found = blockAt(w, id, 20, 10)!, plain = plainRing(found, 1.2);
  assert.equal(plain.length, 8, `plain: ${plain.join(' ')}`);
  for (let i = 0; i < 8; i += 2) assert.ok(Math.abs(Math.abs(plain[i]) - 144.5) < 1.3 && Math.abs(Math.abs(plain[i + 1]) - 110.5) < 1.3, `a corner at ${plain[i]}, ${plain[i + 1]}`);
  assert.ok(fillArea(plain, fillTemplate('rows').recipe, 1, { inset: 5.5 }).buildings.length > 60);
  const inset = 5.5, out = rect(-150 + inset, -116 + inset, 150 - inset, 116 - inset), r = fillTemplate('rows').recipe;
  const made = fillArea(out, r, 1, { inset });
  const joined = joinEnds(w, id, made.streets, inset + 10);
  assert.equal(joined.length, 4);
  for (const s of joined) for (const i of [0, 2]) assert.ok(Math.abs(Math.abs(s.geom[i]) - 150) < 0.01 || Math.abs(Math.abs(s.geom[i + 1]) - 116) < 0.01, `an end at ${s.geom[i]}, ${s.geom[i + 1]}`);
  // Along the roads round, the fronts stand half the front-to-front distance from the road's middle.
  const south = made.buildings.filter((b) => Math.min(b.geom[1], b.geom[3], b.geom[5], b.geom[7]) < -100);
  assert.ok(south.length > 10);
  for (const b of south) assert.ok(Math.abs(Math.min(b.geom[1], b.geom[3], b.geom[5], b.geom[7]) - (-116 + r.fronts / 2)) < 0.02);
  // In open land nothing is near: the streets stay as made.
  assert.deepEqual(joinEnds(w, id, [{ kind: 'road', geom: [2000, 2000, 2100, 2000] }], 20)[0].geom, [2000, 2000, 2100, 2000]);
});

test('on the map: ordinary things in one step, one undo; a great many go into the squares', () => {
  const { w, id } = project();
  const made = fillArea(rect(-300, -116, 300, 116), fillTemplate('rows').recipe, 1);
  const before = thingsOf(w, id).length, r = fillOnMap(w, id, made, 'row houses');
  assert.equal(r.label, 'Fill with row houses');
  assert.equal(r.result.length, made.streets.length + made.buildings.length);
  assert.equal(thingsOf(w, id).length, before + r.result.length);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingsOf(w, id).length, before);
  assert.throws(() => fillOnMap(w, id, fillArea(rect(0, 0, 8, 8), fillTemplate('rows').recipe, 1), 'row houses'), /Nothing would be made/);
  // A square kilometre and more of row houses: thousands, kept by the square.
  const big = fillArea(rect(-700, -500, 700, 500), fillTemplate('rows').recipe, 1);
  assert.ok(big.buildings.length > 6000 && !big.cut);
  const rows = thingsOf(w, id).length, rb = fillOnMap(w, id, big, 'row houses');
  assert.ok(thingsOf(w, id).length - rows < 200, 'the buildings are not rows of their own');
  assert.equal(thingCount(w, id), rows + big.streets.length + big.buildings.length);
  assert.ok(thingsIn(w, id, [-100, -100, 100, 100]).some((t) => t.kind === 'building'));
  w.applyDiffs(invertDiffs(rb.diffs));
  assert.equal(thingCount(w, id), rows);
});
