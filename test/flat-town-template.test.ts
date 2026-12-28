// (D8086) A whole city from a template: a plan that reads the land, put on the map as one step.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { seedProject } from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { applyRecipe, heightAt, recipeHeights, type GroundRecipe, type Heights } from '../src/domain/flat-ground.ts';
import { inRings, partTown, REST, ringsBox } from '../src/domain/flat-town-parts.ts';
import { propose, proposeTown, templateById, templateLand, TEMPLATES, usualAcross, type Proposal, type TemplateLand } from '../src/domain/flat-town-template.ts';
import { partedOf, townsOf } from '../src/domain/flat-town-plan.ts';
import { cityAsk, inQuarters, layCity } from '../src/domain/flat-town-city.ts';
import { wayById, wayCalled } from '../src/domain/flat-town-ways.ts';

/** A piece of land so wide, with no map: hills, a coast, an island. */
function land(recipe: GroundRecipe, wide: number, courses: number[][] = []): TemplateLand {
  const cols = 240, rows = 180, cell = wide / cols, h = recipeHeights({ cols, rows, cell }, recipe, 7, Math.min(300, wide / 100), 20, 0);
  let min = Infinity, max = -Infinity; for (const v of h) { min = Math.min(min, v); max = Math.max(max, v); }
  const hs: Heights = { cols, rows, cell, x0: -wide / 2, y0: (rows * cell) / 2, h, key: recipe, min, max, year: null };
  return { hs, sea: 0, frame: [-wide / 2, -(rows * cell) / 2, wide / 2, (rows * cell) / 2], lakes: [], rivers: [], courses, taken: [] };
}
const made = (r: Proposal | { no: string }): Proposal => { assert.ok(!('no' in r), 'no' in r ? r.no : ''); return r as Proposal; };
const river = (w: number) => [[-0.5 * w, 0.12 * w, -0.2 * w, 0.05 * w, 0.1 * w, -0.02 * w, 0.5 * w, -0.1 * w]];
/** The parts that reach farther into the sea than a strip along the shore so wide, or lie in it by a quarter. */
function atSea(g: TemplateLand, p: Proposal, strip: number): string[] {
  const parted = partTown(p.rings, p.parts), n = new Map<string, [number, number]>(), out = new Set<string>(), b = ringsBox(p.rings), step = (b[2] - b[0]) / 110, sea = (x: number, y: number) => heightAt(g.hs!, x, y) < g.sea;
  for (let x = b[0]; x < b[2]; x += step) for (let y = b[1]; y < b[3]; y += step) {
    const id = inRings(p.rings, x, y) ? parted.at(x, y) : null;
    if (!id) continue;
    const e = n.get(id) ?? n.set(id, [0, 0]).get(id)!; e[1]++;
    if (!sea(x, y)) continue;
    e[0]++;
    if (Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8).every((a) => sea(x + strip * Math.cos(a), y + strip * Math.sin(a)))) out.add(id);
  }
  for (const [id, [a, t]] of n) if (a > 0.25 * t) out.add(id);
  return [...out].map((id) => p.parts.find((q) => q.id === id)?.name ?? REST);
}

test('every template gives a plan as if painted by hand: named parts whose names call their ways, a centre, main roads', () => {
  const great = land('hills', 60000, river(60000)), few = land('mountains', 6000, river(6000));
  for (const t of TEMPLATES) {
    const g = t.old ? few : great, across = usualAcross(t, g.frame)!, p = made(propose(g, t, [0.03 * 60000 * (t.old ? 0.1 : 1), 1000], across, 1));
    assert.ok(p.rings.length >= 1 && p.parts.length >= 1, t.name);
    assert.ok(Math.abs(p.across / across - 1) < 0.05, `${t.name}: ${p.across} m across for ${across}`);
    assert.ok(inRings(p.rings, p.centre![0], p.centre![1]), `${t.name}: its centre lies in it`);
    assert.equal(new Set(p.parts.map((q) => q.name)).size, p.parts.length, `${t.name}: no name twice`);
    for (const q of p.parts) { assert.ok(wayById(null, q.way), q.way); if (q.name !== 'Harbour') assert.equal(wayCalled(null, q.name)?.way.id, q.way, `${t.name}: "${q.name}" calls its way`); }
    if (t.old) assert.equal(p.mains, 'middle'); else { assert.equal(p.mains, 'layout'); assert.ok(p.layout); }
    assert.ok(p.parts.filter((q) => q.way === 'towers').length >= (t.old ? 0 : t.id === 'centres' ? 5 : 1), `${t.name}: its towers`);
  }
});

test('a harbour lies on the water nearest, the centre behind it, and no part lies in the sea: three coasts and an island', () => {
  for (const id of ['port', 'port-town']) for (const r of ['coast-east', 'coast-west', 'coast-south', 'island'] as const) {
    const t = templateById(id)!, wide = t.old ? 8000 : 60000, g = land(r, wide), p = made(propose(g, t, [0.05 * wide, 0.05 * wide], t.usual, 2)), h = p.parts.find((q) => q.name === 'Harbour');
    assert.ok(h, `${id}, ${r}: it has a harbour`);
    // The harbour's own ground reaches the shore: some of its edge lies in the water, all but little of its ground on land.
    assert.ok(h.rings[0].some((_, i) => i % 2 === 0 && heightAt(g.hs!, h.rings[0][i], h.rings[0][i + 1]) < 0), `${id}, ${r}: the harbour is at the water`);
    assert.ok(heightAt(g.hs!, p.centre![0], p.centre![1]) > 0, `${id}, ${r}: the centre is on land`);
    assert.deepEqual(atSea(g, p, (2 * t.usual) / 170), [], `${id}, ${r}: parts in the sea`);
  }
  const no = propose(land('hills', 60000), templateById('port')!, [0, 0], 20000, 1);
  assert.ok('no' in no && /no water/.test(no.no), 'without water there is no port city, and it is said');
});

test('the same asking gives the same plan, another roll another one, and another city\'s ground is left to it', () => {
  const g = land('hills', 60000), t = templateById('round')!, a = made(propose(g, t, [1000, 2000], 20000, 1)), b = made(propose(g, t, [1000, 2000], 20000, 1)), c = made(propose(g, t, [1000, 2000], 20000, 2));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.rings, c.rings);
  assert.notDeepEqual(a.parts.map((p) => p.name), c.parts.map((p) => p.name));
  const box = [6000, -30000, 20000, -30000, 20000, 30000, 6000, 30000], d = made(propose({ ...g, taken: [box] }, t, [1000, 2000], 20000, 1));
  for (const r of d.rings) for (let i = 0; i < r.length; i += 2) assert.ok(r[i] < 6000 + 200, 'it stops at the other city');
});

test('a proposal is a plan like any other: one step, one Undo; another one takes its place; nothing is built', () => {
  const w = new World(); seedProject(w, 'T7');
  const space = createFlatPlan(w, { name: 'Land', width: 12000, height: 9000, ground: true }).result, t = templateById('round')!, things = w.all('flat_thing').length, g = templateLand(w, space)!;
  assert.equal(usualAcross(t, g.frame), 7200, 'as wide as the map has room for');
  assert.equal(usualAcross(templateById('centres')!, g.frame), null, 'a city of several centres needs 25 km');
  const one = proposeTown(w, space, made(propose(g, t, [0, 0], 6000, 1))), town = townsOf(w, space)[0];
  assert.equal(townsOf(w, space).length, 1);
  assert.equal(town.name, 'City'); assert.equal(town.laid, undefined); assert.ok(town.parts.length >= 3); assert.equal(w.all('flat_thing').length, things);
  const was = JSON.stringify(town), two = proposeTown(w, space, made(propose(g, t, [0, 0], 6000, 2)), one.result), now = townsOf(w, space);
  assert.equal(two.result, one.result); assert.equal(now.length, 1); assert.equal(now[0].name, 'City'); assert.notEqual(JSON.stringify(now[0]), was);
  // (Undo: the rows as they were before each step.)
  w.applyDiffs(invertDiffs(two.diffs));
  assert.equal(JSON.stringify(townsOf(w, space)[0]), was);
  const beside = proposeTown(w, space, made(propose(templateLand(w, space)!, t, [4500, 3000], 3000, 1)));
  assert.equal(townsOf(w, space).find((x) => x.id === beside.result)!.name, 'City 2');
});

test('in a small city no part is lost between the main roads: each has quarters of its own, or the city is built as a town is', () => {
  let town = 0, city = 0;
  for (const [template, recipe, rolls] of [['port', 'coast-east', 3], ['round', 'hills', 3]] as const) {
    const w = new World(); seedProject(w, 'T7');
    const space = createFlatPlan(w, { name: template, width: 14000, height: 10500, ground: true }).result; applyRecipe(w, space, recipe, 7, 140);
    let id: string | undefined;
    for (let roll = 1; roll <= rolls; roll++) {
      id = proposeTown(w, space, made(propose(templateLand(w, space, id)!, templateById(template)!, [0, 0], 6500, roll)), id).result;
      const t = townsOf(w, space).find((x) => x.id === id)!;
      if (!inQuarters(t)) { town++; assert.equal(t.layout, undefined); continue; }
      city++;
      const parted = partedOf(t), quarters = layCity(cityAsk(w, space, t, { laid: null })).quarters;
      for (const p of t.parts) {
        const area = parted.parts.get(p.id)!.area, own = quarters.reduce((s, q) => s + (q.part === p.id ? q.area : 0), 0);
        assert.ok(own > 0.2 * area, `${template}, roll ${roll}: "${p.name}" (${Math.round(area)} m²) has ${Math.round(own)} m² of quarters`);
      }
    }
  }
  assert.ok(town > 0 && city > 0, `both ways are met: ${town} as a town, ${city} by main roads`);
});
