// Soft waves in space for the sky's maker (D1040): the fine shapes of what a cause has placed (the dust's clouds, the
// young stars' crowds) are drawn by lot from a seed, the same for the same seed always. No table repeats within any
// view: each size of wave is turned and moved against the one before.

/** A small lot: the same numbers for the same seed, always (0 to 1). */
export function lotOf(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A lot with a bell's spread about 0 (width 1). */
export function bellOf(lot: () => number): () => number {
  return () => {
    const u = Math.max(lot(), 1e-12), v = lot();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

/** A number from 0 to 1 for a whole-numbered place (for grain that must not depend on the order of work). */
export function hash3(i: number, j: number, k: number): number {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export type Waves = (x: number, y: number, z: number) => number;

/**
 * Waves one unit long, spread about 0 with width 1 (Perlin's gradient noise): smooth, and never the same along any
 * straight line.
 */
export function wavesOf(seed: number): Waves {
  const lot = lotOf(seed), p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(lot() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[256 + i] = p[i];
  // (The twelve ways from a cube's middle to its edges, four of them twice.)
  const GX = Float64Array.of(1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 1, 0, -1, 0);
  const GY = Float64Array.of(1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1);
  const GZ = Float64Array.of(0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1, 0, 1, 0, -1);
  return (x: number, y: number, z: number): number => {
    const xf = Math.floor(x), yf = Math.floor(y), zf = Math.floor(z);
    const X = xf & 255, Y = yf & 255, Z = zf & 255;
    x -= xf; y -= yf; z -= zf;
    const x1 = x - 1, y1 = y - 1, z1 = z - 1;
    const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const A = p[X] + Y, B = p[X + 1] + Y;
    const AA = p[A] + Z, AB = p[A + 1] + Z, BA = p[B] + Z, BB = p[B + 1] + Z;
    let g = p[AA] & 15; const n000 = GX[g] * x + GY[g] * y + GZ[g] * z;
    g = p[BA] & 15; const n100 = GX[g] * x1 + GY[g] * y + GZ[g] * z;
    g = p[AB] & 15; const n010 = GX[g] * x + GY[g] * y1 + GZ[g] * z;
    g = p[BB] & 15; const n110 = GX[g] * x1 + GY[g] * y1 + GZ[g] * z;
    g = p[AA + 1] & 15; const n001 = GX[g] * x + GY[g] * y + GZ[g] * z1;
    g = p[BA + 1] & 15; const n101 = GX[g] * x1 + GY[g] * y + GZ[g] * z1;
    g = p[AB + 1] & 15; const n011 = GX[g] * x + GY[g] * y1 + GZ[g] * z1;
    g = p[BB + 1] & 15; const n111 = GX[g] * x1 + GY[g] * y1 + GZ[g] * z1;
    const a0 = n000 + u * (n100 - n000), a1 = n010 + u * (n110 - n010), b0 = n001 + u * (n101 - n001), b1 = n011 + u * (n111 - n011);
    const c0 = a0 + v * (a1 - a0), c1 = b0 + v * (b1 - b0);
    return 3.6 * (c0 + w * (c1 - c0));
  };
}

/**
 * Bubbles by lot, about one to a unit of space, each 0.3 to 0.62 units in radius (so that neighbours meet and cross):
 * how far a place stands from the nearest bubble's skin. Space swept by young stars' winds and bursts has its gas
 * gathered in such skins: curved sheets, seen as arcs and lanes where the eye looks along them.
 */
export function wallsOf(seed: number): Waves {
  const s = seed | 0;
  return (x: number, y: number, z: number): number => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let best = 1e9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      let h = (Math.imul(xi + i, 374761393) + Math.imul(yi + j, 668265263) + Math.imul(zi + k, 1274126177) + s) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 16;
      const dx = xi + i + (h & 255) / 256 - x, dy = yi + j + ((h >>> 8) & 255) / 256 - y, dz = zi + k + ((h >>> 16) & 255) / 256 - z;
      const d = Math.abs(Math.sqrt(dx * dx + dy * dy + dz * dz) - (0.3 + 0.32 * ((h >>> 24) & 255) / 255));
      if (d < best) best = d;
    }
    return best;
  };
}
