// The Timeline page's small map (timeline-93, -94): folded down to its tab there, and filled from top to bottom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillingCamera, keptOnMap, defaultCamera, makeView } from '../src/render-engine/camera.ts';
import { canFoldGroup, VIEWER } from '../src/ui/shell/dock.ts';

test('the small map of the Earth fills its panel from top to bottom, and goes no further than a pole (timeline-94)', () => {
  const cam = { ...defaultCamera(), projection: 'equirectangular' as const, lon: 0, lat: 0, zoom: 0 };
  const W = 320, H = 300;
  const c = fillingCamera(cam, W, H);
  assert.ok(c.zoom > 0.9 && c.zoom < 1.05, `closed in to fill the height (${c.zoom})`);
  const v = makeView(c, W, H);
  const north = v.projection([0, 90])!, south = v.projection([0, -90])!;
  assert.ok(north[1] <= 0.5 && south[1] >= H - 0.5, 'the poles at or past the frame\'s edges: no band above or below');
  // Moved up to the pole: held where the top of the frame is the pole.
  const up = fillingCamera({ ...cam, lat: 85 }, W, H), vu = makeView(up, W, H);
  assert.ok(Math.abs(vu.projection([0, 90])![1]) < 1, 'the North Pole at the top edge');
  // Closer in than that, or a wide panel already filled: as it was.
  const close = { ...cam, zoom: 3 };
  assert.equal(fillingCamera(close, W, H), close);
  assert.equal(fillingCamera(cam, 1000, 300), cam);
  // Not for a globe or a flat map.
  const globe = { ...cam, projection: 'globe' as const };
  assert.equal(fillingCamera(globe, W, H), globe);
});

test('only on the Timeline page can the small map fold down to its tab (timeline-93)', () => {
  assert.equal(canFoldGroup([VIEWER], 'timeline'), true);
  assert.equal(canFoldGroup([VIEWER], 'history'), false);
  assert.equal(canFoldGroup(['groups', 'types'], 'history'), true);
});

test('(D665) a view brought to a place leaves no empty band over a pole, at the zoom it has', () => {
  const W = 1280, H = 928, cam = { ...defaultCamera(), lat: 35, lon: 84, zoom: 1.19 };
  const c = keptOnMap(cam, W, H), top = makeView(c, W, H).projection([84, 90])!;
  assert.equal(c.zoom, cam.zoom);
  assert.ok(top[1] <= 0.5 && top[1] > -1, `the pole at the frame's edge (${top[1]})`);
  // A place far from the poles, and a map less tall than the frame: as they are.
  const mid = { ...cam, lat: 5 }, whole = { ...cam, zoom: 0 };
  assert.equal(keptOnMap(mid, W, H), mid);
  assert.equal(keptOnMap(whole, W, H), whole);
});
