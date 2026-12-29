// The street net read from lines (D8030): junctions, stretches, blocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { netOf } from '../src/domain/flat-net.ts';

test('a grid of streets: junctions where they cross, the blocks between them', () => {
  const lines = [];
  for (let i = 0; i <= 3; i++) { lines.push({ geom: [i * 100, 0, i * 100, 300] }); lines.push({ geom: [0, i * 100, 300, i * 100] }); }
  const net = netOf(lines);
  assert.equal(net.junctions.length, 16);
  assert.equal(net.stretches.length, 24);
  assert.equal(net.blocks.length, 9);
  for (const b of net.blocks) { assert.ok(Math.abs(b.area - 10000) < 1e-6); assert.equal(b.ring.length, 8); assert.equal(b.lines.length, 4); }
  assert.ok(net.stretches.every((s) => !s.loose));
});

test('an end that stops short of a street is joined to it; a dead end is loose and bounds no block', () => {
  const net = netOf([
    { geom: [0, 0, 200, 0] }, { geom: [0, 100, 200, 100] }, { geom: [0, 0, 0, 100] }, { geom: [200, 0, 200, 100] },
    // (Stops 0.3 m short of the upper street: joined. The other ends in the middle of the block.)
    { geom: [100, 0, 100, 99.7] }, { geom: [50, 0, 50, 40] },
  ]);
  assert.equal(net.blocks.length, 2);
  assert.equal(net.stretches.filter((s) => s.loose).length, 1);
  assert.ok(net.junctions.some((j) => Math.abs(j.x - 100) < 1e-9 && Math.abs(j.y - 100) < 1e-9 && j.stretches.length === 3));
  const total = net.blocks.reduce((a, b) => a + b.area, 0);
  assert.ok(Math.abs(total - 20000) < 1e-6);
  // (Each side of a block knows its line.)
  for (const b of net.blocks) assert.ok(b.lines.every((l) => l >= 0 && l < 6));
});

test('a ring with a line across it falls into two blocks; a ring alone is one', () => {
  const ring = [0, 0, 100, 0, 100, 100, 0, 100, 0, 0];
  assert.equal(netOf([{ geom: ring }]).blocks.length, 1);
  const net = netOf([{ geom: ring }, { geom: [-20, 40, 120, 60] }]);
  assert.equal(net.blocks.length, 2);
  assert.ok(Math.abs(net.blocks.reduce((a, b) => a + b.area, 0) - 10000) < 1e-6);
  // (The line's ends outside the ring are loose.)
  assert.equal(net.stretches.filter((s) => s.loose).length, 2);
});

test('a bent street keeps its points between the junctions', () => {
  const net = netOf([{ geom: [0, 0, 100, 0] }, { geom: [0, 80, 100, 80] }, { geom: [0, 0, 0, 80] }, { geom: [100, 0, 100, 80] }, { geom: [40, 0, 55, 40, 45, 80] }]);
  assert.equal(net.blocks.length, 2);
  assert.ok(net.blocks.every((b) => b.ring.length === 10));
});

test('an outline that goes out along a street and back keeps the ground on its two sides apart (D8048)', () => {
  // (A town's edge, a road from it to a part inside, round that part and back; two more streets end on that road.)
  const road = [0, 50, 40, 50], part = [40, 50, 40, 40, 60, 40, 60, 60, 40, 60, 40, 50], edge = [0, 50, 0, 100, 100, 100, 100, 0, 0, 0, 0, 50];
  const net = netOf([{ geom: part }, { geom: road }, { geom: edge }, { geom: [...road.slice(2), ...road.slice(0, 2)] }, { geom: [20, 0, 20, 50] }, { geom: [20, 50, 20, 100] }], { reach: 0.5 });
  assert.deepEqual(net.blocks.map((b) => Math.round(b.area)).sort((a, b) => a - b), [400, 1000, 1000, 7600]);
});
