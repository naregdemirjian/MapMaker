// The pens and the lock (D395): what a kind of line does over water and with the lines it meets; a locked thing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, updateThing, removeThings, thingById, thingsOf } from '../src/domain/flat.ts';
import { waterIndex, isWaterAt, lineLength, ROAD_CLASSES } from '../src/domain/flat-things.ts';
import { useKinds, addKind, changeKind, roadClass, overWater, meetsOf, packOf, importPack, packFrom } from '../src/domain/flat-kinds.ts';
import { bridgeSpans, dryRuns } from '../src/render-engine/flat-draw.ts';
import { layOut, layoutDefaults } from '../src/domain/flat-layout.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Pens'); const id = createFlatPlan(w, { name: 'City', width: 6000, height: 4000, ground: false }).result; return { w, id }; };
const square = (r: number, cx = 0, cy = 0) => [cx - r, cy - r, cx + r, cy - r, cx + r, cy + r, cx - r, cy + r];

test('a kind of line says what it does over water and with the lines it meets; the kinds that came are as they were', () => {
  for (const k of ROAD_CLASSES) {
    assert.equal(overWater(k), k.style === 'wall' || k.style === 'hedge' ? 'none' : 'bridge', k.id);
    assert.equal(meetsOf(k), 'join', k.id);
  }
  const { w } = project();
  const metro = addKind(w, 'road', 'Metro', { from: 'rail', settings: { water: 'tunnel', meets: 'under' } }).result;
  const flyover = addKind(w, 'road', 'Flyover', { from: 'main' }).result;
  changeKind(w, 'road', flyover, { meets: 'over' });
  useKinds(w);
  assert.deepEqual([overWater(roadClass(metro)), meetsOf(roadClass(metro))], ['tunnel', 'under']);
  assert.deepEqual([overWater(roadClass(flyover)), meetsOf(roadClass(flyover))], ['bridge', 'over']);
  // They travel in a pack as the kind's other settings do.
  const other = project();
  importPack(other.w, packFrom(JSON.parse(JSON.stringify(packOf(w, 'Lines'))))!);
  useKinds(other.w);
  assert.deepEqual([overWater(roadClass(metro)), meetsOf(roadClass(metro)), meetsOf(roadClass(flyover))], ['tunnel', 'under', 'over']);
  useKinds(w);
});

test('a line across a lake: the stretch over the water (its bridge or tunnel) and the dry stretches either side', () => {
  const { w, id } = project();
  const [lake, road] = addThings(w, id, [{ kind: 'lake', geom: square(300) }, { kind: 'road', props: { cls: 'road', straight: true }, geom: [-1000, 0, 0, 40, 1000, 0] }]).result;
  void lake;
  const water = waterIndex(w, id), t = thingById(w, road)!;
  const wet = bridgeSpans(t, water), dry = dryRuns(t, water);
  assert.equal(wet.length, 1);
  assert.equal(dry.length, 2);
  // The dry stretches run from the road's ends to the shore, and nowhere over the water.
  assert.deepEqual([dry[0][0], dry[0][1]], [-1000, 0]);
  assert.deepEqual(dry[1].slice(-2), [1000, 0]);
  for (const r of dry) for (let i = 0; i < r.length; i += 2) assert.ok(!isWaterAt(water, r[i], r[i + 1]));
  assert.ok(Math.abs(Math.abs(dry[0][dry[0].length - 2]) - 300) < 6 && Math.abs(dry[1][0] - 300) < 6);
  // Together they are the whole road, but for the sampling step at each shore.
  const whole = lineLength(t.geom), parts = lineLength(dry[0]) + lineLength(dry[1]) + lineLength(wet[0]);
  assert.ok(Math.abs(whole - parts) < 12, `${whole} against ${parts}`);
  // A road that meets no water is one dry stretch: itself.
  const [far] = addThings(w, id, [{ kind: 'road', props: { cls: 'road', straight: true }, geom: [-1000, 900, 0, 950, 1000, 900] }]).result;
  assert.deepEqual(dryRuns(thingById(w, far)!, waterIndex(w, id)), [[-1000, 900, 0, 950, 1000, 900]]);
});

test('a locked thing keeps its place and its shape and is not deleted, by hand or by a maker, until unlocked', () => {
  const { w, id } = project();
  const [a, b] = addThings(w, id, [{ kind: 'road', props: { cls: 'main', straight: true }, geom: [-2500, 0, 2500, 0] }, { kind: 'road', props: { cls: 'road', straight: true }, geom: [0, -1500, 0, 1500] }]).result;
  updateThing(w, a, { props: { locked: true } }, 'Lock');
  assert.equal(thingById(w, a)!.props.locked, true);
  assert.throws(() => updateThing(w, a, { geom: [-2500, 50, 2500, 50] }), /locked/);
  assert.throws(() => removeThings(w, [a]), /locked/);
  // Its name and its kind can still be set; of several things, the locked ones stay.
  updateThing(w, a, { name: 'High Street', props: { cls: 'road' } });
  assert.equal(thingById(w, a)!.name, 'High Street');
  const r = removeThings(w, [a, b]);
  assert.deepEqual(thingsOf(w, id).map((t) => t.id), [a]);
  w.applyDiffs(invertDiffs(r.diffs));
  // A maker: a layout laid in place of the roads there leaves the locked road whole and takes the other.
  const laid = layOut(w, id, { outline: square(1200), centre: [0, 0] }, { id: 'grid', numbers: { ...layoutDefaults('grid', 2400), across: 0 }, main: 'street', wide: 'main', cover: 'park', steep: 0, seed: 1 }, { replace: true });
  assert.ok(laid.result.roads > 4);
  assert.deepEqual(thingById(w, a)!.geom, [-2500, 0, 2500, 0]);
  assert.equal(thingById(w, b), undefined);
  // Unlocked, it moves and goes as any other; unlocking and moving in one step is allowed.
  updateThing(w, a, { geom: [-2500, 20, 2500, 20], props: { locked: false } });
  assert.deepEqual(thingById(w, a)!.geom, [-2500, 20, 2500, 20]);
  removeThings(w, [a]);
  assert.equal(thingById(w, a), undefined);
});
