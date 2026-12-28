// What is kept as it is in a built city, or made the user's own (D8048): no build touches it, whatever becomes of the
// rest; the main roads along it stay; let go, it is the city's again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, eachThing, type Thing } from '../src/domain/flat.ts';
import { pointInRing, ringsOverlap } from '../src/domain/flat-things.ts';
import { layoutDefaults, type LayoutId } from '../src/domain/flat-layout.ts';
import { MIDDLE } from '../src/domain/flat-town-ways.ts';
import { inRings, ringsBox, strokeRings } from '../src/domain/flat-town-parts.ts';
import { buildTownOnMap, changeTown, FRAME, keepAt, keepPart, keepQuarter, lineLen, Lines, makeYours, markOf, newTown, outOfKept, partedOf, stateOf, takeOutTown, townById, type Town } from '../src/domain/flat-town-plan.ts';
import { cityAsk, layCity, layoutForCity } from '../src/domain/flat-town-city.ts';
import { beginCity, CityLine, keptFrame, quartersToDo } from '../src/domain/flat-town-line.ts';
import { workQuarter } from '../src/domain/flat-town-job.ts';
import { marksOf, middleOf } from '../src/domain/flat-town-hand.ts';
import { blocksBeside } from '../src/domain/flat-town-refit.ts';

const TOWN = 'tn_keep';
type C = { w: World; id: string };
function city(change: (t: Town) => Partial<Town> = () => ({})): C {
  const w = new World();
  cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: false }).result, made = newTown(w, id, strokeRings([[-1100, 0], [1100, 100]], 700), 'courts').result, row = w.get('flat_tile', `${id}#town#${made}`)!;
  cmd.run(w, 'the same id', (tx) => { tx.remove('flat_tile', row.id); tx.insert('flat_tile', { ...row, id: `${id}#town#${TOWN}` }); });
  changeTown(w, id, TOWN, (t) => ({ ...t, parts: [{ id: 'p1', name: 'Terraces', rings: strokeRings([[700, 100]], 450), way: 'rows', dials: { ...MIDDLE }, seed: 1 }], ...change(t) }), 'plan');
  return { w, id };
}
const town = ({ w, id }: C) => townById(w, id, TOWN)!;
const things = ({ w, id }: C) => { const l: Thing[] = []; eachThing(w, id, (t) => { l.push(t); }); return l; };
const said = (t: Thing) => JSON.stringify([t.kind, t.name, t.props, t.geom]);
const plan = (c: C, patch: (t: Town) => Partial<Town>) => changeTown(c.w, c.id, TOWN, (t) => ({ ...t, ...patch(t) }), 'plan');
/** A city in quarters built, as the app does it with its side threads. */
function build(c: C, o: { anew?: boolean; redo?: 'all' } = {}) {
  const { w, id } = c, ask = cityAsk(w, id, town(c), { anew: o.anew, laid: keptFrame(w, id, TOWN)?.on ?? null }), frame = layCity(ask), run = `r${Math.random()}`;
  beginCity(w, id, TOWN, ask, frame, { run, anew: o.anew, redo: o.redo ? frame.quarters.map((q) => q.id) : [] });
  // (As the app has it: what stands on the map from here on is read again.)
  const line = new CityLine(w, id, TOWN, cityAsk(w, id, town(c), { laid: keptFrame(w, id, TOWN)?.on ?? null }), { ...frame, roads: [], goes: [] }, { run });
  for (;;) { const job = line.next(w, 0, 0); if (!job) break; const { base: _b, ...asked } = job; void _b; line.took(w, job, workQuarter(asked), 0); line.step(w, line.ready(0)); }
  line.step(w, line.ready(0, 1e9, true));
  return frame;
}
/** Some things of the city watched from here on: each still the very same, nothing built over them, their streets' ends still on a street. */
function watch(c: C, mine: Thing[], least = 100) {
  const stay = new Set(mine.map(said)), houses = mine.filter((t) => t.kind === 'building'), roads = mine.filter((t) => t.kind === 'road');
  const on = (l: Thing[]) => { const own = new Lines(roads), at = new Lines(l.filter((t) => t.kind === 'road' && !stay.has(said(t)))); let n = 0; for (const r of roads) for (const i of [0, r.geom.length - 2]) { void own; if (at.near(r.geom[i], r.geom[i + 1], 1.5)) n++; } return n; }, ends = on(things(c));
  assert.ok(houses.length > least && roads.length > 5 && ends > 4, `${houses.length} houses, ${roads.length} streets, ${ends} ends on main roads`);
  return (what: string) => {
    const l = things(c), now = new Set(l.map(said)), lost = [...stay].filter((x) => !now.has(x));
    assert.equal(lost.length, 0, `${what}: ${lost.length} of ${stay.size} are not as they were, one: ${lost[0]?.slice(0, 200)}`);
    const boxes = new Map<string, Thing[]>(), key = (x: number, y: number) => `${Math.floor(x / 60)},${Math.floor(y / 60)}`;
    for (const t of l) if (t.kind === 'building' && !stay.has(said(t))) { const [x, y] = middleOf(t.geom); (boxes.get(key(x, y)) ?? boxes.set(key(x, y), []).get(key(x, y))!).push(t); }
    let over = 0;
    for (const h of houses) { const [x, y] = middleOf(h.geom); for (const i of [-60, 0, 60]) for (const j of [-60, 0, 60]) for (const t of boxes.get(key(x + i, y + j)) ?? []) if (ringsOverlap(h.geom, t.geom, -0.4)) over++; }
    assert.equal(over, 0, `${what}: ${over} buildings over what is kept`);
    assert.ok(on(l) >= 0.97 * ends, `${what}: ${on(l)} of ${ends} street ends still on a main road`);
  };
}
/** Nothing of a build before is left besides what is kept: every other thing is of a quarter there is now. */
function noneLeft(c: C, frame: { quarters: Array<{ id: string; held?: true }> }, own: (t: Thing) => boolean, what: string) {
  const now = new Set(frame.quarters.filter((q) => !q.held).map((q) => q.id)), old = things(c).filter((t) => typeof t.props.fill === 'string' && t.props.fill !== markOf(TOWN, FRAME) && !own(t) && !now.has(String(t.props.q)));
  assert.equal(old.length, 0, `${what}: ${old.length} things of a build before are left, one: ${old[0] && [old[0].kind, old[0].props.q, middleOf(old[0].geom).map(Math.round)].join(' ')}`);
}
const grid = (apart = 900) => ({ mains: 'layout' as const, layout: { id: 'grid' as const, numbers: { ...layoutDefaults('grid', 5000), apart }, seed: 1 } });

test('a part kept as it is stays the very same, whatever the rest is built as and however its main roads are laid', () => {
  const c = city(), { w, id } = c, mark = markOf(TOWN, 'p1');
  buildTownOnMap(w, id, TOWN, 'all'); buildTownOnMap(w, id, TOWN, ['p1']);
  const check = watch(c, things(c).filter((t) => t.props.fill === mark));
  assert.equal(stateOf(w, town(c), 'p1', partedOf(town(c))), 'built');
  keepPart(w, id, TOWN, 'p1', true); check('kept');
  // (Kept and let go again: it is as it was, and still built as it is asked for.)
  keepPart(w, id, TOWN, 'p1', false); assert.equal(stateOf(w, town(c), 'p1', partedOf(town(c))), 'built'); keepPart(w, id, TOWN, 'p1', true);
  assert.throws(() => buildTownOnMap(w, id, TOWN, ['p1']), /kept as it is/);
  plan(c, (t) => ({ rest: { ...t.rest, way: 'lots' } })); buildTownOnMap(w, id, TOWN, 'all'); check('another way beside it');
  assert.equal(stateOf(w, town(c), 'p1', partedOf(town(c))), 'built');
  plan(c, () => ({ mains: 'grid', every: 450 })); buildTownOnMap(w, id, TOWN, 'all', { anew: true }); check('other main roads');
  plan(c, () => ({ mains: 'middle', centre: [-300, 0] })); buildTownOnMap(w, id, TOWN, 'all', { anew: true }); check('main roads to a centre');
  // Built in quarters from here on, and in one go again.
  plan(c, () => grid()); build(c, { anew: true }); check('in quarters');
  plan(c, () => ({ layout: { id: 'rings', numbers: { ...layoutDefaults('rings', 5000), apart: 700 }, seed: 2 } })); build(c, { anew: true }); check('rings and spokes');
  plan(c, () => ({ mains: 'grid', every: 700 })); buildTownOnMap(w, id, TOWN, 'all', { anew: true }); check('in one go again');
  // Let go, it is built as it is asked for.
  keepPart(w, id, TOWN, 'p1', false); plan(c, (t) => ({ parts: t.parts.map((p) => ({ ...p, way: 'courts' })) }));
  assert.equal(stateOf(w, town(c), 'p1', partedOf(town(c))), 'changed');
  buildTownOnMap(w, id, TOWN, ['p1']);
  assert.throws(() => check('let go'), /are not as they were/);
});

test('a part that lies wholly inside another one is not built over, whatever road leads to it', () => {
  const c = city(() => ({ rings: strokeRings([[-900, -100], [900, 100]], 480), parts: [{ id: 'p1', name: 'Terraces', rings: strokeRings([[700, 60], [1000, 150]], 288), way: 'rows', dials: { ...MIDDLE }, seed: 1 }] })), { w, id } = c;
  buildTownOnMap(w, id, TOWN, 'all'); keepPart(w, id, TOWN, 'p1', true);
  const mine = things(c).filter((t) => t.props.fill === markOf(TOWN, 'p1')).length;
  for (const mains of ['grid', 'none', 'middle'] as const) {
    plan(c, (t) => ({ mains, rest: { ...t.rest, way: mains === 'none' ? 'courts' : 'slabs' } })); buildTownOnMap(w, id, TOWN, 'all', { anew: true });
    const parted = partedOf(town(c)), all = things(c), inside = all.filter((t) => t.kind === 'building' && parted.at(...middleOf(t.geom)) === 'p1');
    assert.equal(all.filter((t) => t.props.fill === markOf(TOWN, 'p1')).length, mine);
    assert.deepEqual(inside.filter((t) => t.props.fill !== markOf(TOWN, 'p1')).map((t) => middleOf(t.geom).map(Math.round)), [], mains);
  }
});

test('in a city built in quarters a part and a quarter kept stay the very same', () => {
  const c = city(() => grid()), { w, id } = c, frame = build(c), of = (part: string) => frame.quarters.filter((x) => x.part === part);
  const q = of('rest').sort((a, b) => b.area - a.area)[0], own = (t: Thing) => t.props.fill === markOf(TOWN, 'p1') || t.props.q === q.id, check = watch(c, things(c).filter(own));
  keepPart(w, id, TOWN, 'p1', true, { quarters: of('p1') }); keepQuarter(w, id, TOWN, q, true); check('kept');
  assert.deepEqual([keepAt(town(c), q), keepAt(town(c), of('p1')[0]), keepAt(town(c), of('rest').find((x) => x !== q)!)], ['kept', 'kept', null]);
  build(c, { redo: 'all' }); check('every quarter again');
  plan(c, (t) => ({ rest: { ...t.rest, way: 'lots', seed: 4 } })); build(c); check('another way beside them');
  assert.equal(quartersToDo(w, id, TOWN, layCity(cityAsk(w, id, town(c), { laid: keptFrame(w, id, TOWN)!.on }))).length, 0, 'nothing is left to do');
  plan(c, () => ({ layout: { id: 'rings', numbers: { ...layoutDefaults('rings', 5000), apart: 700 }, seed: 2 } })); noneLeft(c, build(c, { anew: true }), own, 'rings and spokes'); check('rings and spokes');
  plan(c, () => grid(650)); noneLeft(c, build(c, { anew: true }), own, 'a closer grid'); check('a closer grid');
  noneLeft(c, build(c, { anew: true, redo: 'all' }), own, 'all of it again'); check('all of it again');
  // The city painted larger; then smaller, over the quarter that is kept.
  plan(c, (t) => ({ rings: strokeRings([[-1500, 0], [1500, 100]], 900), rest: t.rest })); build(c); check('painted larger');
  // Taken out, the city leaves what is kept, with the main roads along it.
  takeOutTown(w, id, TOWN, true); check('the city taken out');
  assert.ok(things(c).filter((t) => !own(t)).every((t) => t.kind === 'road' && t.props.fill === markOf(TOWN, FRAME)));
});

test('whatever main roads are laid round a quarter that is kept, nothing old is left beside it', () => {
  // (The city of the app's own trial: rings and spokes built twice, then crossing roads.)
  const c = city(() => ({ rings: strokeRings([[-900, -100], [900, 100]], 480), parts: [{ id: 'p1', name: 'Terraces', rings: strokeRings([[700, 60], [1000, 150]], 288), way: 'rows', dials: { ...MIDDLE }, seed: 1 }] })), { w, id } = c, b = ringsBox(town(c).rings), long = Math.max(b[2] - b[0], b[3] - b[1]);
  const lay = (k: LayoutId, way: string, seed = 1) => { plan(c, (t) => ({ mains: 'layout', layout: { id: k, numbers: layoutForCity(k, long), seed }, rest: { ...t.rest, way } })); return build(c, { anew: true }); };
  const first = lay('rings', 'slabs'), q = first.quarters.find((x) => pointInRing(x.ring, -520, -60))!, mine = (t: Thing) => t.props.fill === markOf(TOWN, 'p1') || t.props.q === q.id, check = watch(c, things(c).filter(mine), 40);
  keepPart(w, id, TOWN, 'p1', true, { quarters: first.quarters.filter((x) => x.part === 'p1') }); keepQuarter(w, id, TOWN, q, true);
  for (const [k, way, seed] of [['rings', 'courts', 1], ['grid', 'lots', 1], ['mesh', 'courts', 1], ['grown', 'lots', 2], ['rings', 'lots', 3], ['grid', 'courts', 2]] as const) {
    const f = lay(k, way, seed), held = f.quarters.filter((x) => x.held), area = (l: Array<{ area: number }>) => l.reduce((n, x) => n + x.area, 0), had = area([q, ...first.quarters.filter((x) => x.part === 'p1')]);
    check(k); noneLeft(c, f, mine, k);
    assert.ok(Math.abs(area(held) / had - 1) < 0.03, `${k}: ${Math.round(area(held))} m² held of ${Math.round(had)}`);
  }
});

test('a part made the user\'s own: plain things, no part of the plan, no ground of the city; painted over, the ground is the city\'s again', () => {
  for (const great of [false, true]) {
    const c = city(() => (great ? grid() : {})), { w, id } = c, mark = markOf(TOWN, 'p1'), again = (anew = false) => (great ? void build(c, { anew }) : void buildTownOnMap(w, id, TOWN, 'all', { anew }));
    let quarters: Array<{ id: string; ring: number[] }> = [];
    if (great) quarters = build(c).quarters.filter((q) => q.part === 'p1'); else { buildTownOnMap(w, id, TOWN, 'all'); buildTownOnMap(w, id, TOWN, ['p1']); }
    const was = things(c).filter((t) => t.props.fill === mark), r = makeYours(w, id, TOWN, { part: 'p1', quarters });
    assert.equal(r.result, was.length);
    const now = things(c), ids = new Set(was.map((t) => t.id)), mine = now.filter((t) => ids.has(t.id));
    assert.ok(mine.every((t, i) => !('fill' in t.props) && !('q' in t.props) && !('pk' in t.props) && t.kind === was[i].kind && t.geom.join() === was[i].geom.join()));
    const check = watch(c, mine);
    again(); check('built again'); plan(c, (t) => ({ rest: { ...t.rest, way: 'lots' } })); again(true); check('another way, from its main roads on');
    assert.equal(things(c).filter((t) => t.props.fill === mark).length, 0);
    // One step of Undo has it back as it was.
    const d = city(() => (great ? grid() : {})); if (great) build(d); else buildTownOnMap(d.w, d.id, TOWN, 'all');
    const before = things(d).map(said).sort(), step = makeYours(d.w, d.id, TOWN, { part: 'p1' }); d.w.applyDiffs(invertDiffs(step.diffs));
    assert.deepEqual(things(d).map(said).sort(), before);
    // The brush: kept ground is not painted over; ground of the user's own is, where the stroke begins in it.
    const over = strokeRings([[700, 100]], 300), o = outOfKept(town(c), over, [700, 100]);
    assert.ok(o.rings.length === 1);
    changeTown(w, id, TOWN, (t) => { const x = o.back(t); return { ...x, parts: [...x.parts, { id: 'p2', name: 'New', rings: o.rings, way: 'rows', dials: { ...MIDDLE }, seed: 1 }] }; }, 'painted over');
    again(); check('painted over: the user\'s own houses stay');
    keepPart(w, id, TOWN, 'p2', true);
    assert.equal(outOfKept(town(c), strokeRings([[700, 100]], 150), [700, 100]).rings.length, 0);
    assert.ok(outOfKept(town(c), strokeRings([[-300, 0], [700, 100]], 200), [-300, 0]).rings.every((g) => !inRings([g], 700, 100)));
  }
});

test('a street drawn into a part that is kept asks for no refit there', () => {
  const c = city(), { w, id } = c;
  buildTownOnMap(w, id, TOWN, 'all');
  addThings(w, id, [{ kind: 'road', props: { cls: 'main' }, geom: [-1000, 50, 1100, 130] }], 'an avenue', { symmetry: false });
  const all = blocksBeside(w, id, town(c), marksOf(w, id, TOWN)).length;
  keepPart(w, id, TOWN, 'p1', true);
  const some = blocksBeside(w, id, town(c), marksOf(w, id, TOWN));
  assert.ok(all > some.length && some.length > 4, `${all} blocks beside it, ${some.length} while the part is kept`);
  assert.ok(some.every((g) => partedOf(town(c)).at(...middleOf(g)) !== 'p1'));
  assert.ok(lineLen([-1000, 50, 1100, 130]) > 2000);
});
