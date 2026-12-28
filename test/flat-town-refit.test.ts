// The blocks beside a change by hand fitted to it (D8046): only they are built again, in a city built in one go and in
// one built in quarters; everything else is the very same, and a build after it finds nothing to do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, eachThing, removeThings, updateThing, type Thing } from '../src/domain/flat.ts';
import { layoutDefaults } from '../src/domain/flat-layout.ts';
import { pointInRing, ringsOverlap, roadClass, smoothRoad } from '../src/domain/flat-things.ts';
import { MIDDLE } from '../src/domain/flat-town-ways.ts';
import { strokeRings } from '../src/domain/flat-town-parts.ts';
import { buildTownOnMap, changeTown, lineLen, Lines, newTown, townById } from '../src/domain/flat-town-plan.ts';
import { cityAsk, layCity } from '../src/domain/flat-town-city.ts';
import { beginCity, CityLine, keptFrame } from '../src/domain/flat-town-line.ts';
import { workQuarter } from '../src/domain/flat-town-job.ts';
import { marksOf, middleOf } from '../src/domain/flat-town-hand.ts';
import { leaveMarks, refitOf, refitOnMap } from '../src/domain/flat-town-refit.ts';
import type { CommandResult } from '../src/domain/commands.ts';

const TOWN = 'tn_refit';
type C = { w: World; id: string; great: boolean };
function city(great: boolean): C {
  const w = new World();
  cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: false }).result, made = newTown(w, id, strokeRings([[-700, 0], [700, 100]], 520), 'courts').result, row = w.get('flat_tile', `${id}#town#${made}`)!;
  cmd.run(w, 'the same id', (tx) => { tx.remove('flat_tile', row.id); tx.insert('flat_tile', { ...row, id: `${id}#town#${TOWN}` }); });
  changeTown(w, id, TOWN, (t) => ({ ...t, parts: [{ id: 'p1', name: 'Terraces', rings: strokeRings([[600, 100]], 400), way: 'rows', dials: { ...MIDDLE }, seed: 1 }], ...(great ? { mains: 'layout' as const, layout: { id: 'grid' as const, numbers: { ...layoutDefaults('grid', 5000), apart: 900 }, seed: 1 } } : {}) }), 'plan');
  const c = { w, id, great };
  if (great) build(c); else { buildTownOnMap(w, id, TOWN, 'all'); buildTownOnMap(w, id, TOWN, ['p1']); }
  return c;
}
const frameNow = ({ w, id }: C, anew = false) => { const ask = cityAsk(w, id, townById(w, id, TOWN)!, { anew, laid: keptFrame(w, id, TOWN)?.on ?? null }); return { ask, frame: layCity(ask) }; };
/** A city in quarters built as the app does it with its side threads: how many quarters were. */
function build(c: C, anew = false): number {
  const { w, id } = c, { ask, frame } = frameNow(c, anew), run = `r${Math.random()}`;
  beginCity(w, id, TOWN, ask, frame, { run, anew });
  const line = new CityLine(w, id, TOWN, ask, frame, { run });
  let n = 0;
  for (;;) { const job = line.next(w, 0, 0); if (!job) break; n++; const { base: _b, ...asked } = job; void _b; line.took(w, job, workQuarter(asked), 0); line.step(w, line.ready(0)); }
  line.step(w, line.ready(0, 1e9, true));
  return n;
}
const things = ({ w, id }: C) => { const l: Thing[] = []; eachThing(w, id, (t) => { l.push(t); }); return l; };
const said = (t: Thing) => JSON.stringify([t.kind, t.name, t.props, t.geom]), all = (c: C) => things(c).map(said).sort();
const refit = (c: C) => refitOnMap(c.w, c.id, TOWN, c.great ? { frame: frameNow(c).frame } : {});
const less = (a: Thing[], b: Thing[]) => { const has = new Set(b.map(said)); return a.filter((t) => !has.has(said(t))); };

for (const great of [false, true]) {
  const c = city(great), { w, id } = c, roads = things(c).filter((t) => t.kind === 'road').sort((a, b) => lineLen(b.geom) - lineLen(a.geom));
  const side = roads.filter((t) => !String(t.props.pk).startsWith('m:'))[3], main = roads.filter((t) => String(t.props.pk).startsWith('m:'))[1], house = things(c).filter((t) => t.kind === 'building')[700], [hx, hy] = middleOf(house.geom);
  const avenue = [-1100, -330, 0, 60, 900, 480], park = [-500, -150, -280, -160, -250, 60, -480, 80], hall = [hx - 14, hy - 9, hx + 14, hy - 9, hx + 14, hy + 9, hx - 14, hy + 9];
  const free = (g: number[], half: number) => (l: Thing[]) => { const at = new Lines([{ geom: g }]); return l.filter((t) => t.kind === 'building' && t.props.fill && t.geom.some((_, i) => i % 2 === 0 && at.near(t.geom[i], t.geom[i + 1], half - 0.05))).length; };
  const changes: Array<[string, () => CommandResult<unknown>, ((l: Thing[]) => number)?]> = [
    ['an avenue drawn through it', () => addThings(w, id, [{ kind: 'road', props: { cls: 'main' }, geom: avenue }]), free(smoothRoad({ geom: avenue, props: {} }), roadClass('main').width / 2)],
    ['a street moved', () => updateThing(w, side.id, { geom: side.geom.map((v, i) => v + (i % 2 ? 14 : 9)) }), (l) => free(side.geom.map((v, i) => v + (i % 2 ? 14 : 9)), roadClass(side.props.cls).width / 2)(l)],
    ['a street taken away', () => removeThings(w, [side.id])],
    ['a main road moved', () => updateThing(w, main.id, { geom: main.geom.map((v, i) => v + (i % 2 ? 22 : 17)) })],
    ['a main road taken away', () => removeThings(w, [main.id])],
    ['a park', () => addThings(w, id, [{ kind: 'area', props: { cover: 'park' }, geom: park }]), (l) => l.filter((t) => t.props.fill && (t.kind === 'building' ? ringsOverlap(t.geom, park, -0.3) : !String(t.props.pk).startsWith('m:') && pointInRing(park, ...middleOf(t.geom)))).length],
    ['a building of the user\'s own', () => addThings(w, id, [{ kind: 'building', props: { cls: 'church' }, geom: hall }]), (l) => l.filter((t) => t.props.fill && t.kind === 'building' && ringsOverlap(t.geom, hall)).length],
  ];
  test(`the blocks beside a change are fitted to it and nothing else is touched: ${great ? 'a city in quarters' : 'a small city'}`, () => {
    const start = all(c);
    for (const [what, change, over] of changes) {
      const before = things(c), step = change(), mid = things(c), marks = marksOf(w, id, TOWN), blocks = refitOf(w, id, townById(w, id, TOWN)!, marks).blocks;
      // The change alone changes nothing else.
      assert.ok(marks.length > 0 && less(before, mid).length <= 1 && less(mid, before).length <= 1, `${what}: ${marks.length} marks`);
      const r = refit(c), after = things(c), went = less(mid, after), came = less(after, mid), inside = (t: Thing) => { const [x, y] = middleOf(t.geom); return blocks.some((b) => pointInRing(b, x, y)); };
      const houses = came.filter((t) => t.kind === 'building'), byWay = went.filter((t) => t.kind === 'building' && !inside(t)).length;
      assert.equal(houses.filter((t) => !inside(t)).length, 0, `${what}: a building came outside the blocks`);
      assert.ok(byWay <= 6, `${what}: ${byWay} buildings went outside the blocks`);
      if (over) assert.equal(over(after), 0, `${what}: the city stands on it still`);
      if (r.result.blocks) assert.ok(houses.length > 20, `${what}: ${houses.length} buildings came`);
      assert.deepEqual([marksOf(w, id, TOWN).length, r.result.blocks], [0, blocks.length]);
      assert.throws(() => refit(c), /fit already/);
      // A build after it finds nothing to do, and changes nothing.
      if (great) { const stood = all(c), again = build(c); assert.deepEqual([again, all(c).length], [0, stood.length], what); assert.deepEqual(all(c), stood); } else w.applyDiffs(invertDiffs(r.diffs));
      if (!great) { assert.equal(marksOf(w, id, TOWN).length, marks.length); w.applyDiffs(invertDiffs(step.diffs)); assert.deepEqual(all(c), start, `${what}: undone`); }
    }
  });
  if (!great) test('a street put back where it was changes no house; marks can be left; ground drawn in the built city stays free', () => {
    updateThing(w, side.id, { geom: side.geom });
    const before = things(c).filter((t) => t.kind === 'building').map(said).sort();
    refit(c);
    assert.deepEqual(things(c).filter((t) => t.kind === 'building').map(said).sort(), before);
    addThings(w, id, [{ kind: 'area', props: { cover: 'park' }, geom: park }]);
    leaveMarks(w, id, TOWN);
    assert.equal(marksOf(w, id, TOWN).length, 0);
    buildTownOnMap(w, id, TOWN, 'all');
    assert.equal(things(c).filter((t) => t.props.fill && t.kind === 'building' && ringsOverlap(t.geom, park, -0.3)).length, 0);
  });
}
test('in a city in quarters a road drawn through it cuts no quarter; the whole city built again takes it as a main road', () => {
  const c = city(true), { w, id } = c, before = frameNow(c).frame.quarters.map((q) => q.id).sort(), road = addThings(w, id, [{ kind: 'road', props: { cls: 'main' }, geom: [-1100, -330, 0, 60, 900, 480] }]).result[0];
  assert.deepEqual(frameNow(c).frame.quarters.map((q) => q.id).sort(), before);
  refit(c);
  assert.equal(build(c), 0);
  build(c, true);
  const stands = things(c).find((t) => t.id === road)!;
  assert.ok(!('fit' in stands.props) && frameNow(c).frame.quarters.map((q) => q.id).sort().join() !== before.join());
  assert.equal(build(c), 0);
});
