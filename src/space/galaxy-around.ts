// The Galaxy Studio's parts round the galaxy (step 14a, D920; the plan D488, sections 2, 3 and 4: Faint glow round it,
// Its size, Star clusters round it, How faint, the Extras step's Little galaxies card; links L18, L19, L37, L40). Pure
// arithmetic: the 3D's side programs (galaxy-glsl.ts, `AROUND_HEAD`), the single stars and the studio read it.
//
// - The faint glow round it (the halo, L37): old stars in a wide, nearly round glow round the whole galaxy. Every galaxy
//   has kept a faint halo since D434 (an exponential as wide as the disc, its light about 2 % of the disc's, held in the
//   disc's slab). Where the design keeps neither of its two dials it is drawn so, exactly as before; set, the glow is a
//   soft power law (light falling as the distance's power −3.5 past its core, as real halos: Harmsen 2017), round to
//   0.7, out to its size (1 to 10 galaxy radii), seen above and below the disc too, its light the old halo's times the
//   dial's, growing as its size's square (a wider glow, as bright where it was, holds more stars).
// - Star clusters round it (L18): globular clusters, old and warm, each a point about as bright as the brightest single
//   stars, lying as the glow does but nearer in; none where none is kept (about 150 round the Milky Way, thousands round
//   giant smooth galaxies).
// - How faint (L40): how bright the disc is per area, in magnitudes per square arcsecond (ordinary discs about 21.7,
//   Freeman 1970; faint ones 23 to 24; the faintest wide ones 24 to 28, van Dokkum 2015). A galaxy without a disc (a
//   smooth one) its whole body. It acts after the meter (the galaxy is metered as an ordinary one, then dimmed), so a
//   faint galaxy stays faint against the sky, the stars in front and the far galaxies; its single stars fewer per area.
// - Little galaxies (L19): dwarf galaxies round it, each a soft glow of its own: ragged blue ones like the Magellanic
//   Clouds (knots of new stars, pink gas) or small smooth warm ones like the dwarfs round the Milky Way; placed by their
//   own random numbers between 1.2 radii and the distance set, in a plane or everywhere.
import type { GalaxyOption } from './galaxy-options.ts';
import type { GalaxyDesign, GalaxyPart } from './galaxy-design.ts';
import { ringHash } from './galaxy-rings.ts';

/**
 * A random number in [0, 1) for thing `i`'s `j`th value from a seed and a stream: hashed twice, as `ringHash` mixes its
 * last word too weakly for several values of one thing (one pass put the clusters on curves, D920).
 */
export const unit = (seed: number, stream: number, i: number, j: number): number => (ringHash(ringHash(seed, i, stream, 0x2f), j * 0x9e37 + 0x55, stream ^ 0x5bd1, 0x1b) + 0.5) / 4294967296;

/** The dials kept in the design's own dials (Shape's More settings, "Around it"; How faint among the amounts). */
export const AROUND_KEYS = ['halo', 'haloSize', 'clusters', 'faint'] as const;
export type AroundKey = (typeof AROUND_KEYS)[number];
/** Their defaults: the halo as before (its light 1, as wide as 1.2 radii), no clusters, an ordinary disc. */
export const AROUND_DEFAULTS: Readonly<Record<AroundKey, number>> = { halo: 1, haloSize: 1.2, clusters: 0, faint: 21.7 };

/** A studio galaxy's parts round it, as its design keeps them (every value its default where none is kept). */
export interface AroundPart { halo: number; haloSize: number; clusters: number; faint: number }

/** A design's dials round it (defaults where none kept), or undefined when every dial is its default. */
export function aroundOf(dials: Partial<Record<AroundKey, number>>): AroundPart | undefined {
  const s = { ...AROUND_DEFAULTS };
  let any = false;
  for (const k of AROUND_KEYS) { const v = dials[k]; if (v !== undefined && v !== AROUND_DEFAULTS[k]) { s[k] = v; any = true; } }
  return any ? s : undefined;
}
/** Whether the wide halo draws it (either of the glow's dials not as before). */
export const wideHalo = (a: AroundPart | undefined): boolean => !!a && (a.halo !== AROUND_DEFAULTS.halo || a.haloSize !== AROUND_DEFAULTS.haloSize);

/** How much fainter than an ordinary disc (21.7 magnitudes per square arcsecond) a galaxy is: its light's factor. */
export const faintFactor = (mu: number): number => Math.pow(10, -0.4 * (mu - AROUND_DEFAULTS.faint));
/**
 * How faint's factors on the disc's light (and its single stars) and on the middle's (and the halo's): a galaxy without
 * a disc (`disc`, the kind's fade: 0 a smooth galaxy) is dimmed whole, a spiral's middle kept (as Malin 1's bright heart
 * in its ghostly disc).
 */
export function faintGains(mu: number, disc = 1): { disc: number; middle: number } {
  const f = faintFactor(mu);
  return { disc: f, middle: Math.pow(f, 1 - Math.max(0, Math.min(1, disc))) };
}

/** The wide halo's flattening (its height over its width: real halos 0.6 to 0.9). */
export const HALO_FLAT = 0.7;
/** The wide halo's core as a share of its size, and its light's power past the core (ρ ∝ (1 + (m / core)²)^−1.75). */
export const HALO_CORE = 0.1;
/** The old halo's light, all told (D434's: 0.03 per light-year at the heart, exponential over 1.2 × 0.17 radii, its height 1/1.6), for a galaxy of radius R. */
export const oldHaloLight = (R: number): number => { const w = 0.204 * R; return (0.03 * 4 * Math.PI * w * w) / 1.6; };
/** The wide halo's light summed over space for brightness 1 at its heart (its core and reach in light-years), by a sum along the radius. */
export function haloIntegral(core: number, reach: number, flat = HALO_FLAT): number {
  const n = 400, sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let s = 0;
  for (let i = 0; i < n; i++) {
    const r = ((i + 0.5) / n) * reach;
    s += r * r * Math.pow(1 + (r / core) ** 2, -1.75) * (1 - sm(0.6 * reach, reach, r));
  }
  return 4 * Math.PI * flat * s * (reach / n);
}
/**
 * The wide halo's numbers for the programs (u_halo): its brightness at the heart (per light-year, before the middle's
 * gain), its core, its reach (light-years) and its flattening. Its light all told: the old halo's times `halo`, times the
 * square of its size over the old one's (1.2 radii): a wider glow is as bright per area where it was, reaching further.
 */
export function haloNumbers(a: AroundPart, R: number): [number, number, number, number] {
  const reach = Math.max(1, a.haloSize) * R, core = HALO_CORE * reach;
  const light = oldHaloLight(R) * Math.max(0, a.halo) * (Math.max(1, a.haloSize) / AROUND_DEFAULTS.haloSize) ** 2;
  return [light / haloIntegral(core, reach), core, reach, HALO_FLAT];
}

/**
 * A cluster's light (in the single stars' units, light-years squared: brightness times area, the disc's light per area at
 * its heart about 1). The Milky Way's disc holds about 1.7 billion of these units for some 50 billion Suns, so one is
 * about 30 Suns, and a globular cluster, about 200,000 Suns, some 6,000 (measured on the model once, D920). The same
 * whatever the galaxy's size, so a dwarf's few clusters stand out (as Fornax's, and NGC 1052-DF2's), and a giant's are
 * lost in its glow except far out, as in photographs.
 */
export const CLUSTER_LIGHT = 6000;
/**
 * The star clusters as points in space (as `starData`'s: x, y, z, then the light in red, green and blue): `count` of them,
 * lying as the glow does but nearer in (half its size; a core of 0.15 of the galaxy's radius: half of them within about a fifth of it, as round the Milky Way), most a little
 * fainter and a few several times brighter (their light's spread about a factor of three, Harris 1991), old and warm,
 * from their own random numbers.
 */
export function clusterData(count: number, R: number, haloSize: number, seed: number): Float32Array {
  const n = Math.max(0, Math.min(20000, Math.round(count))), out = new Float32Array(n * 6);
  const reach = Math.max(1, haloSize) * R * 0.5, core = 0.15 * R;
  for (let i = 0; i < n; i++) {
    const u = (j: number) => unit(seed, 0x67c, i, j);
    // (The light within r of (1 + r / core)^−2.5, as 1 − (1 + r / core)^−0.5, drawn up to its share within reach.)
    const xm = 1 - Math.pow(1 + reach / core, -0.5), r = core * (Math.pow(Math.max(1e-9, 1 - u(0) * xm), -2) - 1);
    const z = u(1) * 2 - 1, a = u(2) * Math.PI * 2, h = Math.sqrt(1 - z * z);
    const b = CLUSTER_LIGHT * Math.exp((u(3) + u(4) + u(5) - 1.5) * 1.6);
    const warm = u(6);
    const col = warm < 0.7 ? [1, 0.86, 0.66] : [1, 0.93, 0.82];
    out.set([r * h * Math.cos(a), r * h * Math.sin(a), r * z * HALO_FLAT * 1.1, b * col[0], b * col[1], b * col[2]], i * 6);
  }
  return out;
}

// ---------- Little galaxies (the Extras step's card) ----------

/** The most little galaxies the programs draw (two vectors of numbers each; the plan's 100 past nature is held at 60). */
export const MOST_LITTLE = 60;
const LITTLE_AT = (key: string) => `little.${key}` as const;
/** The Little galaxies card's settings (the plan, section 3, "Step 5 · Extras": first settings, then More settings). */
export const LITTLE_OPTIONS: readonly GalaxyOption[] = [
  { key: 'littleCount', name: 'How many', ends: ['one', 'many'], type: 'number', at: LITTLE_AT('count'), min: 1, max: MOST_LITTLE, whole: true, default: 6, band: [1, 30], past: [1, MOST_LITTLE], tiers: ['shape', 'systems'], step: 'extras', first: true, build: '14', tip: 'How many little galaxies lie round it: the Milky Way has two big ones (the Magellanic Clouds) and dozens of small faint dwarfs; four galaxies like it in five have no cloud as big as the Magellanic ones' },
  { key: 'littleSize', name: 'Their size', ends: ['tiny', 'large'], type: 'number', at: LITTLE_AT('size'), min: 0.02, max: 0.5, log: true, default: 0.12, band: [0.02, 0.35], past: [0.02, 0.5], tiers: ['shape', 'systems'], step: 'extras', first: true, build: '14', tip: 'How wide they are beside your galaxy: the Large Magellanic Cloud is about a third as wide as the Milky Way, the dwarfs a twentieth or less' },
  { key: 'littleKind', name: 'Which kind', ends: ['like the Magellanic Clouds', 'smooth dwarfs'], type: 'number', at: LITTLE_AT('kind'), min: 0, max: 1, default: 0.5, past: 'a share, 0 to 1: both kinds are common', tiers: ['shape', 'systems'], step: 'extras', first: true, build: '14', tip: 'Ragged blue ones with knots of new stars, like the Magellanic Clouds, or small smooth faint ones of old stars, like the dwarfs round the Milky Way; between, a mix' },
  { key: 'littleDist', name: 'How far out', ends: ['near', 'far'], type: 'number', at: LITTLE_AT('dist'), min: 1.5, max: 20, log: true, default: 3, band: [1.5, 10], past: [1.5, 20], tiers: ['shape', 'systems'], step: 'extras', first: false, build: '14', tip: 'How far out the farthest of them lie, in your galaxy\'s radii (the Magellanic Clouds lie about 3 to 4 of the Milky Way\'s out)' },
  { key: 'littlePlane', name: 'Where they lie', ends: ['in a plane', 'everywhere'], type: 'number', at: LITTLE_AT('plane'), min: 0, max: 1, default: 1, past: 'a share, 0 to 1: many galaxies\' dwarfs lie in a thin plane, as the Milky Way\'s do', tiers: ['shape', 'systems'], step: 'extras', first: false, build: '14', tip: 'Scattered all round, or in a thin plane of their own (the Milky Way\'s and Andromeda\'s dwarfs mostly lie so)' },
];
export const littleOption = (key: string): GalaxyOption | undefined => LITTLE_OPTIONS.find((o) => o.key === key);
const valueKey = (o: GalaxyOption): string => o.at.slice(7);
/** A design's Little galaxies card (at most one). */
export const littlePart = (d: GalaxyDesign): GalaxyPart | undefined => d.parts.find((p) => p.type === 'little');
/** Its value as the part holds it (the setting's default where it holds none). */
export const littleValue = (p: GalaxyPart, o: GalaxyOption): number => { const v = p.values?.[valueKey(o)]; return typeof v === 'number' ? v : o.default; };
/** Its values as kept, checked: each held on its track, only those set. */
export function littleValuesOf(v: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of LITTLE_OPTIONS) {
    const x = v[valueKey(o)];
    if (typeof x === 'number' && Number.isFinite(x)) { const c = Math.min(o.max, Math.max(o.min, x)); out[valueKey(o)] = o.whole ? Math.round(c) : c; }
  }
  return out;
}
/** How many a galaxy of this size gets when the card is added (L19, worked out to suit it): six at the Milky Way's, fewer for a smaller one. */
export const littleCountFor = (R: number): number => Math.max(1, Math.min(30, Math.round(6 * Math.sqrt(R / 50000))));
/** The card added, with a new part's number and its count worked out (shape 1 alone; one card a galaxy). */
export function addLittle(d: GalaxyDesign): GalaxyDesign {
  if (d.gen.shape < 1 || littlePart(d)) return d;
  return { ...d, parts: [...d.parts.map((p) => ({ ...p })), { id: d.nextId, type: 'little', values: { count: littleCountFor(d.dials.size) } }], nextId: d.nextId + 1 };
}
export const removeLittle = (d: GalaxyDesign): GalaxyDesign => ({ ...d, parts: d.parts.filter((p) => p.type !== 'little') });
export function setLittle(d: GalaxyDesign, key: string, v: number): GalaxyDesign {
  const o = littleOption(key);
  if (!o || !Number.isFinite(v)) return d;
  const x = Math.min(o.max, Math.max(o.min, v)), val = o.whole ? Math.round(x) : x;
  return { ...d, parts: d.parts.map((p) => (p.type === 'little' ? { ...p, values: { ...p.values, [valueKey(o)]: val } } : p)) };
}

/** A little galaxy as drawn: its middle (light-years), its size (the glow's spread), its colour times its light, whether ragged, its own number. */
export interface LittleModel { x: number; y: number; z: number; s: number; col: [number, number, number]; ragged: boolean; seed: number }
/**
 * A design's little galaxies as drawn (galaxy-shape.ts): each from its own random numbers and the card's number, so that
 * more or fewer keep the others where they were. Its brightness per area: a ragged one about as bright as the host's disc
 * a third of the way out, a smooth dwarf a fifth of that (the faintest real dwarfs, 24 to 26 magnitudes per square
 * arcsecond, L40, would not be seen in a whole view: by eye, D920).
 */
export function littleOfDesign(d: GalaxyDesign, R: number): LittleModel[] {
  const p = littlePart(d);
  if (!p) return [];
  const v = (key: string) => littleValue(p, littleOption(key)!);
  const n = Math.round(v('littleCount')), size = v('littleSize'), kind = v('littleKind'), dist = v('littleDist'), plane = v('littlePlane');
  // (Their plane, for "in a plane": its pole at random from the card's number.)
  const pu = (j: number) => unit(d.seeds.look, 0x71, p.id, j);
  const pz = pu(0) * 2 - 1, pa = pu(1) * Math.PI * 2, ph = Math.sqrt(1 - pz * pz);
  const pole = [ph * Math.cos(pa), ph * Math.sin(pa), pz];
  const out: LittleModel[] = [];
  for (let i = 0; i < Math.min(MOST_LITTLE, n); i++) {
    const u = (j: number) => unit(d.seeds.look * 31 + p.id, 0x72, i, j);
    const ragged = u(0) >= kind;
    // (Sizes spread by a factor of about two each way; the dwarfs smaller.)
    const s = R * size * Math.exp((u(1) - 0.5) * 1.4) * (ragged ? 1 : 0.6);
    const r = R * 1.2 * Math.pow(Math.max(1.25, dist / 1.2), u(2));
    let z = u(3) * 2 - 1;
    const a = u(4) * Math.PI * 2, h = Math.sqrt(1 - z * z);
    let w = [h * Math.cos(a), h * Math.sin(a), z];
    // (Pressed towards their plane where asked: the part along its pole shrunk.)
    const along = w[0] * pole[0] + w[1] * pole[1] + w[2] * pole[2], keep = 0.12 + 0.88 * plane;
    w = w.map((c, k) => c - along * pole[k] * (1 - keep));
    const len = Math.hypot(w[0], w[1], w[2]) || 1;
    z = w[2] / len;
    // (Their light per area at the middle, the host disc's at its heart about 1.)
    const C = (ragged ? 0.5 : 0.1) * Math.exp((u(5) - 0.5) * 0.8);
    const col: [number, number, number] = ragged ? [0.86 * C, 0.92 * C, 1.0 * C] : [1.0 * C, 0.88 * C, 0.72 * C];
    out.push({ x: (w[0] / len) * r, y: (w[1] / len) * r, z: z * r, s, col, ragged, seed: ringHash(d.seeds.look, p.id, 0x73, i) });
  }
  return out;
}
/** The little galaxies as the programs take them (u_lit: two vectors each: middle and spread; colour times light and kind with its own number). */
export function littleUniforms(list: readonly LittleModel[]): Float32Array {
  const out = new Float32Array(MOST_LITTLE * 8);
  list.slice(0, MOST_LITTLE).forEach((g, i) => out.set([g.x, g.y, g.z, g.s * 0.5, g.col[0], g.col[1], g.col[2], (g.ragged ? 1 : 0) + ((g.seed % 1000) / 1000) * 0.5], i * 8));
  return out;
}
