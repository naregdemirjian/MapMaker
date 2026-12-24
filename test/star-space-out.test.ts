// (D6016) Deep space in pictures that leave the screen: how a large picture is cut into tiles, and that a tile is the
// whole picture's own part (the same map, far sky, corners and camera; dust on one net of points shared by all tiles).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ONE_GO, TILE_W, TILE_H, oneGo, tilesOf, tilesIn, tileAt, partFrame, tileDust, tileRoom } from '../src/render-engine/star-space-out.ts';
import type { SpaceFrame } from '../src/render-engine/star-space.ts';

/** A flat picture W by H of a map turned by `turn` degrees, `p` points to a light-year. */
function flat(W: number, H: number, p: number, turn = 0): SpaceFrame {
  const c = Math.cos((turn * Math.PI) / 180), s = Math.sin((turn * Math.PI) / 180);
  return { w: W, h: H, map: [p * c, p * s, p * s, -p * c, W / 2 + 13.25, H / 2 - 7.5], unit: W / 1274, middle: [W / 2, H / 2], half: [W / 2, H / 2], skyAt: [120.5, -33.25], skyTurn: [c, s, -s, c] };
}
const onPicture = (f: SpaceFrame, x: number, y: number): [number, number] => [f.map[0] * x + f.map[2] * y + f.map[4], f.map[1] * x + f.map[3] * y + f.map[5]];
const skyOf = (f: SpaceFrame, px: number, py: number): [number, number] => [f.skyAt[0] + (f.skyTurn[0] * px + f.skyTurn[2] * py) / f.unit, f.skyAt[1] + (f.skyTurn[1] * px + f.skyTurn[3] * py) / f.unit];

test('a picture within the limit is worked out in one go; a larger or a wider one in tiles', () => {
  assert.ok(oneGo(1916, 1118, 8192) && oneGo(2560, 1440, 8192));
  assert.ok(!oneGo(3840, 2160, 8192), 'a 4K frame is made in tiles');
  assert.ok(!oneGo(9000, 400, 8192), 'so is one wider than the card can draw, however few its points');
  assert.ok(2048 * 2048 <= ONE_GO);
});

test('the tiles cover the picture, none larger than the limit, and none is left out', () => {
  for (const [W, H] of [[3840, 2160], [8000, 4500], [2548, 1940], [9000, 400], [4961, 7016], [30000, 20000]]) {
    const t = tilesOf(W, H);
    assert.ok(t.tw <= TILE_W && t.th <= TILE_H, `${W}x${H}: a tile is ${t.tw}x${t.th}`);
    assert.ok(t.nx * t.tw >= W && t.ny * t.th >= H && (t.nx - 1) * t.tw < W && (t.ny - 1) * t.th < H, `${W}x${H}: the tiles cover it, and no row or column of them lies outside`);
    assert.deepEqual(tilesIn(t, [0, 0, W, H]), Array.from({ length: t.nx * t.ny }, (_, i) => i), 'the whole picture shows every tile');
    const last = tileAt(t, t.nx * t.ny - 1);
    assert.ok(last.x < W && last.y < H && last.x + last.w >= W && last.y + last.h >= H);
  }
});

test('a strip of a picture shows only the tiles it crosses', () => {
  const t = tilesOf(8000, 4500);   // 4 across, 5 down, each 2000 by 900
  assert.deepEqual([t.nx, t.ny, t.tw, t.th], [4, 5, 2000, 900]);
  assert.deepEqual(tilesIn(t, [0, 0, 8000, 900]), [0, 1, 2, 3], 'a strip that ends at a seam does not touch the next row');
  assert.deepEqual(tilesIn(t, [0, 700, 8000, 900]), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(tilesIn(t, [2100, 950, 100, 100]), [5]);
  assert.deepEqual(tilesIn(t, [0, 4400, 8000, 100]), [16, 17, 18, 19]);
  assert.deepEqual(tilesIn(t, [0, 0, 0, 0]), [], 'nothing shows: no tile');
});

test('a tile is the picture\'s own part: the same place of the map, of the far sky and of the corners at every point', () => {
  for (const turn of [0, 33]) {
    const f = flat(5096, 3880, 41.7, turn), t = tilesOf(f.w, f.h);
    for (const i of [0, 3, t.nx * t.ny - 1]) {
      const at = tileAt(t, i), part = partFrame(f, at.x, at.y, at.w, at.h);
      assert.deepEqual([part.w, part.h, part.unit, part.half], [at.w, at.h, f.unit, f.half], 'its own size; the same scale, and the corners of the whole picture');
      for (const [x, y] of [[0, 0], [-31.5, 12.25], [18, -44]]) {
        const whole = onPicture(f, x, y), own = onPicture(part, x, y);
        assert.ok(Math.abs(own[0] + at.x - whole[0]) < 1e-9 && Math.abs(own[1] + at.y - whole[1]) < 1e-9, 'a place of the map lies where it does on the whole picture');
      }
      for (const [px, py] of [[0, 0], [100.5, 7], [at.w, at.h]]) {
        const whole = skyOf(f, at.x + px, at.y + py), own = skyOf(part, px, py);
        assert.ok(Math.abs(own[0] - whole[0]) < 1e-9 && Math.abs(own[1] - whole[1]) < 1e-9, 'the far sky is the same behind it');
      }
      assert.ok(Math.abs(part.middle[0] + at.x - f.middle[0]) < 1e-9 && Math.abs(part.middle[1] + at.y - f.middle[1]) < 1e-9, 'the corners darken from the whole picture\'s middle');
    }
  }
});

test('in 3D a tile keeps the camera, moved to its own corner, and the far sky is left to each line of sight', () => {
  const deep = { target: [1, 2, 0] as [number, number, number], right: [1, 0, 0] as [number, number, number], up: [0, 0.8, 0.6] as [number, number, number], toward: [0, -0.6, 0.8] as [number, number, number], near: 0.01, scale: 30, cx: 2548, cy: 1940, radius: 50 };
  const f: SpaceFrame = { ...flat(5096, 3880, 30), skyTurn: [1, 0, 0, 1], deep };
  const part = partFrame(f, 1699, 970, 1699, 970);
  assert.deepEqual([part.deep!.cx, part.deep!.cy], [2548 - 1699, 1940 - 970]);
  assert.deepEqual([part.deep!.scale, part.deep!.near, part.deep!.target, part.deep!.toward], [30, 0.01, deep.target, deep.toward]);
  assert.deepEqual(part.skyAt, f.skyAt);
});

test('the dust maps of the tiles lie on one net of points, a point of dust to a point of the picture, with room for the blur', () => {
  for (const turn of [0, 180, 27]) {
    const f = flat(5096, 3880, 41.7, turn), t = tilesOf(f.w, f.h), room = tileRoom(f.unit);
    const p = 41.7, sizes = new Set<string>();
    let x0 = NaN, y0 = NaN;
    for (let i = 0; i < t.nx * t.ny; i++) {
      const at = tileAt(t, i), d = tileDust(f, at.x, at.y, at.w, at.h, room);
      assert.ok(Math.abs(d.ppl - p) < 1e-9 && Math.abs(d.w - d.cols / p) < 1e-9 && Math.abs(d.h - d.rows / p) < 1e-9);
      sizes.add(`${d.cols}x${d.rows}`);
      // One net: every dust map starts a whole number of points from every other.
      if (Number.isNaN(x0)) { x0 = d.x; y0 = d.y; }
      const ox: number = (d.x - x0) * p, oy: number = (d.y - y0) * p;
      assert.ok(Math.abs(ox - Math.round(ox)) < 1e-6 && Math.abs(oy - Math.round(oy)) < 1e-6, `turned ${turn}: tile ${i} lies on the net (${ox}, ${oy})`);
      // Room: every corner of the tile lies at least `room` points inside its dust map.
      const m = f.map, det = m[0] * m[3] - m[1] * m[2];
      for (const [px, py] of [[at.x, at.y], [at.x + at.w, at.y], [at.x, at.y + at.h], [at.x + at.w, at.y + at.h]]) {
        const dx = px - m[4], dy = py - m[5], lx = (m[3] * dx - m[2] * dy) / det, ly = (-m[1] * dx + m[0] * dy) / det;
        assert.ok((lx - d.x) * p >= room && (d.x + d.w - lx) * p >= room && (ly - d.y) * p >= room && (d.y + d.h - ly) * p >= room, 'room round the tile');
      }
    }
    assert.equal(sizes.size, 1, `turned ${turn}: every tile's dust map has the same size (${[...sizes]})`);
    if (turn % 180 === 0) { const [c, r] = [...sizes][0].split('x').map(Number); assert.ok(c <= t.tw + 2 * room + 3 && r <= t.th + 2 * room + 3, 'no larger than the tile and its room'); }
  }
});

test('the room round a tile grows with the picture: the narrow blur is as wide on the map at any size', () => {
  assert.ok(tileRoom(1) >= 6 && tileRoom(8) > tileRoom(4) && tileRoom(4) > tileRoom(2));
  assert.ok(tileRoom(6.3) >= Math.ceil(4 * 1.3 * 6.3), 'four times the blur\'s width and more');
});
