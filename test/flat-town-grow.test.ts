// A built city painted larger (D8049): what stands is the very same after the next build, a street runs along the old
// edge, and the new ground is built; the same in a city built in one go and in one built in quarters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, eachThing, type Thing } from '../src/domain/flat.ts';
import { layoutDefaults } from '../src/domain/flat-layout.ts';
import { MIDDLE } from '../src/domain/flat-town-ways.ts';
import { pointInRing } from '../src/domain/flat-things.ts';
import { ringsWith, strokeRings, type Rings } from '../src/domain/flat-town-parts.ts';
import { buildTownOnMap, changeTown, FRAME, lineLen, Lines, markOf, newTown, partedOf, partsWithGround, stateOf, townById, type Town } from '../src/domain/flat-town-plan.ts';
import { oldEdge, overEdge, straightOn } from '../src/domain/flat-town-grow.ts';
import { cityAsk, layCity } from '../src/domain/flat-town-city.ts';
import { beginCity, CityLine, keptFrame, quartersToDo } from '../src/domain/flat-town-line.ts';
import { workQuarter } from '../src/domain/flat-town-job.ts';
import { middleOf } from '../src/domain/flat-town-hand.ts';

type C = { w: World; id: string; town: string };
function city(change: (t: Town) => Partial<Town> = () => ({})): C {
  const w = new World();
  cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: false }).result, town = newTown(w, id, strokeRings([[-700, 0], [700, 100]], 520), 'courts').result;
  changeTown(w, id, town, (t) => ({ ...t, parts: [{ id: 'p1', name: 'Terraces', rings: strokeRings([[600, 100]], 400), way: 'rows', dials: { ...MIDDLE }, seed: 1 }], ...change(t) }), 'plan');
  return { w, id, town };
}
const things = (c: C): Thing[] => { const l: Thing[] = []; eachThing(c.w, c.id, (t) => { if (t.kind === 'road' || t.kind === 'building') l.push(t); }); return l; };
const said = (t: Thing) => `${t.kind}|${t.geom.join()}|${t.props.cls ?? ''}|${t.props.fill ?? ''}`, plan = ({ w, id, town }: C) => townById(w, id, town)!;
const larger = (c: C, line: Array<[number, number]>, r: number) => changeTown(c.w, c.id, c.town, (t) => ({ ...t, rings: ringsWith(t.rings, strokeRings(line, r)) }), 'larger');
const inside = (rings: Rings, t: Thing) => { const [x, y] = middleOf(t.geom); return rings.some((g) => pointInRing(g, x, y)); };
/** Every old thing is there as it was; the new ones are outside the ground the city had. */
function grew(c: C, was: Thing[], had: Rings, least: number, what: string) {
  const now = things(c), left = new Set(now.map(said)), old = new Set(was.map(said)), lost = was.filter((t) => !left.has(said(t))), more = now.filter((t) => !old.has(said(t)) && t.kind === 'building');
  assert.deepEqual(lost.slice(0, 2).map(said), [], `${what}: ${lost.length} of ${was.length} old things changed`);
  assert.ok(more.length >= least && !more.some((t) => inside(had, t)), `${what}: ${more.length} new buildings`);
  // A street runs along the old edge, just outside it, wherever there is new ground behind it.
  const mine = new Lines(now.filter((t) => t.kind === 'road' && String(t.props.pk).startsWith('m:e')).map((t) => ({ geom: t.geom }))), edges = oldEdge(had, plan(c).rings, 4.5);
  for (const g of edges) for (let i = 0; i < g.length; i += 2) assert.ok(mine.near(g[i], g[i + 1], 1) || lineLen(g) < 60, `${what}: no street along the old edge at ${g[i]}, ${g[i + 1]}`);
}

test('a small city painted larger, twice: every old thing is the very same, the new ground is built, and nothing is left to build', () => {
  for (const mains of ['middle', 'none'] as const) {
    const c = city(() => ({ mains })), { w, id, town } = c;
    buildTownOnMap(w, id, town, 'all'); buildTownOnMap(w, id, town, 'all');
    const grow = () => { const t = plan(c), parted = partedOf(t), ids = partsWithGround(t, parted).filter((p) => stateOf(w, t, p, parted) !== 'built'); if (ids.length) buildTownOnMap(w, id, town, ids, { grow: true }); return ids; };
    let was = things(c), had = plan(c).rings;
    larger(c, [[1100, 100], [1900, 500]], 450);
    assert.equal(plan(c).was?.length, 1);
    assert.deepEqual(grow(), ['rest']); grew(c, was, had, 150, `${mains}, longer`);
    // (Nothing more is remembered of how it was; a build changes nothing any more.)
    assert.equal(plan(c).was, undefined); assert.deepEqual(grow(), []);
    was = things(c); had = plan(c).rings;
    larger(c, [[-900, -300], [900, -250]], 420);
    assert.deepEqual(grow(), ['rest']); grew(c, was, had, 100, `${mains}, wider`);
    // Main streets that ended on the old edge go straight on.
    if (mains === 'middle') assert.ok(things(c).some((t) => t.props.fill === markOf(town, FRAME) && String(t.props.pk).startsWith('m:r') && middleOf(t.geom)[0] > 1250));
    // Undone, the plan and the city are as they were.
    const before = JSON.stringify(plan(c)), step = larger(c, [[0, 900]], 300);
    assert.equal(plan(c).was?.length, 1);
    w.applyDiffs(invertDiffs(step.diffs));
    assert.equal(JSON.stringify(plan(c)), before);
    // "Build again" of the part still makes all of it again, and one asked for otherwise is made again as a whole.
    larger(c, [[0, 900]], 300);
    changeTown(w, id, town, (t) => ({ ...t, rest: { ...t.rest, way: 'lots' } }), 'another way');
    was = things(c); grow();
    const left = new Set(things(c).map(said));
    assert.ok(was.filter((t) => t.props.fill === markOf(town, 'rest') && left.has(said(t))).length < 0.1 * was.length);
  }
});

function build(c: C) {
  const { w, id, town } = c, ask = cityAsk(w, id, plan(c), { laid: keptFrame(w, id, town)?.on ?? null }), frame = layCity(ask), todo = quartersToDo(w, id, town, frame).length;
  beginCity(w, id, town, ask, frame, { run: 'g' });
  const after = cityAsk(w, id, plan(c), { laid: keptFrame(w, id, town)!.on }), line = new CityLine(w, id, town, after, layCity(after), { run: 'g' });
  for (;;) { const job = line.next(w, 0, 0); if (job) { line.took(w, job, workQuarter(job), 0); continue; } const ready = line.ready(0, 1e9, true); if (ready.length || line.bare) { line.step(w, ready); continue; } break; }
  return todo;
}
test('a city in quarters painted larger, twice: the same', () => {
  for (const lay of ['grid', 'grown'] as const) {
    const c = city(() => ({ mains: 'layout', layout: { id: lay, numbers: { ...layoutDefaults(lay, 5000), apart: 900 }, seed: 1 } }));
    build(c);
    for (const [line, r, least, what] of [[[[1100, 100], [1900, 500]], 450, 150, 'longer'], [[[-900, -300], [900, -250]], 420, 100, 'wider']] as Array<[Array<[number, number]>, number, number, string]>) {
      const was = things(c), had = plan(c).rings;
      larger(c, line, r); build(c); grew(c, was, had, least, `${lay}, ${what}`);
      assert.equal(build(c), 0, `${lay}, ${what}: nothing is left to build`);
      assert.equal(things(c).length, new Set(things(c).map(said)).size);
    }
  }
});

test('the street along an old edge, the old streets carried on to it, and a main street straight on', () => {
  const was: Rings = [[0, 0, 1000, 0, 1000, 600, 0, 600]], now: Rings = [[0, 0, 1600, 0, 1600, 600, 0, 600]];
  const edge = oldEdge(was, now, 4.5);
  assert.equal(edge.length, 1); assert.ok(edge[0].every((v, i) => (i % 2 ? v >= -0.01 && v <= 600.01 : Math.abs(v - 1004.5) < 0.01)));
  // Hardly any ground beyond it: no street. Nothing larger: none either.
  assert.deepEqual([oldEdge(was, [[0, 0, 1015, 0, 1015, 600, 0, 600]], 4.5).length, oldEdge(was, was, 4.5).length], [0, 0]);
  const on = overEdge([{ geom: [500, 300, 1000, 300] }, { geom: [500, 200, 900, 200] }], new Lines([{ geom: [...was[0], 0, 0] }]), new Lines(edge.map((geom) => ({ geom }))), 11);
  assert.deepEqual(on.map((x) => x.geom.map(Math.round)), [[1000, 300, 1005, 300]]);
  assert.deepEqual(straightOn([0, 300, 1000, 300], true, now, () => false), [1000, 300, 1600, 300]);
  assert.deepEqual(straightOn([0, 300, 1000, 300], true, now, (x) => x > 1200)?.[2], 1205);
});
