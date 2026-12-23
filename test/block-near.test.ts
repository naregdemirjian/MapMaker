/** Where a path's lines lie at all (D9021): what is drawn of the coast is drawn only there, so no line may be left out. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BlockPath, type DeviceRect } from '../src/render-engine/blocks.ts';

const at = (a: number, d: number, e: number, f: number, b = 0) => ({ a, b, c: -b, d, e, f }) as unknown as DOMMatrix;
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** The distance from a point to a stretch of line. */
function away(x: number, y: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l)) : 0;
  return Math.hypot(x - x0 - u * dx, y - y0 - u * dy);
}

test('every pixel a line comes near is in the parts told, whatever the view and the line', () => {
  for (let n = 0; n < 60; n++) {
    const p = new BlockPath([-50, -20, 750, 480]), lines: number[][] = [], reach = 1 + rnd() * 12;
    for (let k = 0; k < 4; k++) {
      // (Long straight stretches too, level and upright ones, and some that leave the sheet.)
      const pts = [rnd() * 900 - 100, rnd() * 600 - 60], closed = rnd() < 0.4, step = rnd() < 0.3 ? 400 : 30;
      for (let i = 0; i < 12; i++) { const j = pts.length - 2, way = rnd(); pts.push(pts[j] + (way < 0.15 ? 0 : (rnd() - 0.5) * 2 * step), pts[j + 1] + (way > 0.85 ? 0 : (rnd() - 0.5) * 2 * step)); }
      p.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
      if (closed) { p.closePath(); pts.push(pts[0], pts[1]); }
      lines.push(pts);
    }
    p.moveTo(0, 0);
    const s = 0.5 + rnd() * 2, t = at(s, s, rnd() * 80 - 40, rnd() * 80 - 40);
    const rects: DeviceRect[] = [[20, 30, 300, 200], [400, 10, 90, 400], [100, 300, 60, 60]];
    const got = p.near(t, rects, reach)!;
    for (const [rx, ry, rw, rh] of rects) for (let y = ry; y < ry + rh; y += 7) for (let x = rx; x < rx + rw; x += 7) {
      const px = (x + 0.5 - t.e) / s, py = (y + 0.5 - t.f) / s;
      if (px < -50 || py < -20 || px > 750 || py > 480) continue; // (beyond the sheet nothing is drawn)
      const near = lines.some((l) => { for (let i = 2; i < l.length; i += 2) if (away(px, py, l[i - 2], l[i - 1], l[i], l[i + 1]) < reach) return true; return false; });
      if (near) assert.ok(got.some((q) => x >= q[0] && y >= q[1] && x < q[0] + q[2] && y < q[1] + q[3]), `a line by ${x}, ${y} left out (${n})`);
    }
    for (const q of got) assert.ok(rects.some((r) => q[0] >= r[0] && q[1] >= r[1] && q[0] + q[2] <= r[0] + r[2] && q[1] + q[3] <= r[1] + r[3]), 'only within what is being drawn');
  }
});

test('no line near: no part; a turned view: not known', () => {
  const p = new BlockPath([0, 0, 640, 640]);
  p.moveTo(10, 10); p.lineTo(60, 40); p.moveTo(0, 0);
  assert.deepEqual(p.near(at(1, 1, 0, 0), [[300, 300, 200, 200]], 8), []);
  assert.ok(p.near(at(1, 1, 0, 0), [[0, 0, 200, 200]], 8)!.length > 0);
  assert.equal(p.near(at(1, 1, 0, 0, 0.2), [[0, 0, 200, 200]], 8), null);
});
