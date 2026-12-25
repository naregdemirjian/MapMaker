// The globe far out (D448): past the Moon the camera goes on out, and the Space maps take over from the globe's own
// drawing: the solar system true to scale (D208), then the nearby stars (D110), then the Milky Way (D116, D193), each
// faded into the next by distance. Shared by the globe's drawing (its own stars give way as the maps' come in) and the
// interface's (which draws the maps over it), so it has no imports.

export type Vec3 = [number, number, number];

/** A light-year and the Earth's distance from the Sun (km). */
export const LY_KM = 9.4607304725808e12, AU_KM = 149597870.7;
/** How far out the camera goes (km from the world's ground): about 211,000 light-years, the whole galaxy in view (top to bottom on a wide screen). */
export const OUT_KM = 2e18;
/**
 * (D442) How far out the camera may go, by what the map open is linked to: no further than its Moon; out into its solar
 * system; on to the nearby stars; on to the galaxy. In km from the world's ground: the solar system whole in view from
 * any side (Pluto's orbit reaches 49 times the Earth's distance from the Sun) and no star of the maps showing yet (they
 * come in from 300 times that distance); the nearby stars' 50 light-years whole in view, before they fade (from 200).
 */
export type Reach = 'moon' | 'solar' | 'stars' | 'galaxy';
export const REACH_KM: Record<Exclude<Reach, 'moon'>, number> = { solar: 110 * AU_KM, stars: 150 * LY_KM, galaxy: OUT_KM };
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
 * Earth's distance from the Sun to a light-year (gone again from 200 to 2,000 light-years, where their 50 light-years
 * are a speck), the Milky Way from 8,000 to 40,000 light-years (its picture is a blur seen closer: from 4,000 it was a
 * grey haze). `starsIn` and `galaxyIn` say how far the nearby stars and the galaxy have come in: the globe's own stars
 * (as seen from the Earth) give way to the nearby stars while they show (and come back as they go, so that the sky is
 * not black before the galaxy comes in), its sky as a whole to the galaxy.
 */
export function farWeights(d: number): FarWeights {
  const solarIn = ramp(d, FAR_KM, 1.5e7), starsIn = ramp(d, 300 * AU_KM, LY_KM), starsOut = ramp(d, 200 * LY_KM, 2000 * LY_KM);
  const galaxyIn = ramp(d, 8000 * LY_KM, 40000 * LY_KM);
  return { solar: solarIn * (1 - starsIn), stars: starsIn * (1 - starsOut), galaxy: galaxyIn, starsIn, galaxyIn };
}

/**
 * How much of the globe's own sky shows at a distance from the world's middle (km): its stars as points while the
 * nearby stars do not show (near the world, and again once they are a speck: never a black sky before the galaxy comes
 * in), the whole of it until the galaxy comes in.
 */
export function ownSky(d: number): { points: number; gain: number } {
  const w = farWeights(d);
  return { points: 1 - w.stars, gain: 1 - w.galaxyIn };
}

/**
 * Where the camera is among the stars, for the maps drawn over the globe: on the world's axes (km from its middle; the
 * Earth's equator and equinox), how it looks (the field of view across), and the world's Sun and (the Earth's) Moon
 * from its middle, with the pole of the Moon's orbit.
 */
export interface FarCamera {
  eye: Vec3; right: Vec3; up: Vec3; fwd: Vec3; fov: number;
  world: string; R: number; sun: Vec3; moon: Vec3 | null; moonPole: Vec3 | null; time: number;
  /** (D666) The camera's own frame in the middle of the picture, in its pixels, where the picture shows more round it. */
  own?: [number, number];
  /** (D1185) In a solar system of the user's own (`world` 'system': from its middle, on its axes) that is linked further out: how much of each of those maps shows, the nearest first (outward.ts). */
  shares?: number[];
}

/** The galactic axes on the equator's (J2000, Hipparcos): rows are the way to the galaxy's middle, the way it turns at the Sun, and its north pole. */
export const GALACTIC: [Vec3, Vec3, Vec3] = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];
/** The Sun's distance from the Milky Way's middle (light-years; as the galaxy maps have it, D116). */
export const SUN_FROM_CENTRE_LY = 26670;
