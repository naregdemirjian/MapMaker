// Fill (D400): an area filled with streets and buildings from a recipe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, updateThing, thingById, thingsOf, thingsIn, thingCount } from '../src/domain/flat.ts';
import { transformThings, copyThings, lockThings, stampOf } from '../src/domain/flat-stamps.ts';
import { paintOf } from '../src/domain/flat-paint.ts';
import { pointInRing, ringsOverlap, blockAt } from '../src/domain/flat-things.ts';
import { FILL_TEMPLATES, fillTemplate, fillArea, fillOnMap, joinEnds, lengthOf, plainRing, myRecipes, saveRecipe, deleteRecipe, recipeFrom, sameRecipe, templateOf, fillsOf, fillAt, fillThings, fillGoes, takeOutFill, changeFillOnMap, type Recipe } from '../src/domain/flat-fill.ts';
import { kindsOf, packOf, packFrom, importPack } from '../src/domain/flat-kinds.ts';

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

const areaOf = (g: number[]) => { let a = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) a += g[j] * g[i + 1] - g[i] * g[j + 1]; return Math.abs(a) / 2; };
/** How far a place is from the middle of the nearest street (each a line of two points or more). */
const toStreet = (streets: Array<{ geom: number[] }>, x: number, y: number) => {
  let near = Infinity;
  for (const s of streets) for (let i = 0; i + 3 < s.geom.length; i += 2) {
    const ax = s.geom[i], ay = s.geom[i + 1], dx = s.geom[i + 2] - ax, dy = s.geom[i + 3] - ay, l2 = dx * dx + dy * dy || 1, q = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    near = Math.min(near, Math.hypot(x - ax - q * dx, y - ay - q * dy));
  }
  return near;
};

test('how the buildings stand: fronts where the recipe says, off the streets and off each other; as unequal as it says', () => {
  const out = rect(-420, -330, 420, 330), spread: Record<string, number> = {};
  for (const t of FILL_TEMPLATES) {
    const r = t.recipe, made = fillArea(out, { ...r, turn: 90 }, 3);
    assert.ok(made.buildings.length > 60, `${t.id}: ${made.buildings.length} buildings`);
    const half = r.fronts / 2;
    // No corner nearer a street's middle than the recipe's fronts; square to the street, most stand on the front line.
    let onFront = 0;
    for (const b of made.buildings) {
      let near = Infinity;
      for (let i = 0; i < 8; i += 2) near = Math.min(near, toStreet(made.streets, b.geom[i], b.geom[i + 1]));
      assert.ok(near > half - 0.05, `${t.id}: a building ${near.toFixed(2)} m from a street's middle`);
      if (near < half + 0.05) onFront++;
    }
    if (!r.askew && !r.bent) assert.ok(onFront > made.buildings.length * 0.7, `${t.id}: ${onFront} of ${made.buildings.length} on the front`);
    // No two overlap (a sample: each against the next forty).
    for (let i = 0; i < made.buildings.length; i += 7) for (let j = i + 1; j < Math.min(made.buildings.length, i + 40); j++) assert.ok(!ringsOverlap(made.buildings[i].geom, made.buildings[j].geom, -0.2), `${t.id}: ${i} and ${j} overlap`);
    const a = made.buildings.map((b) => areaOf(b.geom)).sort((x, y) => x - y);
    spread[t.id] = a[Math.floor(a.length * 0.9)] / a[Math.floor(a.length * 0.1)];
    assert.ok(Math.abs(made.usual - a[Math.floor(a.length / 2)]) < 1, `${t.id}: the usual footprint as it is on the map`);
    if (r.stand === 'row' && r.row > 0) {
      // Wall to wall: most have a neighbour's corner on their own.
      const key = (x: number, y: number) => `${Math.round(x * 5)}:${Math.round(y * 5)}`, seen = new Map<string, number>();
      for (const b of made.buildings) for (let i = 0; i < 8; i += 2) seen.set(key(b.geom[i], b.geom[i + 1]), (seen.get(key(b.geom[i], b.geom[i + 1])) ?? 0) + 1);
      let shared = 0;
      for (const b of made.buildings) { let any = false; for (let i = 0; i < 8; i += 2) if (seen.get(key(b.geom[i], b.geom[i + 1]))! > 1) any = true; if (any) shared++; }
      assert.ok(shared > made.buildings.length * 0.9, `rows: ${shared} of ${made.buildings.length} share a wall`);
    }
  }
  // The big against the small, about as each recipe says: row houses near alike, towers very unequal.
  assert.ok(spread.rows > 1.5 && spread.rows < 2.6, `rows ${spread.rows.toFixed(1)}`);
  assert.ok(spread.lots > 2.5 && spread.lots < 6, `lots ${spread.lots.toFixed(1)}`);
  assert.ok(spread.towers > 7, `towers ${spread.towers.toFixed(1)}`);
});

test('off the straight and the square: bent streets, houses turned off the street, walls that lean', () => {
  const out = rect(-420, -330, 420, 330);
  // Bent streets: lines of several points through moved crossings, still inside the area; straight ones are two points.
  const straight = fillArea(out, { ...fillTemplate('rows').recipe, turn: 90 }, 1), bent = fillArea(out, { ...fillTemplate('rows').recipe, turn: 90, bent: 60 }, 1);
  assert.ok(straight.streets.every((s) => s.geom.length === 4));
  assert.ok(bent.streets.length === straight.streets.length && bent.streets.every((s) => s.geom.length > 4));
  for (const s of bent.streets) for (let i = 0; i < s.geom.length; i += 2) assert.ok(Math.abs(s.geom[i]) <= 420.01 && Math.abs(s.geom[i + 1]) <= 330.01);
  assert.ok(bent.buildings.length > straight.buildings.length * 0.8, `${bent.buildings.length} against ${straight.buildings.length}`);
  for (const b of bent.buildings) for (let i = 0; i < 8; i += 2) assert.ok(toStreet(bent.streets, b.geom[i], b.geom[i + 1]) > 6.4);
  assert.notDeepEqual(fillArea(out, { ...fillTemplate('rows').recipe, turn: 90, bent: 60 }, 2).streets, bent.streets);
  // Each on its lot, off square: most houses are turned off the street, none by more than the recipe says.
  const lanes = fillArea(out, { ...fillTemplate('lanes').recipe, turn: 90 }, 1);
  const off = lanes.buildings.map((b) => { const a = (Math.atan2(b.geom[3] - b.geom[1], b.geom[2] - b.geom[0]) * 180) / Math.PI, f = ((a % 90) + 90) % 90; return Math.min(f, 90 - f); });
  assert.ok(off.every((a) => a <= 14.3) && off.filter((a) => a > 1).length > off.length * 0.8);
  for (const b of lanes.buildings) { const [x0, y0, x1, y1, x2, y2] = b.geom; assert.ok(Math.abs((x1 - x0) * (x2 - x1) + (y1 - y0) * (y2 - y1)) / (Math.hypot(x1 - x0, y1 - y0) * Math.hypot(x2 - x1, y2 - y1)) < 0.01, 'a house is a rectangle'); }
  // Wall to wall, off square: the side walls lean, the fronts stay on the front line.
  const old = fillArea(out, { ...fillTemplate('old').recipe, turn: 90, bent: 0 }, 1);
  let leaning = 0;
  for (const b of old.buildings) { const [x0, y0, x1, y1, x2, y2] = b.geom, l = Math.hypot(x1 - x0, y1 - y0) * Math.hypot(x2 - x1, y2 - y1); if (Math.abs((x1 - x0) * (x2 - x1) + (y1 - y0) * (y2 - y1)) / l > 0.02) leaning++; }
  assert.ok(leaning > old.buildings.length * 0.6, `${leaning} of ${old.buildings.length} lean`);
});

test('free in open ground: built on as the recipe says, off the streets and each other, some against another, some on the front', () => {
  const out = rect(-480, -380, 480, 380), r = { ...fillTemplate('slabs').recipe, turn: 90 };
  const made = fillArea(out, r, 1);
  const blocks = made.blocks.reduce((x, g) => x + areaOf(g), 0), built = made.buildings.reduce((x, b) => x + areaOf(b.geom), 0);
  assert.ok(made.buildings.length > 60 && Math.abs(built / blocks - 0.17) < 0.04, `${made.buildings.length} buildings, built on ${((100 * built) / blocks).toFixed(1)} %`);
  assert.ok(Math.abs(made.covered - built) < built * 0.01);
  // Off the streets by half the fronts; off each other by the gap, but those that stand against another.
  for (const b of made.buildings) for (let i = 0; i < 8; i += 2) assert.ok(toStreet(made.streets, b.geom[i], b.geom[i + 1]) > 14.95);
  let touching = 0, near = 0;
  for (let i = 0; i < made.buildings.length; i++) {
    let touches = false;
    for (let j = 0; j < made.buildings.length; j++) {
      if (i === j) continue;
      assert.ok(!ringsOverlap(made.buildings[i].geom, made.buildings[j].geom, -0.2), `${i} and ${j} overlap`);
      if (ringsOverlap(made.buildings[i].geom, made.buildings[j].geom, 0.2)) touches = true; else if (ringsOverlap(made.buildings[i].geom, made.buildings[j].geom, 11.5)) near++;
    }
    if (touches) touching++;
  }
  assert.equal(near, 0, 'none nearer than the gap but those against another');
  assert.ok(touching > made.buildings.length * 0.08 && touching < made.buildings.length * 0.4, `${touching} of ${made.buildings.length} against another`);
  // None against another, when the recipe says none; more built on, when it says more; on the street front, most there.
  const alone = fillArea(out, { ...r, joined: 0 }, 1);
  for (let i = 0; i < alone.buildings.length; i++) for (let j = i + 1; j < alone.buildings.length; j++) assert.ok(!ringsOverlap(alone.buildings[i].geom, alone.buildings[j].geom, 11.5));
  assert.ok(fillArea(out, { ...r, cover: 30, gap: 4 }, 1).covered > made.covered * 1.25);
  const front = fillArea(out, { ...r, joined: 0, askew: 0, onFront: 100, width: 30, depth: 12, unequal: 2 }, 1);
  let on = 0;
  for (const b of front.buildings) { let d = Infinity; for (let i = 0; i < 8; i += 2) d = Math.min(d, toStreet(front.streets, b.geom[i], b.geom[i + 1])); if (d < 15.1) on++; }
  assert.ok(on > front.buildings.length * 0.6, `${on} of ${front.buildings.length} on the front`);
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
  // A bent street's ends are carried on too, each straight on from its last stretch.
  const bentEnds = joinEnds(w, id, [{ kind: 'road', geom: [-140, 0, -20, 10, 60, -5, 142, 0] }], 20)[0].geom;
  assert.ok(bentEnds.length === 8 && Math.abs(bentEnds[0] + 150) < 0.01 && Math.abs(bentEnds[1] + 0.83) < 0.02, `begins at ${bentEnds[0]}, ${bentEnds[1]}`);
  assert.ok(Math.abs(bentEnds[6] - 150) < 0.01 && Math.abs(bentEnds[7] - 0.49) < 0.02, `ends at ${bentEnds[6]}, ${bentEnds[7]}`);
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

test('templates of your own: saved under a name, written over, deleted, carried by a pack (D403)', () => {
  const { w } = project();
  const mine: Recipe = { ...fillTemplate('lots').recipe, short: 70, width: 12, askew: 6, street: 'lane' };
  const first = saveRecipe(w, '  My  village ', mine).result;
  assert.deepEqual(myRecipes(w).map((m) => [m.id, m.name, m.recipe.short, m.recipe.street, m.recipe.askew]), [[first, 'My village', 70, 'lane', 6]]);
  assert.ok(sameRecipe(myRecipes(w)[0].recipe, mine), 'what comes back asks for the same');
  assert.deepEqual(fillArea(rect(-300, -116, 300, 116), myRecipes(w)[0].recipe, 3), fillArea(rect(-300, -116, 300, 116), mine, 3));
  // The same name again: written over. Another name: a second one, after the first.
  assert.equal(saveRecipe(w, 'my village', { ...mine, short: 90 }).result, first);
  saveRecipe(w, 'Harbour sheds', { ...fillTemplate('slabs').recipe, cover: 30 });
  assert.deepEqual(myRecipes(w).map((m) => [m.name, m.recipe.short, m.recipe.cover]), [['My village', 90, undefined], ['Harbour sheds', 95, 30]]);
  assert.throws(() => saveRecipe(w, '   ', mine), /name/);
  // By what the tool calls it: the app's by its id, yours as my: and its id.
  assert.deepEqual([templateOf(w, 'rows')?.name, templateOf(w, 'rows')?.mine, templateOf(w, `my:${first}`)?.name, templateOf(w, `my:${first}`)?.mine, templateOf(w, 'my:none'), templateOf(w, 'none')], ['Row houses', false, 'My village', true, null, null]);
  // A template is not a kind of line or building.
  assert.equal(kindsOf(w).listed('road').length, 10);
  // What cannot be read whole is made whole: numbers within their bounds, what is missing as in the first template.
  const odd = recipeFrom({ short: 1, long: 99999, stand: 'pile', street: 'a b', unequal: 0, bent: 500, cover: 'much' })!;
  assert.deepEqual([odd.short, odd.long, odd.stand, odd.street, odd.unequal, odd.bent, odd.cover, odd.turn, odd.streets, odd.buildings], [10, 4000, 'row', 'street', 1, 100, undefined, null, true, true]);
  assert.equal(recipeFrom(null), null);
  assert.equal(recipeFrom([1, 2]), null);
  for (const t of FILL_TEMPLATES) assert.deepEqual(recipeFrom(t.recipe), { ...recipeFrom(t.recipe), ...t.recipe }, `${t.id} is read back as it is`);
  // A pack carries them into another project; brought in again they are written over; one undo takes a delete back.
  const pack = packFrom(JSON.parse(JSON.stringify(packOf(w, 'Mine'))))!;
  assert.deepEqual(pack.saved!.map((x) => [x.block, x.name]), [['recipe', 'My village'], ['recipe', 'Harbour sheds']]);
  const other = new World(); cmd.seedProject(other, 'Other');
  assert.deepEqual(importPack(other, pack).result, { added: 2, changed: 0 });
  assert.deepEqual(myRecipes(other).map((m) => [m.name, m.recipe.short]), [['My village', 90], ['Harbour sheds', 95]]);
  assert.deepEqual(importPack(other, pack).result, { added: 0, changed: 2 });
  const d = deleteRecipe(w, first);
  assert.deepEqual(myRecipes(w).map((m) => m.name), ['Harbour sheds']);
  w.applyDiffs(invertDiffs(d.diffs));
  assert.equal(myRecipes(w).length, 2);
  assert.throws(() => deleteRecipe(w, 'none'), /no longer/);
});

test('closes: streets that stop short of the street they would meet, a house across the end; none asked, nothing changes (D406)', () => {
  const out = rect(-476, -255, 476, 255), base: Recipe = { ...fillTemplate('lots').recipe, short: 85, long: 238, turn: 90 };
  const plain = fillArea(out, base, 1), none = fillArea(out, { ...base, closes: 0 }, 1), some = fillArea(out, { ...base, closes: 50 }, 1);
  assert.deepEqual(none, plain, 'no closes asked: the same streets and buildings as before');
  // The streets along the long sides fall into more pieces; the cross streets run through as before.
  const along = (m: typeof plain) => m.streets.filter((s) => Math.abs(s.geom[1] - s.geom[s.geom.length - 1]) < 0.01), across = (m: typeof plain) => m.streets.filter((s) => Math.abs(s.geom[0] - s.geom[s.geom.length - 2]) < 0.01);
  assert.equal(along(plain).length, 5);
  assert.deepEqual(across(some), across(plain));
  assert.ok(along(some).length > along(plain).length + 5, `more pieces (${along(some).length})`);
  // Every piece ends at the outline, on a cross street, or short of one by the same distance; none is closed at both ends.
  const xs = [-476, -238, 0, 238, 476], stop = 28 + 13.5;
  let ended = 0;
  for (const s of along(some)) {
    const a = s.geom[0], b = s.geom[s.geom.length - 2], at = (x: number) => xs.some((c) => Math.abs(c - x) < 0.02), short = (x: number) => xs.some((c) => Math.abs(Math.abs(c - x) - stop) < 0.02);
    assert.ok((at(a) || short(a)) && (at(b) || short(b)), `a piece from ${a} to ${b}`);
    assert.ok(at(a) || at(b) || xs.some((c) => c > Math.min(a, b) && c < Math.max(a, b)), 'a street is never shut off from every other');
    if (short(a)) ended++;
    if (short(b)) ended++;
  }
  assert.ok(ended >= 6, `streets that end (${ended})`);
  // A house stands across an end inside the area: more buildings than the same recipe without (ends on), none on a street.
  assert.ok(some.buildings.length > plain.buildings.length);
  const tpl = fillArea(rect(-600, -500, 600, 500), { ...fillTemplate('closes').recipe, turn: 90 }, 1);
  assert.ok(tpl.streets.length > 12 && tpl.buildings.length > 800);
  assert.notDeepEqual(fillArea(out, { ...base, closes: 50 }, 2).streets, some.streets);
  assert.equal(recipeFrom({ ...base, closes: 250 })!.closes, 100);
});

test('a fill remembered: changed afterwards round what was locked or changed by hand; taken out; one undo each (D407)', () => {
  const { w, id } = project();
  const out = rect(-300, -116, 300, 116), r = fillTemplate('rows').recipe, made = fillArea(out, r, 1), all = made.streets.length + made.buildings.length;
  const before = thingCount(w, id), tiles = [...w.rows('flat_tile')].length;
  // A fill kept without being remembered is as before: no mark, no record.
  const plain = fillOnMap(w, id, made, 'row houses');
  assert.ok(thingsOf(w, id).every((t) => !('fill' in t.props)));
  assert.equal(fillsOf(w, id).length, 0);
  w.applyDiffs(invertDiffs(plain.diffs));
  // Remembered: where, the recipe, the try; its things carry its id. One step, one undo.
  const kept = fillOnMap(w, id, made, 'row houses', undefined, { template: 'rows', outline: out, inset: 0, recipe: r, seed: 1 });
  assert.equal(kept.label, 'Fill with row houses');
  const f = fillsOf(w, id)[0];
  assert.deepEqual([fillsOf(w, id).length, f.name, f.template, f.seed, f.inset, f.outline, sameRecipe(f.recipe, r)], [1, 'row houses', 'rows', 1, 0, out, true]);
  assert.equal(fillThings(w, id, f).length, all);
  assert.deepEqual([fillAt(w, id, 10, 30)?.fill.id, fillAt(w, id, 500, 0)], [f.id, null]);
  // (The record is the map's own: neither ground nor paint.)
  assert.equal([...w.rows('flat_tile')].length, tiles + 1);
  assert.equal(paintOf(w, id)?.any, false);
  w.applyDiffs(invertDiffs(kept.diffs));
  assert.deepEqual([thingCount(w, id), fillsOf(w, id).length], [before, 0]);
  w.applyDiffs(kept.diffs);
  // By hand: one reshaped, one named, one moved, one copied; they are the user's own now. One locked: still the fill's, and fixed.
  const bs = fillThings(w, id, f).filter((t) => t.kind === 'building');
  updateThing(w, bs[0].id, { geom: bs[0].geom.map((v, i) => v + (i % 2 ? 0 : 0.5)) });
  updateThing(w, bs[1].id, { name: 'The inn' });
  transformThings(w, id, [bs[2].id], { dx: 0.5, dy: 0 });
  const copy = copyThings(w, id, [bs[3].id], 0, 0.5).result[0];
  lockThings(w, [bs[4].id], true);
  for (const b of [bs[0].id, bs[1].id, bs[2].id, copy]) assert.equal('fill' in thingById(w, b)!.props, false);
  assert.deepEqual([thingById(w, bs[3].id)!.props.fill, thingById(w, bs[4].id)!.props.fill, thingById(w, bs[4].id)!.props.locked], [f.id, f.id, true]);
  assert.ok(stampOf(w, [bs[3].id]).things.every((t) => !('fill' in t.props)), 'a stamp of its things carries no mark');
  assert.equal(fillThings(w, id, f).length, all - 3);
  // Changed: tried with what goes counted as not there; what stays is built round. One step.
  const goes = fillGoes(f), stay = thingsIn(w, id, [-400, -200, 400, 200]).filter((t) => t.kind === 'building' && !goes(t));
  assert.equal(stay.length, 5);
  const r2 = { ...r, width: 9 }, tried = fillArea(out, r2, 2, { keepBuilding: (ring) => !stay.some((t) => ringsOverlap(ring, t.geom)) });
  const n = thingCount(w, id), ch = changeFillOnMap(w, id, f.id, tried, 'your recipe', { remember: { template: 'rows', outline: out, inset: 0, recipe: r2, seed: 2 } });
  assert.equal(ch.label, 'Fill with your recipe');
  assert.equal(thingCount(w, id), n - (all - 4) + tried.streets.length + tried.buildings.length);
  for (const t of stay) assert.ok(thingById(w, t.id), 'what was locked or changed by hand is still there');
  const g = fillsOf(w, id)[0];
  assert.deepEqual([fillsOf(w, id).length, g.id !== f.id, g.name, g.recipe.width, g.seed], [1, true, 'your recipe', 9, 2]);
  assert.equal(fillThings(w, id, g).length, tried.streets.length + tried.buildings.length);
  const bsNew = fillThings(w, id, g).filter((t) => t.kind === 'building');
  for (const t of stay) for (const b of bsNew) assert.ok(!ringsOverlap(t.geom, b.geom));
  w.applyDiffs(invertDiffs(ch.diffs));
  assert.deepEqual([thingCount(w, id), fillsOf(w, id).map((x) => x.id), fillThings(w, id, f).length], [n, [f.id], all - 3]);
  assert.throws(() => changeFillOnMap(w, id, f.id, fillArea(rect(0, 0, 8, 8), r, 1), 'x', { remember: { template: 'rows', outline: out, inset: 0, recipe: r, seed: 1 } }), /Nothing would be made/);
  assert.equal(fillThings(w, id, f).length, all - 3, 'a change that makes nothing takes nothing out');
  // A later fill over the same ground is found first; each is taken out by itself, what is locked stays.
  const later = fillOnMap(w, id, fillArea(rect(-50, -40, 50, 40), { ...fillTemplate('lots').recipe, streets: false }, 1), 'houses on lots', undefined, { template: 'lots', outline: rect(-50, -40, 50, 40), inset: 0, recipe: fillTemplate('lots').recipe, seed: 1 });
  assert.equal(fillAt(w, id, 0, 0)?.fill.name, 'houses on lots');
  assert.equal(fillAt(w, id, 200, 30)?.fill.id, f.id);
  w.applyDiffs(invertDiffs(later.diffs));
  const gone = takeOutFill(w, id, f.id);
  assert.deepEqual(gone.result, { taken: all - 4, left: 1 });
  assert.equal(gone.label, 'Take out the fill with row houses');
  assert.deepEqual([thingCount(w, id), fillsOf(w, id).length, fillAt(w, id, 10, 30)], [n - (all - 4), 0, null]);
  assert.throws(() => takeOutFill(w, id, f.id), /no longer remembered/);
  w.applyDiffs(invertDiffs(gone.diffs));
  assert.deepEqual([thingCount(w, id), fillsOf(w, id).length], [n, 1]);
  // A great many (kept by the square): remembered and taken out the same.
  const { w: w2, id: id2 } = project();
  const big = fillArea(rect(-700, -500, 700, 500), r, 1);
  fillOnMap(w2, id2, big, 'row houses', undefined, { template: 'rows', outline: rect(-700, -500, 700, 500), inset: 0, recipe: r, seed: 1 });
  const fb = fillsOf(w2, id2)[0], one = fillThings(w2, id2, fb).find((t) => t.kind === 'building' && t.id.includes('#'))!;
  assert.equal(fillThings(w2, id2, fb).length, big.streets.length + big.buildings.length);
  updateThing(w2, one.id, { props: { cls: 'shop' } });
  assert.equal(fillThings(w2, id2, fb).length, big.streets.length + big.buildings.length - 1);
  assert.deepEqual(takeOutFill(w2, id2, fb.id).result, { taken: big.streets.length + big.buildings.length - 1, left: 0 });
  assert.equal(thingCount(w2, id2), 1);
});

test('(D507, flatcity-3) a block of the Layout\'s main grid, 1,600 m: missed within 1,000 m, found within 2,400 m', () => {
  const { w, id } = project();
  addThings(w, id, [[-800, -800, 800, -800], [800, -800, 800, 800], [800, 800, -800, 800], [-800, 800, -800, -800]].map((g) => ({ kind: 'road' as const, props: { cls: 'road', straight: true }, geom: g })));
  // (A block may fill two fifths of the box looked in at most: 2,000 m across held blocks up to some 1.2 km.)
  assert.equal(blockAt(w, id, 300, -200, 1000), null);
  const found = blockAt(w, id, 300, -200, 2400);
  assert.ok(found && areaOf(found) > 2.3e6, `found ${found ? Math.round(areaOf(found)) : 'nothing'} m²`);
});
