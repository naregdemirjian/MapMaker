// The small pictures of the Realistic look of every kind but the nuclear strike (D13007), for the row that picks a look:
// a small piece of hilly ground, and on it the thing itself. A sudden one (an earthquake, an eruption, an impact, an
// accident) by the map's very drawing of it, at one moment of its play; a slow one (a flood, a fire, a drought) in the
// colours of its dress, worked out here point by point. The parts switched off are left out and the colours are the
// ones chosen, so that the picture is of the look as it is set.
import { accidentKm, eruptionKm, impactKm, isSlow, quakeKm, usualColour, type RealColourKey } from '../domain/disaster-real.ts';
import { partOf, type LookStyle } from '../domain/disaster-looks.ts';
import type { DisasterId } from '../domain/disasters.ts';
import { drawReal } from './disaster-real.ts';
import { NOISE, noiseData, RealLayers, realGL } from './disaster-real-gl.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type RGB = [number, number, number];
const rgb = (c: string): RGB => [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], times = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

let noise: Uint8Array | null = null;
/** Unevenness (0 to 1) at a place of the repeating picture of it, whose lumps are a quarter of it wide and finer. */
function lot(x: number, y: number): number {
  const a = noise ?? (noise = noiseData()), N = NOISE, u = x * N, v = y * N, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, at = (p: number, q: number) => a[(((j + q) % N + N) % N) * N + (((i + p) % N + N) % N)];
  return ((at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t) / 255;
}

/** The moment of its play each sudden one is shown at, its size, how much of the ground is seen (km from top to bottom), and where on the picture its place is. */
const SHOWN: Partial<Record<DisasterId, { size: number; sec: number; km: number; wind: number; at: [number, number]; seed: number }>> = {
  earthquake: { size: 7.2, sec: 2.7, km: 0.66 * quakeKm(7.2).fault, wind: 0.95, at: [0.5, 0.5], seed: 5 },
  volcano: { size: 5, sec: 3.6, km: 2.15 * eruptionKm(5).cloud, wind: 1.05, at: [0.46, 0.54], seed: 3 },
  meteor: { size: 500, sec: 2.7, km: 3.5 * impactKm(500).thrown, wind: 1.05, at: [0.5, 0.5], seed: 3 },
  accident: { size: 5200, sec: 2.2, km: 4.4 * accidentKm(5200).burst, wind: 1.05, at: [0.44, 0.56], seed: 3 },
};

/** Draws a kind's Realistic look small, over the whole of `w` × `h`. */
export function drawRealPicture(ctx: Ctx, w: number, h: number, kind: DisasterId, style?: LookStyle): void {
  const im = ctx.createImageData(w, h), d = im.data, colour = (k: RealColourKey) => rgb(style?.[k] ?? usualColour(kind, k) ?? '#808080'), part = (id: Parameters<typeof partOf>[1]) => partOf(style, id);
  // (Heights: broad hills with smaller ones on them; the light from the north-west.)
  const S = 0.42 / h, height = (x: number, y: number) => lot(x * S + 0.31, y * S + 0.12) + 0.4 * lot(2.3 * x * S + 0.7, 2.3 * y * S + 0.45), step = h / 60;
  // A river's valley across the picture, for a flood's water to stand in.
  const river = (x: number) => h * (0.56 - 0.2 * Math.sin((x / w) * 4.4 + 0.5) - 0.12 * (x / w - 0.5));
  const slow = isSlow(kind);
  const fire = kind === 'wildfire' ? colour('fireColour') : null, land = slow ? colour('groundColour') : null;
  // (A fire's embers: small points strewn by lot.)
  const coals = new Float32Array(fire ? w * h : 0);
  if (fire) for (let i = 0, st = 77; i < 190; i++) {
    const next = () => { st = (Math.imul(st, 1103515245) + 12345) >>> 0; return (st >>> 8) / 16777216; };
    const cx = next() * w, cy = next() * h, r = h * (0.006 + 0.008 * next()), b = 0.5 + 0.5 * next();
    for (let y = Math.max(0, Math.floor(cy - 2 * r)); y <= Math.min(h - 1, cy + 2 * r); y++) for (let x = Math.max(0, Math.floor(cx - 2 * r)); x <= Math.min(w - 1, cx + 2 * r); x++) coals[y * w + x] = Math.max(coals[y * w + x], b * sm(1.6, 0.4, Math.hypot(x - cx, y - cy) / r));
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const lit = clamp(0.5 + 1.9 * (height(x + step, y + step) - height(x - step, y - step))), green: RGB = mix([0.30, 0.355, 0.245], [0.40, 0.42, 0.29], lot(x * S * 1.7 + 0.2, y * S * 1.7 + 0.9));
    let c = times(green, 0.62 + 0.76 * lit);
    if (slow && land) {
      // How far from the middle, its edge bent by lot: 1 at the edge.
      const dx = (x - 0.5 * w) / (0.42 * h), dy = (y - 0.5 * h) / (0.36 * h), bend = lot(x * 0.5 / h + 0.13, y * 0.5 / h + 0.63) - 0.5, fine = lot(2.6 * x / h + 0.4, 2.6 * y / h + 0.2) - 0.5, r = Math.hypot(dx, dy) * (1 + 0.62 * bend + 0.1 * fine), L = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
      if (kind === 'drought') {
        const a = 0.92 * sm(1.18, 0.55, r + 0.3 * fine) * Math.min(1, part('dry')), t = land, k = (0.14 + 0.92 * L) / Math.max(0.05, 0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2]) * (1 + 0.5 * fine);
        c = mix(c, times(t, 1.2 * k), a);
        const veil = 0.3 * part('dust') * sm(0.9, 0.3, r) * sm(0.5, 0.75, bend + 0.5);
        c = mix(c, [0.86, 0.75, 0.55], Math.min(1, veil));
      } else if (kind === 'wildfire' && fire) {
        const inside = sm(1.02, 0.97, r), px = (1 - r) * 0.36 * h / (h / 54), black = times(land, 0.9 + 1.2 * (fine + 0.5) * 0.5);
        c = mix(c, [black[0] + 0.17 * c[0], black[1] + 0.17 * c[1], black[2] + 0.17 * c[2]], 0.94 * inside * Math.min(1, part('ground')));
        // (Its edge: a thin bright line, flaring here and dying down there, its glow on both sides; embers behind it.)
        const alive = 0.45 + 0.75 * sm(-0.12, 0.2, lot(1.3 * x / h + 0.6, 1.3 * y / h + 0.1) - 0.5), line = Math.exp(-((px / 0.75) ** 2)) * alive * part('fires'), glow = 0.55 * Math.exp(-Math.abs(px) / 3.4) * alive * part('fires');
        const ember = part('embers') * coals[y * w + x] * inside * Math.exp(-Math.max(0, px) / 9);
        c = [c[0] + (1 - c[0]) * Math.min(1, glow * fire[0] + ember * fire[0]), c[1] + (1 - c[1]) * Math.min(1, 0.72 * glow * fire[1] + 0.7 * ember * fire[1]), c[2] + (1 - c[2]) * Math.min(1, 0.5 * glow * fire[2] + 0.3 * ember * fire[2])];
        c = mix(c, mix(fire, [1, 0.95, 0.76], sm(0.55, 1, line)), Math.min(1, line));
      } else if (kind === 'flood') {
        // (The low ground along the river, out to where it rises; its own channel deepest.)
        const off = Math.abs(y - river(x)) / h, wide = 0.13 + 0.26 * lot(0.9 * x / h + 0.8, 0.35) * Math.sin(Math.PI * clamp(x / w, 0.02, 0.98)), deep = wide - off * (0.82 + 0.5 * (lot(1.6 * x / h + 0.1, 1.6 * y / h + 0.5))), wet = sm(0, 0.012, deep) * Math.min(1, part('water'));
        const silt: RGB = [0.475, 0.405, 0.3], streak = 1 - sm(0, 0.05, Math.abs(lot(0.9 * x / h, 2.6 * (y - river(x)) / h + 0.2) - 0.5));
        const water = times(mix(mix(silt, land, 0.85 * sm(0.01, 0.16, deep)), silt, 0.5 * streak), 0.94 + 0.2 * (fine + 0.1));
        c = mix(c, times(c, 0.6), sm(-0.02, 0, deep) * Math.min(1, part('water')));
        c = mix(c, water, 0.95 * wet);
      }
    }
    const i = 4 * (y * w + x);
    d[i] = 255 * clamp(c[0]); d[i + 1] = 255 * clamp(c[1]); d[i + 2] = 255 * clamp(c[2]); d[i + 3] = 255;
  }
  const m = ctx.getTransform();
  ctx.putImageData(im, Math.round(m.e), Math.round(m.f));
  const s = SHOWN[kind], gl = s ? realGL() : null;
  if (!s || !gl) return;
  const L = new RealLayers();
  drawReal(L, { kind, size: s.size, seed: s.seed, x: s.at[0] * w, y: s.at[1] * h, k: h / s.km, shape: [1, 0, 0, 1], round: [1, 0, 0, 1], age: 0, sec: s.sec, pace: 1, wind: s.wind, style: { ...style, trueSize: true, playSeconds: undefined, larger: undefined }, stays: 1, thin: 1, share: 1, unit: h / 170, detail: 1, land: null });
  if (L.empty) return;
  gl.draw(L, { width: w, height: h, unit: h / 170, land: null });
  ctx.drawImage(gl.canvas, 0, 0, w, h);
}
