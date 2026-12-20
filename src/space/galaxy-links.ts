// The Galaxy Studio's links (step 7a, D912; the plan D488, sections 2, 3 and 4, "Causes and links"): the big dial Kind of
// galaxy sets worked-out values of the dials it drives, as real spirals go (the links L1 and L3 of the plan's table);
// each dial's pale band, where real galaxies of this kind lie; what the studio says a galaxy is (how common, a real galaxy
// like it with its photograph, its stars and new suns a year). The engine reads stored values alone, so these can be
// retuned without touching a kept galaxy. A value set by hand (or locked) is never moved by a link.
//
// The kinds (de Vaucouleurs' stage T): Sa 1, Sab 2, Sb 3, Sbc 4, Sc 5, Scd 6, Sd 7; the smooth, lens-shaped and ragged
// kinds come with their steps (8 and 12). A galaxy that does not say its kind is taken to be the kind its winding gives.
import { galaxyOption, type GalaxyOption } from './galaxy-options.ts';
import { armsPart, designValue, type GalaxyDesign } from './galaxy-design.ts';

/** The spiral kinds so far, by stage, with their names by look (the plan: "eight pictured stops named by look"; the smooth and ragged ones come later). */
export const KIND_STOPS: ReadonlyArray<{ t: number; code: string; name: string }> = [
  { t: 1, code: 'Sa', name: 'big middle, tight arms' },
  { t: 2, code: 'Sab', name: 'bright middle' },
  { t: 3, code: 'Sb', name: 'classic spiral' },
  { t: 4, code: 'Sbc', name: 'open spiral' },
  { t: 5, code: 'Sc', name: 'open arms' },
  { t: 6, code: 'Scd', name: 'loose arms' },
  { t: 7, code: 'Sd', name: 'small middle, loose arms' },
];
/** The stop nearest a stage. */
export const kindStop = (t: number) => KIND_STOPS[Math.max(0, Math.min(KIND_STOPS.length - 1, Math.round(t) - 1))];

/** The dials the kind drives (L1: the middle and where the arms begin outside it; L3: the winding; L4: star birth, D913). */
export const KIND_LINKS = ['winding', 'middle', 'start', 'birth'] as const;
export type LinkedKey = typeof KIND_LINKS[number];

/** L1: the middle's share of the light by kind (Laurikainen 2007; Graham & Worley 2008): Sa 0.25 … Sd 0.03, between stops in log. */
const SHARE = [0.25, 0.2, 0.15, 0.11, 0.07, 0.05, 0.03];
const between = (a: number[], t: number, log = false): number => {
  const x = Math.max(1, Math.min(a.length, t)) - 1, i = Math.min(a.length - 2, Math.floor(x)), f = x - i;
  return log ? Math.exp(Math.log(a[i]) * (1 - f) + Math.log(a[i + 1]) * f) : a[i] * (1 - f) + a[i + 1] * f;
};
/** The middle's share of the light at a stage. */
export const middleShare = (t: number): number => between(SHARE, t, true);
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
export const birthAt = (t: number): number => Math.round((between(BIRTH, t) / BIRTH_DEFAULT) * 100) / 100;

/** The worked-out value of a linked dial at a stage (the middle as a factor on today's, 1 at the default kind). */
export function workedOut(key: LinkedKey, t: number): number {
  const o = galaxyOption(key)!, clamp = (v: number) => Math.min(o.max, Math.max(o.min, v));
  if (key === 'winding') return clamp(Math.round((1 + 4 * t) * 4) / 4); // L3: Sa ≈ 5°, Sab ≈ 9°, Sb ≈ 13°, Sc ≈ 21°, Sd ≈ 29° (Kennicutt 1981)
  if (key === 'birth') return clamp(birthAt(t));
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
  if (key === 'arms') return [2, 4]; // most spirals have two to four
  if (key === 'size') return [7500, 100000]; // spirals 15,000 to 200,000 light-years across (the Milky Way's about 100,000)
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

export function dialState(d: GalaxyDesign, o: GalaxyOption): DialState {
  const t = kindOf(d), hand = handOf(d);
  return {
    value: o.key === 'kind' ? t : designValue(d, o),
    worked: linked(o.key) ? workedOut(o.key, t) : null,
    hand: hand.has(o.key), locked: d.locked.includes(o.key),
    band: kindBand(o.key, t), nature: Array.isArray(o.past) && o.band ? o.band : null,
  };
}

/**
 * The kind moved (or a dial handed back): every linked dial neither set by hand nor locked takes its worked-out value.
 * The design's kind is set from now on, and the dials counted as set by hand before it was are kept so.
 */
export function followKind(d: GalaxyDesign, t: number, set: (d: GalaxyDesign, key: string, v: number) => GalaxyDesign): GalaxyDesign {
  const hand = handOf(d);
  let next: GalaxyDesign = { ...d, dials: { ...d.dials, kind: Math.max(1, Math.min(7, t)) }, hand: [...new Set([...d.hand, ...[...hand].filter((k) => !d.locked.includes(k))])] };
  for (const k of KIND_LINKS) if (!hand.has(k)) next = set(next, k, workedOut(k, next.dials.kind!));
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
export interface GalaxyTwin { key: string; name: string; kind: string; file: string; credit: string; licence: string; source: string }
export const GALAXY_TWINS: readonly GalaxyTwin[] = [
  { key: 'm81', name: 'M81', kind: 'Sab, a big bright middle', file: 'data/galaxies/m81.jpg', credit: 'NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: A. Zezas and J. Huchra (Harvard-Smithsonian Center for Astrophysics)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0710a/' },
  { key: 'm51', name: 'M51, the Whirlpool', kind: 'Sbc, two bold arms', file: 'data/galaxies/m51.jpg', credit: 'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0506a/' },
  { key: 'ngc4414', name: 'NGC 4414', kind: 'Sc, fleecy arms', file: 'data/galaxies/ngc4414.jpg', credit: 'Hubble Heritage Team (AURA/STScI/NASA/ESA)', licence: 'NASA/STScI Hubble Heritage: not under copyright in the United States, credit asked', source: 'https://esahubble.org/images/opo9925a/' },
  { key: 'm101', name: 'M101, the Pinwheel', kind: 'Scd, many loose arms', file: 'data/galaxies/m101.jpg', credit: 'European Space Agency & NASA. Acknowledgements: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), Y.-H. Chu (University of Illinois, Urbana); image processing Davide De Martin (ESA/Hubble); CFHT image: Canada-France-Hawaii Telescope/J.-C. Cuillandre/Coelum; NOAO image: George Jacoby, Bruce Bohannan, Mark Hanna/NOAO/AURA/NSF', licence: 'CC BY 4.0 (ESA/Hubble)', source: 'https://esahubble.org/images/heic0602a/' },
  { key: 'ngc1300', name: 'NGC 1300', kind: 'SBbc, a barred spiral', file: 'data/galaxies/ngc1300.jpg', credit: 'NASA, ESA, and The Hubble Heritage Team (STScI/AURA)', licence: 'NASA/STScI Hubble Heritage: not under copyright in the United States, credit asked', source: 'https://esahubble.org/images/opo0501a/' },
];
/** The real galaxy most like a design: a barred one NGC 1300; else by kind and arms. */
export function twinOf(d: GalaxyDesign): GalaxyTwin {
  const t = kindOf(d), by = (k: string) => GALAXY_TWINS.find((x) => x.key === k)!;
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
  const mass = Math.pow(d.dials.size / 50000, 2.5), gas = between([0.12, 0.165, 0.21, 0.25, 0.29, 0.325, 0.36], kindOf(d));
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
