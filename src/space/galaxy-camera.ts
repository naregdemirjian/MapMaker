// The camera of look 4 (D906; the Galaxy Studio's step 5b; the plan D488, section 4, "The look: texture at every scale",
// "One exposure per design", "Cameras and developing"): a Hubble-like camera's stars in front, its sky and its grain,
// and the one exposure a design is shown with from every side. Pure numbers and arithmetic, the same in Node and the
// browser; the graphics card draws with them (galaxy-glsl.ts, look 4's programs; galaxy-volume.ts). For studio galaxies
// made from step 5b on (`gen.look` 4); every older galaxy keeps its picture. Frozen with look 4 once released: a change
// is look 5.
//
// - Stars in front: the stars of our own galaxy between the camera and the one photographed, fixed on the sky (they move
//   as the sky does when the camera turns), not dimmed by its dust; brighter ones rarer (Hubble's four twins show 20 to
//   60 in a frame, two to five of them with spikes). Each spread as the camera spreads a point (the core in the picture's
//   own pixels; the halo and the four spikes of Hubble's spider growing with the picture, so a poster shows them as the
//   screen does; its light per pixel as the picture's size squared, as the galaxy's is), its colour a star's.
// - The sky: its level (the twins' sky lies 5 to 12 levels in 255 above black, D906) and its grain, the light's own
//   noise in linear light before the stretch: photon noise from the light and the sky together and a floor (Hubble's
//   twins: about one level of grain in their sky, neighbouring pixels sharing a third of it), each colour apart.
// - One exposure: metered once for a design, face on, from its spread-out light only (not the bright point in the middle,
//   not single stars, not the far galaxies), and used for every view, tile and frame, so a galaxy seen from its side or
//   close in is as bright as the camera makes it, not brought to the middle tone again.
import { seeded } from './legacy/frozen.ts';

/**
 * The camera's numbers. `sky`: the sky's level after the developing's black level (in the stretched picture's light,
 * where 1 is white's beginning: about 7 levels in 255), its photon noise (the variance a unit of light adds, in that
 * light) and the floor (the noise without any light). `core`: a point's spread (px, a Gaussian's); `halo`: its halo's
 * share of the light and its size (px at the reference picture's size, `refSize` px across its longer side); `spikes`:
 * their share, width (px), and length (px at the reference size, for a star of the light 20, a third of white's; growing
 * as its light's 0.35th power: the brightest, a hundred times white, reach about 80 px), their turn from the picture's
 * axes (degrees: none, a cross upright as Hubble's twins show theirs, NGC 1300's and M51's).
 */
export const CAMERA4 = {
  sky: { level: 0.028, photon: 0.0016, floor: 0.0035 },
  core: 0.7,
  halo: { share: 0.06, size: 3.2 },
  spikes: { share: 0.05, width: 0.7, length: 12, turn: 0 },
  refSize: 1916,
} as const;

/**
 * (Look 4's dust, D906.) Its flat clouds along the plane: one's depth seen straight down (visual light). Seen from above
 * the dust dims as look 3's; toward edge on each cloud a ray crosses grows opaque, so the light passes between them,
 * dimmed nearly alike in every colour (galaxy-glsl.ts, `kappaAt`): the blue's law 1.34 of the visual's straight down,
 * 1.30 at 28 degrees above the plane, 1.14 at 6, 1.04 at 3, 1.00 at 1 and below (0.05 left a thin orange line under the
 * lane edge on and an orange cast at 3 to 8 degrees). `born`: the same for the flat clouds the young stars and the
 * glowing gas were born in, seen from above none of their light kept, edge on most (`bornIn`: at 28 degrees above the
 * plane 3 % of it, at 6 degrees a quarter, at half a degree 97 %).
 */
export const DUST4 = { flat: 0.15, born: 0.03 } as const;

/** (Look 4) How much of the young stars' and glowing gas's light leaves their birth clouds along a ray whose share along the plane's normal is `rz`, as the programs' `bornIn`. */
export const bornIn = (rz: number): number => Math.exp(-DUST4.born * (1 / Math.max(rz, 1e-4) - 1));

/**
 * (Look 4) The dust's law (each colour's dimming, the visual's 1) for a ray whose share along the plane's normal is `rz`,
 * as the programs' `kappaAt` works it out: `kappa` (look 3's) straight down, nearly alike in every colour toward edge on.
 */
export function dustLawAt(kappa: readonly [number, number, number], rz: number): [number, number, number] {
  const t = DUST4.flat * (1 / Math.max(rz, 1e-4) - 1);
  if (!(t > 1e-4)) return [kappa[0], kappa[1], kappa[2]];
  const v = 1 - Math.exp(-t);
  return [(1 - Math.exp(-kappa[0] * t)) / v, (1 - Math.exp(-kappa[1] * t)) / v, (1 - Math.exp(-kappa[2] * t)) / v];
}

/**
 * The stars in front, as many over the whole sky (a frame of the whole galaxy at the reference size spans about 0.9 of
 * the sky's 12.6 steradians, so it shows about one in fourteen: some 6,500, a few of them past white with spikes; Hubble's
 * twins show 470 to 4,300 points a million pixels of their sky, D906); their faintest light (the picture's light before
 * the stretch, summed over a point's pixels: 0.12 a peak of about 9 levels in 255); how fast brighter ones grow rarer (the
 * number brighter than a light falling as its `slope` power); the brightest.
 */
export const FRONT_STARS = { count: 96000, faintest: 0.12, slope: 1.0, brightest: 4000 } as const;
/** The sky's cells the stars in front are kept by (each face of a cube round the camera cut into so many each way), so that a view draws only those in the part of the sky it shows. */
export const FRONT_CELLS = 8;
/** A star in front: its way on the sky (a unit vector), its light (as `FRONT_STARS`), its colour (red, green, blue: brightness 1). */
export const FRONT_FLOATS = 7;

/** Colours of the stars in front as the camera shows them (blue-white, white, yellow-white, orange, red), and how many of each in a hundred. */
const STAR_COLOURS: ReadonlyArray<{ share: number; rgb: [number, number, number] }> = [
  { share: 0.12, rgb: [0.82, 0.9, 1.18] },
  { share: 0.2, rgb: [0.98, 0.99, 1.04] },
  { share: 0.36, rgb: [1.08, 1.0, 0.84] },
  { share: 0.24, rgb: [1.2, 0.97, 0.68] },
  { share: 0.08, rgb: [1.32, 0.92, 0.52] },
];

/** The sky's cell a way lies in (`FRONT_CELLS`² to each face of a cube round the camera, faces +x, -x, +y, -y, +z, -z). */
export function frontCellOf(x: number, y: number, z: number): number {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), N = FRONT_CELLS;
  let face: number, u: number, v: number;
  if (ax >= ay && ax >= az) { face = x > 0 ? 0 : 1; u = y / ax; v = z / ax; }
  else if (ay >= az) { face = y > 0 ? 2 : 3; u = x / ay; v = z / ay; }
  else { face = z > 0 ? 4 : 5; u = x / az; v = y / az; }
  const i = Math.min(N - 1, Math.floor((u * 0.5 + 0.5) * N)), j = Math.min(N - 1, Math.floor((v * 0.5 + 0.5) * N));
  return (face * N + j) * N + i;
}

/**
 * Each cell of the sky as a cone round its middle: its middle's way (x, y, z) and the angle (radians) to its farthest
 * corner, four numbers a cell.
 */
export function frontCellCones(): Float32Array {
  const N = FRONT_CELLS, out = new Float32Array(6 * N * N * 4);
  const way = (face: number, u: number, v: number): [number, number, number] => {
    const d: [number, number, number] = face < 2 ? [face === 0 ? 1 : -1, u, v] : face < 4 ? [u, face === 2 ? 1 : -1, v] : [u, v, face === 4 ? 1 : -1];
    const n = Math.hypot(d[0], d[1], d[2]);
    return [d[0] / n, d[1] / n, d[2] / n];
  };
  for (let face = 0; face < 6; face++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u0 = (i / N) * 2 - 1, v0 = (j / N) * 2 - 1, u1 = ((i + 1) / N) * 2 - 1, v1 = ((j + 1) / N) * 2 - 1;
    const m = way(face, (u0 + u1) / 2, (v0 + v1) / 2);
    let most = 0;
    for (const [u, v] of [[u0, v0], [u1, v0], [u0, v1], [u1, v1]]) {
      const c = way(face, u, v);
      most = Math.max(most, Math.acos(Math.min(1, m[0] * c[0] + m[1] * c[1] + m[2] * c[2])));
    }
    out.set([m[0], m[1], m[2], most], ((face * N + j) * N + i) * 4);
  }
  return out;
}

/**
 * The stars in front of a galaxy, from its seed (each galaxy its own field of them): `count` of them, each its way on the
 * sky (evenly over it), its light and its colour (FRONT_FLOATS numbers each), kept in the order of the sky's cells
 * (`frontCellStarts` finds where each begins).
 */
export function frontStars(seed: number, count: number = FRONT_STARS.count): Float32Array {
  const rnd = seeded(((seed >>> 0) ^ 0x2545f491) * 7919 + 104729);
  const made = new Float32Array(count * FRONT_FLOATS), cell = new Int32Array(count);
  const F = FRONT_STARS;
  for (let i = 0; i < count; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    // (Its light: the number brighter than a light falling as its slope's power, from the faintest; the brightest held.)
    const light = Math.min(F.brightest, F.faintest * Math.pow(Math.max(1e-9, rnd()), -1 / F.slope));
    let u = rnd(), c = STAR_COLOURS[STAR_COLOURS.length - 1].rgb;
    for (const k of STAR_COLOURS) { if (u < k.share) { c = k.rgb; break; } u -= k.share; }
    const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const x = r * Math.cos(a), y = r * Math.sin(a);
    made.set([x, y, z, light, c[0] / lum, c[1] / lum, c[2] / lum], i * FRONT_FLOATS);
    cell[i] = frontCellOf(x, y, z);
  }
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => cell[a] - cell[b] || a - b);
  const out = new Float32Array(count * FRONT_FLOATS);
  order.forEach((from, to) => out.set(made.subarray(from * FRONT_FLOATS, (from + 1) * FRONT_FLOATS), to * FRONT_FLOATS));
  return out;
}

/** Where each of the sky's cells begins among stars in front kept in their order (one more at the end: how many there are). */
export function frontCellStarts(data: Float32Array): Uint32Array {
  const n = data.length / FRONT_FLOATS, cells = 6 * FRONT_CELLS * FRONT_CELLS, out = new Uint32Array(cells + 1);
  let at = 0;
  for (let c = 0; c < cells; c++) {
    out[c] = at;
    while (at < n && frontCellOf(data[at * FRONT_FLOATS], data[at * FRONT_FLOATS + 1], data[at * FRONT_FLOATS + 2]) === c) at++;
  }
  out[cells] = n;
  return out;
}

/**
 * How far a star in front shows from its middle in a picture `size` px across its longer side (px), as the programs work
 * it out: its core, its halo and its spikes each as far as they are brighter than half a level in 255 (the spikes four of
 * their lengths at most, faded out before the quad's edge), so that its quad holds all that shows and no more.
 */
export function frontReach(light: number, size: number): number {
  const C = CAMERA4, k = size / C.refSize, lit = light * k * k, hs = C.halo.size * k, len = C.spikes.length * k * Math.pow(light / 20, 0.35);
  const halo = hs * Math.log(Math.max(1, (lit * C.halo.share) / (2 * Math.PI * hs * hs * 0.002)));
  const spikes = Math.min(len * Math.log(Math.max(1, (lit * C.spikes.share) / (4 * Math.sqrt(2 * Math.PI) * C.spikes.width * Math.max(len, 1) * 0.002))), len * 4);
  return Math.max(1 + C.core * 3.5, halo, spikes);
}

/**
 * The grain's numbers for a picture: from what it shows (its key), so that a still picture keeps its grain and a moved
 * view takes a new one, as a new exposure would.
 */
export function grainSeedOf(key: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
