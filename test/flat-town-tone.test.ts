// (D8089) From afar each part of a city has the quiet tone of its way of building.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/world-model/world.ts';
import { seedProject } from '../src/domain/commands.ts';
import { createFlatPlan, flatOf, setFlat } from '../src/domain/flat.ts';
import { changeTown, newTown, nextPart, townById } from '../src/domain/flat-town-plan.ts';
import { APP_WAYS, MIDDLE, saveWay, wayById } from '../src/domain/flat-town-ways.ts';
import { toneOf, tonedParts, TONES_FROM, tonesKey } from '../src/domain/flat-town-tone.ts';

const square = (x: number, y: number, w: number, h: number) => [x, y, x + w, y, x + w, y + h, x, y + h];
const project = () => { const w = new World(); seedProject(w, 'Tones'); return { w, map: createFlatPlan(w, { name: 'Map', width: 8000, height: 6000 }).result }; };

test('each way of building has a quiet tone of its own: towers cooler, row houses warmer, gardens greener', () => {
  const tones = APP_WAYS.map((x) => toneOf(x)!);
  assert.ok(tones.every((t) => t && t.every((v) => Math.abs(v) <= 16)), 'all have one, none is loud');
  const [towers, rows, lots] = ['towers', 'rows', 'lots'].map((id) => toneOf(wayById(null, id))!);
  assert.ok(towers[2] > towers[0]); assert.ok(rows[0] > rows[1] && rows[0] > rows[2]); assert.ok(lots[1] > lots[0] && lots[1] > lots[2]);
  // One of the user's own has the tone of the app's way it is most like.
  const { w } = project();
  for (const [from, floors] of [['towers', [10, 60]], ['lots', [1, 3]], ['courts', [3, 6]], ['slabs', [8, 20]]] as const) {
    const a = wayById(w, from)!, id = saveWay(w, `My ${from}`, a.recipe, { ...a.numbers, floors: [...floors] }).result, mine = wayById(w, id)!;
    assert.ok(mine.mine); assert.deepEqual(toneOf(mine), toneOf(a), `a way made from ${from}`);
  }
});

test('the tones lie on the parts of the plan, and change with a part\'s way and ground, not with its name', () => {
  const { w, map } = project(), id = newTown(w, map, [square(-2000, -1500, 4000, 3000)], 'rows').result;
  assert.deepEqual(tonedParts(w, map).map((p) => p.tone), [toneOf(wayById(w, 'rows'))]);
  changeTown(w, map, id, (t) => ({ ...t, parts: [{ id: nextPart(t), name: 'Middle', way: 'towers', dials: { ...MIDDLE }, seed: 1, rings: [square(-500, -500, 1000, 1000)] }] }), 'A part');
  const now = tonedParts(w, map), one = now.find((p) => p.tone === toneOf(wayById(w, 'towers')))!, key = tonesKey(w, map), part = townById(w, map, id)!.parts[0].id;
  assert.equal(now.length, 2); assert.ok(one.box.every((v, i) => Math.abs(v - [-500, -500, 500, 500][i]) < 60), `it lies where the part is: ${one.box.map(Math.round)}`);
  const change = (patch: Record<string, unknown>) => { changeTown(w, map, id, (t) => ({ ...t, parts: t.parts.map((p) => (p.id === part ? { ...p, ...patch } : p)) }), 'Changed'); return tonesKey(w, map); };
  assert.equal(change({ name: 'Downtown' }), key);
  const other = change({ way: 'lots' }); assert.notEqual(other, key);
  assert.notEqual(change({ rings: [square(-500, -500, 1400, 1000)] }), other);
});

test('new maps have the tones; a map made before them keeps the look it had', () => {
  const { w, map } = project(), of = () => flatOf(w.get('map_space', map)!)!.town;
  assert.ok(of() >= TONES_FROM);
  setFlat(w, map, { town: 1 }); assert.equal(of(), 1); assert.ok(of() < TONES_FROM);
});
