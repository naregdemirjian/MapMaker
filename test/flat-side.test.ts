// The side view (D420): what stands along a line, from the side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, addLevel, type Thing } from '../src/domain/flat.ts';
import { sideView, sideItemAt, SIDE_UNKNOWN } from '../src/domain/flat-side.ts';

test('the side view along a line: buildings within the band by distance, far to near; decks at their level', () => {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 2000, height: 2000, ground: false }).result;
  const deck = addLevel(w, sp, 'Deck', 8).result, tunnel = addLevel(w, sp, 'Tunnel', -6).result;
  const sq = (x: number, y: number, s: number) => [x - s, y - s, x + s, y - s, x + s, y + s, x - s, y + s];
  const [tower, house, far, away, behind] = addThings(w, sp, [
    { kind: 'building', name: 'Tower', props: { cls: 'hall', height: 120 }, geom: sq(100, 10, 15) },
    { kind: 'building', props: { cls: 'house' }, geom: sq(200, -20, 5) },
    { kind: 'building', props: { cls: 'house', floors: 4 }, geom: sq(110, 45, 6) },
    { kind: 'building', props: { cls: 'house', height: 30 }, geom: sq(300, 200, 10) },
    { kind: 'building', props: { cls: 'house', height: 30 }, geom: sq(-80, 0, 10) },
    { kind: 'road', props: { cls: 'road', lvl: deck, straight: true }, geom: [250, -300, 250, 300] },
    { kind: 'road', props: { cls: 'road', lvl: tunnel, straight: true }, geom: [300, 5, 480, 5] },
    { kind: 'road', props: { cls: 'road', straight: true }, geom: [0, 0, 500, 0] },
  ]).result;
  const v = sideView(w, sp, [0, 0, 500, 0], 60);
  assert.equal(v.length, 500);
  assert.equal(v.sea, null);
  assert.ok(v.ground.length > 500 && v.ground.every((h) => h === 0), 'no ground: level');
  const ids = v.items.map((i) => i.id);
  assert.ok(ids.includes(tower) && ids.includes(house) && ids.includes(far));
  assert.ok(!ids.includes(away), 'outside the band');
  assert.ok(!ids.includes(behind), 'before the line begins');
  const it = (id: string) => v.items.find((i) => i.id === id)!;
  assert.deepEqual([it(tower).a, it(tower).b, it(tower).base, it(tower).top], [85, 115, 0, 120]);
  assert.equal(it(tower).name, 'Tower');
  assert.equal(it(house).known, false);
  assert.equal(it(house).top, SIDE_UNKNOWN);
  assert.equal(it(far).top, 12, 'three metres a floor');
  // Far to near: the one at the left of the line (north here) first, the one at the right last.
  assert.ok(ids.indexOf(far) < ids.indexOf(tower) && ids.indexOf(tower) < ids.indexOf(house));
  // The deck crosses the line (seen end on); the tunnel runs along it, 6 m down; the road on the ground is no deck.
  const decks = v.items.filter((i) => i.kind === 'deck');
  assert.equal(decks.length, 2);
  const up = decks.find((d) => d.top === 8)!, down = decks.find((d) => d.top === -6)!;
  assert.ok(up.b - up.a <= 1.01 && Math.abs((up.a + up.b) / 2 - 250) < 0.01);
  assert.deepEqual([down.a, down.b, down.base], [300, 480, -7]);
  assert.equal(v.low, -7);
  assert.equal(v.high, 120);
  // What is at a place of the view.
  assert.equal(sideItemAt(v, 100, 60)?.id, tower);
  assert.equal(sideItemAt(v, 100, 121), null);
  assert.equal(sideItemAt(v, 100, 121, 2)?.id, tower);
  assert.equal(sideItemAt(v, 400, -6.5)?.kind, 'deck');
  // A filter (hidden layers, a year) leaves things out; a line of no length shows nothing.
  assert.ok(!sideView(w, sp, [0, 0, 500, 0], 60, (t: Thing) => t.id !== tower).items.some((i) => i.id === tower));
  assert.equal(sideView(w, sp, [5, 5, 5, 5], 60).items.length, 0);
  // Turned round, the near and the far change places.
  const back = sideView(w, sp, [500, 0, 0, 0], 60).items.map((i) => i.id);
  assert.ok(back.indexOf(house) < back.indexOf(tower) && back.indexOf(tower) < back.indexOf(far));
});
