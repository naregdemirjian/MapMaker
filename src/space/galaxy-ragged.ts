// The Galaxy Studio's ragged galaxies and starbursts (step 12a, D918; the plan D488, sections 2 and 3: the kinds past Sd
// on the Kind dial, Lopsided, Where stars are born, the Lively starts; links L1, L4, L9, L13, L20). Pure arithmetic: the
// maps (MAP5G_FS), the star clouds and the studio read it.
//
// - Past Sd the kind fades the arms but one by Sm and that one by Im (L9: one main arm), thickens the disc (L13: dwarfs
//   are thick), and lets its dust thin out (dwarfs are poor in dust); the middle, star birth, Lopsided and where stars are
//   born follow it (galaxy-links.ts).
// - Lopsided moves the disc's old stars to one side of the middle and the bar (so the bar lies off the disc's centre, as
//   in the Large Magellanic Cloud) and its young light to another: the old light apart from the young.
// - Where stars are born shares the young light (the young stars, the glowing gas and the dust that comes with them, L20)
//   between the middle (a starburst), the arms (a spiral, as before) and the whole disc in clumps (ragged galaxies). Where
//   the kind has faded the arms, their share is scattered.
//
// A galaxy whose design keeps none of it (every galaxy made before, every kind up to Sd with Lopsided 0 and its new stars
// on the arms) has no ragged part and is drawn exactly as before, by the programs before.

const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The stage past which the kind makes a galaxy ragged (Sd's; galaxy-links.ts RAGGED_FROM). */
const FROM = 7;

/**
 * What the kind does past Sd: the arms but the first fade out by Sm (gone at 9.5), the first ("one main arm") by Im; the
 * disc grows thicker (to 4 times at Im: a dwarf about three times as long as it is thick, L13) and its dust thins (to half). All as before up to Sd.
 */
export function raggedFades(t: number): { arms: number; main: number; thick: number; dust: number } {
  if (t <= FROM) return { arms: 1, main: 1, thick: 1, dust: 1 };
  return { arms: 1 - smooth(FROM, 9.5, t), main: 1 - smooth(8.5, 10, t), thick: 1 + 3 * smooth(FROM, 10, t), dust: 1 - 0.5 * smooth(FROM, 10, t) };
}

/** A studio galaxy's ragged part, as its model keeps it (none: drawn as before). */
export interface RaggedPart {
  /** The kind's stage; Lopsided (0 to 0.9); where stars are born (0 the middle, 0.5 the arms, 1 everywhere). */
  t: number; lop: number; where: number;
  /** The way the old light lies from the middle (radians, in the plane: x = r cos, y = r sin), and the young light's. */
  oldAngle: number; youngAngle: number;
  /** The scattered young light's long axis (radians) and how wide it is for its length (1 round). */
  axisAngle: number; axis: number;
  /** The seed of its clumps (the disc's random details). */
  seed: number;
  /** How much of the arms the kind leaves (1 every arm as drawn before, 0 none). */
  armsLeft: number;
}

/**
 * The young light's shares: crowded in the middle, scattered over the disc, and the factor on the arms' own (their young
 * light, clouds and glowing gas as drawn before, times this: 1 with the new stars on the arms).
 */
export function raggedShares(r: RaggedPart): { middle: number; scattered: number; arms: number } {
  const w = Math.max(0, Math.min(1, r.where));
  const middle = Math.max(0, 1 - 2 * w), onArms = 1 - Math.abs(2 * w - 1), scattered = Math.max(0, 2 * w - 1);
  // (Where the kind has faded the arms, the new stars they would carry are born in clumps about the disc.)
  const a = Math.max(0, Math.min(1, r.armsLeft));
  return { middle, scattered: scattered + onArms * (1 - a), arms: onArms };
}

/** The numbers the ragged maps are drawn with, for a galaxy of half-width R (light-years) with its disc's scale `disc`. */
export interface RaggedNumbers {
  /** The old disc's centre (light-years), 1 over its scale length (the 3D's old disc: 1.6 × disc), how wide for its length; how ragged (0 up to Sd, 1 at Im). */
  old: [number, number, number, number]; rag: number;
  /** The young light's centre (light-years), its scale length (light-years), its long axis' cos and sin, how wide for its length. */
  young: [number, number, number, number, number, number];
  /** The shares (the middle, scattered, the arms), and the starburst's radius (light-years). */
  share: [number, number, number, number];
}

/** Light-years from the middle to the old light's centre, as a share of R per unit of Lopsided; the young light's. */
const OLD_OFF = 0.4, YOUNG_OFF = 0.45;

/** The ragged part's numbers for the maps, the clouds and the dust alike. */
export function raggedNumbers(r: RaggedPart, R: number, disc: number): RaggedNumbers {
  const s = raggedShares(r), o = r.lop * OLD_OFF * R, y = r.lop * YOUNG_OFF * R;
  // (A dwarf's young light lies in a smaller region than a spiral's disc: its scale a little shorter as it grows ragged.)
  const hy = disc * 3.5 * (1 - 0.35 * smooth(FROM, 10, r.t));
  return {
    // (Past Sd the old light drawn out along the young light's axis too, less: Im's about 0.7 as wide as long.)
    old: [o * Math.cos(r.oldAngle), o * Math.sin(r.oldAngle), 1 / (disc * 1.6), 1 - 0.3 * smooth(FROM, 10, r.t) * (1.4 - r.axis)], rag: smooth(FROM, 10, r.t),
    young: [y * Math.cos(r.youngAngle), y * Math.sin(r.youngAngle), hy, Math.cos(r.axisAngle), Math.sin(r.axisAngle), r.axis],
    share: [s.middle, s.scattered, s.arms, burstRadius(R)],
  };
}

/**
 * A starburst's radius: about 0.08 of the galaxy's (M82's burst about 1,000 parsecs across); in a dwarf up to a quarter of
 * it, as far as 1,500 light-years (a blue compact dwarf's burst is much of its body).
 */
export const burstRadius = (R: number): number => Math.max(0.08 * R, Math.min(0.25 * R, 1500));

/**
 * The scattered young light's fall at a place (1 at its centre), as the maps draw it: from the young light's centre,
 * drawn out along its axis.
 */
export function scatteredAt(n: RaggedNumbers, x: number, y: number): number {
  const [cx, cy, h, c, s, ax] = n.young, dx = x - cx, dy = y - cy;
  const u = dx * c + dy * s, v = (-dx * s + dy * c) / ax;
  return Math.exp(-Math.hypot(u, v) / h);
}

/**
 * The young light of a spiral's arms, smooth and in clouds, per unit of the maps' young disc (`mid`, exp(−r / 3.5 disc))
 * on average over the disc: the young light a galaxy has to share (measured once on the default spiral, D918: its clouds'
 * light over the share they carry, 0.73, against the disc's area under `mid`).
 */
export const YOUNG_PER_MID = 0.7;
/**
 * The share of the young light drawn smooth in the maps; the clouds carry the rest (look 2's arms keep 0.3, LOOK2.smooth;
 * a ragged galaxy's body is more of it, its young stars spread between the knots, as NGC 4449's: by eye).
 */
export const RAG_SMOOTH = 0.45;
/** The mean of the scattered light's clumps in the maps (0.2 + its patches' mean, measured once, D918). */
export const PATCH_MEAN = 0.42;

/** The area under a fall exp(−r / h) out to radius a (light-years squared). */
const under = (h: number, a: number): number => 2 * Math.PI * h * h * (1 - (1 + a / h) * Math.exp(-a / h));

/**
 * How bright the ragged light is: the young light a galaxy has (the arms' as a spiral of its size would hold, times the
 * share moved), the maps' smooth scattered light at its centre and the burst's at the middle, and the clouds' light of
 * each (the maps' units times light-years squared).
 */
export function raggedLight(r: RaggedPart, R: number, disc: number): { scattered: number; burst: number; cloudsScattered: number; cloudsBurst: number } {
  const n = raggedNumbers(r, R, disc), s = raggedShares(r), all = YOUNG_PER_MID * under(disc * 3.5, R * 0.95);
  const hy = n.young[2], areaS = under(hy, R * 0.95) * n.young[5], rb = n.share[3], areaB = Math.PI * rb * rb;
  return {
    scattered: (RAG_SMOOTH * all * s.scattered) / (areaS * PATCH_MEAN),
    burst: (RAG_SMOOTH * all * s.middle) / areaB,
    cloudsScattered: (1 - RAG_SMOOTH) * all * s.scattered,
    cloudsBurst: (1 - RAG_SMOOTH) * all * s.middle,
  };
}
