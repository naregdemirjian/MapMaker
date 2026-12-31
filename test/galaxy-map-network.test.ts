// The lanes of a galaxy's 2D map as a network (D3066): how long legs and lines are, the ways between the capitals, where a leg runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Star } from '../src/space/catalogue.ts';
import { laneCurves, laneLines, type MapLane } from '../src/space/galaxy-map-draw.ts';
import { squaresOn } from '../src/space/galaxy-map-frame.ts';
import { networkOf, onLeg } from '../src/space/galaxy-map-network.ts';

const star = (id: number, x: number, y: number, z = 0): Star => ({ id, name: `S${id}`, x, y, z }) as Star;
const lane = (a: number, b: number): MapLane => ({ a, b, colour: null, progress: 1 });
const near = (a: number, b: number, by = 1e-6): void => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('a network: each line is as long as its legs, each leg as far as its two systems are apart, and its curve runs from the one to the other', () => {
  const all = [star(1, 0, 0), star(2, 3000, 4000, 1200), star(3, 9000, 4000), star(4, 9000, -8000), star(5, -500, 7000)], stars = new Map(all.map((s) => [s.id, s])), at = (id: number) => stars.get(id);
  // (one of the lanes is told the other way round than its line runs)
  const lanes = [lane(1, 2), lane(3, 2), lane(3, 4), lane(5, 2)], ends = [1, 4], net = networkOf(laneLines(lanes, at, new Set(ends), 12), lanes, laneCurves(lanes, at), stars, ends);
  assert.equal(net.lines.reduce((n, l) => n + l.legs.length, 0), lanes.length); assert.deepEqual(net.lines.map((l) => l.no), net.lines.map((_, i) => i + 1));
  for (const l of net.lines) {
    near(l.long, l.legs.reduce((a, q) => a + q.long, 0)); near(l.stops[l.stops.length - 1].far, l.long);
    l.legs.forEach((q, i) => { const a = stars.get(l.stops[i].id)!, b = stars.get(l.stops[i + 1].id)!, from = onLeg(q, 0), to = onLeg(q, 1); near(q.long, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); near(from[0], a.x); near(from[1], a.y); near(to[0], b.x); near(to[1], b.y); assert.ok(from[2] * (b.x - a.x) + from[3] * (b.y - a.y) > 0, 'it runs from the stop before to the next'); });
  }
});

test('a network: the way between two capitals is the shortest there is, the same both ways, and none where no lane leads', () => {
  let seed = 7; const lot = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32, all = Array.from({ length: 40 }, (_, i) => star(i + 1, 40000 * lot(), 40000 * lot(), 500 * lot())), stars = new Map(all.map((s) => [s.id, s])), at = (id: number) => stars.get(id);
  // (the last five are joined among themselves alone)
  const lanes: MapLane[] = []; for (let i = 0; i < 70; i++) { const a = 1 + Math.floor(35 * lot()), b = 1 + Math.floor(35 * lot()); if (a !== b) lanes.push(lane(a, b)); } lanes.push(lane(36, 37), lane(37, 38), lane(38, 39), lane(39, 40));
  const seats = [1, 9, 17, 25, 38], net = networkOf(laneLines(lanes, at, new Set(seats), 12), lanes, laneCurves(lanes, at), stars, seats), far = new Map<string, number>(); for (const s of all) far.set(`${s.id}|${s.id}`, 0);
  for (const l of lanes) { const a = stars.get(l.a)!, b = stars.get(l.b)!, d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); for (const q of [`${l.a}|${l.b}`, `${l.b}|${l.a}`]) far.set(q, Math.min(d, far.get(q) ?? Infinity)); }
  for (const m of all) for (const a of all) for (const b of all) { const d = (far.get(`${a.id}|${m.id}`) ?? Infinity) + (far.get(`${m.id}|${b.id}`) ?? Infinity); if (d < (far.get(`${a.id}|${b.id}`) ?? Infinity)) far.set(`${a.id}|${b.id}`, d); }
  net.seats.forEach((a, i) => net.seats.forEach((b, j) => { const want = far.get(`${a.id}|${b.id}`); if (want === undefined) assert.equal(net.between[i][j], null); else near(net.between[i][j]!, want, 1e-3); }));
  assert.ok(net.between.flat().some((v) => v === null), 'one of them no way leads to');
});

test('a square grid turned with the galaxy meets the sheet where a place there is so far across or up', () => {
  const edge = [18, 18, 1898, 1100] as const, middle = [700, 420] as const;
  for (const turn of [0, 0.3, 1.2, -2, Math.PI]) for (const q of squaresOn({ middle, turn }, edge, 85.7)) {
    const c = Math.cos(turn), s = Math.sin(turn), dx = q.x - middle[0], dy = q.y - middle[1]; near(q.up ? dx * s - dy * c : dx * c + dy * s, q.at * 85.7, 1e-3); assert.ok((q.side % 2 ? [edge[2], edge[0]][(q.side - 1) / 2] - q.x : [edge[1], edge[3]][q.side / 2] - q.y) < 1e-6);
  }
});
