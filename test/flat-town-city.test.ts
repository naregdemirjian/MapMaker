// A whole city in the Town tool (D8038 to D8043): its main roads by a layout, the quarters they cut, each built alone
// and from its own seed; the same city in any order; one quarter again; what stands of it copied, taken out, built in
// one go again; the user's own things.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs, type RowDiff } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, eachThing, thingsOf } from '../src/domain/flat.ts';
import { applyRecipe } from '../src/domain/flat-ground.ts';
import { copyMap, deleteMap } from '../src/domain/map-ops.ts';
import { createFromStart, startFrom, startOf } from '../src/domain/flat-pack.ts';
import { layoutDefaults, type LayoutId } from '../src/domain/flat-layout.ts';
import { pointInRing } from '../src/domain/flat-things.ts';
import { strokeRings } from '../src/domain/flat-town-parts.ts';
import { buildTownOnMap, changeTown, lineLen, mainsChanged, newTown, nextPart, quartersRow, runsOf, takeOutTown, townById, townsOf, type Town } from '../src/domain/flat-town-plan.ts';
import { cityAsk, inQuarters, layCity, layoutForCity } from '../src/domain/flat-town-city.ts';
import { beginCity, CityLine, keptDone, keptFrame, quartersToDo } from '../src/domain/flat-town-line.ts';
import { workQuarter } from '../src/domain/flat-town-job.ts';
import { unbuiltOf } from '../src/domain/flat-town-far.ts';

const TOWN = 'tn_same';
function city(change: (t: Town) => Partial<Town> = (t) => ({ mains: 'layout', layout: { id: 'grid', numbers: { ...layoutDefaults('grid', 5000), apart: 900 }, seed: 1 }, parts: [...t.parts, { ...t.rest, id: nextPart(t), name: 'Terraces', rings: strokeRings([[1200, 600], [1700, 700]], 500), way: 'rows' }] })) {
  const w = new World();
  cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: true }).result;
  applyRecipe(w, id, 'coast-west', 7, 60);
  addThings(w, id, [{ kind: 'river', props: { source: 60, mouth: 120 }, geom: [3900, 1500, 1500, 300, 0, -200, -1500, 0, -3000, -200] }], 'River');
  const made = newTown(w, id, strokeRings([[-900, 0], [1400, 200]], 1100), 'lots').result, row = w.get('flat_tile', `${id}#town#${made}`)!;
  // (The roll is drawn from the city's id: the same for every city compared.)
  cmd.run(w, 'the same id', (tx) => { tx.remove('flat_tile', row.id); tx.insert('flat_tile', { ...row, id: `${id}#town#${TOWN}` }); });
  changeTown(w, id, TOWN, (t) => ({ ...t, ...change(t) }), 'plan');
  return { w, id };
}
type C = ReturnType<typeof city>;
const frameOf = ({ w, id }: C, anew = false) => { const t = townById(w, id, TOWN)!, ask = cityAsk(w, id, t, { anew, laid: keptFrame(w, id, TOWN)?.on ?? null }); return { ask, frame: layCity(ask) }; };
/** A build to its end, or till so many quarters stand; quarters are taken nearest to `from` first. Every change of it. */
function build(c: C, from: [number, number], o: { most?: number; again?: string[]; only?: (q: { id: string; part: string }) => boolean } = {}): RowDiff[] {
  const { w, id } = c, { ask, frame } = frameOf(c), run = `r${from.join()}${o.most ?? ''}`, diffs = [...beginCity(w, id, TOWN, ask, frame, { run, again: o.again }).diffs];
  const line = new CityLine(w, id, TOWN, ask, frame, { run, only: o.only });
  for (let n = 0; n < (o.most ?? Infinity); n++) { const job = line.next(w, ...from); if (!job) break; const { base: _base, ...asked } = job; void _base; line.took(w, job, workQuarter(asked), 0); diffs.push(...line.step(w, line.ready(0)).diffs); }
  diffs.push(...line.step(w, line.ready(0, 1e9, true)).diffs);
  return diffs;
}
const all = ({ w, id }: C, not: (t: { props: Record<string, unknown> }) => boolean = () => false) => { const list: string[] = []; eachThing(w, id, (t) => { if (!not(t)) list.push(JSON.stringify([t.kind, t.name, t.props, t.geom])); }); return list.sort(); };

test('a city with a layout: main roads laid as ordinary roads, quarters between them, the same city in any order and after a stop', () => {
  const a = city(), { frame } = frameOf(a);
  assert.ok(inQuarters(townById(a.w, a.id, TOWN)!));
  assert.ok(frame.roads.length >= 8 && frame.quarters.length >= 5, `${frame.roads.length} roads, ${frame.quarters.length} quarters`);
  assert.ok(frame.quarters.some((q) => q.part === 'p1') && frame.quarters.some((q) => q.part === 'rest'));
  const none = all(a), diffs = build(a, [0, 0]);
  // (Read again from the map: nothing to lay, the same quarters, all built.)
  const again = frameOf(a).frame;
  assert.equal(again.roads.length, 0);
  assert.deepEqual(again.quarters.map((q) => [q.id, q.key]), frame.quarters.map((q) => [q.id, q.key]));
  assert.equal(quartersToDo(a.w, a.id, TOWN, again).length, 0);
  assert.equal(unbuiltOf(a.w, a.id).length, 0);
  const b = city(); build(b, [1e6, 1e6]);
  const c = city(); build(c, [-1e6, 0], { most: 3 });
  assert.ok(unbuiltOf(c.w, c.id).length > 0, 'what is still to come is seen from afar');
  build(c, [0, 1e6]);
  assert.ok(all(a).length > 1500);
  assert.deepEqual(all(b), all(a)); assert.deepEqual(all(c), all(a));
  // All of it taken back.
  a.w.applyDiffs(invertDiffs(diffs));
  assert.deepEqual(all(a), none);
});

test('one quarter with another roll: all else the very same; the user\'s own things stay through another layout', () => {
  const a = city(); build(a, [0, 0]);
  const q = frameOf(a).frame.quarters.find((x) => x.part === 'rest')!, was = all(a, (t) => t.props.q === q.id), whole = all(a);
  build(a, [0, 0], { again: [q.id], only: (x) => x.id === q.id });
  assert.deepEqual(all(a, (t) => t.props.q === q.id), was);
  assert.notDeepEqual(all(a), whole);
  addThings(a.w, a.id, [{ kind: 'building', props: { cls: 'house', mine: 1 }, geom: [100, 400, 112, 400, 112, 410, 100, 410] }], 'My house');
  changeTown(a.w, a.id, TOWN, (t) => ({ ...t, layout: { id: 'rings', numbers: layoutDefaults('rings', 5000), seed: 3 } }), 'Another layout');
  build(a, [0, 0]);
  const now = new Set(keptFrame(a.w, a.id, TOWN)!.quarters.map((x) => x.id));
  let mine = 0, left = 0;
  eachThing(a.w, a.id, (t) => { if (t.props.mine) mine++; else if (t.props.q !== undefined && !now.has(String(t.props.q))) left++; });
  assert.equal(mine, 1); assert.equal(left, 0);
  // Built in one go again, to its centre: nothing of the quarters is left, nor of what was remembered of them.
  changeTown(a.w, a.id, TOWN, (t) => ({ ...t, mains: 'middle' }), 'To the centre');
  buildTownOnMap(a.w, a.id, TOWN, 'all', { anew: mainsChanged(townById(a.w, a.id, TOWN)!) });
  assert.equal(a.w.get('flat_chunk', quartersRow(a.id, TOWN, 'done')), undefined);
  left = 0;
  eachThing(a.w, a.id, (t) => { if (now.has(String(t.props.q)) || (t.props.fill === `${TOWN}.frame` && !String(t.id).includes(':'))) left++; });
  assert.equal(left, 0);
  assert.ok(all(a).some((t) => t.includes('"mine":1')));
});

test('a city built in quarters copied, deleted, saved as a start and taken out, with what is remembered of it', () => {
  const a = city(); build(a, [0, 0], { most: 3 });
  const copy = { w: a.w, id: copyMap(a.w, a.id).result }, done = keptDone(a.w, a.id, TOWN).done;
  assert.deepEqual(keptDone(copy.w, copy.id, TOWN).done, done);
  assert.equal(all(copy).length, all(a).length);
  const other = { w: a.w, id: createFromStart(a.w, { name: 'From a start' }, startFrom(JSON.parse(JSON.stringify(startOf(a.w, a.id))))!).result };
  assert.deepEqual(keptDone(other.w, other.id, TOWN).done, done);
  deleteMap(a.w, copy.id);
  assert.equal(a.w.get('flat_chunk', quartersRow(copy.id, TOWN, 'done')), undefined);
  takeOutTown(a.w, a.id, TOWN, true);
  assert.equal(townsOf(a.w, a.id).length, 0);
  assert.equal(all(a).length, 1, 'only the river is left');
  assert.equal(thingsOf(a.w, a.id).length, 1);
  assert.equal(a.w.get('flat_chunk', quartersRow(a.id, TOWN, 'frame')), undefined);
});

test('main roads over a river among hills: every bridge straight from bank to bank, and no two on one spot', () => {
  let bridges = 0;
  for (const id of ['mesh', 'grown', 'grid'] as LayoutId[]) for (const seed of [1, 2]) {
    const c = city(() => ({ mains: 'layout', layout: { id, numbers: { ...layoutDefaults(id, 5000), ...(id === 'grown' ? {} : { apart: 450 }) }, seed }, parts: [] }));
    applyRecipe(c.w, c.id, 'coast-west', 7, 320);
    const { ask, frame } = frameOf(c), ends: Array<[number, number]> = [], wet = (x: number, y: number) => (ask.rivers.some((r) => pointInRing(r.ring, x, y)) ? 1 : 0);
    for (const r of frame.roads) for (const { said, geom: g } of runsOf(r.geom, 4, 0, wet)) {
      const long = lineLen(g), mine: Array<[number, number]> = [[g[0], g[1]], [g[g.length - 2], g[g.length - 1]]];
      if (!said || long < 45) continue;
      bridges++;
      assert.ok(long < 3 + 1.01 * Math.hypot(mine[0][0] - mine[1][0], mine[0][1] - mine[1][1]), `${id}: a bridge ${Math.round(long)} m long is straight`);
      for (const [x, y] of mine) for (const [u, v] of ends) assert.ok(Math.hypot(x - u, y - v) > 140, `${id}: two bridges ${Math.round(Math.hypot(x - u, y - v))} m from each other`);
      ends.push(...mine);
    }
  }
  assert.ok(bridges >= 12, `${bridges} bridges looked at`);
});

test('a layout begins with real cities\' numbers, and in a city larger than those its rings and old roads reach as far out', () => {
  for (const id of ['grid', 'rings', 'grown', 'shore', 'mesh', 'sectors'] as LayoutId[]) assert.deepEqual(layoutForCity(id, 12000), layoutDefaults(id, 12000));
  const far = (n: Record<string, number>) => n.rings * n.apart, small = layoutForCity('rings', 16000), great = layoutForCity('rings', 48000);
  assert.ok(great.rings > small.rings && Math.abs(far(great) / far(small) - 3) < 0.1, `${great.rings} rings, the last ${far(great)} m out (${far(small)} m in a city of 16 km)`);
  assert.ok(layoutForCity('grown', 48000).roads > layoutDefaults('grown', 48000).roads);
  assert.deepEqual(layoutForCity('mesh', 48000), layoutDefaults('mesh', 48000));
});

test('seen from afar, the main roads are the layout\'s: a quarter\'s own streets are plain roads', () => {
  const km = (c: C) => { const l = { main: 0, road: 0 } as Record<string, number>; for (const r of frameOf(c).frame.roads) l[r.cls] += lineLen(r.geom) / 1000; return l; };
  const laid = (id: LayoutId, more: Record<string, number> = {}) => city(() => ({ mains: 'layout', layout: { id, numbers: { ...layoutDefaults(id, 5000), ...more }, seed: 1 }, parts: [] }));
  for (const id of ['rings', 'grown', 'sectors'] as LayoutId[]) { const l = km(laid(id)); assert.ok(l.main > 2 * l.road, `${id}: ${JSON.stringify(l)}`); }
  const grid = km(laid('grid', { apart: 600, wideEvery: 4 })), even = km(laid('grid', { apart: 600, wideEvery: 0, across: 0 }));
  assert.ok(grid.main > 0 && grid.road > grid.main, `a grid with one road in four wide: ${JSON.stringify(grid)}`);
  assert.ok(even.main > 2 * even.road, `a grid without wide ones: ${JSON.stringify(even)}`);
  const c = laid('rings'), main = { city: 0, quarters: 0 };
  build(c, [0, 0]);
  eachThing(c.w, c.id, (t) => { if (t.kind === 'road' && t.props.cls === 'main') main[t.props.q ? 'quarters' : 'city']++; });
  assert.ok(main.city > 0 && main.quarters === 0, JSON.stringify(main));
});
