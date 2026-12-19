// Colours from star ages (look 3, D905; the Galaxy Studio's step 5a; the plan D488, section 4, "Colours come from star
// populations"): a galaxy's light is that of four populations of stars, old, middle-aged, young and newborn, each with
// the light a population of its age gives in a camera's bands, from a table by age; the camera's channels are its bands
// (Hubble-like: near-infrared I as red, visual V as green, blue B as blue) and the dust dims each band by its own amount,
// from the way dust dims light by its wavelength. Each part of a galaxy is a mix of them: the middle and the thick disc
// old, the disc old and middle-aged (younger further out), the arms' young light young with newborn stars among them.
// For galaxies made in the studio from step 5a on (`gen.look` 3); today's and every older galaxy keep their colours.
// Pure arithmetic: the same in Node and the browser. Frozen with look 3 once released: a change is look 4.

/**
 * The table by age: a population of stars of one age with the Sun's share of metals, its colours as astronomers give them
 * (blue less visual, B-V; visual less near-infrared, V-I; magnitudes against Vega's: larger is redder). Rounded from
 * models of aging star populations (Bruzual and Charlot 2003, Chabrier's mix of star masses); ages in years.
 */
export const AGE_TABLE: ReadonlyArray<{ age: number; bv: number; vi: number }> = [
  { age: 3e6, bv: -0.25, vi: -0.22 },
  { age: 1e7, bv: -0.08, vi: 0.25 },
  { age: 1e8, bv: 0.0, vi: 0.12 },
  { age: 3e8, bv: 0.2, vi: 0.35 },
  { age: 1e9, bv: 0.55, vi: 0.75 },
  { age: 2e9, bv: 0.65, vi: 0.88 },
  { age: 5e9, bv: 0.82, vi: 1.05 },
  { age: 1e10, bv: 0.92, vi: 1.17 },
];

/** The four populations: their ages (years). */
export const POPULATIONS = { newborn: 3e6, young: 1e8, middle: 2e9, old: 1e10 } as const;
export type PopulationName = keyof typeof POPULATIONS;

/** A population's colours at an age (years): from the table, between its rows in the logarithm of the age. */
export function coloursAt(age: number): { bv: number; vi: number } {
  const t = AGE_TABLE, la = Math.log(Math.max(t[0].age, Math.min(t[t.length - 1].age, age)));
  for (let i = 1; i < t.length; i++) {
    if (la <= Math.log(t[i].age)) {
      const a = Math.log(t[i - 1].age), f = (la - a) / (Math.log(t[i].age) - a);
      return { bv: t[i - 1].bv + f * (t[i].bv - t[i - 1].bv), vi: t[i - 1].vi + f * (t[i].vi - t[i - 1].vi) };
    }
  }
  return { bv: t[t.length - 1].bv, vi: t[t.length - 1].vi };
}

/** A population's light in the bands B, V and I, against V's (Vega's colours as equal light in each). */
export function bandLight(age: number): { B: number; V: number; I: number } {
  const c = coloursAt(age);
  return { B: Math.pow(10, -0.4 * c.bv), V: 1, I: Math.pow(10, 0.4 * c.vi) };
}

/**
 * The camera (Hubble-like, the twins' own): its channels' bands, and how much the dust dims each against the visual band
 * (the way dust dims light by wavelength, with the Milky Way's mix of grains: at 0.81, 0.55 and 0.44 micrometres).
 * The picture's colour: a Hubble picture shows the populations' colours narrowed (its makers balance and stretch each band):
 * the logarithms of the band ratios about a third as far apart as the light's own (`squeeze`), about the middle-aged
 * population's, shown white; measured on the four twins (their middles cream, blue over red about 0.8 where not burnt
 * white; their young light blue, about 1.6, as look 2's). The dust's dimming is not narrowed so: the twins' dark places
 * redden as the dust's own law says (their slope 0.23 to 0.87 a unit of darkening; the law's 0.74 in front of the light).
 */
export const CAMERA = { channels: ['I', 'V', 'B'] as const, kappa: [0.6, 1.0, 1.34] as [number, number, number], squeeze: 0.4, neutral: POPULATIONS.middle };

/** The colour (red, green, blue: its brightness 1 as the picture weighs it) a population of this age shows. */
export function populationColour(age: number): [number, number, number] {
  const b = bandLight(age), n = bandLight(CAMERA.neutral);
  const br = CAMERA.squeeze * Math.log((b.B / b.I) / (n.B / n.I)), gr = CAMERA.squeeze * Math.log((b.V / b.I) / (n.V / n.I));
  const c: [number, number, number] = [1, Math.exp(gr), Math.exp(br)];
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return [c[0] / lum, c[1] / lum, c[2] / lum];
}

/** A mix of populations by their shares of the light: its colour (brightness 1). */
export function mixColour(shares: Partial<Record<PopulationName, number>>): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  let total = 0;
  for (const [k, s] of Object.entries(shares) as Array<[PopulationName, number]>) {
    if (!(s > 0)) continue;
    const c = populationColour(POPULATIONS[k]);
    for (let i = 0; i < 3; i++) out[i] += c[i] * s;
    total += s;
  }
  return total > 0 ? [out[0] / total, out[1] / total, out[2] / total] : [1, 1, 1];
}

/**
 * What each part of a galaxy is made of (shares of its light by population): the middle, the bar and the halo old; the
 * old disc old within, more of it middle-aged further out (its two colours, inside a sixth of the radius and beyond 0.6,
 * the 3D blending between); the arms' young light young, with newborn stars among them.
 */
export const PART_POPULATIONS: Record<'old' | 'oldOut' | 'young' | 'bulge' | 'bar' | 'core' | 'halo', Partial<Record<PopulationName, number>>> = {
  old: { old: 0.75, middle: 0.25 },
  oldOut: { old: 0.3, middle: 0.55, young: 0.15 },
  young: { young: 0.6, newborn: 0.4 },
  bulge: { old: 0.9, middle: 0.1 },
  bar: { old: 0.85, middle: 0.15 },
  core: { old: 0.9, middle: 0.1 },
  halo: { old: 1 },
};
