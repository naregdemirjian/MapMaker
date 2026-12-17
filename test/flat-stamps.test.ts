// Many things at once, and stamps (D396).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, updateThing, thingById, thingsOf, thingCount, thingsIn } from '../src/domain/flat.ts';
import { isPackedId } from '../src/domain/flat-chunks.ts';
import { thingsInBox, boxOfThings, transformThings, lockThings, copyThings, stampOf, stampThings, placeStamp, saveStamp, myStamps, stampById, deleteStamp, transformed } from '../src/domain/flat-stamps.ts';
import { kindsOf, packOf, packFrom, importPack, addKind } from '../src/domain/flat-kinds.ts';
import { saveLayout, myLayouts, layoutDefaults } from '../src/domain/flat-layout.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Stamps'); const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: false }).result; return { w, id }; };
const box = (x: number, y: number, s = 20) => [x, y, x + s, y, x + s, y + s, x, y + s];
const quarter = (w: World, id: string) => addThings(w, id, [
  { kind: 'road', props: { cls: 'street', straight: true }, geom: [0, 0, 200, 0] },
  { kind: 'building', props: { cls: 'house' }, geom: box(20, 10) },
  { kind: 'building', props: { cls: 'house' }, geom: box(60, 10) },
  { kind: 'symbol', props: { sym: 'marker', size: 30, rot: 10 }, geom: [100, 50] },
  { kind: 'name', name: 'Mill Lane', props: { nk: 'place', size: 12 }, geom: [100, -20] },
  { kind: 'road', props: { cls: 'road', straight: true }, geom: [1000, -500, 1000, 500] },
]).result;

test('the things in a box: what touches it, a line across it too; of those let through', () => {
  const { w, id } = project();
  const [street, h1, h2, sym, name, far] = quarter(w, id);
  assert.deepEqual(thingsInBox(w, id, [10, 5, 50, 40]).sort(), [h1].sort());
  // A line that only crosses the box, and a building that holds the box, are in it; a symbol by its place.
  assert.deepEqual(thingsInBox(w, id, [90, -5, 110, 5]), [street]);
  assert.deepEqual(thingsInBox(w, id, [25, 15, 30, 20]), [h1]);
  assert.deepEqual(new Set(thingsInBox(w, id, [-10, -30, 210, 60])), new Set([street, h1, h2, sym, name]));
  assert.deepEqual(thingsInBox(w, id, [-10, -30, 210, 60], (t) => t.kind === 'building').sort(), [h1, h2].sort());
  // (A line whose box meets the box but which runs past it is not in it.)
  const [diag] = addThings(w, id, [{ kind: 'road', props: { cls: 'road', straight: true }, geom: [300, 300, 600, 600] }]).result;
  assert.deepEqual(thingsInBox(w, id, [500, 300, 600, 380]), []);
  assert.deepEqual(thingsInBox(w, id, [440, 440, 460, 460]), [diag]);
  assert.deepEqual(boxOfThings(w, [h1, h2]), [20, 10, 80, 30]);
  void far;
});

test('many things moved, turned and scaled in one step; what is locked stays; one undo', () => {
  const { w, id } = project();
  const [street, h1, h2, sym, name] = quarter(w, id);
  updateThing(w, h2, { props: { locked: true } });
  const r = transformThings(w, id, [street, h1, h2, sym, name], { dx: 1000, dy: 500 });
  assert.deepEqual(thingById(w, street)!.geom, [1000, 500, 1200, 500]);
  assert.deepEqual(thingById(w, h1)!.geom, box(1020, 510));
  assert.deepEqual(thingById(w, h2)!.geom, box(60, 10));
  assert.deepEqual(thingById(w, sym)!.geom, [1100, 550]);
  // (A name goes with them and still finds its own room: it is not pinned.)
  assert.deepEqual(thingById(w, name)!.geom, [1100, 480]);
  assert.equal(thingById(w, name)!.props.fixed, undefined);
  assert.deepEqual(r.result, [street, h1, h2, sym, name]);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.deepEqual(thingById(w, street)!.geom, [0, 0, 200, 0]);
  // Turned a quarter clockwise about a place: east becomes south; a symbol turns with it.
  transformThings(w, id, [street, sym], { turn: 90, about: [0, 0] });
  assert.deepEqual(thingById(w, street)!.geom.map((v) => v + 0), [0, 0, 0, -200]);
  assert.deepEqual(thingById(w, sym)!.geom, [50, -100]);
  assert.equal(thingById(w, sym)!.props.rot, 100);
  // (An upright symbol and a name stay upright.)
  assert.equal(transformed({ kind: 'symbol', props: { sym: 'marker' }, geom: [10, 0] }, { turn: 90 }).props.rot, undefined);
  assert.equal(transformed({ kind: 'name', props: { nk: 'place' }, geom: [10, 0] }, { turn: 90 }).props.rot, undefined);
  // Twice the size about a place: points, a symbol's size and a line's width grow.
  transformThings(w, id, [street, sym], { scale: 2, about: [0, 0] });
  assert.deepEqual(thingById(w, street)!.geom.map((v) => v + 0), [0, 0, 0, -400]);
  assert.equal(thingById(w, sym)!.props.size, 60);
  assert.equal(thingById(w, street)!.props.width, 12);
  assert.throws(() => transformThings(w, id, [h2], { dx: 5 }), /locked/);
  // Locked and unlocked, many at once.
  assert.equal(lockThings(w, [street, h1, h2], true).result, 2);
  assert.ok([street, h1, h2].every((x) => thingById(w, x)!.props.locked === true));
  assert.equal(lockThings(w, [street, h1, h2], false).result, 3);
  assert.ok([street, h1, h2].every((x) => thingById(w, x)!.props.locked === undefined));
  assert.deepEqual(transformed({ kind: 'picture', props: { on: 'screen' }, geom: [0.5, 0.5] }, { dx: 100, turn: 30 }).geom, [0.5, 0.5]);
});

test('copies are new things beside the old; a great many go into the squares, and move from square to square', () => {
  const { w, id } = project();
  const [street, h1, h2] = quarter(w, id);
  updateThing(w, h1, { props: { locked: true } });
  const c = copyThings(w, id, [street, h1, h2], 0, 300);
  assert.equal(c.result.length, 3);
  assert.deepEqual(thingById(w, c.result[1])!.geom, box(20, 310));
  assert.equal(thingById(w, c.result[1])!.props.locked, undefined);
  assert.deepEqual(thingById(w, h1)!.geom, box(20, 10));
  // Five thousand houses kept by the square kilometre: moved 2.5 km, each lies in the square it is now in.
  const many = addThings(w, id, Array.from({ length: 5000 }, (_, k) => ({ kind: 'building' as const, props: { cls: 'house' }, geom: box(-3900 + (k % 100) * 12, -2900 + Math.floor(k / 100) * 12, 8) })), 'Houses', { packed: true }).result;
  assert.ok(many.every(isPackedId));
  const before = thingCount(w, id);
  const t0 = performance.now();
  const moved = transformThings(w, id, many, { dx: 2500, dy: 0 });
  assert.ok(performance.now() - t0 < 4000);
  assert.equal(thingCount(w, id), before);
  assert.equal(moved.result.length, 5000);
  assert.deepEqual(thingById(w, moved.result[0])!.geom, box(-1400, -2900, 8));
  assert.equal(thingById(w, many[0]), undefined);
  assert.equal(thingsIn(w, id, [-3950, -2950, -2700, -2300]).filter((t) => t.kind === 'building' && isPackedId(t.id)).length, 0);
  assert.equal(thingsIn(w, id, [-1450, -2950, -150, -2300]).filter((t) => t.kind === 'building' && isPackedId(t.id)).length, 5000);
  w.applyDiffs(invertDiffs(moved.diffs));
  assert.deepEqual(thingById(w, many[0])!.geom, box(-3900, -2900, 8));
  // A great many copied: the copies are kept by the square too.
  const copies = copyThings(w, id, many, 0, 1500);
  assert.equal(copies.result.length, 5000);
  assert.ok(copies.result.every(isPackedId));
  assert.equal(thingCount(w, id), before + 5000);
});

test('a stamp: things as they lay together, kept in the project, placed again turned and at a size; its lines join', () => {
  const { w, id } = project();
  const [street, h1, h2, sym, name, far] = quarter(w, id);
  updateThing(w, h1, { props: { locked: true, lvl: 'deck' } });
  const stamp = stampOf(w, [street, h1, h2, sym, name]);
  assert.equal(stamp.things.length, 5);
  assert.ok(stamp.w >= 200 && stamp.h >= 70);
  assert.equal(stamp.things[1].props.locked, undefined);
  assert.equal(stamp.things[1].props.lvl, undefined);
  // Placed as it was, at another place: the same shapes, moved.
  const cx = 100, at: [number, number] = [2000, 1000];
  const placed = stampThings(stamp, at[0], at[1]);
  const st = placed.find((t) => t.kind === 'road')!;
  assert.equal(st.geom[2] - st.geom[0], 200);
  assert.equal(st.geom[0], 2000 - cx + (stamp.things[0].geom[0] + cx));
  assert.equal(placed.find((t) => t.kind === 'name')!.name, 'Mill Lane');
  // Turned a quarter and at half size.
  const small = stampThings(stamp, 0, 0, 90, 0.5).find((t) => t.kind === 'road')!;
  assert.ok(Math.abs(small.geom[0] - small.geom[2]) < 0.01 && Math.abs(Math.abs(small.geom[1] - small.geom[3]) - 100) < 0.01);
  // Kept under a name; the same name again writes over it; listed without reading it whole.
  const sid = saveStamp(w, ' Mill  Lane ', stamp).result;
  assert.deepEqual(myStamps(w).map((s) => [s.id, s.name, s.count]), [[sid, 'Mill Lane', 5]]);
  assert.equal(saveStamp(w, 'mill lane', stampOf(w, [street, h1])).result, sid);
  assert.deepEqual(myStamps(w).map((s) => s.count), [2]);
  assert.equal(stampById(w, sid)!.things.length, 2);
  assert.throws(() => saveStamp(w, '  ', stamp), /name/);
  assert.equal(kindsOf(w).listed('road').length, 10);
  // Placed on the map in one step; with "join", its street's end that stops 6 m short of a road lands on it.
  const n = thingsOf(w, id).length;
  const p = placeStamp(w, id, stamp, [894, 0], { join: true, name: 'Mill Lane' });
  assert.equal(p.result.length, 5);
  assert.equal(thingsOf(w, id).length, n + 5);
  const laid = thingById(w, p.result[0])!;
  assert.equal(laid.kind, 'road');
  assert.deepEqual(laid.geom.slice(-2), [1000, laid.geom[laid.geom.length - 1]]);
  void far;
  w.applyDiffs(invertDiffs(p.diffs));
  assert.equal(thingsOf(w, id).length, n);
  const d = deleteStamp(w, sid);
  assert.deepEqual(myStamps(w), []);
  w.applyDiffs(invertDiffs(d.diffs));
  assert.equal(myStamps(w).length, 1);
});

test('a pack carries the stamps and the layouts saved, into another project', () => {
  const { w, id } = project();
  const [street, h1] = quarter(w, id);
  saveStamp(w, 'Corner', stampOf(w, [street, h1]));
  saveLayout(w, 'Old capital', { id: 'rings', numbers: layoutDefaults('rings', 16000), main: 'road', wide: 'main', cover: 'park', steep: 12, seed: 3 });
  addKind(w, 'road', 'Canal road');
  const pack = packFrom(JSON.parse(JSON.stringify(packOf(w, 'Mine'))))!;
  assert.equal(pack.kinds.length, 1);
  assert.deepEqual(pack.saved!.map((x) => [x.block, x.name]), [['stamp', 'Corner'], ['layout', 'Old capital']]);
  const other = new World(); cmd.seedProject(other, 'Other');
  const r = importPack(other, pack);
  assert.deepEqual(r.result, { added: 3, changed: 0 });
  assert.deepEqual(myStamps(other).map((s) => [s.name, s.count]), [['Corner', 2]]);
  assert.equal(stampById(other, myStamps(other)[0].id)!.things.length, 2);
  assert.deepEqual(myLayouts(other).map((l) => [l.name, l.ask.id, l.ask.seed]), [['Old capital', 'rings', 3]]);
  // Brought in again: written over, not doubled; one undo takes the whole pack back.
  assert.deepEqual(importPack(other, pack).result, { added: 0, changed: 3 });
  assert.equal(myStamps(other).length, 1);
  other.applyDiffs(invertDiffs(r.diffs));
  // A file that is not well formed gives nothing of that part.
  assert.equal(packFrom({ kind: 'mapmaker-pack', kinds: [], saved: [{ block: 'road', id: 'x', name: 'X', props: {} }, { block: 'stamp', id: 'bad id!', name: 'X', props: {} }] })!.saved, undefined);
});
