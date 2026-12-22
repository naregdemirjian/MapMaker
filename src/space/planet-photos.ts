// Planets as photographed (D191): the Sun, the planets and the Moon drawn as spheres wrapped in Solar System Scope's
// pictures of them (CC BY 4.0, data/solar-textures), lit from the Sun, Saturn with its rings. Pictures of each
// sphere are made once for each size (sizes a fifth apart) and kept; the light is laid over them as they are drawn.

/** The picture of each body by its id on a solar system map (the Sun 0, the planets 1 to 8, the Moon 31). */
export const PHOTO_TEXTURES: Readonly<Record<number, string>> = {
  0: 'data/solar-textures/2k_sun.jpg', 1: 'data/solar-textures/2k_mercury.jpg', 2: 'data/solar-textures/2k_venus_atmosphere.jpg',
  3: 'data/solar-textures/2k_earth_daymap.jpg', 4: 'data/solar-textures/2k_mars.jpg', 5: 'data/solar-textures/2k_jupiter.jpg',
  6: 'data/solar-textures/2k_saturn.jpg', 7: 'data/solar-textures/2k_uranus.jpg', 8: 'data/solar-textures/2k_neptune.jpg',
  31: 'data/solar-textures/2k_moon.jpg',
};
export const RING_TEXTURE = 'data/solar-textures/2k_saturn_ring_alpha.png';
export const PHOTO_CREDIT = 'Pictures of the planets: Solar System Scope (solarsystemscope.com), CC BY 4.0';

export interface Pixels { data: Uint8ClampedArray; width: number; height: number }

/**
 * A sphere `d` pixels across wrapped in an equirectangular picture, seen from straight on, its middle at longitude
 * `lon0` (degrees): RGBA, clear outside the disc, the edge softened over a pixel.
 */
export function sphereImage(tex: Pixels, d: number, lon0 = 0): Uint8ClampedArray {
  const out = new Uint8ClampedArray(d * d * 4), R = d / 2, W = tex.width, H = tex.height, t = tex.data;
  for (let j = 0; j < d; j++) {
    const y = (R - (j + 0.5)) / R;
    for (let i = 0; i < d; i++) {
      const x = (i + 0.5 - R) / R, rr = x * x + y * y;
      if (rr >= 1 + 2 / d) continue;
      const z = Math.sqrt(Math.max(0, 1 - rr));
      const lon = Math.atan2(x, z) + (lon0 * Math.PI) / 180, lat = Math.asin(Math.max(-1, Math.min(1, y)));
      const u = ((((lon / (2 * Math.PI) + 0.5) % 1) + 1) % 1) * W, v = (0.5 - lat / Math.PI) * H;
      const k = (Math.min(H - 1, Math.max(0, Math.floor(v))) * W + Math.min(W - 1, Math.floor(u))) * 4, o = (j * d + i) * 4;
      out[o] = t[k]; out[o + 1] = t[k + 1]; out[o + 2] = t[k + 2];
      // (Soft at the rim: a pixel's share inside the disc.)
      out[o + 3] = Math.round(255 * Math.max(0, Math.min(1, (1 - Math.sqrt(rr)) * R + 0.5)));
    }
  }
  return out;
}

/**
 * Saturn's rings seen face on, `d` pixels across: the ring picture is a strip from the inner edge (left) to the
 * outer (right), its colour and clearness; `inner` and `outer` are the rings' radii as shares of half of `d`.
 */
export function ringImage(strip: Pixels, d: number, inner = 0.56, outer = 1): Uint8ClampedArray {
  const out = new Uint8ClampedArray(d * d * 4), R = d / 2, W = strip.width, row = Math.floor(strip.height / 2) * W;
  for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) {
    const r = Math.hypot(i + 0.5 - R, j + 0.5 - R) / R;
    if (r < inner || r > outer) continue;
    const k = (row + Math.min(W - 1, Math.floor(((r - inner) / (outer - inner)) * W))) * 4, o = (j * d + i) * 4;
    out[o] = strip.data[k]; out[o + 1] = strip.data[k + 1]; out[o + 2] = strip.data[k + 2]; out[o + 3] = strip.data[k + 3];
  }
  return out;
}

/** How `ballImage` lays a texture's grain: so many times finer than the texture itself, in bands of latitude this high, each turned on from the one below and melting into it over a quarter of their height. */
const GRAIN = 5, BAND = (100 * Math.PI) / 180, BAND_TURN = 2.4;
/** A texture's grain alone: how bright it is beside its own surroundings (some four degrees round), 1 on the whole; by its longitude and latitude (radians). */
function grainOf({ data: t, width: W, height: H }: Pixels): (lon: number, lat: number) => number {
  const w = Math.min(96, W), h = Math.min(48, H), sum = new Float64Array(w * h), n = new Uint32Array(w * h), bright = new Float32Array(W * H);
  for (let j = 0, p = 0; j < H; j++) for (let i = 0, row = Math.floor((j * h) / H) * w; i < W; i++, p++) {
    const v = (t[p * 4] + t[p * 4 + 1] + t[p * 4 + 2]) / 3, q = row + Math.floor((i * w) / W);
    bright[p] = v; sum[q] += v; n[q]++;
  }
  const round = Float32Array.from(sum, (v, i) => v / n[i]);
  const at = (a: Float32Array, aw: number, ah: number, lon: number, lat: number) => {
    const u = (lon / (2 * Math.PI) + 0.5) * aw - 0.5, v = Math.max(0, Math.min(ah - 1, (0.5 - lat / Math.PI) * ah - 0.5)), u0 = Math.floor(u), v0 = Math.floor(v), fu = u - u0, fv = v - v0;
    const i0 = ((u0 % aw) + aw) % aw, i1 = i0 + 1 === aw ? 0 : i0 + 1, r0 = v0 * aw, r1 = Math.min(ah - 1, v0 + 1) * aw;
    return (a[r0 + i0] * (1 - fu) + a[r0 + i1] * fu) * (1 - fv) + (a[r1 + i0] * (1 - fu) + a[r1 + i1] * fu) * fv;
  };
  return (lon, lat) => (at(bright, W, H, lon, lat) + 20) / (at(round, w, h, lon, lat) + 20);
}
/**
 * (D5000) A body's picture for the side-by-side row, `d` pixels across, seen from straight on, `turned` so far round
 * (radians): every point smoothed between the texture's four nearest, and a little beyond the rim the rim's own colours,
 * so that it can be cut out with a sharp edge at whatever size it is drawn. `rim`: only its right-hand part, from so far
 * out from the middle (in its radii), the texture's own grain laid over it finer and finer felt toward the rim: for a Sun
 * so large that only its edge is in view, whose picture alone is stretched soft there. Made row by row, as many at a time
 * as asked: a large one takes longer than a frame.
 */
export function ballRows(tex: Pixels, d: number, turned = 0, rim = 0): { wide: number; rows: (start: number, end: number) => Uint8ClampedArray } {
  const R = d / 2, from = rim ? Math.round(R * (1 + rim)) : 0, wide = d - from;
  const W = tex.width, H = tex.height, t = tex.data, most = 1 - 1 / d, per = W / (2 * Math.PI), grain = rim ? grainOf(tex) : null;
  const rows = (start: number, end: number) => {
    const out = new Uint8ClampedArray(wide * (end - start) * 4);
    for (let j = start; j < end; j++) {
      const y = Math.max(-most, Math.min(most, (R - (j + 0.5)) / R)), c = Math.sqrt(1 - y * y), x1 = Math.sqrt(Math.max(0, most * most - y * y)), lat = Math.asin(y);
      const v = Math.max(0, Math.min(H - 1, (0.5 - lat / Math.PI) * H - 0.5)), v0 = Math.floor(v), fv = v - v0, r0 = v0 * W, r1 = Math.min(H - 1, v0 + 1) * W;
      // (The grain's band here, and how much of the next one shows.)
      const at = (lat * GRAIN) / BAND, n = Math.floor(at + 0.5), f = at - n, k = Math.max(0, (Math.abs(f) - 0.375) / 0.25), other = k * k * (3 - 2 * k), side = f < 0 ? -1 : 1;
      const i0 = Math.max(0, Math.floor(R - Math.sqrt(Math.max(0, (R + 1.5) ** 2 - (R - (j + 0.5)) ** 2)) - 0.5)), i1 = d - 1 - i0;
      for (let i = Math.max(i0, from); i <= i1; i++) {
        const x = Math.max(-x1, Math.min(x1, (i + 0.5 - R) / R)), lon = Math.asin(Math.max(-1, Math.min(1, x / c))), u = (lon + turned) * per + W / 2 - 0.5;
        const f0 = Math.floor(u), fu = u - f0, a = ((f0 % W) + W) % W, b = a + 1 === W ? 0 : a + 1, o = ((j - start) * wide + i - from) * 4;
        let g = 1;
        if (grain) {
          g = grain(lon * GRAIN + n * BAND_TURN, f * BAND) * (1 - other);
          if (other > 0) g += grain(lon * GRAIN + (n + side) * BAND_TURN, (f - side) * BAND) * other;
          g = 1 + (Math.pow(g, 0.8) - 1) * Math.max(0, Math.min(1, (x - rim) / 0.15));
        }
        const w00 = (1 - fu) * (1 - fv) * g, w01 = fu * (1 - fv) * g, w10 = (1 - fu) * fv * g, w11 = fu * fv * g;
        const p = (r0 + a) * 4, q = (r0 + b) * 4, r = (r1 + a) * 4, s = (r1 + b) * 4;
        out[o] = t[p] * w00 + t[q] * w01 + t[r] * w10 + t[s] * w11;
        out[o + 1] = t[p + 1] * w00 + t[q + 1] * w01 + t[r + 1] * w10 + t[s + 1] * w11;
        out[o + 2] = t[p + 2] * w00 + t[q + 2] * w01 + t[r + 2] * w10 + t[s + 2] * w11;
        out[o + 3] = 255;
      }
    }
    return out;
  };
  return { wide, rows };
}
/** The whole of such a picture at once. */
export const ballImage = (tex: Pixels, d: number, turned = 0, rim = 0): Uint8ClampedArray => ballRows(tex, d, turned, rim).rows(0, d);

/** (D5000) Saturn's rings from their strip as the stops of a round gradient (from the inner edge, 0, to the outer, 1): sharp at any size. */
export function ringStops(strip: Pixels, n = 120): Array<[number, string]> {
  const W = strip.width, row = Math.floor(strip.height / 2) * W;
  return Array.from({ length: n }, (_, i) => {
    let r = 0, g = 0, b = 0, a = 0, m = 0;
    for (let x = Math.floor((i / n) * W); x < Math.max(Math.floor((i / n) * W) + 1, Math.floor(((i + 1) / n) * W)); x++) {
      const k = (row + Math.min(W - 1, x)) * 4, w = strip.data[k + 3];
      r += strip.data[k] * w; g += strip.data[k + 1] * w; b += strip.data[k + 2] * w; a += w; m++;
    }
    return [(i + 0.5) / n, a ? `rgba(${Math.round(r / a)},${Math.round(g / a)},${Math.round(b / a)},${(a / m / 255).toFixed(3)})` : 'rgba(0,0,0,0)'];
  });
}

/** The size a sphere's picture is made at for a disc `d` pixels across: one of sizes a fifth apart, at least 4. */
export const photoSize = (d: number) => Math.max(4, Math.round(Math.pow(1.2, Math.ceil(Math.log(Math.max(4, d)) / Math.log(1.2)))));
