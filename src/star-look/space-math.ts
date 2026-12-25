// (D6005) The arithmetic of "Deep space" that needs no graphics card: how bright a star shines and in what
// colour, how its light falls off over the dust, how light is handed over as an ordinary layer, the whole-number
// hashes that arrange the clouds, and the soft shape of a region. render-engine/star-space.ts does the same sums
// for every point of the picture; the tests check them here.

export type RGB = [number, number, number];

/** The weights of red, green and blue in how bright a colour looks. */
export const LUMA: RGB = [0.2126, 0.7152, 0.0722];

export const srgbToLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const linearToSrgb = (c: number): number => { const v = Math.max(0, Math.min(1, c)); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };

/** A colour written #rrggbb as light (linear red, green, blue from 0 to 1). */
export function hexLinear(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const v = m ? parseInt(m[1], 16) : 0xffffff;
  return [srgbToLinear(((v >> 16) & 255) / 255), srgbToLinear(((v >> 8) & 255) / 255), srgbToLinear((v & 255) / 255)];
}

/**
 * A colour as a cast: what each of red, green and blue is multiplied by so that the picture leans to it and
 * stays as bright. White (and every grey) is 1, 1, 1; `amount` 0 is none, 1 the colour's own, more exaggerates.
 */
export function castOf(hex: string, amount = 1): RGB {
  const c = hexLinear(hex), l = Math.max(0.02, c[0] * LUMA[0] + c[1] * LUMA[1] + c[2] * LUMA[2]);
  return [0, 1, 2].map((i) => Math.max(0, 1 + amount * (c[i] / l - 1))) as RGB;
}

/** The colour of each type of star's light (black-body colours, a little richer than a screen's white shows them). */
export const STAR_LIGHT: Record<string, string> = {
  O: '#8fa8ff', B: '#9fb6ff', A: '#c4d2ff', F: '#f3f1ff', G: '#fff0d2', K: '#ffcf96', M: '#ffab72',
  L: '#ff7e4a', T: '#e0486a', W: '#b9cdff', '?': '#dcdcdc',
};

/** A star's light in Suns, from its absolute magnitude. */
export const luminosity = (absMag: number): number => Math.pow(10, -0.4 * (absMag - 4.83));

/** How much light a star throws on the dust: its luminosity, the bright held back by `contrast` (0: all alike). */
export function dustLight(absMag: number, strength: number, contrast: number): number {
  return Math.pow(luminosity(absMag), contrast) * 2.4 * strength;
}

/**
 * The light reaching dust `d` light-years from a star (along the map; `height`: the star's height over it), per unit of
 * `dustLight`: the inverse square, but little right beside the star, which clears its own surroundings (`clear`,
 * light-years), and none beyond `reach`.
 */
export function lightAt(d: number, height: number, clear: number, reach: number): number {
  const r0 = clear * clear, hp = 0.45 * height, d2 = d * d + hp * hp + r0;
  const end = 1 - smoothstep(0.55 * reach, reach, d);
  return ((d2 - 0.72 * r0) / (d2 * d2)) * end;
}

/** How far a star has blown the dust round itself clear, in light-years (`size`: for a star that throws one unit of light): further the brighter it is. */
export const hollowSize = (absMag: number, size: number, contrast: number): number => size * Math.pow(dustLight(absMag, 1, contrast), 0.65);

/**
 * The usual star light on a map's dust: the middle value, over the places of its stars, of all their light together
 * (`L`: each star's `dustLight`). A map of many bright stars has a high one; the drawing holds its light back by it,
 * so that the dust is not washed out. At most 400 places are asked, evenly through the list: the same map gives the
 * same number.
 */
export function usualLight(stars: ReadonlyArray<{ x: number; y: number; height: number; L: number; reach: number }>, clear: number): number {
  const n = stars.length;
  if (!n) return 0;
  const step = Math.max(1, Math.ceil(n / 400)), sums: number[] = [];
  for (let i = 0; i < n; i += step) {
    const a = stars[i];
    let sum = 0;
    for (const b of stars) {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < b.reach) sum += b.L * lightAt(d, b.height, clear, b.reach);
    }
    sums.push(sum);
  }
  sums.sort((p, q) => p - q);
  return sums[sums.length >> 1];
}

/** By how much the star light is held back on a map whose usual light is `usual`, to bring it to `level` (`even` 0: not at all; 1: wholly). */
export const lightHeldBack = (usual: number, level: number, even: number): number => (usual > level && level > 0 ? Math.pow(level / usual, Math.max(0, Math.min(1, even))) : 1);

/**
 * How bright a star is drawn as a light: from its luminosity (`contrast` 0: all alike), never under `floor`, more as
 * the map is zoomed in (`zoom`: how many times closer than the whole of a 50 light-year map; `byZoom` 0: not at all).
 */
export function starFlux(absMag: number, brightness: number, contrast: number, floor: number, zoom: number, byZoom: number): number {
  const z = Math.max(0.2, Math.min(8, zoom));
  return Math.max(floor, 18 * brightness * Math.pow(luminosity(absMag), contrast)) * Math.pow(z, byZoom);
}

/** How far a star's image reaches on the picture, in the design's points. */
export const starReach = (flux: number): number => Math.min(260, 10 + 46 * Math.sqrt(Math.max(0, flux)));

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * (D6007) How much a smaller generation of the clouds counts: nothing while its clouds are under `from` design points
 * on the picture, wholly from `to` points. So a view shows the dust of its own zoom, and zooming brings a generation
 * in smoothly.
 */
export const generationWeight = (points: number, from: number, to: number): number => smoothstep(from, Math.max(to, from * 1.0001), points);
/** How many generations a view needs whose first clouds are `points` design points large (the map's own dust is the first). */
export function generationsAt(points: number, step: number, from: number): number {
  let n = 1;
  for (let size = points / step; size > from && n < 13; size /= step) n++;
  return n;
}

/**
 * The ordinary layer that, laid over `before`, gives `after`: how light is handed to an export as a layer.
 * Colours from 0 to 1; returns red, green, blue and how solid the layer is.
 */
export function asLayer(before: RGB, after: RGB): [number, number, number, number] {
  const e = 1e-6;
  let a = 0;
  for (let i = 0; i < 3; i++) a = Math.max(a, (after[i] - before[i]) / Math.max(1 - before[i], e), (before[i] - after[i]) / Math.max(before[i], e));
  a = Math.max(0, Math.min(1, a));
  const c = (i: number): number => Math.max(0, Math.min(1, (after[i] - before[i] * (1 - a)) / Math.max(a, e)));
  return [c(0), c(1), c(2), a];
}

/** A layer laid over a picture the ordinary way. */
export const layOver = (pic: RGB, layer: readonly [number, number, number, number]): RGB => [0, 1, 2].map((i) => pic[i] * (1 - layer[3]) + layer[i] * layer[3]) as RGB;

// ---- Whole-number hashes: the same on every machine, in JavaScript and in a shader's `uint` arithmetic.

/** One step of the PCG hash on a 32-bit whole number (the shader's `pcg`). */
export function pcg(v: number): number {
  const s = (Math.imul(v >>> 0, 747796405) + 2891336453) >>> 0;
  const w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s) >>> 0, 277803737) >>> 0;
  return ((w >>> 22) ^ w) >>> 0;
}
/** The hash of a cell of a grid (the shader's `hash2`). */
export const hash2 = (x: number, y: number, seed: number): number => pcg(((x >>> 0) + pcg(((y >>> 0) + pcg(seed >>> 0)) >>> 0)) >>> 0);
/** A text (an id) as a seed. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** A fingerprint of numbers, to tell whether what a picture was made from has changed. */
export function digest(values: ArrayLike<number>, start = 2166136261): number {
  const f = new Float32Array(1), u = new Uint32Array(f.buffer);
  let h = start >>> 0;
  for (let i = 0; i < values.length; i++) { f[0] = values[i]; h = Math.imul(h ^ u[0], 16777619) >>> 0; h ^= h >>> 13; }
  return h >>> 0;
}

/**
 * A place in a grid of noise, split so that the shader never adds a small step to a large number: the whole cells
 * (as a 32-bit whole number, wrapped) and the part of a cell. `v`: the place in cells.
 */
export function latticeAt(vx: number, vy: number): { cell: [number, number]; part: [number, number] } {
  const fx = Math.floor(vx), fy = Math.floor(vy), wrap = (n: number): number => ((n % 4294967296) + 4294967296) % 4294967296;
  return { cell: [wrap(fx), wrap(fy)], part: [vx - fx, vy - fy] };
}

// ---- A region's soft shape

/**
 * (D6020) The size a dust cloud's outline counts by: the side of a square as large for a round outline, as every
 * region's; for a long thin one about one and three quarters of its width (a disc's own ratio), so that its cloud is
 * blurred, broken up and filled with clouds by its width, not by its length.
 */
export function slimSize(area: number, round: number): number {
  const whole = Math.sqrt(Math.max(1e-6, area));
  return round > 0 ? Math.min(whole, (3.545 * area) / round) : whole;
}

export interface RegionMask { /** Light-years: the left and bottom of the picture, and its size. */ x: number; y: number; w: number; h: number; cols: number; rows: number; /** Row by row from the bottom; 0 outside, 1 well inside. */ data: Float32Array; /** The region's size (the side of a square as large), light-years. */ size: number }

/**
 * The outline of a region, filled and blurred by a quarter of its size: where its cloud may be. Worked out here,
 * point by point and without a canvas, so that it is the same on every machine.
 */
export function regionMask(ring: ReadonlyArray<readonly [number, number]>, most = 96, /** (D6020) A dust cloud's: a long thin outline counts by its width, so that it is not blurred away (see `slimSize`). */ slim = false): RegionMask | null {
  if (ring.length < 3) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, area = 0, round = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = ring[i], [nx, ny] = ring[(i + 1) % ring.length];
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    area += x * ny - nx * y; round += Math.hypot(nx - x, ny - y);
  }
  const whole = Math.sqrt(Math.max(1e-6, Math.abs(area) / 2)), size = slim ? slimSize(Math.abs(area) / 2, round) : whole;
  // (A slim outline is blurred narrowly: its picture gets as many more points as that needs.)
  if (slim && size > 0) most = Math.round(Math.min(288, most * Math.max(1, whole / size)));
  if (!Number.isFinite(size) || !(x1 > x0) || !(y1 > y0)) return null;
  const sigma = 0.24 * size, pad = 3.2 * sigma + 0.02 * size;
  x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const cell = Math.max(x1 - x0, y1 - y0) / most, cols = Math.max(8, Math.ceil((x1 - x0) / cell)), rows = Math.max(8, Math.ceil((y1 - y0) / cell));
  const w = cols * cell, h = rows * cell, data = new Float32Array(cols * rows);
  // Filled row by row, each row at four heights, each crossing counted to a part of a cell.
  const SUB = 4, xs: number[] = [];
  for (let j = 0; j < rows; j++) for (let k = 0; k < SUB; k++) {
    const y = y0 + (j + (k + 0.5) / SUB) * cell;
    xs.length = 0;
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length];
      if ((ay > y) !== (by > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = (xs[i] - x0) / cell, b = (xs[i + 1] - x0) / cell;
      for (let c = Math.max(0, Math.floor(a)); c < Math.min(cols, Math.ceil(b)); c++) data[j * cols + c] += Math.max(0, Math.min(c + 1, b) - Math.max(c, a)) / SUB;
    }
  }
  // Three box blurs come to a bell curve of the width wanted.
  const r = Math.max(1, Math.round(sigma / cell - 0.5)), tmp = new Float32Array(cols * rows);
  const box = (src: Float32Array, dst: Float32Array, n: number, stride: number, lines: number, step: number): void => {
    for (let l = 0; l < lines; l++) {
      const o = l * step;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += i >= 0 && i < n ? src[o + i * stride] : 0;
      for (let i = 0; i < n; i++) {
        dst[o + i * stride] = sum / (2 * r + 1);
        const out = i - r, inn = i + r + 1;
        sum += (inn < n ? src[o + inn * stride] : 0) - (out >= 0 ? src[o + out * stride] : 0);
      }
    }
  };
  for (let pass = 0; pass < 3; pass++) { box(data, tmp, cols, 1, rows, cols); box(tmp, data, rows, cols, cols, 1); }
  return { x: x0, y: y0, w, h, cols, rows, data, size };
}

// ---- Quality

export type SpaceQuality = 'fine' | 'medium' | 'coarse';
/** The share of the picture's points Deep space is worked out at, along one side. */
export const QUALITY_SCALE: Record<SpaceQuality, number> = { fine: 1, medium: 0.75, coarse: 0.5 };
/** The steps "automatic" moves through, from the best: the last works out nothing while the view moves (the last picture is slid along). */
export const AUTO_STEPS = ['fine', 'medium', 'coarse', 'carry'] as const;
export type AutoStep = typeof AUTO_STEPS[number];

/**
 * "Automatic": the next step, from how long the last frames took (milliseconds; `moving`: frames drawn while the
 * view moved, `rest`: the fine frame after). Down when it is too slow to follow the hand, up when there is room.
 */
export function autoStep(now: AutoStep, t: { moving?: number; rest?: number }): AutoStep {
  const i = AUTO_STEPS.indexOf(now);
  const slow = (t.moving !== undefined && t.moving > 34) || (t.rest !== undefined && t.rest > 420);
  const quick = (t.moving === undefined || t.moving < 9) && (t.rest === undefined || t.rest < 70) && (t.moving !== undefined || t.rest !== undefined);
  // (From "carry" nothing is measured while moving: only a quick resting frame leads up again.)
  if (slow) return AUTO_STEPS[Math.min(AUTO_STEPS.length - 1, i + 1)];
  if (quick) return AUTO_STEPS[Math.max(0, i - 1)];
  return now;
}

// ---------------------------------------------------------------- (D6020) dust placed by hand

/** How much dust a cloud drawn by hand holds at strength 1: as much as the look's own banks at the template's amount, whatever the look's own amount is set to. */
export const CLOUD_AMOUNT = 1.2;

/**
 * The size of the clouds inside a dust cloud drawn by hand (light-years; what FS_DUST calls a cloud size): the look's
 * own where the outline is large enough to hold such clouds, smaller in a small outline, so that it too has billows
 * and threads and is not one lump. `size`: the outline's (the square root of its area).
 */
export function cloudSizeOf(size: number, lookSize: number): number {
  return Math.max(1.5, Math.min(Math.max(1, lookSize), 0.9 * size));
}

/**
 * Where a dust cloud begins and where it is whole, along its blurred outline (FS_CLOUD's `edge`, which is 0.77 at
 * the outline itself): at softness 1 as a nebula's edge, at 0 a short step (still ragged, never a line), at 2 a long
 * thinning out from the heart.
 */
export function cloudEdge(soft: number): [number, number] {
  const s = Math.max(0, Math.min(2, soft)), half = 0.07 + 0.295 * s;
  return [0.585 - half, 0.585 + half];
}

/**
 * A dust cloud's own colour as what its light is multiplied by, less 1 (nothing for plain dust): the colour's hue,
 * kept light so that a dark colour tints the cloud and does not put it out.
 */
export function cloudTint(colour: string): RGB {
  if (!colour) return [0, 0, 0];
  const c = hexLinear(colour), m = Math.max(c[0], c[1], c[2]);
  if (!(m > 0)) return [0, 0, 0];
  return [0.42 + 0.8 * (c[0] / m) - 1, 0.42 + 0.8 * (c[1] / m) - 1, 0.42 + 0.8 * (c[2] / m) - 1];
}
