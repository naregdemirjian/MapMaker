// The user's hand in a built city (D8045): what was changed, moved, taken away or locked stays so through every build
// after it, and nothing else changes for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, eachThing, removeThings, thingsIn, updateThing, type Thing } from '../src/domain/flat.ts';
import { lockThings, transformThings } from '../src/domain/flat-stamps.ts';
import { ringsOverlap } from '../src/domain/flat-things.ts';
import { layoutDefaults } from '../src/domain/flat-layout.ts';
import { copyMap } from '../src/domain/map-ops.ts';
import { createFromStart, startFrom, startOf } from '../src/domain/flat-pack.ts';
import { MIDDLE } from '../src/domain/flat-town-ways.ts';
import { strokeRings } from '../src/domain/flat-town-parts.ts';
import { buildTownOnMap, changeTown, FRAME, lineLen, Lines, markOf, newTown, runsOf, takeOutTown, townById, type Town } from '../src/domain/flat-town-plan.ts';
import { cityAsk, layCity } from '../src/domain/flat-town-city.ts';
import { beginCity, CityLine, keptFrame } from '../src/domain/flat-town-line.ts';
import { workQuarter } from '../src/domain/flat-town-job.ts';
import { bringBack, goneFromCity, middleOf, takenAway } from '../src/domain/flat-town-hand.ts';

const TOWN = 'tn_hand', ALL: [number, number, number, number] = [-4000, -3000, 4000, 3000];
type C = { w: World; id: string };
/** A city in two parts on level ground, not built yet. */
function city(change: (t: Town) => Partial<Town> = () => ({})): C {
  const w = new World();
  cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: false }).result, made = newTown(w, id, strokeRings([[-700, 0], [700, 100]], 520), 'courts').result, row = w.get('flat_tile', `${id}#town#${made}`)!;
  cmd.run(w, 'the same id', (tx) => { tx.remove('flat_tile', row.id); tx.insert('flat_tile', { ...row, id: `${id}#town#${TOWN}` }); });
  changeTown(w, id, TOWN, (t) => ({ ...t, parts: [{ id: 'p1', name: 'Terraces', rings: strokeRings([[600, 100]], 400), way: 'rows', dials: { ...MIDDLE }, seed: 1 }], ...change(t) }), 'plan');
  return { w, id };
}
const things = ({ w, id }: C) => { const l: Thing[] = []; eachThing(w, id, (t) => { l.push(t); }); return l; };
const said = (t: Thing) => JSON.stringify([t.kind, t.name, t.props, t.geom]);
/** How much of a line some streets run along, m. */
const along = (g: number[], streets: Thing[]) => { const at = new Lines(streets); return runsOf(g, 3, 0, (x, y, ux, uy) => (at.near(x, y, 2, undefined, ux, uy) ? 1 : 0)).reduce((s, r) => s + (r.said ? lineLen(r.geom) : 0), 0); };

/** Five things done by hand in a part: what each came to, and the check that all five are so still. */
function fiveByHand(c: C, mark: string) {
  const { w, id } = c, own = things(c).filter((t) => t.props.fill === mark), houses = own.filter((t) => t.kind === 'building'), streets = own.filter((t) => t.kind === 'road').sort((a, b) => lineLen(b.geom) - lineLen(a.geom));
  const [a, b, d, e] = [0.2, 0.4, 0.6, 0.8].map((k) => houses[Math.floor(houses.length * k)]), s = streets[1], lane = streets[3], was = { b: b.geom.slice(), d: d.geom.slice(), s: s.geom.slice() };
  updateThing(w, a.id, { name: 'Mine', props: { cls: 'church' } });
  // (Moved back from its street, into its garden: in the street's middle it would cut the street, which is right too.)
  const [mx, my] = middleOf(b.geom), at = new Lines(streets).near(mx, my, 200)!, off = 4 / Math.max(1, at.d);
  const moved = transformThings(w, id, [b.id], { dx: (mx - at.x) * off, dy: (my - at.y) * off }).result[0];
  updateThing(w, lane.id, { props: { cls: 'lane', width: undefined } });
  removeThings(w, [d.id]); removeThings(w, [s.id]);
  lockThings(w, [e.id], true);
  // (Moved into the next house, as a hand may: that one stands for now.)
  const now = () => things(c), by = (t: Thing) => said(t), stay = [a.id, moved, e.id, lane.id].map((x) => by(now().find((t) => t.id === x)!));
  return { was, stay, check: (what: string) => {
    const l = now(), all = new Set(l.map(by));
    for (const x of stay) assert.ok(all.has(x), `${what}: a thing changed by hand is not as it was: ${x.slice(0, 120)}`);
    const over = (g: number[], but: string[]) => l.filter((t) => t.kind === 'building' && !but.includes(by(t)) && ringsOverlap(t.geom, g, -0.35)).length;
    for (const x of stay.filter((v) => v.startsWith('["building"'))) assert.equal(over(JSON.parse(x)[3], [x]), 0, `${what}: built over what was changed`);
    assert.equal(over(was.b, stay), 0, `${what}: the old place of the one moved`); assert.equal(over(was.d, stay), 0, `${what}: the place of the one taken away`);
    assert.ok(along(was.s, l.filter((t) => t.kind === 'road')) < 5, `${what}: the street taken away is there again`);
  } };
}

test('changed, moved, taken away, locked: all so still after ten builds of the part and of the whole city, and nothing else is changed', () => {
  const c = city(), { w, id } = c;
  // (Built once more alone, a part meets the streets that its neighbours have by now.)
  buildTownOnMap(w, id, TOWN, 'all'); buildTownOnMap(w, id, TOWN, ['p1']);
  const mark = markOf(TOWN, 'p1'), whole = things(c), hand = fiveByHand(c, mark), n = whole.filter((t) => t.kind === 'building').length;
  assert.deepEqual([takenAway(w, id, TOWN).length, goneFromCity(w, id, TOWN).length], [2, 3]);
  buildTownOnMap(w, id, TOWN, ['p1']);
  hand.check('the part again');
  // Everything that is not beside the street taken away is the very same as before the hand was in it.
  const s = new Lines([{ geom: hand.was.s }]), away = (t: Thing) => { const [x, y] = middleOf(t.geom); return !s.near(x, y, 75); }, before = new Set(whole.filter(away).map(said)), now = things(c).filter(away).map(said), other = now.filter((x) => !before.has(x) && !hand.stay.includes(x));
  assert.deepEqual(other.slice(0, 3), []);
  assert.ok([...before].filter((x) => !now.includes(x)).length <= 5, `${[...before].filter((x) => !now.includes(x)).length} gone besides those changed by hand`);
  const roll = (seed: number, way = 'rows') => changeTown(w, id, TOWN, (t) => ({ ...t, parts: t.parts.map((p) => ({ ...p, seed, way })) }), 'another');
  roll(2); buildTownOnMap(w, id, TOWN, ['p1']); hand.check('another roll');
  roll(2, 'lots'); buildTownOnMap(w, id, TOWN, ['p1']); hand.check('another way');
  roll(1); buildTownOnMap(w, id, TOWN, ['p1']); hand.check('the first again');
  buildTownOnMap(w, id, TOWN, ['rest']); hand.check('the part beside it');
  for (let k = 0; k < 3; k++) { buildTownOnMap(w, id, TOWN, 'all'); hand.check(`the whole city, ${k + 1}`); }
  for (let k = 0; k < 2; k++) { buildTownOnMap(w, id, TOWN, 'all', { anew: true }); hand.check(`the whole city from its main streets on, ${k + 1}`); }
  assert.ok(Math.abs(things(c).filter((t) => t.kind === 'building').length - n) < 0.05 * n);
  // Brought back: with the next build they stand where they stood.
  bringBack(w, id, TOWN, () => true);
  assert.deepEqual([takenAway(w, id, TOWN).length, goneFromCity(w, id, TOWN).length], [0, 1]);
  buildTownOnMap(w, id, TOWN, ['p1']);
  const l = things(c);
  assert.ok(l.some((t) => t.kind === 'building' && ringsOverlap(t.geom, hand.was.d, -2)) && along(hand.was.s, l.filter((t) => t.kind === 'road')) > 0.9 * lineLen(hand.was.s));
});

test('a main street taken away stays away; what is remembered is undone, copied and forgotten with its city', () => {
  const c = city(), { w, id } = c;
  buildTownOnMap(w, id, TOWN, 'all');
  const road = things(c).filter((t) => t.props.fill === markOf(TOWN, FRAME) && String(t.props.pk).startsWith('m:s')).sort((a, b) => lineLen(b.geom) - lineLen(a.geom))[0], gone = removeThings(w, [road.id]);
  for (const o of [{ ids: ['p1'], anew: false }, { ids: 'all' as const, anew: false }, { ids: 'all' as const, anew: true }]) {
    buildTownOnMap(w, id, TOWN, o.ids, { anew: o.anew });
    // (Side streets that ended on it stand there still.)
    assert.ok(along(road.geom, things(c).filter((t) => t.kind === 'road')) < 0.05 * lineLen(road.geom), `${o.ids} ${o.anew}`);
  }
  const copy = { w, id: copyMap(w, id).result }, other = { w, id: createFromStart(w, { name: 'From a start' }, startFrom(JSON.parse(JSON.stringify(startOf(w, id))))!).result };
  for (const x of [copy, other]) assert.deepEqual(goneFromCity(x.w, x.id, TOWN).map((g) => g.geom), [road.geom]);
  takeOutTown(w, copy.id, TOWN, true);
  assert.deepEqual([goneFromCity(w, copy.id, TOWN).length, goneFromCity(w, id, TOWN).length], [0, 1]);
  const d = city(); buildTownOnMap(d.w, d.id, TOWN, 'all');
  const t = things(d).find((x) => x.kind === 'building')!, step = removeThings(d.w, [t.id]);
  assert.equal(takenAway(d.w, d.id, TOWN).length, 1);
  d.w.applyDiffs(invertDiffs(step.diffs));
  assert.equal(takenAway(d.w, d.id, TOWN).length, 0);
  void gone;
});

/** A city in quarters built (or some quarters of it again), as the app does it with its side threads. */
function build({ w, id }: C, o: { anew?: boolean; redo?: string[] } = {}) {
  const t = townById(w, id, TOWN)!, ask = cityAsk(w, id, t, { anew: o.anew, laid: keptFrame(w, id, TOWN)?.on ?? null }), frame = layCity(ask), run = `r${Math.random()}`;
  beginCity(w, id, TOWN, ask, frame, { run, anew: o.anew, redo: o.redo });
  const line = new CityLine(w, id, TOWN, ask, frame, { run });
  for (;;) { const job = line.next(w, 0, 0); if (!job) break; const { base: _b, ...asked } = job; void _b; line.took(w, job, workQuarter(asked), 0); line.step(w, line.ready(0)); }
  line.step(w, line.ready(0, 1e9, true));
  return frame;
}
test('the same in a city built in quarters: ten builds of the quarter, of the part and of the whole city', () => {
  const c = city(() => ({ mains: 'layout', layout: { id: 'grid', numbers: { ...layoutDefaults('grid', 5000), apart: 900 }, seed: 1 } })), { w, id } = c;
  const frame = build(c), q = frame.quarters.filter((x) => x.part === 'p1').sort((a, b) => b.area - a.area)[0], whole = things(c);
  const houses = whole.filter((t) => t.props.q === q.id && t.props.fill === markOf(TOWN, 'p1'));
  assert.ok(houses.length > 200, `${houses.length} things in the quarter`);
  // (The five of one quarter: all others of the part are taken as another's for the choice.)
  const hand = fiveByHand({ w, id }, markOf(TOWN, 'p1'));
  build(c, { redo: frame.quarters.map((x) => x.id) }); hand.check('every quarter again');
  // (The two blocks beside the street taken away are one now: their far corners are up to 90 m from where it was.)
  const s = new Lines([{ geom: hand.was.s }]), away = (t: Thing) => { const [x, y] = middleOf(t.geom); return !s.near(x, y, 95); }, before = new Set(whole.filter(away).map(said)), now = things(c).filter(away).map(said);
  assert.deepEqual(now.filter((x) => !before.has(x) && !hand.stay.includes(x)).slice(0, 3), []);
  for (let k = 0; k < 4; k++) { build(c, { redo: [q.id] }); hand.check(`the quarter again, ${k + 1}`); }
  for (let k = 0; k < 2; k++) { build(c, { redo: frame.quarters.filter((x) => x.part === 'p1').map((x) => x.id) }); hand.check(`the part again, ${k + 1}`); }
  changeTown(w, id, TOWN, (t) => ({ ...t, parts: t.parts.map((p) => ({ ...p, seed: 5 })) }), 'another'); build(c); hand.check('another roll of the part');
  for (let k = 0; k < 2; k++) { build(c, { anew: true, redo: frame.quarters.map((x) => x.id) }); hand.check(`the whole city again, ${k + 1}`); }
  // A main road taken away stays away from the whole city built again.
  const road = things(c).filter((t) => t.props.fill === markOf(TOWN, FRAME)).sort((a, b) => lineLen(b.geom) - lineLen(a.geom))[0];
  removeThings(w, [road.id]); build(c, { anew: true });
  assert.ok(along(road.geom, thingsIn(w, id, ALL).filter((t) => t.kind === 'road')) < 0.05 * lineLen(road.geom));
});
