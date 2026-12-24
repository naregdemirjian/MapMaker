// (D1065 to D1070) The air of an invented planet, from what the app knows of it: what its clear air scatters by its
// gases, its dust, its methane haze, a hot planet's cloud deck, a gas giant's air; and the air of the looks lit by a
// lamp. Numbers only (the globe's air maker, scene.ts `air`, makes the renderer's of them), so the app can ask too.
import type { Vec3 } from './astro.ts';
import type { AirSettings } from './scene.ts';
import type { InventedSpec } from './worlds.ts';
import { HAZE_HIGH, HAZE_LAYER } from './light.ts';

/** The oxygen above the Earth's ground (bar). */
const EARTH_O2 = 0.2122;
/**
 * (D1018) How much ozone stands over a planet (the Earth's 1), by its oxygen: a global model of the Earth's air with less oxygen
 * (https://arxiv.org/pdf/2102.11675): 279 Dobson units at the Earth's, 169 at a tenth, 136 at a twentieth, 66 at a
 * hundredth, 45 at half that, 18 at a thousandth; none a tenth further down (a guess, as is taking it by the oxygen's
 * pressure, whatever the star).
 */
const OZONE: ReadonlyArray<readonly [number, number]> = [[-4, 0], [-3, 18], [-2.301, 45], [-2, 66], [-1.301, 136], [-1, 169], [0, 279]];
export function ozoneOver(o2Bar: number): number {
  const x = Math.log10(Math.max(1e-9, o2Bar) / EARTH_O2), i = OZONE.findIndex(([at]) => x < at);
  if (i <= 0) return i === 0 ? 0 : 1;
  const [a, p] = OZONE[i - 1], [b, q] = OZONE[i];
  return (p + ((q - p) * (x - a)) / (b - a)) / 279;
}
/**
 * (D1065) What a clear gas scatters, molecule for molecule: its Rayleigh cross-section at 532 nm (1e-27 cm²) and a
 * mole's mass (g). Measured: carbon dioxide 13.3, oxygen 4.55, methane 11.3 (He and others 2021, their table 2:
 * https://acp.copernicus.org/articles/21/14927/2021/); nitrogen 5.30 by the refractive index and King factor of their
 * table 1 (Bates 1984, measured to a hundredth); argon 4.45 (Sneep and Ubachs 2005, from memory of their table: its
 * refractive index gives 4.6). Against the Earth's air: nitrogen 1.03, oxygen 0.89, carbon dioxide 2.59, methane
 * 2.20, argon 0.87. And all of them the same blue: from 660 to 404 nm each grows 7.5 to 7.7 times.
 */
const GAS = { n2: [5.3, 28.013], o2: [4.55, 31.998], co2: [13.3, 44.01], ch4: [11.3, 16.043], ar: [4.45, 39.948] } as const;
/** The shares of an air's gases by number; the rest is nitrogen. */
export interface Gases { co2: number; ch4: number; o2: number; ar: number }
export const EARTH_GASES: Gases = { co2: 4.2e-4, ch4: 1.9e-6, o2: 0.2095, ar: 0.0093 };
const mixOf = (g: Gases): { sigma: number; molar: number } => {
  const share = { n2: Math.max(0, 1 - g.co2 - g.ch4 - g.o2 - g.ar), o2: g.o2, co2: g.co2, ch4: g.ch4, ar: g.ar };
  let sigma = 0, molar = 0;
  for (const k of ['n2', 'o2', 'co2', 'ch4', 'ar'] as const) { sigma += Math.max(0, share[k]) * GAS[k][0]; molar += Math.max(0, share[k]) * GAS[k][1]; }
  return { sigma, molar };
};
const EARTH_MIX = mixOf(EARTH_GASES);
/**
 * (D1065) How much light the clear air over a place scatters, the Earth's 1: by the molecules over it (its pressure
 * over its gravity and a mole's mass) and by what each scatters. Mars 0.028, Venus 170.
 */
export function airThickness(pressureBar: number, gravityEarth = 1, gases: Gases = EARTH_GASES): number {
  const m = mixOf(gases);
  return (Math.max(0, pressureBar) / 1.013 / Math.max(0.05, gravityEarth || 1)) * (EARTH_MIX.molar / m.molar) * (m.sigma / EARTH_MIX.sigma);
}

/** A haze in the air: how much it takes from a ray at the ground (a km, green), by colour (green 1), the share of it scattered on, how far forward, and how deep it lies (km). */
interface Haze { beta: number; ext: Vec3; omega: Vec3; g: number; H: number }
/** The haze's column over the ground for each unit at the ground, beyond its own depth: the high haze (shaders.ts hazeHigh), in the air's scale heights. */
const HIGH_COLUMN = HAZE_HIGH * (0.5 + 1.1 * HAZE_LAYER);
/**
 * (D1066) Dust in the air of a planet with bare dry ground: an optical depth of 0.15 where all its face is such ground
 * (Mars: 0.15 in the clear half of its year, 0.4 in the dusty half, https://link.springer.com/10.1007/s11214-024-01092-z;
 * the clear season's, by the eye: at 0.3 the ground's marks washed out as they do not on photographs of Mars, and
 * the app's own Mars, set beside photographs, has less still),
 * as much less as less of its face is (the Earth, a tenth of it desert: 0.03, as its dust is measured, and in the
 * Earth's own haze here already: so only what is beyond a tenth counts); none under air
 * too thin to lift it (a guess: from half a millibar, all of it from three). As deep as the air where nothing washes
 * it out, low where rain does. Its grains are the ground's own, as fine dust: far brighter than the ground they lie
 * on, by a rule fitted on Mars (ground 0.33, 0.18, 0.07 in red, green, blue: dust that scatters 0.97, 0.91, 0.77 of
 * what it meets).
 */
export const DUST_DEPTH = 0.15;
const EARTH_DRY = 0.1;
export function dustOf(pressureBar: number, H: number, ground?: { dry: number; colour: Vec3 }): Haze | null {
  // (Beyond the Earth's share of such ground, a tenth: the Earth's own haze, which every air here has, holds its dust already.)
  const dry = Math.max(0, (Math.min(1, ground?.dry ?? 0) - EARTH_DRY) / (1 - EARTH_DRY));
  const wind = Math.max(0, Math.min(1, (Math.log10(Math.max(1e-9, pressureBar)) + 3.3) / 0.8));
  const tau = DUST_DEPTH * dry * wind * wind * (3 - 2 * wind);
  if (!ground || !(tau > 1e-4)) return null;
  const depth = H * (0.25 + 0.75 * dry);
  return { beta: tau / (depth + HIGH_COLUMN * H), ext: [1, 1, 1], omega: ground.colour.map(dustShare) as Vec3, g: 0.7, H: depth };
}
/** The share of light a grain of fine dust scatters on, from the brightness of the ground it comes from (above). */
export function dustShare(ground: number): number {
  const a = Math.max(0.005, Math.min(0.95, ground)), gamma = (1 - a) / (1 + a);
  return 1 - 0.4 * (gamma * gamma) ** 1.9;
}
/**
 * (D1069) Methane's haze: where an air has a tenth as much methane as carbon dioxide or more and next to no oxygen,
 * sunlight makes an orange haze of it, thick from a fifth on (Arney and others, https://arxiv.org/pdf/1610.04515;
 * 0 to 1 here). Titan's: an optical depth of 4.5 in green, more in blue and less in red as one over the wavelength
 * (Tomasko and others 2008). Thinner under more gravity, which pulls it down sooner (a guess: by its square root,
 * which gives the early Earth of the models about a third of Titan's). Its grains scatter red and take blue; it
 * is made high up and lies twice as deep as the air.
 */
export function methaneHaze(g: Gases | undefined, pressureBar: number): number {
  if (!g || !(g.ch4 > 0)) return 0;
  const step = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  // (Enough methane to make it of: a ten-thousandth of a bar; no oxygen: under a thousandth of the air.)
  return step((g.ch4 / Math.max(1e-9, g.co2) - 0.1) / 0.1) * step(1 - g.o2 / 1e-3) * step((pressureBar * g.ch4) / 1e-4);
}
export const METHANE_DEPTH = 4.5;
/** What its grains scatter on of the light they meet (red, green, blue): within what is measured on Titan (0.95 to 0.97, 0.86 to 0.93, 0.6 to 0.85), the choice that gives Titan's own orange here. */
const THOLIN: Vec3 = [0.96, 0.87, 0.6];

/**
 * (D447) The air of an invented planet from its pressure (bar), surface gravity (the Earth's 1), scale height (km) and
 * oxygen (bar); its ozone by its oxygen. (D1065) And from what it is made of: its clear air scatters by its gases
 * (`airThickness`; the Earth's when not told), always the same blue; its other colours are its dust's (`dustOf`), its
 * methane haze's (`methaneHaze`) and, where it is thick, the white of light scattered many times. (D1068) A gas giant's
 * is the app's own Jupiter's, as deep against its size.
 */
export function inventedAir(pressureBar: number, gravityEarth = 1, scaleHeightKm = 8, o2Bar = EARTH_O2, more: Partial<Pick<InventedSpec, 'gases' | 'ground' | 'giant' | 'R'>> = {}): AirSettings | null {
  if (more.giant) { const f = JUPITER_R / Math.max(500, more.R ?? JUPITER_R); return { k: 0.12 * f, dust: 0.2 * f, H: 27 / f, top: 600 / f, ozone: 0 }; }
  if (!(pressureBar > 0.0005)) return null;
  const H = Math.max(2, Math.min(60, scaleHeightKm || 8));
  // (The Earth's own low haze, of water and salt: with the air above each place, its pressure over its gravity.)
  const column = pressureBar / 1.013 / Math.max(0.05, gravityEarth || 1);
  // (The ozone layer stands as many times higher and deeper as the air is deep: as much thinner, for the same amount.)
  const air: AirSettings = { k: Math.min(AIR_MOST, (airThickness(pressureBar, gravityEarth, more.gases) * 8) / H), dust: Math.min(3, column), H, top: Math.max(60, 12 * H), ozone: (ozoneOver(o2Bar) * 8) / H };
  const dust = dustOf(pressureBar, H, more.ground), methane = methaneHaze(more.gases, pressureBar);
  if (!dust && !(methane > 0)) return air;
  const hazes: Haze[] = [{ beta: 4.44e-3 * air.dust!, ext: [1, 1, 1], omega: [0.9, 0.9, 0.9], g: 0.8, H: 0.15 * H }];
  if (dust) hazes.push(dust);
  if (methane > 0) { const depth = 2 * H; hazes.push({ beta: (METHANE_DEPTH * methane * Math.min(1, Math.sqrt(0.138 / Math.max(0.05, gravityEarth || 1)))) / (depth + HIGH_COLUMN * H), ext: [550 / 610, 1, 550 / 465], omega: THOLIN, g: 0.65, H: depth }); }
  // (One haze for the globe's air, of them all: what they scatter and take together, as deep and as far forward as they are by their weight.)
  let beta = 0, deep = 0, fwd = 0, lit = 0; const scat: Vec3 = [0, 0, 0], abs: Vec3 = [0, 0, 0];
  for (const h of hazes) {
    beta += h.beta; deep += h.beta * h.H; fwd += h.beta * h.omega[1] * h.g; lit += h.beta * h.omega[1];
    for (let c = 0; c < 3; c++) { scat[c] += h.beta * h.ext[c] * h.omega[c]; abs[c] += h.beta * h.ext[c] * (1 - h.omega[c]); }
  }
  return { ...air, dust: 1, haze: scat.map((v) => v / 3.996e-3) as Vec3, hazeAbs: abs.map((v) => v / 0.444e-3) as Vec3, g: fwd / lit, hazeH: deep / beta };
}
const JUPITER_R = 69911;
/** The most clear air the globe draws, the Earth's 1 at the ground: (D447) 40; what is over it scatters no more to the eye (all is white long before). */
const AIR_MOST = 40;

/**
 * (D1067) A hot planet's closed cloud deck. Too hot at the ground for rain, a planet has no weather made (the
 * app's), but its settings may give it cloud. Under air of carbon dioxide that is sulphuric haze, as Venus's (under
 * other air there is nothing here to make cloud of where no rain falls: none). It stands where the air has cooled to
 * some 300 K on the way up, as a closed layer if enough air is left there (Venus: at a bar or so; a planet of bare
 * hot rock under one bar: thousandths of a bar, no cloud). Drawn as an even layer as closed as its settings say, with
 * only the air above its top over it: a tenth of a bar (where thick airs turn from weather to still, clear layers),
 * cold, so shallow. What takes Venus's blue is in it (Venus's face is some 0.9, 0.85, 0.7 as bright in red, green
 * and blue): cream, not white.
 */
export interface Deck { cover: number; air: AirSettings; cloudH: number }
export function deckOver(s: Pick<InventedSpec, 'pressureBar' | 'gravityEarth' | 'scaleHeightKm' | 'gases' | 'surfaceK' | 'lapseKkm' | 'clouds' | 'giant'>): Deck | null {
  if (s.giant || !(s.pressureBar > 0.001) || !((s.clouds ?? 0) > 0.004) || !((s.surfaceK ?? 0) > DECK_FROM_K)) return null;
  const Ts = s.surfaceK!, step = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  // (The pressure where its air has cooled to 300 K: rising air cools as its pressure to the power of its lapse times its scale height over its warmth.)
  const at = s.pressureBar * (300 / Ts) ** (Ts / (Math.max(1, s.scaleHeightKm || 8) * Math.max(1, s.lapseKkm ?? 9.8)));
  const cover = Math.min(1, s.clouds!) * step((Math.log10(Math.max(1e-9, at)) + 2) / 1.5) * step((s.gases?.co2 ?? 0) / 0.5);
  if (!(cover > 0.02)) return null;
  // (The air above its top: a tenth of a bar at most, at some 240 K.)
  const top = Math.min(0.1, at), H = Math.max(2, Math.min(60, ((s.scaleHeightKm || 8) * 240) / Ts)), cloudH = 0.5 * H;
  // (What takes its blue, as a thin haze above it that takes and hardly scatters: looked straight down on, twice through it, 0.99, 0.96 and 0.85 come back.)
  const take: Vec3 = [0.004, 0.02, 0.08], veil = 0.05, depth = H;
  const k = (airThickness(top, s.gravityEarth, s.gases) * 8) / H * Math.exp(cloudH / H), per = Math.exp(cloudH / depth) / (depth + HIGH_COLUMN * H);
  return { cover, cloudH, air: { k, dust: 1, H, top: Math.max(40, 12 * H), ozone: 0, haze: [veil, veil, veil].map((v) => (v * per) / 3.996e-3) as Vec3, hazeAbs: take.map((v) => (v * per) / 0.444e-3) as Vec3, g: 0.75, hazeH: depth } };
}
/** The ground's warmth (kelvin) from which no weather is made for a planet (the app's `hasWeather`: no rain there). */
export const DECK_FROM_K = 380;

/**
 * (D1070) An air for the looks lit by a lamp ("Your map", the atlas): never more than the Earth's, whatever the
 * planet's: there the user's map is what is shown, and no air may hide it.
 */
export function mapAir(a: AirSettings): AirSettings {
  const H = a.H ?? 8, k = Math.min(a.k ?? 1, 8 / H);
  const column = ((a.haze?.[1] ?? 1) * 3.996e-3 + (a.hazeAbs?.[1] ?? 1) * 0.444e-3) * (a.dust ?? 1) * ((a.hazeH ?? 0.15 * H) + HIGH_COLUMN * H), earth = 4.44e-3 * (1.2 + HIGH_COLUMN * 8);
  return { ...a, k, dust: (a.dust ?? 1) * Math.min(1, earth / Math.max(1e-12, column)) };
}
