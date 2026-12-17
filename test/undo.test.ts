// The app's one Undo (D498): the studios' steps (D490), their keys, the words on the buttons, and the Galaxy Studio's
// words and limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyUndo, record, undoStep, redoStep, sealed, undoWords, UNDO_KEPT, MERGE_MS, type UndoNow } from '../src/ui/undo.ts';
import { windowKeyOf as studioKeyOf } from '../src/ui/keys.ts';
import { galaxyDifferences, galaxyLabel, designLabel, designSteps, heldSystems, leastWhy, applyLine, type GalaxyDesign } from '../src/ui/galaxy-studio-model.ts';
import type { GalaxySettings } from '../src/space/galaxy.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

const G: GalaxySettings = { kind: 'invented', seed: 5, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };

test('the studio\'s undo: a step for each change, a dial dragged is one step, back where it was is none, redo, 200 kept (D490)', () => {
  let u = emptyUndo<GalaxySettings>();
  const a = { ...G, pitch: 18 }, b = { ...G, pitch: 24 };
  u = record(u, 'winding', G, a, galaxyLabel, 1000);
  u = record(u, 'winding', a, b, galaxyLabel, 1000 + MERGE_MS / 2);
  assert.equal(u.undo.length, 1, 'one drag, one step');
  assert.equal(u.undo[0].label, 'Winding: 14° → 24°');
  u = record(u, 'bar', b, { ...b, bar: false }, galaxyLabel, 1100);
  assert.equal(u.undo.length, 2);
  assert.equal(u.undo[1].label, 'Bar: a bar → none');
  // Nothing changed: no step.
  assert.equal(record(u, 'bar', b, b, galaxyLabel, 1200), u);
  // Undo, then redo.
  const back = undoStep(u)!;
  assert.deepEqual(back.value, b);
  assert.equal(back.state.redo.length, 1);
  const again = redoStep(back.state)!;
  assert.equal(again.value.bar, false);
  assert.equal(undoStep(emptyUndo()), null);
  assert.equal(redoStep(u), null);
  // A drag back to where it began leaves no step; a later move of the same dial is a step of its own.
  let v = record(emptyUndo<GalaxySettings>(), 'arms', G, { ...G, arms: 5 }, galaxyLabel, 0);
  v = record(v, 'arms', { ...G, arms: 5 }, G, galaxyLabel, 10);
  assert.equal(v.undo.length, 0);
  v = record(v, 'arms', G, { ...G, arms: 6 }, galaxyLabel, 0);
  v = record(v, 'arms', { ...G, arms: 6 }, { ...G, arms: 7 }, galaxyLabel, MERGE_MS * 3);
  assert.equal(v.undo.length, 2);
  // A new change clears redo; only the last 200 are kept.
  assert.equal(record(back.state, 'size', b, { ...b, radiusLy: 60000 }, galaxyLabel, 5000).redo.length, 0);
  let w = emptyUndo<GalaxySettings>(), cur = G;
  for (let i = 0; i < UNDO_KEPT + 30; i++) { const n = { ...cur, seed: cur.seed + 1 }; w = record(w, 'seed', cur, n, galaxyLabel, i * MERGE_MS * 2); cur = n; }
  assert.equal(w.undo.length, UNDO_KEPT);
});

test('a studio\'s keys: undo and redo outside a field, Escape everywhere, nothing else (D490)', () => {
  const k = (key: string, o: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o });
  assert.equal(studioKeyOf(k('z', { ctrlKey: true }), false), 'undo');
  assert.equal(studioKeyOf(k('Z', { ctrlKey: true, shiftKey: true }), false), 'redo');
  assert.equal(studioKeyOf(k('y', { metaKey: true }), false), 'redo');
  assert.equal(studioKeyOf(k('z', { ctrlKey: true }), true), null, 'in a field, the field\'s own undo');
  assert.equal(studioKeyOf(k('Escape'), true), 'escape');
  for (const key of ['Delete', ' ', ',', '.', 'e', '1']) assert.equal(studioKeyOf(k(key, key === 'e' ? { ctrlKey: true } : key === '1' ? { altKey: true } : {}), false), null);
});

test('the Galaxy Studio\'s words and limits: differences, the least star systems on a kept map and why, Apply\'s line (D490)', () => {
  assert.deepEqual(galaxyDifferences(G, { ...G, radiusLy: 60000, systems: 1200 }), ['Size: 100,000 light-years → 120,000 light-years', 'Star systems: 600 → 1,200']);
  assert.equal(galaxyLabel(G, G), 'No change');
  // Held: systems 1004 and 1340 (by two holders, one given up later), a lane to 1200; the home system (0) does not count.
  const steps: Record<number, Array<{ entity: string }>> = { 0: [{ entity: 'a' }], 1004: [{ entity: 'a' }, { entity: '' }], 1340: [{ entity: 'b' }], 1500: [{ entity: '' }] };
  const engine = { systemStars: () => Object.keys(steps).map(Number), systemSteps: (_s: string, star: number) => steps[star] ?? [], laneStars: () => [0, 1200] };
  const held = heldSystems(engine, 'm');
  assert.deepEqual(held.kept, [1004, 1200, 1340]);
  assert.equal(held.holders, 2);
  assert.equal(held.least, 341);
  assert.match(leastWhy(held, () => 'Veyra')!, /At least 341 on this map: star system number 341 \(Veyra\) is held/);
  assert.equal(leastWhy({ kept: [], holders: 0, least: 0 }, () => undefined), null);
  assert.match(applyLine(held, G, { ...G, radiusLy: 60000 }, 30000), /2 holders hold 3 star systems .*: they move out with the galaxy's size, about 6,000 light-years on average, and stay whole/);
  assert.match(applyLine(held, G, { ...G, bar: false }, 30000), /they stay where they are/);
  assert.match(applyLine(held, G, G, 0), /Nothing to apply/);
  assert.match(applyLine({ kept: [], holders: 0, least: 0 }, G, { ...G, bar: false }, 0), /No star system is held/);
});

test('a name typed in a studio is one step for the stay in its box, and the next stay another (D498, galaxystudio-4)', () => {
  const d = (name: string, pitch = 14): GalaxyDesign => ({ g: { ...G, pitch }, name });
  let u = emptyUndo<GalaxyDesign>();
  // Typed slowly: the pauses are longer than a dial's, and it is still one step.
  u = record(u, 'name', d(''), d('A'), designLabel, 1000, true);
  u = record(u, 'name', d('A'), d('An'), designLabel, 1000 + MERGE_MS * 5, true);
  u = record(u, 'name', d('An'), d('Andromeda'), designLabel, 1000 + MERGE_MS * 20, true);
  assert.equal(u.undo.length, 1);
  assert.equal(u.undo[0].label, 'Name: “Andromeda”');
  assert.deepEqual(u.undo[0].before, d(''));
  // The box left: what is typed next is a step of its own.
  u = sealed(u);
  u = record(u, 'name', d('Andromeda'), d('Andromeda II'), designLabel, 1000 + MERGE_MS * 21, true);
  assert.equal(u.undo.length, 2);
  assert.equal(sealed(emptyUndo<GalaxyDesign>()).undo.length, 0);
  // A dial moved between is a step between; a name cleared is said.
  u = record(u, 'winding', d('Andromeda II'), d('Andromeda II', 20), designLabel, 90000);
  assert.equal(u.undo[2].label, 'Winding: 14° → 20°');
  assert.equal(designLabel(d('x'), d(' ')), 'Name: none');
  assert.equal(designLabel(d('x'), d('x ')), 'No change');
  // Undo gives the name back with the rest.
  assert.deepEqual(undoStep(undoStep(u)!.state)!.value, d('Andromeda'));
});

test('steps kept before the name was one are read as settings with the name as it is (D498)', () => {
  const old = { undo: [{ key: 'bar', before: G, after: { ...G, bar: false }, label: 'Bar: a bar → none', at: 5 }], redo: [] };
  const now = designSteps(old, 'Home')!;
  assert.deepEqual(now.undo[0].before, { g: G, name: 'Home' });
  assert.deepEqual(now.undo[0].after, { g: { ...G, bar: false }, name: 'Home' });
  assert.deepEqual(designSteps(now, 'Other'), now, 'steps already whole are left');
  assert.equal(designSteps(undefined, 'x'), undefined);
  assert.equal(designSteps({ undo: 3, redo: [] } as never, 'x'), undefined);
});

test('the words on Undo and Redo: the step by its name, where it is when elsewhere, the studio when in one (D498)', () => {
  const none: UndoNow = { canUndo: false, canRedo: false, undoLabel: null, redoLabel: null, undoWhere: '', redoWhere: '', place: null };
  assert.equal(undoWords(none, 'undo'), 'Nothing to undo (Ctrl+Z)');
  assert.equal(undoWords(none, 'redo'), 'Nothing to redo (Ctrl+Y)');
  const some: UndoNow = { ...none, canUndo: true, canRedo: true, undoLabel: 'Move a border of Mongol Empire', redoLabel: 'Rename Kiev', undoWhere: 'on Earth copy, at 1241' };
  assert.equal(undoWords(some, 'undo'), 'Undo: Move a border of Mongol Empire, on Earth copy, at 1241 (Ctrl+Z)');
  assert.equal(undoWords(some, 'redo'), 'Redo: Rename Kiev (Ctrl+Y)');
  assert.equal(undoWords({ ...none, place: 'the studio' }, 'undo'), 'Nothing to undo in the studio (Ctrl+Z)');
});

test('a step says what it did and to what: a rename, a colour, notes, a layer hidden, a shot (D498)', () => {
  const w = new World();
  const earth = cmd.createWorld(w, 'Earth', 6371.0088, 'natural-earth').result as string;
  const id = cmd.createEntity(w, { type_id: 'polity', name: 'Mongol Empire' }).result as string;
  assert.equal(cmd.updateEntity(w, id, { color: '#aa3311' }).label, 'Change the colour of "Mongol Empire"');
  assert.equal(cmd.updateEntity(w, id, { notes: 'Founded in 1206.' }).label, 'Change the notes of "Mongol Empire"');
  assert.equal(cmd.updateEntity(w, id, { name: 'Great Horde' }).label, 'Rename to "Great Horde"');
  assert.equal(cmd.updateEntity(w, id, { type_id: 'faction' }).label, 'Change what "Great Horde" is');
  const layer = cmd.createLayer(w, earth, 'Trade').result as string;
  assert.equal(cmd.updateLayer(w, layer, { visible: 0 }).label, 'Hide the layer "Trade"');
  assert.equal(cmd.updateLayer(w, layer, { visible: 1 }).label, 'Show the layer "Trade"');
  assert.equal(cmd.updateLayer(w, layer, { name: 'Roads' }).label, 'Rename the layer to "Roads"');
  const shot = cmd.createSequence(w, 'The long war', {}).result as string;
  assert.equal(cmd.updateSequence(w, shot, { settings: { fps: 24 } }).label, 'Change the shot "The long war"');
  assert.equal(cmd.updateSequence(w, shot, { name: 'The short war' }).label, 'Rename the shot to "The short war"');
});
