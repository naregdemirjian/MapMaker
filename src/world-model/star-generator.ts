// Invented star fields: a repeatable scatter of stars with believable types, heights and names.
// The same options and seed always give the same stars, so a preview is exactly what gets made.
import { type StarClass, type StarSeed, TYPICAL_MAGNITUDE } from './stars.ts';

export type StarMix = 'realistic' | 'bright' | 'dim';
export type StarNaming = 'invented' | 'catalogue' | 'mixed';

export interface StarFieldOptions {
  /** How many stars to make (2 to 2000). */
  count: number;
  /** How far from the centre the stars reach, in light-years. */
  radiusLy: number;
  /** 0 keeps every star on the map's plane; 1 spreads them above and below it by as much as across it. */
  thickness: number;
  /** 0 spreads the stars evenly; 1 gathers them into dense clusters with empty space between. */
  clustering: number;
  mix: StarMix;
  naming: StarNaming;
  /** A star at the very centre of the map (a home star). */
  centreStar: boolean;
  seed: number;
}

export const DEFAULT_STAR_FIELD: StarFieldOptions = { count: 120, radiusLy: 50, thickness: 0.25, clustering: 0.35, mix: 'realistic', naming: 'mixed', centreStar: true, seed: 1 };

export const STAR_FIELD_MAX = 2000;

function mulberry32(seed: number) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIXES: Record<StarMix, Array<[StarClass, number]>> = {
  // Roughly what is really found near the Sun: mostly red dwarfs.
  realistic: [['M', 70], ['K', 12], ['G', 7], ['F', 3.5], ['A', 1.2], ['B', 0.3], ['W', 5], ['L', 1]],
  // A showier sky: many more Sun-like and brighter stars.
  bright: [['M', 30], ['K', 22], ['G', 18], ['F', 13], ['A', 9], ['B', 4], ['O', 0.5], ['W', 3.5]],
  // Dim backwaters: red and brown dwarfs and dead stars.
  dim: [['M', 80], ['K', 6], ['G', 2], ['W', 6], ['L', 4], ['T', 2]],
};

const ONSETS = ['', '', 'b', 'br', 'c', 'ch', 'd', 'dr', 'f', 'g', 'gl', 'h', 'j', 'k', 'kh', 'l', 'm', 'n', 'p', 'r', 's', 'sh', 't', 'th', 'tr', 'v', 'z', 'y'];
const VOWELS = ['a', 'a', 'e', 'e', 'i', 'o', 'o', 'u', 'ae', 'ia', 'io', 'ei', 'y'];
const CODAS = ['', '', '', 'n', 'r', 's', 'l', 'th', 'x', 'm', 'nd', 'rn', 'k'];
const ENDINGS = ['', '', 'a', 'is', 'us', 'on', 'ar', 'ia', 'os', 'en', 'ix', 'or', 'eth', 'an', 'el'];

/** One invented name such as "Velth", "Kesandor" or "Ormia". */
export function inventName(rand: () => number): string {
  const pick = <T>(list: T[]) => list[Math.floor(rand() * list.length)];
  const syllables = 1 + Math.floor(rand() * 2.4);
  let s = '';
  for (let i = 0; i < syllables; i++) s += pick(ONSETS) + pick(VOWELS) + (i === syllables - 1 ? '' : pick(CODAS));
  s += pick(CODAS) + pick(ENDINGS);
  // Tidy awkward runs: no letter three times in a row, no more than two vowels together.
  s = s.replace(/(.)\1\1+/g, '$1$1').replace(/([aeiouy]{2})[aeiouy]+/g, '$1');
  if (s.length < 3) s += pick(['ra', 'on', 'is', 'ar']);
  if (s.length > 10) s = s.slice(0, 10).replace(/[^a-z]+$/, '');
  return s[0].toUpperCase() + s.slice(1);
}

/** Make a star field. `taken` holds names already on the map, so no new star repeats one. */
export function generateStarField(options: Partial<StarFieldOptions>, taken: Iterable<string> = []): StarSeed[] {
  const o = { ...DEFAULT_STAR_FIELD, ...options };
  const count = Math.max(o.centreStar ? 1 : 2, Math.min(STAR_FIELD_MAX, Math.round(o.count)));
  const R = Math.max(1, o.radiusLy);
  const thickness = Math.max(0, Math.min(1, o.thickness));
  const clustering = Math.max(0, Math.min(1, o.clustering));
  const rand = mulberry32(Math.round(o.seed) * 2654435761 + 12345);
  const gauss = () => { let u = 0, v = 0; while (u === 0) u = rand(); v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const names = new Set<string>([...taken].map((n) => n.toLowerCase()));
  const mix = MIXES[o.mix] ?? MIXES.realistic;
  const weight = mix.reduce((s, m) => s + m[1], 0);
  const pickClass = (): StarClass => { let x = rand() * weight; for (const [c, w] of mix) { x -= w; if (x <= 0) return c; } return 'M'; };
  const code = 'ABCDEFGHJKLMNPRSTVWXZ';
  const prefix = code[Math.floor(rand() * code.length)] + code[Math.floor(rand() * code.length)];
  let serial = 100 + Math.floor(rand() * 800);
  const freshName = (): string => {
    for (let i = 0; i < 60; i++) { const n = inventName(rand); if (!names.has(n.toLowerCase())) { names.add(n.toLowerCase()); return n; } }
    for (;;) { const n = `${inventName(rand)} ${Math.floor(rand() * 90) + 10}`; if (!names.has(n.toLowerCase())) { names.add(n.toLowerCase()); return n; } }
  };
  const freshNumber = (): string => {
    for (;;) { serial += 1 + Math.floor(rand() * 37); const n = `${prefix} ${serial}`; if (!names.has(n.toLowerCase())) { names.add(n.toLowerCase()); return n; } }
  };
  const spectrum = (c: StarClass): string => (c === 'W' ? 'DA' : c === 'L' || c === 'T' ? `${c}${Math.floor(rand() * 9)}` : c === '?' ? '' : `${c}${Math.floor(rand() * 10)}V`);
  const describe = (c: StarClass, x: number, y: number, z: number, system: string): StarSeed => {
    const abs_mag = Math.round((TYPICAL_MAGNITUDE[c] + gauss() * (c === 'M' ? 1.6 : 0.8)) * 100) / 100;
    const proper = o.naming === 'invented' || (o.naming === 'mixed' && (abs_mag < 7 || rand() < 0.3));
    return { x, y, z, name: proper ? freshName() : freshNumber(), numbered: !proper, cls: c, spectrum: spectrum(c), abs_mag, system, source: 'gen' };
  };
  const round = (v: number) => Math.round(v * 10000) / 10000 + 0; // + 0: never a negative zero

  // Cluster centres, and how tightly stars gather round them.
  const centres: Array<[number, number]> = [];
  const nCentres = Math.max(2, Math.round(Math.sqrt(count) / 1.6));
  for (let i = 0; i < nCentres; i++) { const r = R * 0.85 * Math.sqrt(rand()), a = rand() * Math.PI * 2; centres.push([r * Math.cos(a), r * Math.sin(a)]); }
  const spread = R * (0.24 - 0.15 * clustering);
  // Stars keep a little apart on the map, so no two sit on top of each other by accident.
  const gap = Math.min(R / 12, (R / Math.sqrt(count)) * 0.45);
  const placed: Array<[number, number]> = [];
  const place = (): [number, number] => {
    let best: [number, number] = [0, 0];
    for (let tries = 0; tries < 40; tries++) {
      let x: number, y: number;
      if (rand() < clustering) { const c = centres[Math.floor(rand() * centres.length)]; x = c[0] + gauss() * spread; y = c[1] + gauss() * spread; }
      else { const r = R * Math.sqrt(rand()), a = rand() * Math.PI * 2; x = r * Math.cos(a); y = r * Math.sin(a); }
      if (Math.hypot(x, y) > R - 0.01) continue;
      best = [x, y];
      if (!placed.some((p) => Math.hypot(p[0] - x, p[1] - y) < gap)) break;
    }
    placed.push(best);
    return best;
  };

  const out: StarSeed[] = [];
  if (o.centreStar) {
    placed.push([0, 0]);
    const c: StarClass = o.mix === 'dim' ? 'K' : 'G';
    out.push({ x: 0, y: 0, z: 0, name: freshName(), numbered: false, cls: c, spectrum: `${c}2V`, abs_mag: TYPICAL_MAGNITUDE[c], system: '', source: 'gen', rank: 1 });
  }
  let systems = 0;
  while (out.length < count) {
    const [x, y] = place();
    const z = Math.max(-R, Math.min(R, gauss() * R * 0.5 * thickness));
    const paired = out.length + 1 < count && rand() < 0.08;
    const system = paired ? `gen:${++systems}` : '';
    const primary = describe(pickClass(), round(x), round(y), round(z), system);
    out.push(primary);
    if (paired) {
      // A close companion: a dimmer star a fraction of a light-year away, named after its primary.
      let a = rand() * Math.PI * 2;
      const d = 0.02 + rand() * 0.15;
      if (Math.hypot(x + d * Math.cos(a), y + d * Math.sin(a)) > R - 0.005) a += Math.PI; // keep the pair inside the map
      const cls: StarClass = rand() < 0.2 ? 'W' : 'M';
      const name = `${primary.name} B`;
      names.add(name.toLowerCase());
      out.push({ x: round(x + d * Math.cos(a)), y: round(y + d * Math.sin(a)), z: round(z + (rand() - 0.5) * 0.1), name, numbered: primary.numbered, cls, spectrum: spectrum(cls), abs_mag: Math.round((Math.max(primary.abs_mag ?? 10, TYPICAL_MAGNITUDE[cls]) + 1 + rand() * 2) * 100) / 100, system, source: 'gen' });
    }
  }
  return out;
}
