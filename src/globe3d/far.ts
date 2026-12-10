// The globe far out (D405): past the Moon the camera goes on out, and the Space maps take over from the globe's own
// drawing: the solar system true to scale (D208), then the nearby stars (D110), then the Milky Way (D116, D193), each
// faded into the next by distance. Shared by the globe's drawing (its own stars give way as the maps' come in) and the
// interface's (which draws the maps over it), so it has no imports.

export type Vec3 = [number, number, number];

/** A light-year and the Earth's distance from the Sun (km). */
export const LY_KM = 9.4607304725808e12, AU_KM = 149597870.7;
/** How far out the camera goes (km from the world's ground): about 105,700 light-years, the whole galaxy in view. */
export const OUT_KM = 1e18;
/** Where the Space maps begin to show (km from the world's middle): beyond the Moon. */
export const FAR_KM = 2e6;
/**
 * Beyond this (km from the world's middle) the globe's own drawing shows only the sky: the world, its Moon and its Sun
 * are the maps' to draw (each smaller than a pixel by then), and the globe's numbers would lose their way.
 */
export const SKY_ONLY_KM = 1e10;

/** How much of each map shows at a distance from the world's middle (km); the solar system's is 0 near the world. */
export interface FarWeights { solar: number; stars: number; galaxy: number; starsIn: number; galaxyIn: number }

/** A smooth step between two distances, on their logarithms. */
const ramp = (d: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, (Math.log(Math.max(d, 1)) - Math.log(a)) / (Math.log(b) - Math.log(a))));
  return t * t * (3 - 2 * t);
};

/**
 * The maps by distance: the solar system from beyond the Moon (2 to 15 million km), the nearby stars from 300 times the
 * Earth's distance from the Sun to a light-year, the Milky Way from 300 to 3,000 light-years (where the nearby stars'
 * 50 light-years are a speck). `starsIn` and `galaxyIn` say how far each has come in: the globe's own stars (as seen from
 * the Earth) give way to the first, its picture of the Milky Way to the second.
 */
export function farWeights(d: number): FarWeights {
  const solarIn = ramp(d, FAR_KM, 1.5e7), starsIn = ramp(d, 300 * AU_KM, LY_KM), galaxyIn = ramp(d, 300 * LY_KM, 3000 * LY_KM);
  return { solar: solarIn * (1 - starsIn), stars: starsIn * (1 - galaxyIn), galaxy: galaxyIn, starsIn, galaxyIn };
}

/**
 * Where the camera is among the stars, for the maps drawn over the globe: on the world's axes (km from its middle; the
 * Earth's equator and equinox), how it looks (the field of view across), and the world's Sun and (the Earth's) Moon
 * from its middle, with the pole of the Moon's orbit.
 */
export interface FarCamera {
  eye: Vec3; right: Vec3; up: Vec3; fwd: Vec3; fov: number;
  world: string; R: number; sun: Vec3; moon: Vec3 | null; moonPole: Vec3 | null; time: number;
}

/** The galactic axes on the equator's (J2000, Hipparcos): rows are the way to the galaxy's middle, the way it turns at the Sun, and its north pole. */
export const GALACTIC: [Vec3, Vec3, Vec3] = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];
/** The Sun's distance from the Milky Way's middle (light-years; as the galaxy maps have it, D116). */
export const SUN_FROM_CENTRE_LY = 26670;
