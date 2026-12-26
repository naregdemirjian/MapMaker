// (D1200) What a world's own look (settings.ts WORLD_LOOK_KEYS) makes of it where it is drawn: its air, its rings, and from
// afar its face, whose sea and land have the colours given them. Numbers only.
import type { Vec3 } from './astro.ts';
import type { AirSettings } from './scene.ts';
import { EARTH_SKY, hexLinear, type WorldLook } from './settings.ts';

/** (D447, D1065) A world's air as its look has it: so much of it and of its haze, in the colour chosen, over whatever it is made of. `f`: a share of all that. */
export function airOfLook(a: AirSettings, s: WorldLook, f = 1): AirSettings {
  const sky = s.skyColour !== EARTH_SKY ? hexLinear(s.skyColour) : null, top = sky ? Math.max(...sky, 1e-6) : 1;
  return { ...a, k: (a.k ?? 1) * f * s.airThickness, dust: (a.dust ?? 1) * f * s.haze, sky: sky ? [sky[0] / top, sky[1] / top, sky[2] / top] : undefined };
}

/** Rings as a look gives them (null: none), in a world's radii. */
export const ringsOfLook = (s: WorldLook): { inner: number; outer: number; opacity: number; color: Vec3 } | null =>
  (s.rings ? { inner: s.ringInner, outer: s.ringOuter, opacity: s.ringOpacity, color: hexLinear(s.ringColour) } : null);

const LINEAR = Float64Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
const WRITTEN = Uint8Array.from({ length: 4096 }, (_, i) => { const x = (i / 4095) ** 2; return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });
const byte = (x: number) => WRITTEN[Math.round(Math.sqrt(Math.max(0, Math.min(1, x))) * 4095)];
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Whether a look colours the sea or the land. */
export const dyes = (s: WorldLook): boolean => s.seaStrength > 0 || s.landStrength > 0;
/** A world's face (globe-system.ts Face) in the colours its look gives its sea and its land, by the drawing's own rule (shaders.ts colourOver), and its mean light then. `sea`: how much of each dot is water (0 to 255).
 * (D1207) `clouded`: its clouds are on the picture (the real Earth's): what is grey in a dot, beyond what sea or land has of it, is taken for
 * them, set aside, and laid over the coloured ground again, as thick as such a grey is there (docs/research/globe/overhaul/kit/system/earth-face.py). */
export function dyedFace(f: { width: number; height: number; data: Uint8ClampedArray; clouded?: boolean }, sea: Uint8Array | Uint8ClampedArray, s: WorldLook): { data: Uint8ClampedArray; mean: Vec3 } {
  const { width: W, height: H, data } = f, out = new Uint8ClampedArray(data.length), mean: Vec3 = [0, 0, 0];
  const inks = [{ c: hexLinear(s.landColour), a: s.landStrength }, { c: hexLinear(s.seaColour), a: s.seaStrength }].map(({ c, a }) => ({ c: c.map((v) => v / Math.max(1e-4, lum(c[0], c[1], c[2]))), a }));
  let all = 0;
  for (let y = 0; y < H; y++) {
    const area = Math.cos(((y + 0.5) / H - 0.5) * Math.PI);
    for (let x = 0; x < W; x++) {
      const o = 4 * (y * W + x), c = [LINEAR[data[o]], LINEAR[data[o + 1]], LINEAR[data[o + 2]]], w = sea[y * W + x] / 255;
      const grey = f.clouded ? Math.max(0, Math.min(c[0], c[1], c[2]) - 0.05 + 0.046 * w) : 0, clear = grey > 0 ? Math.max(0.02, 1 - (Math.sqrt(0.4556 + 0.9 * grey) - 0.675) / 0.45) : 1;
      for (let k = 0; k < 3 && grey > 0; k++) c[k] = (c[k] - grey) / clear;
      const l = lum(c[0], c[1], c[2]), t = Math.min(1, Math.max(0, (l - 0.55) / 0.25)), keeps = 1 - t * t * (3 - 2 * t);
      for (let k = 0; k < 3; k++) {
        const v = grey + clear * (c[k] + keeps * ((1 - w) * inks[0].a * (inks[0].c[k] * l - c[k]) + w * inks[1].a * (inks[1].c[k] * l - c[k])));
        out[o + k] = byte(v); mean[k] += v * area;
      }
      out[o + 3] = 255; all += area;
    }
  }
  return { data: out, mean: [mean[0] / all, mean[1] / all, mean[2] / all] };
}
