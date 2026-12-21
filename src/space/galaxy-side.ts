// The Galaxy Studio's side view (step 13a, D919; the plan D488, sections 3 and 4: Boxy from the side, Thick disc, Flare,
// Bent edges, Dust above the plane; links L15, L16, L23, L33). Pure arithmetic: the 3D's side programs (galaxy-glsl.ts,
// `sideOf`), the star systems' heights and the studio read it.
//
// - Bent edges (the warp): beyond a little over half the radius the disc's middle plane rises on one side and falls on the
//   other, an S seen edge on (Reshetnikov & Combes 1998: S-warps in about 40 % of late spirals seen edge on, about 4°,
//   measured as the angle from the middle to the warp's tip). The star systems ride it.
// - Flare: the disc thicker far out (its layers' heights grow towards the edge; their light per area seen from above kept).
// - Thick disc: the share of the disc's old light in the thick disc (L15; today's 14 %, more below the spirals).
// - Boxy from the side: the bar's inner part puffed up into a peanut seen from the side (L16: 0.42 of the bar's length), a
//   middle without a bar boxy.
// - Dust above the plane: threads of dust rising from the lane, tall, thin and few, as in NGC 891 (L23: 0.5–2 kpc up;
//   Howk & Savage 1997), drawn from the lane's own dust (so seen from above the dust is about as much as before).

/** A studio galaxy's side part, as its design keeps it (every value its default where none is kept). */
export interface SidePart {
  /** Boxy from the side (0 round, 1 a peanut); the thick disc's share of the old light; flare (1 none); bent edges (degrees); dust above the plane (0 none, 1 much). */
  boxy: number; thick: number; flare: number; warp: number; lifted: number;
}

/** The side dials' defaults: as before for the middle, the thick disc, the flare and the edges; the threads of dust a new look for every galaxy (D919). */
export const SIDE_DEFAULTS: Readonly<SidePart> = { boxy: 0, thick: 0.14, flare: 1, warp: 0, lifted: 0.35 };
export const SIDE_KEYS = ['boxy', 'thick', 'flare', 'warp', 'lifted'] as const;

/** Where the bent edges begin, as a share of the galaxy's radius (its model's: 1.2 times the studio's size). */
export const WARP_FROM = 0.5;
/** Where the flare begins, as a share of the radius. */
export const FLARE_FROM = 0.4;
/**
 * The way the bent edges rise (in the plane: x cos + y sin), the same for every galaxy: across the studio's side view, so
 * that its S shows there in full (the camera circles to see it end on).
 */
export const WARP_WAY: readonly [number, number] = [Math.cos((-150 * Math.PI) / 180), Math.sin((-150 * Math.PI) / 180)];
/** The share of the disc's dust lifted into threads per unit of Dust above the plane (by eye beside NGC 891, D919). */
export const LIFT_PER = 0.5;

/** The height of the bent edges at the radius' edge (light-years), for a galaxy of radius R. */
export const warpHeight = (warpDeg: number, R: number): number => Math.tan((Math.max(0, warpDeg) * Math.PI) / 180) * R;

/**
 * How far the disc's middle plane lies above the plane at (x, y), for a galaxy of radius R (light-years): rising as the
 * square of the way past WARP_FROM, to the warp's angle's height at the edge, one way up and the other down (as the 3D's
 * `warpAt`). 0 everywhere without bent edges.
 */
export function warpZ(warpDeg: number, R: number, x: number, y: number): number {
  if (!(warpDeg > 0)) return 0;
  const r = Math.hypot(x, y), r0 = WARP_FROM * R, d = Math.max(0, Math.min(r, R * 1.25) - r0) / Math.max(1, R - r0);
  return warpHeight(warpDeg, R) * d * d * ((x * WARP_WAY[0] + y * WARP_WAY[1]) / Math.max(r, 1));
}

/** How many times thicker the disc is at radius r (as the 3D's `flareAt`): 1 inside FLARE_FROM, `flare` at the edge. */
export function flareAt(flare: number, R: number, r: number): number {
  const a = FLARE_FROM * R, b = R * 1.05, t = Math.max(0, Math.min(1, (r - a) / (b - a)));
  return 1 + (flare - 1) * t * t * (3 - 2 * t);
}

/** The numbers the side programs are drawn with (u_side, u_side2), and how far above the plane the disc can now reach. */
export interface SideNumbers { side: [number, number, number, number]; side2: [number, number, number, number]; reach: number }
/**
 * `birth`: star birth's factor (1 the default kind's): the threads follow it (L23: dust lifted where many stars are born,
 * its square root, at most 1.5 times), so a big-middled Sa with few new stars has few.
 */
export function sideNumbers(s: SidePart, R: number, birth = 1): SideNumbers {
  const A = warpHeight(s.warp, R);
  return {
    side: [A, WARP_FROM * R, WARP_WAY[0], WARP_WAY[1]],
    side2: [Math.max(1, s.flare), FLARE_FROM * R, Math.max(0, Math.min(1, s.boxy)), Math.max(0, Math.min(1, s.lifted * LIFT_PER * Math.min(1.5, Math.sqrt(Math.max(0, birth)))))],
    // (The bent edges' height where the space the rays cross ends, 1.25 radii: (0.75 / 0.5)², 2.25 times the edge's.)
    reach: A * 2.25,
  };
}

/**
 * The threads' mean over the noise (ridge² past the gate, broken into pieces), measured once on the 3D's block of noise (`noiseVolume(64, 5)`,
 * a million points, D919): the threads' column is 1 on average, so that the dust lifted is the share given.
 */
export const THREADS_MEAN = 0.0327;
/** The threads' gate's mean (their large patches), measured with THREADS_MEAN: the quick picture reads a column's threads as the gate there over it. */
export const GATE_MEAN = 0.1605;

/** A design's side part from its dials (defaults where none kept), or undefined when every dial is its default. */
export function sideOf(dials: Partial<Record<(typeof SIDE_KEYS)[number], number>>): SidePart | undefined {
  const s = { ...SIDE_DEFAULTS };
  let any = false;
  for (const k of SIDE_KEYS) { const v = dials[k]; if (v !== undefined && v !== SIDE_DEFAULTS[k]) { s[k] = v; any = true; } }
  return any ? s : undefined;
}

/** The share of today's round middle's light moved into the peanut per unit of Boxy from the side (by eye beside NGC 4013, D919). */
export const PEANUT_SHARE = 0.6;
/**
 * (D919) A barred middle made boxy: the share of the round middle's light (`bulgeLight`, all told) moved into the peanut's
 * lobes (as the bar's inner part puffed up holds the light a round middle had: seen from above about where it was), and
 * the lobes' brightness that holds it (the 3D's u_barI.w: their fall within the bar times `lobeZ`, whose sum up is 1).
 */
export function peanutLight(boxy: number, bulgeLight: number, half: number, width: number): { bulge: number; lobes: number } {
  const b = Math.max(0, Math.min(1, boxy));
  if (!(b > 0) || !(half > 0)) return { bulge: 1, lobes: 0 };
  // (The lobes' fall within the bar, summed over the plane: exp(−1.15 m²) times their reach along it, as the 3D's.)
  const L = half * 0.84, n = 160, x1 = 1.3 * L, y1 = 3 * width;
  const sm = (a: number, c: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
  let sum = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = -x1 + ((i + 0.5) / n) * 2 * x1, y = -y1 + ((j + 0.5) / n) * 2 * y1;
    const mm = Math.pow(Math.pow(Math.abs(x) / (half * 0.78), 2.2) + Math.pow(Math.abs(y) / (width * 0.95), 2.2), 1 / 2.2);
    sum += Math.exp(-mm * mm * 1.15) * (1 - sm(0.55, 1.15, Math.abs(x) / L));
  }
  const area = sum * ((2 * x1) / n) * ((2 * y1) / n);
  return { bulge: 1 - PEANUT_SHARE * b, lobes: (PEANUT_SHARE * b * bulgeLight) / area };
}
/** Today's round middle's light, all told, for its brightness per light-year `I`, size and flattening (the 3D's: exp(−(m / 0.8 size)^0.9)). */
export const bulgeLightOf = (I: number, size: number, q: number): number => I * (q / (0.8 * 1.15)) * 4 * Math.PI * Math.pow(0.8 * size, 3) * 3.0866;
