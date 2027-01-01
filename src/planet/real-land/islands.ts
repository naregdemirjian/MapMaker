// Land from the real Earth (Map Studio, D4060): the islands of a ball, a planet's and the Earth's alike: each with its
// middle, its size and how it lies, so that a planet's island can be given a whole real island of about its size
// (choose.ts) and not a round cut out of some other land.
import { frameAt, toPlane } from './pieces.ts';

/** An island: its middle (degrees), its ground (km²), its half length and half breadth (km), the way its length runs (radians, anticlockwise from the east at its middle), how far its farthest ground lies from its middle (km) and how high its land stands (m, the mean). */
export interface Island { at: [number, number]; km2: number; long: number; wide: number; angle: number; reach: number; high: number }

/**
 * The islands of a ball between two sizes (km²), read on cells of longitude and latitude (`W` round the ball; some 10 km
 * on the Earth at 4096): lands joined across their cells' sides. Those beyond `maxLat` are left out.
 */
export function islandsOf(heightAt: (lon: number, lat: number) => number, radiusKm: number, least: number, most: number, W = 4096, maxLat = 80): Island[] {
  const H = W / 2, land = new Uint8Array(W * H), queue = new Int32Array(W * H), cell = ((Math.PI * radiusKm) / H) ** 2, out: Island[] = [];
  const latOf = (y: number) => 90 - ((y + 0.5) * 180) / H, lonOf = (x: number) => -180 + ((x + 0.5) * 360) / W, cos = Float64Array.from({ length: H }, (_, y) => Math.cos((latOf(y) * Math.PI) / 180));
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) land[k] = heightAt(lonOf(x), latOf(y)) > 0 ? 1 : 0;
  const xy = [0, 0];
  for (let s = 0; s < W * H; s++) {
    if (land[s] !== 1) continue;
    let head = 0, tail = 0, area = 0, edge = false;
    queue[tail++] = s; land[s] = 2;
    while (head < tail) {
      const k = queue[head++], x = k % W, y = (k - x) / W;
      area += cell * cos[y];
      if (Math.abs(latOf(y)) > maxLat) edge = true;
      // (Once it is too large it is only marked, not measured.)
      const l = y * W + ((x + W - 1) % W), r = y * W + ((x + 1) % W);
      if (land[l] === 1) { land[l] = 2; queue[tail++] = l; }
      if (land[r] === 1) { land[r] = 2; queue[tail++] = r; }
      if (y > 0 && land[k - W] === 1) { land[k - W] = 2; queue[tail++] = k - W; }
      if (y < H - 1 && land[k + W] === 1) { land[k + W] = 2; queue[tail++] = k + W; }
    }
    if (edge || area < least || area > most) continue;
    // Its middle: the mean of its cells' directions; then how it lies, on the flat plane round that.
    let sx = 0, sy = 0, sz = 0, high = 0;
    for (let q = 0; q < tail; q++) { const k = queue[q], x = k % W, y = (k - x) / W, lo = (lonOf(x) * Math.PI) / 180, w = cos[y]; sx += w * cos[y] * Math.cos(lo); sy += w * cos[y] * Math.sin(lo); sz += w * Math.sin((latOf(y) * Math.PI) / 180); high += w * heightAt(lonOf(x), latOf(y)); }
    const len = Math.hypot(sx, sy, sz), at: [number, number] = [(Math.atan2(sy, sx) * 180) / Math.PI, (Math.asin(sz / len) * 180) / Math.PI], f = frameAt(...at);
    let a = 0, b = 0, c = 0, ws = 0, reach = 0;
    for (let q = 0; q < tail; q++) {
      const k = queue[q], x = k % W, y = (k - x) / W, lo = (lonOf(x) * Math.PI) / 180, w = cos[y];
      toPlane(f, radiusKm, cos[y] * Math.cos(lo), cos[y] * Math.sin(lo), Math.sin((latOf(y) * Math.PI) / 180), xy);
      a += w * xy[0] * xy[0]; b += w * xy[0] * xy[1]; c += w * xy[1] * xy[1]; ws += w;
      reach = Math.max(reach, Math.hypot(xy[0], xy[1]));
    }
    a /= ws; b /= ws; c /= ws;
    // (A cell by itself still has its own breadth.)
    const own = cell / 12, mean = (a + c) / 2, diff = Math.hypot((a - c) / 2, b), l1 = mean + diff + own, l2 = Math.max(0, mean - diff) + own;
    out.push({ at, km2: area, long: 2 * Math.sqrt(l1), wide: 2 * Math.sqrt(l2), angle: 0.5 * Math.atan2(2 * b, a - c), reach: reach + Math.sqrt(cell) / 2, high: high / ws });
  }
  return out;
}
