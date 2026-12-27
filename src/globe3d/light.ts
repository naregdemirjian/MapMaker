// Light in true amounts (D1001): how much light a world gets from its star, how large and what colour that star is in
// its sky, what its face looks like, and what the camera makes of it (as the eye, adapted most of the way; at one fixed
// setting; or with everything visible, as the globe drew before). Numbers only, no drawing: scene.ts makes the frame
// from them.
//
// The scale: 1 is the Earth's sunlight (white ground under it sends back 1/pi, about 40,000 candelas a square metre).
// Everything the globe draws in true amounts is on it: the star's face, lit ground, the corona, city lights, the
// sky's stars. The camera's gain is laid on before the scene is written, so that the numbers hold in the picture's
// half floats (to 65,504) whatever the star.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';

/** The Sun's temperature (kelvin): a star as hot is white. */
export const SUN_TEFF = 5772;

export type { CameraKind } from './settings.ts';

/**
 * A world's own star, as the globe draws it: its radius (km), temperature (kelvin), light (the Sun's 1), the lot its
 * face's fine shapes are drawn by, and its mass (the Sun's 1; for the size of its skin's cells).
 */
export interface Star { R: number; teffK: number; lightSun: number; seed: number; massSun: number }
/** A star's mass (the Sun's 1) where none is told: that of a star of the main sequence with its light. */
export const massOfLight = (lightSun: number): number => Math.pow(clamp(lightSun, 1e-5, 1e7), 1 / 3.5);

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LUM: Vec3 = [0.2126, 0.7152, 0.0722];
const lum = (c: Vec3) => c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2];

/**
 * A star's radius (km) from its light (the Sun's 1) and its temperature: the two the planet model keeps to. Its own
 * size for a star does not agree with them (D1000), so it is not used.
 */
export const starRadiusKm = (lightSun: number, teffK: number): number =>
  Math.sqrt(Math.max(lightSun, 1e-12)) * (SUN_TEFF / clamp(teffK, 1000, 100000)) ** 2 * A.R_SUN;

/**
 * A star's colour by its temperature, as bright as white (its luminance 1): Planck's law at 610, 550 and 465 nm
 * against the Sun's, so that a star as hot as the Sun is white as the Earth's Sun is drawn.
 */
export function starColour(teffK: number): Vec3 {
  const T = clamp(teffK, 1000, 100000);
  const c = [23587, 26160, 30942].map((k) => (Math.exp(k / SUN_TEFF) - 1) / (Math.exp(k / T) - 1)) as Vec3;
  const l = lum(c);
  return [c[0] / l, c[1] / l, c[2] / l];
}

/** The light at a distance (km) from a star (the Sun's light 1): the Earth's sunlight 1. */
export const lightAt = (lightSun: number, km: number): number => lightSun * (A.AU_KM / Math.max(km, 1)) ** 2;

// ---------------------------------------------------------------- the camera
/**
 * As the eye: how far it adapts to the light of a world's day. Most of the way, not all (on the logarithm: 0.85 of the
 * way to more light, 0.9 to less): a world with 300,000 times the Earth's light is drawn seven times as bright as the
 * Earth by day, dazzling; one with a thousandth, half as bright. The Earth's own (1) exactly as it was.
 */
export const EYE_ADAPTS = { bright: 0.9, dim: 0.9 };
export const eyeGain = (S: number): number => { const s = clamp(S, 1e-12, 1e12); return Math.pow(s, -(s > 1 ? EYE_ADAPTS.bright : EYE_ADAPTS.dim)); };
/**
 * ...and its colour: the eye takes the light it lives in half way to white (on the logarithm), so a red star's world
 * is warm and not red all over. `k` 0 leaves the colour as it is (the camera of true brightness).
 */
export function adaptedColour(c: Vec3, k = 0.5): Vec3 {
  const a = c.map((v) => Math.pow(Math.max(v, 1e-6), 1 - k)) as Vec3, l = lum(a);
  return [a[0] / l, a[1] / l, a[2] / l];
}

/**
 * The eye in the dark: with nothing lit in view (the brightest thing the meter finds, in the picture's numbers at the
 * day's setting, under DARK_BELOW) it opens up, nine tenths of the way to what is there: by 8 stops at most while the
 * sky's stars and the night's lights are drawn as the look has them (they need no more), by 18 with them at their
 * true brightness (the stars come out as they do for an eye in the dark). With anything sunlit in view it stays at
 * the day's setting: the Earth by day is drawn as it always was.
 */
export const DARK_BELOW = 1 / Math.PI, DARK_STOPS = { look: 8, trueSky: 18 };
/**
 * (D1023) ...and how it opens. DARK_BELOW is white ground squarely lit by the world's star: with nothing that bright
 * in view, but something sunlit still (down to a sixtieth of it: the first `stops`), the eye opens half of the way:
 * the day's edge, a world dimly lit, clouds under a low Sun are seen brighter and stay what they are. Beyond that, in
 * the dark, nine tenths of the way, and from there on as far as it did before (when it opened under 0.05 only).
 */
export const DARK_LIT = { share: 0.5, stops: 6 };
/**
 * (D1071) The sky's own light in the Moon's shadow at a total eclipse, as a share of the light the air scatters about
 * more than once by day. `true`: by measure (the sky overhead at totality is a ten-thousandth to a thousandth of the
 * day's; in the app's own pictures two thousandths of that light give 3 ten-thousandths of the day's sky overhead).
 * `look`: eight times that. The eye of the look opens 8 stops at most where a real eye opens some 11 for such a sky,
 * and the look's stars and city lights are written for it; the sky of an eclipse written by measure stayed black
 * and full of stars before them.
 */
export const ECLIPSE_SKY = { true: 0.002, look: 0.016 };
/**
 * (D1008) Glowing ground at what the eye takes it toward (`glowSeen`) is told to the meter as this: the eye then opens
 * before it by a stop and a third, and before dimmer glow as it did before D1023.
 */
export const GLOW_READ = 0.05;
/**
 * The most the eye may open in the dark (stops): by the sky asked for, and not at all where the solar system's map
 * shows (`solar`, 0 to 1: how far that map has come in, beyond the Moon). Its lines and names are to be read there,
 * and an eye opened to the dark would lay the Sun's glare over the inner planets (D1005).
 */
export function darkMost(trueSky: boolean, solar: number): number {
  return (trueSky ? DARK_STOPS.trueSky : DARK_STOPS.look) * (1 - clamp(solar, 0, 1));
}
/**
 * (D1008) Before a world whose ground glows the eye may open further, by as much as its day's setting lies under
 * the Earth's: with the star behind the planet an eye sees the dark as it would anywhere, and ground at a thousand
 * degrees glows in it. (Eight stops from the setting for a day 300,000 times the Earth's left such a night black.)
 */
export function darkMore(S: number, solar: number): number {
  return clamp(-Math.log2(eyeGain(Math.max(S, 1))), 0, 30) * (1 - clamp(solar, 0, 1));
}
/**
 * (D1008) What the eye takes glowing ground toward, in the picture's numbers: what white ground under the world's
 * star is drawn at. With the dark's own rule (nine tenths of the way) the eye then takes ground that glows exactly
 * as it takes white ground under a star that gives the same light: dull red ground dim, white-hot ground dazzling.
 */
export const glowSeen = (S: number): number => (eyeGain(S) * clamp(S, 1e-12, 1e12)) / Math.PI;
/**
 * (D1254) Standing on a world by day the eye goes by the land and the sky round it (`mid`: how bright the picture's middle patch is,
 * at the day's setting) and not by the brightest thing there, a cloud or an arc of rings, by which it is set from space (so noon
 * looked like late dusk): it opens until that middle is as bright as `mid` here, by `most` stops at most; over ice, bright all
 * round, not at all. `under`: how far day stands over it (stand.ts awayFromSuns). Through a long lens it is turned to one thing, and
 * is set by that.
 */
export const GROUND = { mid: 0.16, most: 2.2 };
export function groundOpen(under: number, fov: number, mid: number): number {
  const t = clamp((fov - SQUINT_LENS[0]) / (SQUINT_LENS[1] - SQUINT_LENS[0]), 0, 1);
  return clamp(under, 0, 1) * t * t * (3 - 2 * t) * clamp(Math.log2(GROUND.mid / Math.max(mid, 1e-9)), 0, GROUND.most);
}
/** How far the eye should open (stops) for a meter's reading `peak` taken with the eye open by `used` stops. */
export function darkTarget(peak: number, used: number, most: number): number {
  const p0 = Math.max(peak, 0) / Math.pow(2, used);
  if (!(p0 < DARK_BELOW)) return 0;
  const d = Math.log2(DARK_BELOW / Math.max(p0, 1e-12)), lit = DARK_LIT.stops;
  return clamp(d < lit ? DARK_LIT.share * d : DARK_LIT.share * lit + EYE_ADAPTS.dim * (d - lit), 0, most);
}
/**
 * (D1024) A star's face in the picture beside something its light falls on (the day's edge with the star at the rim):
 * the eye sets itself by what is lit beside the star, and lets the star's face burn out, as a photograph of a sunset
 * does. `around`: the brightest lit thing away from the star's face; `near`: at and close about it (both at the day's
 * setting). Down to the first of these numbers beside the star it counts alone; under the second the star's face
 * counts as before (in space, over the night side: the eye stays shut before a star).
 */
export const BESIDE_STAR = [0.02, 0.005];
export function besideStar(around: number, near: number): number {
  if (!(near > around)) return around;
  const w = clamp(Math.log2(BESIDE_STAR[0] / Math.max(around, 1e-12)) / Math.log2(BESIDE_STAR[0] / BESIDE_STAR[1]), 0, 1);
  return Math.pow(near, w) * Math.pow(Math.max(around, 1e-12), 1 - w);
}
/** How fast the eye follows (seconds to cover about two thirds of the way): quickly to more light, slowly into the dark. */
export const EYE_SECONDS = { down: 0.3, up: 1.1 };
/** The eye's setting (stops over the day's) a moment `dt` (s) later on its way to `target`; there, once within a fiftieth of a stop. */
export function easeEye(now: number, target: number, dt: number): number {
  const d = target - now;
  if (Math.abs(d) < 0.02) return target;
  return now + d * (1 - Math.exp(-Math.max(0, dt) / (d < 0 ? EYE_SECONDS.down : EYE_SECONDS.up)));
}
/** A new reading moves the eye only when it asks for this much more or less (stops): a frame drawn sharper reads a little otherwise. */
export const EYE_HOLDS = 0.3;

/**
 * A star small in the picture is held at this (the picture's numbers), where its shapes show: twice as bright as
 * white ground in the Earth's daylight (the film curve flattens all above it). Its true light is in its glare and in
 * what it lights. A star large in the picture is not held (D1006: brilliance first): its face is as bright as the
 * camera's setting truly leaves it, which burns it out to white; its shapes show only where the camera is set for a
 * face (the long lens the eye closes for, the fixed setting for a star's face, thick air before a low star).
 */
export const FACE_SHOWN = 0.6;
/** The most a face is written at, held or not: to well past white, and no more than the glow's copies should carry. */
export const FACE_TRUE = 12;
/**
 * A face held at FACE_SHOWN has its own light and shade drawn this much stronger (a power): near white the film
 * curve takes most of them away, and so they show about as on a face rightly exposed (its edge at 0.6 of its middle
 * is drawn at 0.28).
 */
export const FACE_CONTRAST = 2.5;
/**
 * (D1006) A large star that is not held is written at this at least: twice the film curve's top (3: clean white), so
 * that it is white for certain and its glow strong. (A star that fills its world's sky is hardly brighter than white
 * ground under it, the giant of the trials 2.8 times; a camera or an eye burns that out, the film curve here holds
 * three stops above white ground and showed it pale grey.) By the glare's setting: half of this to twice.
 */
export const FACE_WHITE = 6;
/**
 * ...and its own light and shade are drawn this much stronger (a power): of a burnt-out face only the last of its
 * darkening toward the edge falls below white, a soft rim: the one shape it has.
 */
export const FACE_EDGE = 5;
/**
 * With a large star in the picture the eye closes a little: until white ground under its light is at FACE_SHOWN
 * times pi (bright, not burnt out: the star's face, pi over its share of the sky times brighter, is the brightest
 * thing there, and its world still as bright as the Earth by day: never darker). By the share of the picture the
 * star covers (begins, wholly). Away from the star the world dazzles again. By the same share the sky's stars of the
 * look go out (D1006: no eye sees stars beside a face of light).
 */
export const BIG_STAR_SHARE: [number, number] = [0.02, 0.2];
/**
 * The eye looking at a star through a long lens (D446's Sun filter, kept for what it was made for: the Sun in an
 * eclipse, the Moon's bite out of it): it closes until the star's face is at FACE_SHOWN, and all else is as dark
 * beside it as it truly is. From a lens this narrow (degrees: wholly, not at all), and the star's disc this share of
 * the picture across (begins, wholly: D446's own). In an ordinary wide view nothing closes: D446's filter went by the
 * disc's share alone, and a red dwarf's sun, two or three times the Sun's size in its planet's sky, blacked its
 * planet out.
 */
export const SQUINT_LENS: [number, number] = [18, 35], SQUINT_FROM: [number, number] = [0.015, 0.03];
/**
 * The star's glare (a core, a veil and streaks about a point) is for a star small in the picture: all of it up to the
 * first share of the picture across, none from the second. A star larger than that is not held at FACE_SHOWN, and
 * its light spills instead (SPILL), with a glow along its edge (HALO).
 */
export const GLARE_UNTIL: [number, number] = [0.08, 0.25];
/**
 * (D1006) An invented star large in the picture spills its light as it does in an eye or a lens. Its face, not held,
 * glows through the picture's glow as everything bright does (the glow's chain: ever smaller copies of the picture,
 * each spreading its light twice as far as the one before, added together). For such a star the chain is weighted
 * anew, so that the glow is strong at its edge and the rest of the picture keeps its contrast (all copies alike, as
 * for the glow of small things, its light lay over everything like fog: the sky mid grey, a planet before its face
 * light grey): the copies of `below` dots across or fewer count `fall` times the one before, each. And the chain is
 * carried on from its last copy down to two dots across; the first of `veil` dots or fewer counts `wide` times the
 * one before: a soft veil over the whole picture, by the star's light and by how much of the picture it fills, and
 * by the glare's setting. (In dots across, whatever the picture's own size: a copy of so many dots spreads light
 * over the same share of the picture always. By the copies' share of the picture's width instead, tried, a still at
 * four samples a dot had half the glow of the screen's picture.) Beside such a star the sky's stars are lost in its
 * light: none at its edge, all of them back `stars` of the picture's width from it.
 */
export const SPILL = { below: 48, fall: 0.5, veil: 8, wide: 0.3, stars: 0.2 };
/**
 * A star large in the picture has a glow along its edge, on the sky alone (the ground hides it, the air lies before
 * it): a tenth of its face's light just past the edge, a thirtieth farther off (the angles in radians: 0.7 and 3.4
 * degrees). The real Sun's (through a long lens, with the camera of true brightness) is reckoned from its face as
 * shown, at most this many times the most it is shown at (D1001). (D1006) An invented star's from its face as
 * written, at most this many times FACE_SHOWN, and none while its face is at FACE_SHOWN or under it (the camera set
 * for the face: the sky is black at its edge). The spill alone, tried, left the sky at its edge darker than this
 * glow had it: a white disc with a modest glow.
 */
export const HALO = { edge: 0.1, near: 0.012, wide: 0.03, far: 0.06, most: 2.5 };

/**
 * The sky's and the night's true light against the pictures' own units: the star map's glow (its brightest Milky Way
 * 0.16, truly about 20.5 magnitudes a square arcsecond) and a city's lights (the night picture's brightest 1, truly
 * about 2 candelas a square metre from above): each right within a factor of two or three.
 */
export const TRUE_GLOW = 4e-8, TRUE_LIGHTS = 1.5e-5;
/**
 * A star of the star map in true light: the map draws faint stars far brighter against bright ones than they are
 * (measured on 26 named stars of magnitude 0 to 5.7: within 0.65 magnitudes), so a star's true light is its light on
 * the map (`e`: the map's units times the sky it covers) times `k` (e / at)^power. (The ten brightest are cut short
 * on the map itself: Sirius is drawn no brighter than Vega.)
 */
export const TRUE_STAR = { k: 3.864e-7, at: 4.33e-5, power: 0.592 };

// ---------------------------------------------------------------- the last step: light into a picture
/**
 * (D1023) The film: how light becomes the picture's colours. After NASA's own way with its pictures of the whole Earth
 * (DSCOVR EPIC: a byte is the 0.7th power of 1.1 times what the ground sends back times the Sun's height), which shows
 * differences between bright things one and a half times their size (the curve before, AgX, at half), with two soft
 * ends: `k`, how much light is white (white ground squarely lit by the Earth's Sun, times k, is the curve's 1; what is
 * brighter is held softly: `n`, the smaller the softer; clouds keep their shapes, a star still burns out); `toe`, where
 * the dark falls to black (the picture's numbers after the exposure: space is black, not grey); `sat`, how strong the
 * colours are (1: as the light has them).
 */
export interface Film { k: number; toe: number; n: number; sat: number }
export const FILM: Film = { k: 1.8, toe: 0.008, n: 2.4, sat: 1.1 };
/** (D1026) The film of the looks lit by a lamp (the map as drawn, the atlas): the map's colours squarely lit come out as drawn. */
export const LAMP_FILM: Film = { k: 1.05, toe: 0, n: 12, sat: 1 };
/** (D1026) The glass globe's film: the day's, without the dark foot (its faint ball and grid are the picture), and
 *  GLASS_SHOWN times the light, for what the curve before lifted. */
export const GLASS_FILM: Film = { ...FILM, toe: 0 }, GLASS_SHOWN = 2.1;
/** The power of the film's middle (NASA's). A picture made to be looked at is read back by it: shown, it is itself again. */
export const FILM_POWER = 0.7;
/** The exposure the film's `k` is counted at (the Earth's by day). */
export const FILM_EXPOSURE = 5.5;
/**
 * (D1023) The glow over the picture (what a lens or an eye spreads of all light): a third of what it was. It lay over
 * everything, a fifth of the picture's light, and took the colours' strength. A world of light keeps all of it: one
 * whose ground glows, and one before a large star (by how far the star's light spills).
 */
export const GLOW_KEPT = 0.35;
/**
 * (D1023) The night's faint lights (city lights, the sky's stars and glow, the upper air's glow) are written this many
 * times stronger than before, in their looks' numbers and in true light alike: what the film's dark end takes of them
 * against the curve before. They are to be as bright to look at as they were, never dimmer.
 */
export const NIGHT_SHOWN = 2.2;

// ---------------------------------------------------------------- the star's face
/** How a star's face is drawn (D1001, D1006): by rule from its temperature, size and mass; the fine shapes of what a cause has placed by lot from its seed. */
export interface StarFace {
  /** How much darker its edge is than its middle (0 none, 1 black), and the edge's colour against the middle's. */
  limb: number; limbTint: Vec3;
  /** Its grain: how many of its skin's cells lie along its radius, and how strong they are (0: none). */
  grain: [number, number];
  /** Its spots: where (a direction on the star) and how large (radians on its sphere); at most six. */
  spots: Array<[number, number, number, number]>;
  /** Where its noise is read (so that no two stars' grain is alike). */
  offset: Vec3;
}

/** A small lot: the same numbers for the same seed, always. */
function lot(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * (D1006) How wide a cell of a star's boiling skin is against the star's own width: about a thousandth on the Sun
 * (1,400 km of 1.39 million), and as the skin's pressure height against the star's size: by temperature times radius
 * over mass (each the Sun's 1). Far too fine to see on any dwarf; a few across on the largest cool giants.
 */
export const cellShare = (teffK: number, radiusSun: number, massSun: number): number =>
  clamp(0.001 * (clamp(teffK, 1000, 100000) / SUN_TEFF) * Math.max(radiusSun, 1e-3) / Math.max(massSun, 1e-3), 1e-5, 0.5);

/**
 * A star's face. By rule: the cooler the star, the darker and redder its edge (the Sun's edge 0.4 of its middle; a
 * red dwarf's a fifth; a hot white star's two thirds). Stars cooler than about 7,500 K have a boiling skin: grain,
 * its cells as wide as the star's gravity and temperature make them (`cellShare`: seen only on the largest cool
 * giants; as faint as they are beside other suns, D1090: three times as strong they were a worm pattern along a giant's
 * rim), and spots where their turning winds the field up: in two belts on a star like the Sun, anywhere and
 * larger on a red dwarf. Hotter ones do not boil: smooth, no spots. By lot (knowingly: no one knows a made-up star's
 * spots): which places in the belts and how large, and the cells' own pattern.
 */
export function starFace(teffK: number, seed: number, radiusSun = 1, massSun = 1): StarFace {
  const T = clamp(teffK, 2000, 50000), r = lot(seed * 2654435761 + Math.round(T));
  const limb = T <= SUN_TEFF ? clamp(0.6 + 0.2 * ((SUN_TEFF - T) / 2772), 0.35, 0.82) : clamp(0.6 - 0.2 * ((T - SUN_TEFF) / 6228), 0.35, 0.82);
  const edge = starColour(0.8 * T), mid = starColour(T), tint = edge.map((v, i) => v / mid[i]) as Vec3, tl = lum(tint);
  const cool = 1 - smooth(6500, 7800, T);                   // (1: a boiling skin; 0: none)
  const red = 1 - smooth(3300, 4600, T);                    // (1: a red dwarf)
  const spots: StarFace['spots'] = [];
  const n = cool <= 0 ? 0 : Math.round((2 + 3 * r()) * cool + 2 * red);
  for (let i = 0; i < Math.min(6, n); i++) {
    // (In two belts either side of its equator, as the Sun's; a red dwarf's anywhere, and larger.)
    const lat = (red > 0.5 ? (r() - 0.5) * 2.4 : (r() < 0.5 ? -1 : 1) * (0.14 + 0.42 * r())), lon = 2 * Math.PI * r();
    const size = (0.018 + 0.05 * r() * r()) * (1 + 2.2 * red);
    spots.push([Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat), size]);
  }
  return {
    limb, limbTint: [tint[0] / tl, tint[1] / tl, tint[2] / tl],
    grain: [0.5 / cellShare(T, radiusSun, massSun), 0.105 * cool],
    spots, offset: [17 * r(), 17 * r(), 17 * r()],
  };
}

// ---------------------------------------------------------------- the air between the camera and the star
/** (D1024) The high haze's layer above the weather: this share of the haze at the ground, at its thickest (shaders.ts hazeHigh). */
export const HAZE_LAYER = 0.03;
/**
 * (D1024) The haze of the high air: this share of the haze at the ground is mixed through all the air above it (ten
 * kilometres up, two ten-thousandths a kilometre: what satellites measure of fine dust and ice there, within a few
 * times). Too thin to see from above by day. It throws light forward: toward a camera that looks at the rim with the
 * star low behind it, the orange band under the blue of the day's edge.
 */
export const HAZE_HIGH = 0.9;
export interface AirColumn { on: boolean; Rg: number; Rt: number; rayleigh: Vec3; rayleighH: number; mieScat: Vec3; mieAbs: Vec3; mieH: number; mieHigh?: number; ozone: Vec3; ozoneC: number; ozoneW: number }
/**
 * How much of a star's light comes through a world's air to a camera at `eye` (km from the world's middle) looking
 * along `dir` (as the shader's own air: its three layers). For the glare, which is drawn over the picture and so does
 * not pass through the drawn air. A ray that meets the ground comes through as its lowest reach above it would.
 */
export function throughAir(a: AirColumn, eye: Vec3, dir: Vec3, ozone = true): Vec3 {
  if (!a.on) return [1, 1, 1];
  const b = A.dot(eye, dir), c = A.dot(eye, eye) - a.Rt * a.Rt, disc = b * b - c;
  if (disc <= 0) return [1, 1, 1];
  const t0 = Math.max(0, -b - Math.sqrt(disc)), t1 = -b + Math.sqrt(disc);
  if (t1 <= t0) return [1, 1, 1];
  const N = 48, dt = (t1 - t0) / N, od: Vec3 = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const t = t0 + (i + 0.5) * dt, p = A.add(eye, A.scale(dir, t)), h = Math.max(0, A.len(p) - a.Rg);
    const dR = Math.exp(-h / a.rayleighH), dM = Math.exp(-h / a.mieH) + (a.mieHigh ?? 0) * (dR * dR + HAZE_LAYER * Math.max(0, 1 - Math.abs(h / a.rayleighH - 2.2) / 1.1)), dO = Math.max(0, 1 - Math.abs(h - a.ozoneC) / a.ozoneW);
    for (let k = 0; k < 3; k++) od[k] += (a.rayleigh[k] * dR + (a.mieScat[k] + a.mieAbs[k]) * dM + (ozone ? a.ozone[k] * dO : 0)) * dt;
  }
  return [Math.exp(-od[0]), Math.exp(-od[1]), Math.exp(-od[2])];
}

/**
 * How much of a star's light reaches a camera past its world: the star's disc (`rs` radians round, toward `toStar`)
 * taken at five heights, each ray through the air, or lost where it meets the ground. For the glare: a low star's is
 * that of the part of it still up, dimmer and redder. Without the ozone's part: its three numbers (red far from where
 * ozone takes most) turn light that grazes the ozone layer magenta, which the real Sun's glare at the Earth's edge is not.
 */
export function starThrough(a: AirColumn, eye: Vec3, toStar: Vec3, rs: number): Vec3 {
  const d = A.len(eye), s = A.normalize(toStar);
  // (Up, as seen toward the star: away from the world's middle.)
  const b = A.dot(eye, s), per = A.sub(eye, A.scale(s, b)), pr = A.len(per);
  const up: Vec3 = pr > 1e-9 ? A.scale(per, 1 / pr) : [0, 0, 0];
  const out: Vec3 = [0, 0, 0];
  let sum = 0;
  for (const o of [-0.8, -0.4, 0, 0.4, 0.8]) {
    const w = Math.sqrt(1 - o * o), ang = o * rs;
    const dir = A.normalize(A.add(A.scale(s, Math.cos(ang)), A.scale(up, Math.sin(ang))));
    sum += w;
    const bb = A.dot(eye, dir);
    if (bb < 0 && d * d - bb * bb < a.Rg * a.Rg && d > a.Rg) continue;          // (behind the ground)
    const T = throughAir(a, eye, dir, false);
    for (let k = 0; k < 3; k++) out[k] += w * T[k];
  }
  return [out[0] / sum, out[1] / sum, out[2] / sum];
}
