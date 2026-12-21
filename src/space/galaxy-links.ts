// The Galaxy Studio's links (step 7a, D912; the plan D488, sections 2, 3 and 4, "Causes and links"): the big dial Kind of
// galaxy sets worked-out values of the dials it drives, as real spirals go (the links L1 and L3 of the plan's table);
// each dial's pale band, where real galaxies of this kind lie; what the studio says a galaxy is (how common, a real galaxy
// like it with its photograph, its stars and new suns a year). The engine reads stored values alone, so these can be
// retuned without touching a kept galaxy. A value set by hand (or locked) is never moved by a link.
//
// The kinds (de Vaucouleurs' stage T): E −5, S0 −2, S0/a 0, Sa 1, Sab 2, Sb 3, Sbc 4, Sc 5, Scd 6, Sd 7 (the smooth and
// lens-shaped from step 8a, D914), Sm 9 and Im 10 (the ragged kinds, step 12a, D918). A galaxy that does not say its kind
// is taken to be the kind its winding gives.
import { galaxyOption, type GalaxyOption } from './galaxy-options.ts';
import { armsPart, designValue, type GalaxyDesign } from './galaxy-design.ts';

/** The kinds, by stage, with their names by look (the plan: "eight pictured stops named by look"; the ragged ones from step 12a, D918). */
export const KIND_STOPS: ReadonlyArray<{ t: number; code: string; name: string }> = [
  { t: -5, code: 'E', name: 'smooth and round' },
  { t: -2, code: 'S0', name: 'lens-shaped' },
  { t: 0, code: 'S0/a', name: 'lens-shaped, faint arms' },
  { t: 1, code: 'Sa', name: 'big middle, tight arms' },
  { t: 2, code: 'Sab', name: 'bright middle' },
  { t: 3, code: 'Sb', name: 'classic spiral' },
  { t: 4, code: 'Sbc', name: 'open spiral' },
  { t: 5, code: 'Sc', name: 'open arms' },
  { t: 6, code: 'Scd', name: 'loose arms' },
  { t: 7, code: 'Sd', name: 'small middle, loose arms' },
  { t: 8, code: 'Sdm', name: 'loose, ragged arms' },
  { t: 9, code: 'Sm', name: 'ragged, one main arm' },
  { t: 10, code: 'Im', name: 'ragged, no arms' },
];
/** The stop nearest a stage. */
export const kindStop = (t: number) => KIND_STOPS.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
/** The lowest and highest stage on the Kind dial (E to Im; Sd was the highest before step 12a, D918). */
export const KIND_MIN = -5, KIND_MAX = 10;
/** (D918) The stage past which a galaxy is ragged (Sd's): every kind up to it is drawn as before. */
export const RAGGED_FROM = 7;

/**
 * The dials the kind drives (L1: the middle and where the arms begin outside it; L3: the winding; L4: star birth, D913;
 * L10: the middle's light below the spirals, D914; L9: Lopsided, and where stars are born, past Sd, D918; L37: the faint
 * glow round it and its size below the spirals, D920).
 */
export const KIND_LINKS = ['winding', 'middle', 'start', 'birth', 'sersic', 'lop', 'where', 'halo', 'haloSize'] as const;
export type LinkedKey = typeof KIND_LINKS[number];

/** L1: the middle's share of the light by kind (Laurikainen 2007; Graham & Worley 2008): Sa 0.25 … Sd 0.03, between stops in log. */
const SHARE = [0.25, 0.2, 0.15, 0.11, 0.07, 0.05, 0.03];
const between = (a: number[], t: number, log = false): number => {
  const x = Math.max(1, Math.min(a.length, t)) - 1, i = Math.min(a.length - 2, Math.floor(x)), f = x - i;
  return log ? Math.exp(Math.log(a[i]) * (1 - f) + Math.log(a[i + 1]) * f) : a[i] * (1 - f) + a[i + 1] * f;
};
/** (D918) L1 past Sd: the middle fades on towards Im (none in nature; kept at the low end of the dial's band, a faint glow). */
const RAGGED_SHARE: ReadonlyArray<readonly [number, number]> = [[7, 0.03], [9, 0.024], [10, 0.021]];
/** The middle's share of the light at a stage. */
export const middleShare = (t: number): number => (t > RAGGED_FROM ? below(t, RAGGED_SHARE, true) : t >= 1 ? between(SHARE, t, true) : below(t, [[-5, 0.58], [-2, 0.45], [0, 0.33], [1, 0.25]], true));
/**
 * (D914) Between stops below the spirals (stage < 1), in log where `log`: L1's shares there (S0 0.2 to 0.5; E all of it,
 * its middle then a quarter of its width across at half its light), L4's new stars (S0 0.04 of the light, E almost none),
 * L10's middles (Sérsic about 2.5 in lens-shaped galaxies, about 4 in smooth ones; Kormendy 2009).
 */
function below(t: number, pts: ReadonlyArray<readonly [number, number]>, log = false): number {
  const x = Math.max(pts[0][0], Math.min(pts[pts.length - 1][0], t));
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const f = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]), a = pts[i - 1][1], b = pts[i][1];
    return log ? Math.exp(Math.log(a) * (1 - f) + Math.log(b) * f) : a * (1 - f) + b * f;
  }
  return pts[pts.length - 1][1];
}
/** The default kind (the New map page's galaxy: winding 14°, between Sb and Sbc). */
export const KIND_DEFAULT = 3.25;
const SHARE_DEFAULT = middleShare(KIND_DEFAULT);
/**
 * L4 (D913): new stars for the light by kind, few in big-middled spirals and many in loose ones (Kennicutt 1998: the
 * young stars' light for a galaxy's light rises about tenfold from Sa to Sc), gentle past Sc: Sa 0.12 … Sd 1.45, as a
 * factor on the young stars' and glowing gas's light, 1 at the default kind (the galaxy as before). (Sa 0.3 tried
 * first: its knots stayed, D913.)
 */
const BIRTH = [0.12, 0.3, 0.65, 1.0, 1.25, 1.35, 1.45];
const BIRTH_DEFAULT = between(BIRTH, KIND_DEFAULT);
/** Star birth's worked-out factor at a stage (1 at the default kind). */
export const birthAt = (t: number): number => Math.round(((t > RAGGED_FROM ? below(t, [[7, 1.45], [9, 1.7], [10, 1.85]]) : t >= 1 ? between(BIRTH, t) : below(t, [[-5, 0.01], [-2, 0.04], [1, 0.12]])) / BIRTH_DEFAULT) * 100) / 100;
/** (D918, L4 past Sd: gas per light 0.36 Sd to 0.66 Im, so star birth on up, gently.) */
const smoothStep = (a: number, b: number, x: number): number => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
/**
 * (D918, L9) Past Sd: lopsided (the old light off the middle and the bar, Sm about 0.26, Im 0.35: lopsidedness A1 of
 * ragged galaxies about 0.1 to 0.5, de Vaucouleurs & Freeman 1972), and new stars scattered everywhere rather than on the
 * arms (Im 0.9). Up to Sd: even, and on the arms (as before).
 */
export const raggedness = (t: number): number => (t > RAGGED_FROM ? smoothStep(RAGGED_FROM, 10, t) : 0);

/** The worked-out value of a linked dial at a stage (the middle as a factor on today's, 1 at the default kind). */
export function workedOut(key: LinkedKey, t: number): number {
  const o = galaxyOption(key)!, clamp = (v: number) => Math.min(o.max, Math.max(o.min, v));
  if (key === 'winding') return clamp(Math.round((1 + 4 * t) * 4) / 4); // L3: Sa ≈ 5°, Sab ≈ 9°, Sb ≈ 13°, Sc ≈ 21°, Sd ≈ 29° (Kennicutt 1981)
  if (key === 'birth') return clamp(birthAt(t));
  if (key === 'lop') return Math.round(0.35 * raggedness(t) * 100) / 100;
  // (Where stars are born follows the main arm's fading, so that Sm's one arm keeps its new stars: Sm 0.7, Im 0.9.)
  if (key === 'where') return Math.round((0.5 + 0.4 * smoothStep(8, 10, t)) * 100) / 100;
  // (D914: the spirals' middles as drawn before, whatever their kind, so that every spiral stays as it was; below them, L10.)
  if (key === 'sersic') return t >= 1 ? o.default : clamp(Math.round(below(t, [[-5, 4], [-2, 2.5], [1, o.default]], true) * 100) / 100);
  // (D920, L37: below the spirals a brighter, wider glow round it, as round big smooth galaxies, whose light fades out far
  // past their bright body (step 8a's fault: their glow ended too soon); the spirals' as before, whatever their kind.)
  if (key === 'halo') return t >= 1 ? o.default : clamp(Math.round(below(t, [[-5, 2], [-2, 1.4], [1, o.default]]) * 100) / 100);
  if (key === 'haloSize') return t >= 1 ? o.default : clamp(Math.round(below(t, [[-5, 3], [-2, 2], [1, o.default]]) * 100) / 100);
  const m = middleShare(t) / SHARE_DEFAULT;
  if (key === 'middle') return clamp(Math.round(m * 100) / 100);
  return clamp(Math.round(0.15 * Math.sqrt(m) * 1000) / 1000); // the arms begin outside the middle, as wide as the square root of its light
}

/** The kind a design says, else the one its winding gives. */
export function kindOf(d: GalaxyDesign | null | undefined): number {
  if (d?.dials.kind !== undefined) return d.dials.kind;
  const w = d ? d.dials.winding : 14;
  return Math.max(1, Math.min(7, (w - 1) / 4));
}

/** Where real spirals of this kind lie on a dial (its pale band), or null where there is no such range. */
export function kindBand(key: string, t: number): [number, number] | null {
  const o = galaxyOption(key);
  if (!o) return null;
  const inTrack = (a: number, b: number): [number, number] => [Math.max(o.min, a), Math.min(o.max, b)];
  if (key === 'winding') { const w = workedOut('winding', t); return inTrack(Math.max(4, w - 7), Math.min(40, w + 7)); } // ±7° at one kind (Yu & Ho 2019)
  if (key === 'middle') { const m = workedOut('middle', t); return inTrack(m / 1.8, m * 1.8); }
  if (key === 'start') { const s = workedOut('start', t); return inTrack(s * 0.7, s * 1.4); }
  if (key === 'birth') { const b = workedOut('birth', t); return inTrack(b / 1.6, b * 1.6); }
  // (D914, L2 and L10: spirals' middles 0.5 to 2 from Sbc on, up to 4 in big-middled ones; smooth galaxies' about 2 to 8.)
  if (key === 'sersic') { if (t >= 1) return inTrack(0.5, t < 2.5 ? 4 : 2); const n = workedOut('sersic', t); return inTrack(n / 1.6, Math.min(8, n * 1.8)); }
  if (key === 'round') return [0, 7]; // E0 to E7: none is flatter
  // (D920: the glow round it, faint round spirals, up to about four times round smooth giants; its size 1 to 5 radii, wider round smooth ones.)
  if (key === 'halo') { const h = workedOut('halo', t); return inTrack(h / 2.5, Math.min(4, h * 2.5)); }
  if (key === 'haloSize') { const h = workedOut('haloSize', t); return inTrack(Math.max(1, h / 2), Math.min(10, h * 2.5)); }
  // (D918: spirals hardly lopsided, ragged galaxies up to about 0.5; new stars on the arms in spirals, scattered in ragged
  // galaxies; crowded in the middle, a starburst, is uncommon in any kind.)
  if (key === 'lop') return t > RAGGED_FROM + 0.5 ? inTrack(workedOut('lop', t) * 0.4, 0.5) : [0, 0.15];
  if (key === 'where') return t > RAGGED_FROM + 0.5 ? inTrack(Math.min(0.6, workedOut('where', t) - 0.2), 1) : [0.4, 0.6];
  if (key === 'arms') return t < -0.5 || t > 9.5 ? null : t > 8.5 ? [1, 2] : [2, 4]; // most spirals have two to four (D914: none where the kind has faded them; D918: one at Sm)
  if (key === 'size') return t < -0.5 ? [1000, 200000] : t > RAGGED_FROM + 0.5 ? [1000, 30000] : [7500, 100000]; // spirals 15,000 to 200,000 light-years across (the Milky Way's about 100,000); smooth galaxies from dwarfs of 2,000 to giants of 400,000 (D914)
  return null;
}

/** A dial's state for the studio: its value, the worked-out value (its tick), whether set by hand, locked, its bands. */
export interface DialState { value: number; worked: number | null; hand: boolean; locked: boolean; band: [number, number] | null; nature: [number, number] | null }

/** Whether a dial is driven by the kind. */
export const linked = (key: string): key is LinkedKey => (KIND_LINKS as readonly string[]).includes(key);

/**
 * Which dials count as set by hand: those the design says, and (in a galaxy that does not say its kind: made before the
 * links) every linked dial whose value is not what its kind would give, so that the first move of the kind leaves it.
 */
export function handOf(d: GalaxyDesign): Set<string> {
  const hand = new Set([...d.hand, ...d.locked]);
  if (d.dials.kind === undefined) {
    const t = kindOf(d);
    for (const k of KIND_LINKS) if (Math.abs(designValue(d, galaxyOption(k)!) - workedOut(k, t)) > 1e-6 * Math.max(1, workedOut(k, t))) hand.add(k);
  } else if (d.dials.birth === undefined && Math.abs(workedOut('birth', d.dials.kind) - 1) > 1e-6) {
    // (D913: a galaxy given a kind before star birth followed it keeps its star birth, as set by hand, until handed back.)
    hand.add('birth');
  }
  return hand;
}

/** Nature's band of a dial at a kind: the setting's own, widened to hold the kind's pale band (D914). */
function natureOf(o: GalaxyOption, t: number): [number, number] {
  const b = o.band!, pale = linked(o.key) ? kindBand(o.key, t) : null;
  return pale ? [Math.min(b[0], pale[0]), Math.max(b[1], pale[1])] : b;
}
export function dialState(d: GalaxyDesign, o: GalaxyOption): DialState {
  const t = kindOf(d), hand = handOf(d);
  return {
    value: o.key === 'kind' ? t : designValue(d, o),
    worked: linked(o.key) ? workedOut(o.key, t) : null,
    hand: hand.has(o.key), locked: d.locked.includes(o.key),
    band: kindBand(o.key, t),
    // (D914: nature's band holds the kind's pale band too: a smooth galaxy's huge middle, the few new stars of S0 and Sa.)
    nature: Array.isArray(o.past) && o.band ? natureOf(o, t) : null,
  };
}

/**
 * The kind moved (or a dial handed back): every linked dial neither set by hand nor locked takes its worked-out value.
 * The design's kind is set from now on, and the dials counted as set by hand before it was are kept so.
 */
export function followKind(d: GalaxyDesign, t: number, set: (d: GalaxyDesign, key: string, v: number) => GalaxyDesign): GalaxyDesign {
  const hand = handOf(d);
  let next: GalaxyDesign = { ...d, dials: { ...d.dials, kind: Math.max(KIND_MIN, Math.min(KIND_MAX, t)) }, hand: [...new Set([...d.hand, ...[...hand].filter((k) => !d.locked.includes(k))])] };
  for (const k of KIND_LINKS) {
    if (hand.has(k)) continue;
    const v = workedOut(k, next.dials.kind!);
    // (D914: a spiral's middle as before keeps no value of its own, so that its design stays as it was.)
    if (k === 'sersic' && next.dials.sersic === undefined && v === galaxyOption('sersic')!.default) continue;
    // (D918: likewise Lopsided and where stars are born, as before in every kind up to Sd.)
    if ((k === 'lop' || k === 'where') && next.dials[k] === undefined && v === galaxyOption(k)!.default) continue;
    // (D920: likewise the glow round it, as before in every spiral.)
    if ((k === 'halo' || k === 'haloSize') && next.dials[k] === undefined && v === galaxyOption(k)!.default) continue;
    next = set(next, k, v);
  }
  return next;
}

// ---------- What it is ----------

/** How common a galaxy is, from its dials against their bands (the plan: common; uncommon, about 1 in 20; rare, about 1 in 1,000; not seen in nature). */
export function howCommon(d: GalaxyDesign, options: readonly GalaxyOption[]): { word: 'common' | 'uncommon' | 'rare' | 'not seen in nature'; odd: string[]; past: string[] } {
  const odd: string[] = [], past: string[] = [];
  for (const o of options) {
    const s = dialState(d, o);
    if (s.nature && (s.value < s.nature[0] - 1e-9 || s.value > s.nature[1] + 1e-9)) past.push(o.name);
    else if (s.band && (s.value < s.band[0] - 1e-9 || s.value > s.band[1] + 1e-9)) odd.push(o.name);
  }
  return { word: past.length ? 'not seen in nature' : odd.length >= 2 ? 'rare' : odd.length ? 'uncommon' : 'common', odd, past };
}

/** The real galaxies the studio shows beside yours (Hubble photographs, credited exactly; data/galaxies/, data/datasets.json). */
/** (D920) `by`: where its photograph was taken, if not by Hubble; `file` empty: no photograph free to show (Malin 1). */
export interface GalaxyTwin { key: string; name: string; kind: string; file: string; credit: string; licence: string; source: string; by?: string }
export const GALAXY_TWINS: readonly GalaxyTwin[] = [
  { key: 'm81', name: 'M81', kind: 'Sab, a big bright middle', file: 'data/galaxies/m81.jpg', credit: 'NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: A. Zezas and J. Huchra (Harvard-Smithsonian Center for Astrophysics)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0710a/' },
  { key: 'm51', name: 'M51, the Whirlpool', kind: 'Sbc, two bold arms', file: 'data/galaxies/m51.jpg', credit: 'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0506a/' },
  { key: 'ngc4414', name: 'NGC 4414', kind: 'Sc, fleecy arms', file: 'data/galaxies/ngc4414.jpg', credit: 'Hubble Heritage Team (AURA/STScI/NASA/ESA)', licence: 'NASA/STScI Hubble Heritage: not under copyright in the United States, credit asked', source: 'https://esahubble.org/images/opo9925a/' },
  { key: 'm101', name: 'M101, the Pinwheel', kind: 'Scd, many loose arms', file: 'data/galaxies/m101.jpg', credit: 'European Space Agency & NASA. Acknowledgements: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), Y.-H. Chu (University of Illinois, Urbana); image processing Davide De Martin (ESA/Hubble); CFHT image: Canada-France-Hawaii Telescope/J.-C. Cuillandre/Coelum; NOAO image: George Jacoby, Bruce Bohannan, Mark Hanna/NOAO/AURA/NSF', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0602a/' },
  { key: 'ngc1300', name: 'NGC 1300', kind: 'SBbc, a barred spiral', file: 'data/galaxies/ngc1300.jpg', credit: 'NASA, ESA, and The Hubble Heritage Team (STScI/AURA)', licence: 'NASA/STScI Hubble Heritage: not under copyright in the United States, credit asked', source: 'https://esahubble.org/images/opo0501a/' },
  // (Step 8a, D914: the smooth and lens-shaped kinds, and the Sombrero.)
  { key: 'ic2006', name: 'IC 2006', kind: 'E1, smooth and round', file: 'data/galaxies/ic2006.jpg', credit: 'ESA/Hubble & NASA. Image acknowledgement: Judy Schmidt and J. Blakeslee (Dominion Astrophysical Observatory)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic1508a/' },
  { key: 'ngc1132', name: 'NGC 1132', kind: 'E, a giant with a soft glow', file: 'data/galaxies/ngc1132.jpg', credit: 'NASA, ESA and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration. Acknowledgment: M. West (ESO, Chile)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0804a/' },
  { key: 'ngc5866', name: 'NGC 5866', kind: 'S0, lens-shaped, seen edge on', file: 'data/galaxies/ngc5866.jpg', credit: 'NASA, ESA, and The Hubble Heritage Team (STScI/AURA)', licence: 'NASA/STScI Hubble Heritage: not under copyright in the United States, credit asked', source: 'https://esahubble.org/images/opo0624a/' },
  // (Step 12a, D918: the ragged and the starbursts.)
  { key: 'ngc4449', name: 'NGC 4449', kind: 'IBm, a ragged dwarf', file: 'data/galaxies/ngc4449.jpg', credit: 'NASA, ESA, A. Aloisi (STScI/ESA), and The Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0711a/' },
  { key: 'm82', name: 'M82, the Cigar', kind: 'I0, a starburst, seen nearly edge on', file: 'data/galaxies/m82.jpg', credit: 'NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: J. Gallagher (University of Wisconsin), M. Mountain (STScI) and P. Puxley (NSF)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0604a/' },
  { key: 'izw18', name: 'I Zwicky 18', kind: 'a blue compact dwarf', file: 'data/galaxies/izw18.jpg', credit: 'NASA, ESA, and A. Aloisi (European Space Agency and Space Telescope Science Institute)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0716a/' },
  // (Step 13a, D919: seen from the side.)
  { key: 'ngc891', name: 'NGC 891', kind: 'Sb, seen edge on: threads of dust above the plane', file: 'data/galaxies/ngc891.jpg', credit: 'ESA/Hubble & NASA. Acknowledgement: Nick Rose', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/potw1220a/' },
  { key: 'ngc4013', name: 'NGC 4013', kind: 'SBb, seen edge on: a peanut-shaped middle, bent edges', file: 'data/galaxies/ngc4013.jpg', credit: 'NASA/ESA and The Hubble Heritage Team (STScI/AURA)', licence: 'NASA/STScI Hubble Heritage: not under copyright in the United States, credit asked', source: 'https://esahubble.org/images/opo0107a/' },
  // (Step 14a, D920: the faint ones; Malin 1 without a photograph: none found free to show and fetch.)
  { key: 'fornax', name: 'the Fornax dwarf', kind: 'dE, a faint dwarf round the Milky Way', file: 'data/galaxies/fornax.jpg', credit: 'ESO/Digitized Sky Survey 2', licence: 'CC BY 4.0 (ESO)', source: 'https://www.eso.org/public/images/eso1007a/', by: 'a photograph from the ground' },
  { key: 'df2', name: 'NGC 1052-DF2', kind: 'a faint, wide galaxy with bright star clusters', file: 'data/galaxies/df2.jpg', credit: 'NASA, ESA, and P. van Dokkum (Yale University)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic1806a/' },
  { key: 'malin1', name: 'Malin 1', kind: 'a ghostly giant: a bright middle in a faint disc about 650,000 light-years across', file: '', credit: '', licence: '', source: '' },
  { key: 'm104', name: 'M104, the Sombrero', kind: 'Sa, a huge middle and a dark lane', file: 'data/galaxies/m104.jpg', credit: 'NASA/ESA and The Hubble Heritage Team (STScI/AURA)', licence: 'NASA/STScI Hubble Heritage: not under copyright in the United States, credit asked', source: 'https://esahubble.org/images/opo0328a/' },
];
/** The real galaxy most like a design: a barred one NGC 1300; else by kind and arms. */
export function twinOf(d: GalaxyDesign): GalaxyTwin {
  const t = kindOf(d), by = (k: string) => GALAXY_TWINS.find((x) => x.key === k)!;
  // (D920: a faint galaxy: a smooth one the Fornax dwarf if small, else NGC 1052-DF2; one with a disc Malin 1.)
  if ((d.dials.faint ?? 21.7) >= 23.5) return t < -0.5 ? (d.dials.size < 10000 ? by('fornax') : by('df2')) : by('malin1');
  // (D914: smooth, by size and how peaked its middle is; lens-shaped; a spiral with a huge, peaked middle the Sombrero.)
  if (t < -3.5) return (d.dials.sersic ?? 4) >= 5 || d.dials.size >= 90000 ? by('ngc1132') : by('ic2006');
  if (t < 0.5) return by('ngc5866');
  // (D918: new stars crowded in the middle, a starburst: a small galaxy a blue compact dwarf, else M82; ragged, NGC 4449.)
  if ((d.dials.where ?? 0.5) < 0.3) return d.dials.size < 8000 ? by('izw18') : by('m82');
  if (t > RAGGED_FROM + 0.5) return by('ngc4449');
  if ((d.dials.sersic ?? 0) >= 2.5 && (d.dials.middle ?? 1) >= 3) return by('m104');
  // (D919: a spiral with a boxy middle or bent edges, NGC 4013; with much dust above the plane, NGC 891.)
  if ((d.dials.boxy ?? 0) >= 0.5 || (d.dials.warp ?? 0) >= 2) return by('ngc4013');
  if ((d.dials.lifted ?? 0) >= 0.7) return by('ngc891');
  // (D915: a fleecy pattern, NGC 4414's many short pieces of arm.)
  if ((armsPart(d)?.values?.fleece ?? 0) >= 0.5) return by('ngc4414');
  if (d.dials.bar > 0) return by('ngc1300');
  const arms = armsPart(d)?.values?.count ?? 2;
  if (t < 2.5) return by('m81');
  if (t >= 5.5 || arms >= 5) return by('m101');
  if (t >= 4.5) return by('ngc4414');
  return by('m51');
}

/**
 * Its stars and new suns a year, as real spirals go (estimates, said with "about"): stars with the size (the Milky Way,
 * about 50,000 light-years in radius, holds some 200 billion; mass grows about as the radius to the 2.5th power), new
 * suns a year with the stars and the kind's gas (L4: gas per light 0.12 Sa, 0.21 Sb, 0.29 Sc, 0.36 Sd; the Milky Way
 * about 1.7 Suns' worth a year).
 */
export function starsAndBirth(d: GalaxyDesign): { stars: number; suns: number } {
  const t = kindOf(d), mass = Math.pow(d.dials.size / 50000, 2.5), gas = t > RAGGED_FROM ? below(t, [[7, 0.36], [10, 0.66]]) : t >= 1 ? between([0.12, 0.165, 0.21, 0.25, 0.29, 0.325, 0.36], t) : below(t, [[-5, 0.005], [-2, 0.04], [1, 0.12]]);
  // (D913: and its star birth's dial, against what its kind gives.)
  const birth = (d.dials.birth ?? 1) / (d.dials.kind === undefined && d.dials.birth === undefined ? 1 : workedOut('birth', kindOf(d)));
  return { stars: 2e11 * mass, suns: 1.7 * mass * (gas / between([0.12, 0.165, 0.21, 0.25, 0.29, 0.325, 0.36], 4)) * birth };
}
/** A big number in words ("about 200 billion"). */
export function aboutWords(n: number): string {
  const r = (x: number) => { const p = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
  if (n >= 1e12) return `about ${(r(n) / 1e12).toLocaleString('en-GB')} trillion`;
  if (n >= 1e9) return `about ${(r(n) / 1e9).toLocaleString('en-GB')} billion`;
  if (n >= 1e6) return `about ${(r(n) / 1e6).toLocaleString('en-GB')} million`;
  if (n >= 10) return `about ${r(n).toLocaleString('en-GB')}`;
  return `about ${n < 0.1 ? n.toPrecision(1) : n < 1 ? n.toFixed(1) : n.toPrecision(2)}`;
}
