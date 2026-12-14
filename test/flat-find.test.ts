// Find (D411): asked by rule; what is found changed together; questions kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, thingById, thingCount, eachThing, changeLayer, flatOf, type NewThing, type Thing } from '../src/domain/flat.ts';
import { changeThings, lockThings } from '../src/domain/flat-stamps.ts';
import { fillTemplate, fillArea, fillOnMap, fillsOf, fillThings } from '../src/domain/flat-fill.ts';
import { findThings, questionFrom, ruleCount, keptQuestions, keepQuestion, dropQuestion, type Question } from '../src/domain/flat-find.ts';

const box = (cx: number, cy: number, w: number, d: number) => [cx - w / 2, cy - d / 2, cx + w / 2, cy - d / 2, cx + w / 2, cy + d / 2, cx - w / 2, cy + d / 2];
const all = (w: World, id: string) => { const list: Thing[] = []; eachThing(w, id, (t) => list.push(t)); return list; };
function town() {
  const w = new World(); cmd.seedProject(w, 'Find');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  const things: NewThing[] = [
    { kind: 'road', props: { cls: 'rail' }, geom: [-1000, 0, 1000, 0] },
    { kind: 'road', props: { cls: 'street' }, geom: [-1000, 200, 1000, 200] },
    { kind: 'road', props: { cls: 'lane' }, geom: [0, 200, 0, 260] },
    { kind: 'area', props: { cover: 'park' }, geom: box(600, 500, 400, 300), name: 'Old Park' },
    { kind: 'lake', props: {}, geom: box(-700, -500, 200, 100) },
  ];
  // Forty houses along the street, every fourth a hall of 30 m; ten by the railway; three in the park.
  for (let i = 0; i < 40; i++) things.push({ kind: 'building', props: i % 4 === 0 ? { cls: 'hall', height: 30, built: 1900 + i } : { cls: 'house', built: 1950 + i }, geom: box(-780 + i * 40, 230, i % 4 === 0 ? 30 : 12, 20) });
  for (let i = 0; i < 10; i++) things.push({ kind: 'building', props: { cls: 'house' }, geom: box(-400 + i * 80, 25, 14, 14) });
  for (let i = 0; i < 3; i++) things.push({ kind: 'building', props: { cls: 'house', floors: 2 }, geom: box(500 + i * 90, 500, 10, 10), name: `Pavilion ${i + 1}` });
  addThings(w, id, things, 'A town');
  return { w, id };
}
const n = (w: World, id: string, q: Question) => findThings(w, id, q).length;

test('asked by rule: sort, kind, size, height, year, inside, near, locked, name; every rule given must hold', () => {
  const { w, id } = town();
  assert.equal(n(w, id, { what: 'any' }), thingCount(w, id));
  assert.deepEqual([n(w, id, { what: 'building' }), n(w, id, { what: 'road' }), n(w, id, { what: 'area' }), n(w, id, { what: 'lake' }), n(w, id, { what: 'river' })], [53, 3, 1, 1, 0]);
  assert.deepEqual([n(w, id, { what: 'building', kind: 'hall' }), n(w, id, { what: 'building', kind: 'house' }), n(w, id, { what: 'road', kind: 'rail' }), n(w, id, { what: 'area', kind: 'park' }), n(w, id, { what: 'area', kind: 'sand' })], [10, 43, 1, 1, 0]);
  // Size: a building's ground, a line's length; what has no size is not found by it.
  assert.deepEqual([n(w, id, { what: 'building', sizeMin: 500 }), n(w, id, { what: 'building', sizeMax: 150 }), n(w, id, { what: 'road', sizeMin: 100 }), n(w, id, { what: 'road', sizeMax: 100 }), n(w, id, { what: 'any', sizeMin: 19000 })], [10, 3, 2, 1, 2]);
  // Height: its own, its kind's, or three metres a floor.
  assert.deepEqual([n(w, id, { what: 'building', highMin: 25 }), n(w, id, { what: 'building', highMin: 6, highMax: 6 })], [10, 3]);
  // Years: built before, built from; what has no year is not found by them.
  assert.deepEqual([n(w, id, { what: 'building', builtBefore: 1920 }), n(w, id, { what: 'building', builtFrom: 1980 }), n(w, id, { what: 'any', builtFrom: 1900, builtBefore: 1950 })], [5, 8, 10]);
  // Inside an outline; within so far of a kind (not of itself).
  assert.equal(n(w, id, { what: 'building', inside: [box(600, 500, 400, 300)] }), 3);
  assert.deepEqual([n(w, id, { what: 'building', near: { what: 'road', kind: 'rail', within: 30 } }), n(w, id, { what: 'building', near: { what: 'road', kind: 'rail', within: 10 } }), n(w, id, { what: 'road', near: { what: 'road', within: 5 } }), n(w, id, { what: 'building', near: { what: 'area', kind: 'park', within: 1 } })], [10, 0, 2, 3]);
  // Name; locked; several rules together.
  assert.deepEqual([n(w, id, { what: 'any', name: 'pavilion' }), n(w, id, { what: 'any', name: 'OLD' })], [3, 1]);
  lockThings(w, findThings(w, id, { what: 'building', kind: 'hall' }), true);
  assert.deepEqual([n(w, id, { what: 'building', locked: true }), n(w, id, { what: 'any', locked: false }), n(w, id, { what: 'building', kind: 'hall', highMin: 25, builtBefore: 1920, locked: true, near: { what: 'road', kind: 'street', within: 40 } })], [10, thingCount(w, id) - 10, 5]);
  // What is on a hidden layer is not found.
  const f = flatOf(w.get('map_space', id))!, roads = f.layers.find((l) => l.group === 'roads')!;
  changeLayer(w, id, roads.id, { hidden: true });
  assert.deepEqual([n(w, id, { what: 'road' }), n(w, id, { what: 'building', near: { what: 'road', kind: 'rail', within: 30 } })], [0, 0]);
});

test('made by a fill or by hand; changed together in one step: kind, height, years; the locked stay; a fill lets go of what was changed', () => {
  const { w, id } = town();
  const out = [1200, -900, 1700, -900, 1700, -600, 1200, -600], r = fillTemplate('rows').recipe, made = fillArea(out, r, 1);
  fillOnMap(w, id, made, 'row houses', undefined, { template: 'rows', outline: out, inset: 0, recipe: r, seed: 1 });
  const fill = fillsOf(w, id)[0], filled = made.streets.length + made.buildings.length;
  assert.deepEqual([n(w, id, { what: 'any', made: 'fill' }), n(w, id, { what: 'any', made: fill.id }), n(w, id, { what: 'any', made: 'hand' }), n(w, id, { what: 'building', made: 'hand' }), n(w, id, { what: 'any', made: 'fl_nothing' })], [filled, filled, 58, 53, 0]);
  // The houses by the railway become halls of 12 m built in 1875: one step.
  const ids = findThings(w, id, { what: 'building', near: { what: 'road', kind: 'rail', within: 30 } });
  const step = changeThings(w, ids, { cls: 'hall', height: 12, built: 1875 });
  assert.deepEqual([step.result, step.label], [10, 'Change 10 things']);
  assert.deepEqual([n(w, id, { what: 'building', kind: 'hall' }), n(w, id, { what: 'building', highMin: 12, highMax: 12 }), n(w, id, { what: 'building', builtBefore: 1880 })], [20, 10, 10]);
  w.applyDiffs(invertDiffs(step.diffs));
  assert.deepEqual([n(w, id, { what: 'building', kind: 'hall' }), n(w, id, { what: 'building', builtBefore: 1880 })], [10, 0]);
  // A setting taken away; what is locked stays as it is; all locked: said so.
  const halls = findThings(w, id, { what: 'building', kind: 'hall' });
  lockThings(w, halls.slice(0, 4), true);
  assert.equal(changeThings(w, halls, { height: null, built: null }).result, 6);
  assert.deepEqual([n(w, id, { what: 'building', highMin: 25 }), n(w, id, { what: 'building', kind: 'hall', builtBefore: 2100 })], [4, 4]);
  assert.throws(() => changeThings(w, halls.slice(0, 4), { height: 5 }), /locked/);
  // Packed things (a fill's) change too; changed by hand, the fill no longer counts them its own.
  const some = fillThings(w, id, fill).filter((t) => t.kind === 'building').slice(0, 25).map((t) => t.id);
  changeThings(w, some, { cls: 'hall' });
  assert.deepEqual([n(w, id, { what: 'building', made: fill.id }), fillThings(w, id, fill).length, n(w, id, { what: 'building', kind: 'hall', inside: [out] })], [made.buildings.length - 25, filled - 25, 25]);
  assert.ok(all(w, id).filter((t) => t.kind === 'building' && t.props.cls === 'hall').every((t) => !('fill' in t.props)));
  assert.equal(thingById(w, some[0])?.props.cls, 'hall');
});

test('a question kept: under a name, on its map, its count following the map; written over, let go; checked when read', () => {
  const { w, id } = town();
  const q: Question = { what: 'building', near: { what: 'road', kind: 'rail', within: 30 } };
  const kept = keepQuestion(w, id, '  Houses by   the rail ', q);
  assert.equal(kept.label, 'Keep the question Houses by the rail');
  assert.deepEqual(keptQuestions(w, id).map((k) => [k.name, k.q, findThings(w, id, k.q).length]), [['Houses by the rail', q, 10]]);
  // The map changes: the count follows.
  addThings(w, id, [{ kind: 'building', props: { cls: 'house' }, geom: box(900, -20, 10, 10) }]);
  assert.equal(findThings(w, id, keptQuestions(w, id)[0].q).length, 11);
  // A second; the same name again writes over; one let go; undo brings it back.
  keepQuestion(w, id, 'Tall', { what: 'building', highMin: 25 });
  keepQuestion(w, id, 'houses BY the rail', { ...q, near: { ...q.near!, within: 10 } });
  assert.deepEqual(keptQuestions(w, id).map((k) => [k.name, findThings(w, id, k.q).length]), [['houses BY the rail', 0], ['Tall', 10]]);
  const gone = dropQuestion(w, id, keptQuestions(w, id)[1].id);
  assert.equal(keptQuestions(w, id).length, 1);
  w.applyDiffs(invertDiffs(gone.diffs));
  assert.equal(keptQuestions(w, id).length, 2);
  assert.throws(() => keepQuestion(w, id, '  ', q), /name/);
  assert.throws(() => dropQuestion(w, id, 'nothing'), /not kept/);
  // Kept questions are neither ground nor fills; another map has none.
  assert.equal(fillsOf(w, id).length, 0);
  const other = createFlatPlan(w, { name: 'Other', width: 1000, height: 1000 }).result;
  assert.equal(keptQuestions(w, other).length, 0);
  // Checked when read: what is no rule goes, numbers stay in range.
  assert.deepEqual(questionFrom({ what: 'dragon', kind: 'x', sizeMin: -5, steeper: 'a lot', inside: [[1, 2]], near: { what: 'any', within: 5 }, locked: 'yes', name: '  ' }), { what: 'any', sizeMin: 0 });
  assert.deepEqual(questionFrom({ what: 'road', kind: 'rail', near: { what: 'building', kind: 'hall', within: 12 }, locked: false, name: ' Mill ', made: 'hand' }), { what: 'road', kind: 'rail', near: { what: 'building', within: 12, kind: 'hall' }, made: 'hand', locked: false, name: 'Mill' });
  assert.deepEqual([ruleCount({ what: 'any' }), ruleCount({ what: 'building', kind: 'hall', highMin: 3 })], [0, 2]);
});

// D429: a city's things are kept by the square kilometre, and Find reads them in columns without making a thing of
// each. The same things kept singly on another map must answer every question alike.
test('a city kept by the square answers as the same things kept singly do', async () => {
  const { applyRecipe } = await import('../src/domain/flat-ground.ts');
  const { setFlat } = await import('../src/domain/flat.ts');
  let seed = 3; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const half = (v: number) => Math.round(v * 2) / 2;
  const things: NewThing[] = [];
  for (let y = -1400; y <= 1400; y += 70) things.push({ kind: 'road', props: { cls: y === 0 ? 'rail' : y % 350 === 0 ? 'main' : 'street' }, geom: [-2400, y, 2400, y], ...(y % 700 === 0 ? { name: `Long Row ${y}` } : {}) });
  for (let x = -2400; x <= 2400; x += 400) things.push({ kind: 'road', props: { cls: 'lane' }, geom: [x, -1400, x, -700, x + 30, 0, x, 1400] });
  for (let k = 0; k < 6; k++) things.push({ kind: 'area', props: { cover: k % 2 ? 'park' : 'wood' }, geom: box(-2000 + k * 800, 900 - k * 300, 300 + 40 * k, 180), name: k === 2 ? 'Old Park' : '' });
  for (let k = 0; k < 2600; k++) {
    const cx = half(-2300 + rnd() * 4600), cy = half(-1350 + rnd() * 2700), wd = half(6 + rnd() * 30), d = half(6 + rnd() * 20), r = rnd();
    const props: Record<string, unknown> = { cls: r < 0.15 ? 'hall' : 'house' };
    if (rnd() < 0.4) props.height = Math.round(4 + rnd() * 60);
    else if (rnd() < 0.3) props.floors = 1 + Math.floor(rnd() * 9);
    if (rnd() < 0.6) props.built = 1700 + 50 * Math.floor(rnd() * 7);
    if (rnd() < 0.1) props.locked = true;
    if (rnd() < 0.3) props.fill = rnd() < 0.5 ? 'f1' : 'f2';
    things.push({ kind: 'building', props, geom: box(cx, cy, wd, d), ...(rnd() < 0.02 ? { name: `Hall of ${k}` } : {}) });
  }
  const lake: NewThing = { kind: 'lake', props: {}, geom: box(-600, -400, 500, 300) };
  const make = (packed: boolean) => {
    const w = new World(); cmd.seedProject(w, 'Find');
    const id = createFlatPlan(w, { name: 'City', width: 5000, height: 3000, ground: true }).result;
    applyRecipe(w, id, 'hills', 3, 60);
    addThings(w, id, things, 'A city', { packed });
    addThings(w, id, [lake], 'A lake');
    return { w, id };
  };
  const a = make(false), b = make(true);
  assert.equal(b.w.all('flat_thing').length, 1, 'kept by the square: only the lake is a row');
  assert.ok(b.w.all('flat_chunk').length >= 15);
  const keyOf = (t: Thing) => `${t.kind}|${t.name}|${t.geom.map((v) => v.toFixed(2)).join(',')}`;
  const answers = (m: { w: World; id: string }, q: Question) => { const by = new Map(all(m.w, m.id).map((t) => [t.id, keyOf(t)])); return findThings(m.w, m.id, q).map((i) => by.get(i) ?? `?${i}`).sort(); };
  const ring = box(300, 200, 1500, 900);
  const questions: Question[] = [
    { what: 'any' }, { what: 'building' }, { what: 'road' }, { what: 'area' }, { what: 'lake' }, { what: 'river' },
    { what: 'building', kind: 'hall' }, { what: 'road', kind: 'rail' }, { what: 'area', kind: 'park' },
    { what: 'building', sizeMin: 300 }, { what: 'building', sizeMax: 90.25 }, { what: 'road', sizeMin: 3000 }, { what: 'any', sizeMin: 400, sizeMax: 60000 },
    { what: 'building', highMin: 20 }, { what: 'building', highMax: 9 }, { what: 'any', highMin: 30 },
    { what: 'building', builtBefore: 1850 }, { what: 'building', builtFrom: 1900, builtBefore: 2000 }, { what: 'any', builtFrom: 1700 },
    { what: 'building', locked: true }, { what: 'building', locked: false, kind: 'hall' },
    { what: 'building', made: 'hand' }, { what: 'building', made: 'fill' }, { what: 'building', made: 'f1' },
    { what: 'any', name: 'row' }, { what: 'building', name: 'hall of 1' }, { what: 'area', name: 'park' },
    { what: 'building', inside: [ring] }, { what: 'any', inside: [ring, box(-1800, -900, 600, 500)] },
    { what: 'building', groundMin: 20 }, { what: 'building', groundMax: 15 }, { what: 'building', steeper: 4 }, { what: 'road', groundMin: 10, steeper: 1 },
    { what: 'building', near: { what: 'road', kind: 'rail', within: 40 } }, { what: 'building', near: { what: 'road', within: 6 } },
    { what: 'building', near: { what: 'building', within: 3 } }, { what: 'building', near: { what: 'building', kind: 'hall', within: 25 } },
    { what: 'building', near: { what: 'lake', within: 30 } }, { what: 'building', near: { what: 'area', kind: 'park', within: 0 } },
    { what: 'road', near: { what: 'area', within: 20 } }, { what: 'any', near: { what: 'road', kind: 'lane', within: 10 } },
    { what: 'building', kind: 'house', highMin: 12, builtBefore: 1900, sizeMin: 120, inside: [ring], near: { what: 'road', within: 30 }, groundMin: 5 },
  ];
  const counts: number[] = [];
  for (const q of questions) {
    const x = answers(a, q), y = answers(b, q);
    assert.deepEqual(y, x, `the same answer to ${JSON.stringify(q).slice(0, 120)}`);
    counts.push(x.length);
  }
  assert.ok(counts.filter((c) => c > 0).length >= questions.length - 2, `the questions find something (${counts.join(' ')})`);
  assert.ok(counts[35] > 0 && counts[35] < 2600, 'a building is not near itself');
  // A layer hidden: its things are found on neither map.
  for (const m of [a, b]) { const f = flatOf(m.w.get('map_space', m.id))!; changeLayer(m.w, m.id, f.layers.find((l) => l.group === 'roads')!.id, { hidden: true }); }
  for (const q of [{ what: 'any' }, { what: 'road' }, { what: 'building', near: { what: 'road', within: 6 } }] as Question[]) assert.deepEqual(answers(b, q), answers(a, q));
  assert.equal(n(b.w, b.id, { what: 'road' }), 0);
  for (const m of [a, b]) setFlat(m.w, m.id, { hidden: ['buildings'] });
  assert.deepEqual([n(a.w, a.id, { what: 'building' }), n(b.w, b.id, { what: 'building' })], [0, 0]);
  // A thing of a square changed: the square is read anew, the others are not.
  setFlat(b.w, b.id, { hidden: [] });
  const before = n(b.w, b.id, { what: 'building', highMin: 200 });
  const one = findThings(b.w, b.id, { what: 'building' })[7];
  changeThings(b.w, [one], { height: 250 });
  assert.equal(n(b.w, b.id, { what: 'building', highMin: 200 }), before + 1);
});
