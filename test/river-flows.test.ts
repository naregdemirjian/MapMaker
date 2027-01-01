// (Map Studio, D4067) A planet's rivers drawn by the water they carry (src/render-engine/river-flows.ts): which show
// on a map of a size, how thick, and no stubs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leastFlowDrawn, flowWidthPx, leastClassShown, classOfFlow, classFlow, classWidthPx, linesShown, LEAST_PX, MOST_PX, FULL_FLOW, STUB_PX, CLASSES } from '../src/render-engine/river-flows.ts';
import { riverWidth, RIVER_MIN_FLOW } from '../src/terrain/rivers.ts';

/** Metres to a pixel (of a 1920-wide frame) of the plain view at the user's size (1,916 wide), at a zoom. */
const mppAt = (zoom: number) => (111195 / ((0.96 * 1916) / 360 * 2 ** zoom)) * (1916 / 1920);

test('from afar only the truly great rivers show; closer in, all of them', () => {
  const far = leastFlowDrawn(mppAt(0));
  assert.ok(far > 8000 && far < 12000, `the whole planet: rivers of some 10,000 m³/s, not ${Math.round(far)}`);
  assert.ok(Math.abs(leastFlowDrawn(mppAt(1)) / far - 0.25) < 0.01, 'a doubling of the zoom lets in a quarter of the flow');
  assert.equal(leastFlowDrawn(mppAt(3.5)), RIVER_MIN_FLOW);
  assert.equal(leastFlowDrawn(mppAt(9)), RIVER_MIN_FLOW);
  assert.equal(leastFlowDrawn(Infinity), Infinity);
  assert.equal(flowWidthPx(5000, mppAt(0)), 0, 'a Danube is not drawn on the whole planet');
  assert.ok(flowWidthPx(20000, mppAt(0)) > 0);
  assert.equal(leastClassShown(mppAt(4)), 0);
  assert.ok(classFlow(leastClassShown(mppAt(0))) >= far && classFlow(leastClassShown(mppAt(0)) - 1) < far);
});

test('a river is as thick as its water asks, in the Earth map\'s range of widths', () => {
  const mpp = mppAt(4);
  assert.equal(flowWidthPx(RIVER_MIN_FLOW, mpp), LEAST_PX, 'the least river: a hair line');
  assert.equal(flowWidthPx(FULL_FLOW, mpp), MOST_PX);
  assert.equal(flowWidthPx(60000, mpp), MOST_PX, 'no thicker than the Earth map\'s thickest while the true width is less');
  let was = 0;
  for (let q = RIVER_MIN_FLOW; q < 1e5; q *= 1.3) { const w = flowWidthPx(q, mpp); assert.ok(w >= was, 'never thinner with more water'); was = w; }
  // (By the square root of the flow, as the true width is: a quarter of the water, half the width.)
  assert.ok(Math.abs(flowWidthPx(FULL_FLOW / 2, mpp) / MOST_PX - Math.SQRT1_2) < 1e-9);
  // (A river keeps its width from zoom to zoom.)
  assert.equal(flowWidthPx(3000, mppAt(1)), flowWidthPx(3000, mppAt(4)));
  assert.ok(flowWidthPx(3000, mppAt(1)) > 0);
  // (Close in: the true width, where that is more.)
  const close = mppAt(8);
  assert.ok(Math.abs(flowWidthPx(20000, close) - riverWidth(20000) / close) < 1e-9);
  assert.ok(flowWidthPx(20000, close) > MOST_PX);
  assert.equal(flowWidthPx(RIVER_MIN_FLOW, mppAt(5)), LEAST_PX, 'a small river stays a hair line until its true width is more');
  for (let c = 0; c < CLASSES; c++) assert.ok(classOfFlow(classFlow(c)) === c && classWidthPx(c, mpp) >= LEAST_PX);
});

test('no stubs: a line of which little would show is left out, unless a river that shows runs into it', () => {
  // A stem of 10° along the equator carrying 400 m³/s, a short side stream (0.2°) and a long tributary (4°) that runs
  // into a short coastal river (0.3° to the sea).
  const line = (from: [number, number], to: [number, number], n: number) => Array.from({ length: n + 1 }, (_, k) => [from[0] + ((to[0] - from[0]) * k) / n, from[1] + ((to[1] - from[1]) * k) / n]);
  const stem = line([0, 0], [10, 0], 100), side = line([5, 0.2], [5, 0], 2), coastal = line([20, 0.3], [20, 0], 3), tributary = line([24, 0.1], [20, 0.1], 40);
  tributary[tributary.length - 1] = coastal[1];
  const rivers = { lines: { type: 'MultiLineString' as const, coordinates: [stem, side, coastal, tributary] }, flows: [stem.map(() => 400), side.map(() => 200), coastal.map((_, k) => (k ? 700 : 200)), tributary.map(() => 500)] };
  const all = linesShown(rivers, 0, 0);
  assert.deepEqual([...all], [1, 1, 1, 1]);
  // (A stub of 60 km: the side stream (22 km) is out; the coastal river (33 km) stays, because the tributary runs into it.)
  const some = linesShown(rivers, 0, 60);
  assert.equal(some[0], 1); assert.equal(some[1], 0); assert.ok(some[2] > 0); assert.equal(some[3], 1);
  // (With only water of some 450 m³/s and more showing: the stem is out, the tributary and the end of the coastal river stay.)
  const great = linesShown(rivers, classOfFlow(460), 60);
  assert.equal(great[0], 0); assert.equal(great[1], 0); assert.ok(great[2] > 0); assert.equal(great[3], 1);
  assert.ok(STUB_PX > 0);
});
