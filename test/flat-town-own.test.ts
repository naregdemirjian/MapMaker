// (D8088) A city of the user's own kept as a template and laid out again on other land, at another size.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { seedProject } from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { applyRecipe, heightAt, heightsOf, type GroundRecipe } from '../src/domain/flat-ground.ts';
import { inRings, partTown, ringsBox } from '../src/domain/flat-town-parts.ts';
import { propose, proposeTown, templateById, templateLand, type Proposal, type Refused } from '../src/domain/flat-town-template.ts';
import { deleteTemplate, ownTemplates, proposeBy, saveTemplate, templateIn, templatesIn } from '../src/domain/flat-town-own.ts';
import { changeTown, townById, townsOf } from '../src/domain/flat-town-plan.ts';

const made = (r: Proposal | Refused): Proposal => { assert.ok(!('no' in r), 'no' in r ? r.no : ''); return r as Proposal; };
const project = () => { const w = new World(); seedProject(w, 'T7'); return w; };
const map = (w: World, recipe: GroundRecipe, wide = 50000): string => { const id = createFlatPlan(w, { name: recipe, width: wide, height: wide * 0.75, ground: true }).result; applyRecipe(w, id, recipe, 7, 300); return id; };
/** How much of it lies in the sea, and how far its harbour's nearest point is from it. */
function shoreOf(w: World, space: string, p: Proposal): { wet: number; harbour: boolean } {
  const hs = heightsOf(w, space)!, b = ringsBox(p.rings), step = (b[2] - b[0]) / 120, h = p.parts.find((q) => q.name === 'My docks');
  let n = 0, wet = 0;
  for (let x = b[0]; x < b[2]; x += step) for (let y = b[1]; y < b[3]; y += step) if (inRings(p.rings, x, y)) { n++; if (heightAt(hs, x, y) < 0) wet++; }
  return { wet: wet / n, harbour: !!h && h.rings[0].some((_, i) => i % 2 === 0 && heightAt(hs, h.rings[0][i], h.rings[0][i + 1]) < 0) };
}

test('a city changed by hand is kept as a template, and lies by the water again on another coast, at half its size, on an island', () => {
  const w = project(), west = map(w, 'coast-west'), t = templateById('port')!, id = proposeTown(w, west, made(propose(templateLand(w, west)!, t, [-15000, 0], 20000, 1))).result, dock = townById(w, west, id)!.parts.find((p) => p.name === 'Harbour')!.id;
  // (Its harbour has a name of the user's own; another part is built another way.)
  changeTown(w, west, id, (x) => ({ ...x, name: 'Mine', parts: x.parts.map((p) => (p.id === dock ? { ...p, name: 'My docks' } : p.name === 'Inner city' ? { ...p, way: 'rows', dials: { ...p.dials, dense: 70 } } : p)) }), 'Changed');
  const town = townById(w, west, id)!, saved = saveTemplate(w, west, id, '  My  port '), own = ownTemplates(w)[0];
  assert.equal(ownTemplates(w).length, 1); assert.equal(own.name, 'My port'); assert.equal(own.id, saved.result);
  assert.equal(templatesIn(w)[0], own); assert.ok(own.plan.water, 'it knows on which side the water lay'); assert.ok(Math.abs(own.usual / 20000 - 1) < 0.05);
  for (const [recipe, across] of [['coast-east', 20000], ['coast-south', 10000], ['island', 14000]] as const) {
    const space = map(w, recipe), p = made(proposeBy(templateLand(w, space)!, own, [0, 0], across, 1)), at = shoreOf(w, space, p);
    assert.ok(at.harbour, `${recipe}: the harbour is at the water`); assert.ok(at.wet < 0.05, `${recipe}: ${(100 * at.wet).toFixed(1)} % in the sea`);
    assert.ok(Math.abs(p.across / across - 1) < 0.15, `${recipe}: ${p.across} m across for ${across}`);
    // Its parts, their ways and numbers, and each one's share of the ground.
    const share = (rings: number[][], parts: readonly { id: string; name: string; way: string; rings: number[][] }[]) => { const q = partTown(rings, parts), all = [...q.parts.values()].reduce((a, v) => a + v.area, 0); return new Map(parts.map((x) => [x.id, (q.parts.get(x.id)?.area ?? 0) / all])); }, was = share(town.rings, town.parts), now = share(p.rings, p.parts);
    assert.ok(p.parts.length >= town.parts.length - 1, `${recipe}: ${p.parts.length} of ${town.parts.length} parts`);
    for (const q of p.parts) { const o = town.parts.find((x) => x.id === q.id)!; assert.equal(q.way, o.way); assert.deepEqual(q.dials, o.dials); assert.deepEqual(q.own, o.own); assert.ok(Math.abs(now.get(q.id)! - was.get(q.id)!) < 0.06, `${recipe}: ${o.name} has its share`); }
    assert.equal(p.layout?.id, town.layout?.id);
    const half = across / 20000, a = p.layout!.numbers.apart, b = town.layout!.numbers.apart; assert.ok(half > 0.9 ? Math.abs(a / b - 1) < 0.03 : a < b, `${recipe}: its main roads ${a} m apart, ${b} before`);
    const put = proposeTown(w, space, p); assert.equal(townsOf(w, space).length, 1); assert.equal(townsOf(w, space)[0].name, 'My port');
    w.applyDiffs(invertDiffs(put.diffs)); assert.equal(townsOf(w, space).length, 0);
  }
  // Without water it is laid as it was, and that is said; on a piece of land too small, no city.
  const dry = map(w, 'hills'), p = made(proposeBy(templateLand(w, dry)!, own, [0, 0], 20000, 1));
  assert.match(p.said, /water/); assert.equal(p.parts.length, town.parts.length);
});

test('a template of the same name takes the place of the one before; deleted it is gone, and the cities made from it stay', () => {
  const w = project(), space = map(w, 'hills'), t = templateById('round')!, id = proposeTown(w, space, made(propose(templateLand(w, space)!, t, [0, 0], 16000, 1))).result;
  const a = saveTemplate(w, space, id, 'Round'), b = saveTemplate(w, space, id, 'round'), c = saveTemplate(w, space, id, 'Other');
  assert.equal(a.result, b.result); assert.notEqual(a.result, c.result); assert.deepEqual(ownTemplates(w).map((x) => x.name), ['round', 'Other']);
  // Another roll of one's own: the same parts, turned another way.
  const other = map(w, 'hills'), own = templateIn(w, a.result)!, one = made(proposeBy(templateLand(w, other)!, own, [0, 0], 16000, 1)), two = made(proposeBy(templateLand(w, other)!, own, [0, 0], 16000, 2));
  assert.equal(one.parts.length, two.parts.length); assert.notDeepEqual(one.rings, two.rings);
  assert.deepEqual(made(proposeBy(templateLand(w, other)!, own, [0, 0], 16000, 2)), two);
  proposeTown(w, other, one);
  deleteTemplate(w, a.result);
  assert.deepEqual(ownTemplates(w).map((x) => x.name), ['Other']); assert.equal(templateIn(w, a.result), null); assert.equal(townsOf(w, other).length, 1);
  assert.throws(() => saveTemplate(w, space, id, '  '), /name/);
});
