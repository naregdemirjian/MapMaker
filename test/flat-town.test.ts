// The town builder (D8030, D8031): a part built on the real ground, and kept on the map as a remembered fill.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, thingCount, updateThing } from '../src/domain/flat.ts';
import { applyRecipe, recipeHeights, heightAt } from '../src/domain/flat-ground.ts';
import { paintDense, paintOf } from '../src/domain/flat-paint.ts';
import { pointInRing, ringsOverlap } from '../src/domain/flat-things.ts';
import { fillTemplate, fillOnMap, changeFillOnMap, fillsOf, fillThings, fillArea } from '../src/domain/flat-fill.ts';
import { netOf } from '../src/domain/flat-net.ts';
import { buildTown, townDefaults, townNumbersFrom, townSaid, TOWN_VERSION, type TownAsk, type TownGround, type TownMade, type TownNumbers } from '../src/domain/flat-town.ts';
import { townTried, townAsk } from '../src/domain/flat-town-map.ts';

// A ground with hills and the sea to the west, 8 km by 6 km in 20 m cells.
const W = 8000, H = 6000, CELL = 20, COLS = W / CELL, ROWS = H / CELL;
const HEIGHTS = recipeHeights({ cols: COLS, rows: ROWS, cell: CELL }, 'coast-west', 7, 120, 20, 0);
const GROUND: TownGround = { x0: -W / 2, y0: H / 2, cell: CELL, cols: COLS, rows: ROWS, h: HEIGHTS, sea: 0, waters: [] };
const hAt = (x: number, y: number) => heightAt({ x0: -W / 2, y0: H / 2, cell: CELL, cols: COLS, rows: ROWS, h: HEIGHTS } as never, x, y);
const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
const ask = (template: string, outline: number[], numbers: Partial<TownNumbers> = {}, seed = 1): TownAsk => ({ outline, recipe: fillTemplate(template).recipe, numbers: { ...townDefaults(template), ...numbers }, seed, ground: GROUND, lines: [] });
const HALF: Record<string, number> = { main: 6, road: 4, street: 3, lane: 2, path: 0.75 };

/** Looked at apart from the builder: buildings on water, in a street, in one another; street ends that lead nowhere. */
function faults(made: TownMade, outline: number[]) {
  const roads = [...made.mains, ...made.streets], segs: number[][] = [];
  for (const r of roads) { const half = HALF[String(r.props!.cls)] ?? 3; for (let i = 0; i + 3 < r.geom.length; i += 2) segs.push([r.geom[i], r.geom[i + 1], r.geom[i + 2], r.geom[i + 3], half]); }
  const C = 100, sg = new Map<string, number[]>(), bg = new Map<string, number[]>();
  segs.forEach((s, i) => { for (let a = Math.floor((Math.min(s[0], s[2]) - 60) / C); a <= Math.floor((Math.max(s[0], s[2]) + 60) / C); a++) for (let b = Math.floor((Math.min(s[1], s[3]) - 60) / C); b <= Math.floor((Math.max(s[1], s[3]) + 60) / C); b++) { const k = `${a},${b}`; (sg.get(k) ?? sg.set(k, []).get(k)!).push(i); } });
  const mid = (g: number[]) => { let x = 0, y = 0; for (let k = 0; k < g.length; k += 2) { x += g[k] / (g.length / 2); y += g[k + 1] / (g.length / 2); } return [x, y]; };
  made.buildings.forEach((b, i) => { const [x, y] = mid(b.geom), k = `${Math.floor(x / C)},${Math.floor(y / C)}`; (bg.get(k) ?? bg.set(k, []).get(k)!).push(i); });
  const sd = (px: number, py: number, s: number[]) => { const dx = s[2] - s[0], dy = s[3] - s[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - s[0]) * dx + (py - s[1]) * dy) / l2)) : 0; return Math.hypot(px - s[0] - dx * t, py - s[1] - dy * t); };
  let wet = 0, inStreet = 0, inOther = 0, outside = 0;
  made.buildings.forEach((b, i) => {
    const g = b.geom, [x, y] = mid(g);
    if (!pointInRing(outline, x, y)) outside++;
    for (let k = 0; k < g.length; k += 2) if (hAt(g[k], g[k + 1]) < 0) { wet++; break; }
    let st = false;
    for (const si of sg.get(`${Math.floor(x / C)},${Math.floor(y / C)}`) ?? []) {
      const s = segs[si];
      if (pointInRing(g, (s[0] + s[2]) / 2, (s[1] + s[3]) / 2) || sd(x, y, s) < s[4]) st = true;
      for (let k = 0; k < g.length && !st; k += 2) if (sd(g[k], g[k + 1], s) < s[4] - 0.05) st = true;
      if (st) break;
    }
    if (st) inStreet++;
    const ci = Math.floor(x / C), cj = Math.floor(y / C);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const j of bg.get(`${ci + a},${cj + c}`) ?? []) if (j > i && ringsOverlap(g, made.buildings[j].geom, -0.06)) inOther++;
  });
  const net = netOf([{ geom: [...outline, outline[0], outline[1]] }, ...roads.map((r) => ({ geom: r.geom }))], { reach: 0.5 });
  // (A street end that leads nowhere: a junction where one stretch alone ends, and that a street's.)
  return { wet, inStreet, inOther, outside, loose: net.junctions.filter((j) => j.stretches.length === 1 && net.stretches[j.stretches[0]].line > 0).length };
}

// A part of 1.9 km², from the shore up into the hills.
const PART = [-3100, -700, -1500, -620, -1440, 550, -3060, 490];

test('three modern ways and rings and spokes on hilly ground by the sea: nothing on water, in a street or in another; no loose ends', () => {
  for (const [template, numbers] of [['towers', {}], ['courts', {}], ['lots', { pattern: 'slope' }], ['courts', { pattern: 'rings' }], ['slabs', {}], ['rows', {}], ['lanes', {}]] as Array<[string, Partial<TownNumbers>]>) {
    const made = buildTown(ask(template, PART, numbers)), f = faults(made, PART), what = `${template} ${numbers.pattern ?? 'grid'}`;
    assert.ok(made.buildings.length > 100, `${what}: ${made.buildings.length} buildings`);
    assert.ok(made.streets.length > 10, `${what}: ${made.streets.length} streets`);
    assert.deepEqual(f, { wet: 0, inStreet: 0, inOther: 0, outside: 0, loose: 0 }, what);
    // Streets over their kind's limit are counted and said.
    assert.ok(made.notes.overM >= 0 && made.notes.steepest >= 0);
    if (made.notes.overM > 1) assert.match(townSaid(made), /still over its kind's limit \(the steepest \d+ %\)/);
    assert.match(townSaid(made), /^[\d,]+ buildings, [\d.]+ km of street/);
    // A square kilometre in well under the plan's 4 seconds.
    assert.ok(made.ms.all / (made.area / 1e6) < 4000, `${what}: ${made.ms.all} ms`);
  }
});

test('the other patterns: closes end short by design and nowhere else; tangled streets all lead on', () => {
  const closes = buildTown(ask('closes', PART)), fc = faults(closes, PART);
  assert.ok(closes.notes.closes > 5);
  assert.deepEqual([fc.wet, fc.inStreet, fc.inOther, fc.loose], [0, 0, 0, closes.notes.closes]);
  const old = buildTown(ask('old', PART)), fo = faults(old, PART);
  assert.deepEqual([fo.wet, fo.inStreet, fo.inOther, fo.loose], [0, 0, 0, 0]);
  assert.ok(old.buildings.length > 1000);
});

test('the same wishes build the same things; another try another; a quarter alone is the same as within the whole', () => {
  const a = buildTown(ask('towers', PART)), b = buildTown(ask('towers', PART));
  assert.deepEqual([b.mains, b.streets, b.buildings], [a.mains, a.streets, a.buildings]);
  assert.notDeepEqual(buildTown(ask('towers', PART, {}, 2)).buildings, a.buildings);
  // The part is wider than its main streets' spacing: one main street found over the ground, two quarters.
  assert.ok(a.mains.length >= 1 && a.quarters.length >= 2);
  for (const m of a.mains) assert.deepEqual([m.props!.cls, String(m.props!.pk).slice(0, 2)], ['main', 'm:']);
  for (const q of a.quarters) {
    const one = buildTown({ ...ask('towers', PART), only: q.key });
    assert.deepEqual(one.streets, a.streets.filter((s) => String(s.props!.pk).startsWith(`s:${q.key}:`)), q.key);
    assert.deepEqual(one.buildings, a.buildings.filter((x) => x.props!.q === q.key), q.key);
    assert.deepEqual(one.mains, a.mains);
  }
  // Streets alone, for a preview: the same streets, no buildings.
  const pre = buildTown({ ...ask('towers', PART), stage: 'streets' });
  assert.deepEqual([pre.streets, pre.buildings.length], [a.streets, 0]);
  // Buildings carry their quarter and their storeys; identical settings are one object (kept once by the square kilometre).
  const props = new Set(a.buildings.map((x) => x.props));
  assert.ok(props.size < 200 && [...props].every((p) => typeof p!.q === 'string' && Number(p!.floors) >= 6 && Number(p!.floors) <= 45 && p!.sky === 1));
});

test('side streets meet a main street at its own points: two parts on its two sides meet at the same places', () => {
  // A main road drawn by hand, and a part on each side of it, each built without the other.
  const road = { geom: [-3000, -40, -1500, 20], cls: 'main', width: 12, main: true };
  const north = [-2900, -36 + 4, -1600, 16 + 4, -1600, 500, -2900, 500], south = [-2900, -600, -1600, -600, -1600, 16 - 4, -2900, -36 - 4];
  const ends = (outline: number[]) => {
    const made = buildTown({ ...ask('courts', outline, { mainEvery: 0 }), lines: [road] }), at: number[] = [];
    for (const s of made.streets) for (const k of [0, s.geom.length - 2]) {
      const x = s.geom[k], y = s.geom[k + 1], t = (x + 3000) / 1500, d = Math.abs(y - (-40 + 60 * t));
      if (d < 4.6) at.push(Math.round(x));
    }
    return [...new Set(at)].sort((p, q) => p - q);
  };
  const n = ends(north), s = ends(south);
  assert.ok(n.length >= 4 && s.length >= 4, `${n.length} and ${s.length} joins`);
  // Every join of the one side is a join point of the road: the other side's joins fall on the same module.
  const all = [...new Set([...n, ...s])].sort((p, q) => p - q), gaps = all.slice(1).map((v, i) => v - all[i]).filter((g) => g > 2), least = Math.min(...gaps);
  for (const g of gaps) assert.ok(Math.abs(g / least - Math.round(g / least)) < 0.08, `gaps ${gaps.join(' ')}`);
  assert.ok(n.filter((v) => s.some((u) => Math.abs(u - v) <= 2)).length >= 3, `north ${n.join(' ')}; south ${s.join(' ')}`);
});

test('the density paint is read: fewer buildings where less is painted', () => {
  const { w, id } = project();
  const numbers = townDefaults('lots'), r = fillTemplate('lots').recipe, out = rect(-1000, -400, -200, 300);
  const full = buildTown(townAsk(w, id, out, r, numbers, 1));
  paintDense(w, id, [[-600, -50]], 700, 20);
  assert.equal(paintOf(w, id)?.any, true);
  const thin = buildTown(townAsk(w, id, out, r, numbers, 1));
  assert.ok(thin.buildings.length < full.buildings.length * 0.5, `${thin.buildings.length} of ${full.buildings.length}`);
  assert.deepEqual(thin.streets, full.streets);
});

function project() {
  const w = new World();
  cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: W, height: H, ground: true }).result;
  applyRecipe(w, id, 'coast-west', 7, 120);
  return { w, id };
}

test('on the map: a part is remembered with its numbers, its things packed; built again it leaves every other thing as it was; one undo', () => {
  const { w, id } = project();
  const r = fillTemplate('towers').recipe, numbers = townDefaults('towers');
  const one = rect(-1400, -500, -400, 400), two = rect(-340, -500, 600, 400);
  const before = thingCount(w, id);
  const madeOne = townTried(w, id, one, r, numbers, 1);
  assert.ok(madeOne.buildings.length > 200 && madeOne.streets.length > 10 && madeOne.said);
  const rowsBefore = [...w.rows('flat_thing')].length;
  const kept = fillOnMap(w, id, madeOne, 'towers', undefined, { template: 'towers', outline: one, inset: 0, recipe: r, seed: 1, town: { v: TOWN_VERSION, numbers } });
  // Packed: the things are in their squares, not rows of their own.
  assert.equal([...w.rows('flat_thing')].length, rowsBefore);
  assert.equal(thingCount(w, id), before + madeOne.streets.length + madeOne.buildings.length);
  const f1 = fillsOf(w, id)[0];
  assert.deepEqual([f1.template, f1.seed, f1.town?.v, f1.town?.numbers], ['towers', 1, TOWN_VERSION, numbers]);
  assert.equal(fillThings(w, id, f1).length, madeOne.streets.length + madeOne.buildings.length);
  // One undo takes it all back; again brings it back.
  w.applyDiffs(invertDiffs(kept.diffs));
  assert.deepEqual([thingCount(w, id), fillsOf(w, id).length], [before, 0]);
  w.applyDiffs(kept.diffs);
  // A second part beside it reads the first one's things: none of its buildings stands in one of theirs.
  const madeTwo = townTried(w, id, two, fillTemplate('courts').recipe, townDefaults('courts'), 1);
  fillOnMap(w, id, madeTwo, 'courts', undefined, { template: 'courts', outline: two, inset: 0, recipe: fillTemplate('courts').recipe, seed: 1, town: { v: TOWN_VERSION, numbers: townDefaults('courts') } });
  const f2 = fillsOf(w, id).find((f) => f.template === 'courts')!;
  const snap = (fill: typeof f1) => fillThings(w, id, fill).map((t) => JSON.stringify([t.kind, t.props, t.geom])).sort();
  const twoBefore = snap(f2);
  // One thing of the first part changed by hand: the user's own from then on.
  const mine = fillThings(w, id, f1).find((t) => t.kind === 'building')!;
  updateThing(w, mine.id, { name: 'The exchange' });
  assert.equal(fillThings(w, id, f1).some((t) => t.name === 'The exchange'), false);
  // The first part built again with another try: the second part's things are exactly as they were, and so is the user's own.
  const not = (t: { props: Record<string, unknown> }) => t.props.fill === f1.id;
  const again = townTried(w, id, one, r, numbers, 2, { not });
  changeFillOnMap(w, id, f1.id, again, 'towers', { remember: { template: 'towers', outline: one, inset: 0, recipe: r, seed: 2, town: { v: TOWN_VERSION, numbers } } });
  const f1b = fillsOf(w, id).find((f) => f.template === 'towers')!;
  assert.deepEqual([f1b.seed, f1b.id !== f1.id], [2, true]);
  assert.deepEqual(snap(f2), twoBefore);
  // The same wishes on the same map: the same things.
  assert.deepEqual(townTried(w, id, one, r, numbers, 2, { not: (t) => t.props.fill === f1b.id }).buildings.length, again.buildings.length);
});

test('kept numbers come back whole; a fill kept before has none and is as it was', () => {
  assert.deepEqual(townNumbersFrom(JSON.parse(JSON.stringify(townDefaults('courts'))), 'courts'), townDefaults('courts'));
  assert.deepEqual(townNumbersFrom({ pattern: 'no such', spokes: 1000, bend: -5, floors: [3, 'x'] }, 'towers'), { ...townDefaults('towers'), spokes: 64, bend: 0, floors: [3, 0] });
  const w = new World();
  cmd.seedProject(w, 'Old');
  const id = createFlatPlan(w, { name: 'City', width: 2000, height: 2000 }).result;
  const out = rect(-300, -116, 300, 116), r = fillTemplate('rows').recipe, made = fillArea(out, r, 1);
  const rows = [...w.rows('flat_thing')].length;
  fillOnMap(w, id, made, 'row houses', undefined, { template: 'rows', outline: out, inset: 0, recipe: r, seed: 1 });
  const f = fillsOf(w, id)[0];
  assert.equal(f.town, undefined);
  // (Fill's own engine keeps its things as before: rows of their own for a small fill.)
  assert.ok([...w.rows('flat_thing')].length > rows);
  assert.equal(Object.keys(JSON.parse(String([...w.rows('flat_tile')].find((t) => String(t.id).includes('#fill#'))!.data))).includes('town'), false);
});
