// Connect (D398): a line that finds its own way between places.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, thingById, thingsOf } from '../src/domain/flat.ts';
import { sculptGround } from '../src/domain/flat-ground.ts';
import { connectGround, connectWay, connectBox, connectOnMap, type ConnectAsk } from '../src/domain/flat-connect.ts';

const project = (ground = false) => { const w = new World(); cmd.seedProject(w, 'Connect'); const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground }).result; return { w, id }; };
const BOUNDS: [number, number, number, number] = [-4000, -3000, 4000, 3000];
const ask = (o: Partial<ConnectAsk> = {}): ConnectAsk => ({ water: 'bridge', steep: 6, offBuilt: true, alt: 0, width: 8, ...o });
const inBox = (line: number[], b: number[]) => { for (let s = 0; s + 3 < line.length; s += 2) for (let q = 0; q <= 50; q++) { const x = line[s] + ((line[s + 2] - line[s]) * q) / 50, y = line[s + 1] + ((line[s + 3] - line[s + 1]) * q) / 50; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; } return false; };

test('open flat ground: a straight line, through the places in their order; laid as one line of the kind', () => {
  const { w, id } = project();
  const pts = [-1000, 0, 1000, 300];
  const way = connectWay(connectGround(w, id, connectBox(pts, BOUNDS), true), pts, ask())!;
  assert.deepEqual(way.line, pts);
  assert.ok(Math.abs(way.length - Math.hypot(2000, 300)) < 0.01 && way.over === 0 && way.steepest === 0);
  const three = [-1000, 0, 0, 800, 1200, -200];
  assert.deepEqual(connectWay(connectGround(w, id, connectBox(three, BOUNDS), true), three, ask())!.line, three);
  assert.equal(connectWay(connectGround(w, id, connectBox(pts, BOUNDS), true), [5, 5], ask()), null);
  const n = thingsOf(w, id).length;
  const r = connectOnMap(w, id, way, 'main', { width: 20 });
  const t = thingById(w, r.result[0])!;
  assert.deepEqual([t.kind, t.props.cls, t.props.width, t.props.bridges, t.geom], ['road', 'main', 20, true, pts]);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingsOf(w, id).length, n);
});

test('water as the kind says: round a lake, over a river where it is narrow; a kind that runs on goes straight', () => {
  const { w, id } = project();
  const lake = [-300, -300, 300, 300];
  addThings(w, id, [{ kind: 'lake', geom: [-300, -300, 300, -300, 300, 300, -300, 300] }, { kind: 'river', props: { source: 40, mouth: 40 }, geom: [1500, -3000, 1500, 3000] }]);
  const pts = [-1000, 0, 1000, 0, 2500, 400], g = connectGround(w, id, connectBox(pts, BOUNDS), true);
  const bridge = connectWay(g, pts, ask())!;
  // Round the lake, with room (not along its very edge); over the river, the short way across (40 m wide).
  assert.ok(!inBox(bridge.line, [lake[0] - 3, lake[1] - 3, lake[2] + 3, lake[3] + 3]));
  assert.ok(bridge.line.some((v, i) => i % 2 === 1 && Math.abs(v) > 315));
  assert.ok(bridge.over >= 35 && bridge.over <= 60, `over the river ${bridge.over}`);
  assert.ok(bridge.length > 3600 && bridge.length < 3800);
  // (Through the places: the second is on the line.)
  assert.ok(bridge.line.some((v, i) => i % 2 === 0 && v === 1000 && bridge.line[i + 1] === 0));
  const ferry = connectWay(g, pts, ask({ water: 'none' }))!;
  assert.deepEqual(ferry.line, pts);
  assert.ok(ferry.over > 600 && ferry.over < 680);
  // A tunnel costs more than a bridge: it too goes round the lake.
  assert.ok(!inBox(connectWay(g, pts, ask({ water: 'tunnel' }))!.line, lake));
});

test('off buildings, with room; or through them if asked', () => {
  const { w, id } = project();
  addThings(w, id, [{ kind: 'building', props: { cls: 'house' }, geom: [-100, -150, 100, -150, 100, 150, -100, 150] }]);
  const pts = [-600, 0, 600, 0], g = connectGround(w, id, connectBox(pts, BOUNDS), true);
  const round = connectWay(g, pts, ask())!;
  assert.ok(!inBox(round.line, [-105, -155, 105, 155]) && round.line.length > 4 && round.length < 1350);
  assert.deepEqual(connectWay(connectGround(w, id, connectBox(pts, BOUNDS), false), pts, ask({ offBuilt: false }))!.line, pts);
});

test('round a hill: no steeper than it likes; straight over it when it may go anywhere; another way on the other side', () => {
  const { w, id } = project(true);
  for (let k = 0; k < 6; k++) sculptGround(w, id, { brush: 'raise', points: [[0, 0]], radius: 700, strength: 60 });
  const pts = [-1500, 0, 1500, 0], g = connectGround(w, id, connectBox(pts, BOUNDS), true);
  const over = connectWay(g, pts, ask({ steep: 0 }))!;
  assert.deepEqual(over.line, pts);
  assert.ok(over.steepest > 40 && over.climb > 300);
  const round = connectWay(g, pts, ask({ steep: 6 }))!;
  assert.ok(round.steepest < 6 && round.climb < 30 && round.length > 3100 && round.length < 3500);
  const side = (line: number[]) => { let m = 0; for (let i = 1; i < line.length; i += 2) if (Math.abs(line[i]) > Math.abs(m)) m = line[i]; return m; };
  assert.ok(Math.abs(side(round.line)) > 500);
  const other = connectWay(g, pts, ask({ steep: 6, alt: 1 }))!;
  assert.ok(Math.sign(side(other.line)) === -Math.sign(side(round.line)) && Math.abs(side(other.line)) > 500);
  // The same asked again gives the same way.
  assert.deepEqual(connectWay(g, pts, ask({ steep: 6 }))!.line, round.line);
});
