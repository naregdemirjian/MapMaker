// The Realistic look of every kind of disaster but the nuclear strike (D13007, the overhaul's step 5): each as it is seen
// from straight above. What is sudden (an earthquake, an eruption, an impact, a nuclear accident) plays on the screen's
// clock in some twenty seconds; what is slow (a flood, a wildfire, a drought; a volcano's plume and lava) follows the
// dates; what stays afterwards follows them too, and fades over years as the land heals. A strike's own is in
// `disaster-looks.ts` (D13001).
//
// Here, as plain arithmetic: the parts each kind's look is made of, its colours, its true sizes on the ground, the
// moments of its play, and what is left of it so many days after. The drawing follows it
// (`render-engine/disaster-real.ts` for what plays, `render-engine/disaster-dress.ts` for what spreads over the ground);
// the tests check it.
import type { DisasterId, DisasterLook, DisasterPlan } from './disasters.ts';
import { DEFAULT_SOURCES, dryShare, DRY_FIRST, DRY_FLAT, DRY_MOST, type FieldDress, type FieldSource } from './fields.ts';

/** The kinds that play in seconds, and those that follow the days. */
export const SUDDEN: readonly DisasterId[] = ['earthquake', 'volcano', 'meteor', 'accident'];
export const SLOW: readonly DisasterId[] = ['flood', 'wildfire', 'drought'];
/** Whether a kind has the Realistic look (a bombardment is placed on flat maps alone, which have none of the looks). */
export const hasReal = (kind: DisasterId): boolean => kind !== 'bombardment';
export const isSlow = (kind: DisasterId): boolean => SLOW.includes(kind);

/** What the look shows of a kind, in a sentence (for the picture that picks it). */
export const REAL_ABOUT: Record<Exclude<DisasterId, 'nuclear' | 'bombardment'>, string> = {
  earthquake: 'From straight above: the fault tears, the ground ripples out and dust rises, in seconds; the broken fault and ground stay',
  volcano: 'From straight above: the column bursts up and spreads; its ash streams downwind and its lava runs for days; ash and rock stay',
  flood: 'From straight above: muddy water fills the low ground and drains back over the days, and leaves its mud',
  wildfire: 'From straight above: a burning edge runs over the land day by day and leaves it black; it greens again over years',
  meteor: 'From straight above: it streaks in, flashes and throws up the ground, in seconds; the crater and the burnt land stay',
  drought: 'From straight above: the land dries out from its middle over two years and stays dry for years',
  accident: 'From straight above: a blast and its steam, in seconds; the ruined site stays, and the forest downwind dies',
};

/** The parts of the looks of these kinds (beside a strike's: flash, fireball, shock, cloud, ground, fires). */
export type OtherPart = 'crack' | 'waves' | 'dust' | 'glow' | 'plume' | 'lava' | 'ash' | 'water' | 'mud' | 'embers' | 'streak' | 'crater' | 'forest' | 'dry';
export type KindPart = OtherPart | 'flash' | 'fireball' | 'shock' | 'cloud' | 'ground' | 'fires';
/** Each kind's parts, in the order they play, each switched and made stronger or weaker by itself. */
export const PARTS_OF: Record<Exclude<DisasterId, 'nuclear' | 'bombardment'>, Array<{ id: KindPart; name: string }>> = {
  earthquake: [{ id: 'crack', name: 'Broken fault' }, { id: 'waves', name: 'Shaking' }, { id: 'dust', name: 'Dust' }, { id: 'ground', name: 'Broken ground' }],
  volcano: [{ id: 'glow', name: 'Glow at the vent' }, { id: 'shock', name: 'Shock wave' }, { id: 'cloud', name: 'Ash cloud' }, { id: 'plume', name: 'Ash blown downwind' }, { id: 'lava', name: 'Lava' }, { id: 'ash', name: 'Ash on the land' }, { id: 'ground', name: 'Scorched slopes' }],
  flood: [{ id: 'water', name: 'Water' }, { id: 'mud', name: 'Mud it leaves' }],
  wildfire: [{ id: 'fires', name: 'Burning edge' }, { id: 'embers', name: 'Embers' }, { id: 'ground', name: 'Burnt land' }],
  meteor: [{ id: 'streak', name: 'Falling trail' }, { id: 'flash', name: 'Flash' }, { id: 'fireball', name: 'Fireball' }, { id: 'shock', name: 'Shock wave' }, { id: 'cloud', name: 'Thrown ground and dust' }, { id: 'crater', name: 'Crater' }, { id: 'ground', name: 'Burnt ground' }, { id: 'fires', name: 'Fires' }],
  drought: [{ id: 'dry', name: 'Dried land' }, { id: 'dust', name: 'Dust' }],
  accident: [{ id: 'flash', name: 'Blast' }, { id: 'cloud', name: 'Steam and dust' }, { id: 'glow', name: 'Burning core' }, { id: 'ground', name: 'Ruined site' }, { id: 'forest', name: 'Dead forest' }],
};

/** The colours of a kind's look that can be chosen: which setting holds each, its name and its usual value. */
export type RealColourKey = 'fireColour' | 'cloudColour' | 'groundColour';
export const COLOURS_OF: Record<Exclude<DisasterId, 'nuclear' | 'bombardment'>, Array<{ key: RealColourKey; name: string; usual: string }>> = {
  earthquake: [{ key: 'cloudColour', name: 'Dust', usual: '#cdbb9a' }, { key: 'groundColour', name: 'Broken ground', usual: '#c9b28c' }],
  volcano: [{ key: 'fireColour', name: 'Lava', usual: '#ff6a1e' }, { key: 'cloudColour', name: 'Ash cloud', usual: '#a4988b' }, { key: 'groundColour', name: 'Ash on the land', usual: '#8f8b86' }],
  flood: [{ key: 'groundColour', name: 'Water', usual: '#62625c' }],
  wildfire: [{ key: 'fireColour', name: 'Fire', usual: '#ff8a1c' }, { key: 'groundColour', name: 'Burnt land', usual: '#1c1613' }],
  meteor: [{ key: 'fireColour', name: 'Fireball', usual: '#ff8219' }, { key: 'cloudColour', name: 'Dust', usual: '#b29d7d' }, { key: 'groundColour', name: 'Thrown ground', usual: '#9b876b' }],
  drought: [{ key: 'groundColour', name: 'Dried land', usual: '#d6b476' }],
  accident: [{ key: 'cloudColour', name: 'Steam and smoke', usual: '#d7d4ce' }, { key: 'groundColour', name: 'Dead forest', usual: '#7a4b31' }],
};
/** The usual value of a kind's colour (null: the kind's look has no such colour). */
export const usualColour = (kind: DisasterId, key: RealColourKey): string | null => (kind === 'nuclear' || kind === 'bombardment' ? null : COLOURS_OF[kind].find((c) => c.key === key)?.usual ?? null);

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
/** Comes in from `a` to `b`. */
const inFrom = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
/** What is left `age` days after: whole for `whole` days, then halving every `half`; gone once under a thirtieth. */
export const left = (age: number, whole: number, half: number): number => {
  if (!(age >= 0)) return 0;
  if (age <= whole) return 1;
  const v = 0.5 ** ((age - whole) / half);
  return v < 0.033 ? 0 : v;
};
const YEAR = 365.25;

/** True sizes on the ground, km (rough rules for a map, as the kinds' conditions have them). */
export const quakeKm = (magnitude: number) => {
  const r = 10 ** (0.5 * magnitude - 1.8), fault = 10 ** (-2.44 + 0.59 * magnitude);
  return { /** how long the fault breaks */ fault, /** how far round it the ground is broken */ ruin: 0.6 * r, /** how far its shaking runs out */ waves: 3 * r + fault };
};
/** An eruption: its cloud spread out at the top, the scorched slopes round the vent, how far its shock is seen. */
export const eruptionKm = (vei: number) => { const cloud = 1.7 * 1.9 ** vei; return { cloud, slopes: 2 * vei, vent: 0.5 + 0.18 * vei, shock: 2.6 * cloud }; };
/** An impact: its crater (twenty times as wide as what fell), what it threw out round it, the land burnt and flattened, its shock. */
export const impactKm = (metres: number) => { const crater = metres / 100; return { crater, thrown: 3.4 * crater, burnt: 13 * crater, cloud: 9 * crater, fireball: 4.2 * crater, shock: 45 * crater }; };
/** An accident: the ruined site, the dead forest downwind, its burst, how far its contamination lies. */
export const accidentKm = (pbq: number) => { const c = Math.cbrt(pbq / 5200); return { site: 1.1 * c, forest: 9 * c, burst: 2.6 * c, stain: 280 * c }; };
/** How far from its place anything of a kind is drawn, km (for what is left out of a frame). */
export function realReachKm(kind: DisasterId, size: number): number {
  switch (kind) {
    case 'earthquake': return quakeKm(size).waves + 10;
    case 'volcano': return 12 * eruptionKm(size).cloud;
    case 'meteor': return impactKm(size).shock;
    case 'accident': return accidentKm(size).stain;
    default: return 60;
  }
}

/** The seconds of a play as they are counted here: twenty for the whole, however long it was chosen to last, at the pace of the one it is. */
export const playTime = (sec: number, pace = 1, playSeconds = 20): number => sec * pace * (20 / playSeconds);

/**
 * An earthquake `t` seconds into its play (20: only what stays). `open`: how far the fault has torn, a share of its
 * longer arm (it runs both ways from where it began); `waves`: the ground's ripples running out, how far their front is, a
 * share of the way, and how strong; `dust`: how thick the dust is and how far it has spread; `ground`: how much of the broken ground
 * is seen.
 */
export interface QuakeMoment { open: number; waves: { out: number; alpha: number } | null; dust: { alpha: number; spread: number } | null; ground: number }
export function quakeMoment(t: number): QuakeMoment {
  if (!(t >= 0)) return { open: 0, waves: null, dust: null, ground: 0 };
  if (!Number.isFinite(t) || t >= 20) return { open: 1, waves: null, dust: null, ground: 1 };
  const f = (t - 0.15) / 9;
  const thick = inFrom(t, 0.4, 3.2) * (1 - inFrom(t, 6, 18.5));
  return { open: smooth(t / 2.8), waves: f > 0 && f < 1 ? { out: f ** 0.85, alpha: inFrom(f, 0, 0.03) * (1 - f) ** 1.4 } : null, dust: thick > 0.004 ? { alpha: thick, spread: 0.35 + 0.65 * (1 - (1 - clamp(t / 16)) ** 2) } : null, ground: inFrom(t, 0.8, 4.5) };
}
/** What is left of it: the broken ground greens within some years, the crack is worn over tens; a trace of both for good (how long a look stays is the user's to choose). */
export const quakeLeft = (age: number) => ({ crack: Math.max(0.5, left(age, 3 * YEAR, 9 * YEAR)), ground: Math.max(0.22, left(age, YEAR, 2 * YEAR)) });

/**
 * An eruption `t` seconds into its play: the burst at the vent, the shock in the air (from explosivity 4), the column
 * bursting up (`column`: how wide its head is, a share of the cloud at its widest) and spreading at the top (`cloud`:
 * the same share; `alpha`: how thick; `drift`: how far the wind has carried it, in its widest radii), and how far the
 * plume downwind has come in under it (`plume`; it then follows the days).
 */
export interface EruptionMoment { flash: number; shock: { out: number; alpha: number } | null; cloud: { size: number; alpha: number; drift: number; heat: number; high: number } | null; plume: number; ground: number }
export function eruptionMoment(t: number): EruptionMoment {
  if (!(t >= 0)) return { flash: 0, shock: null, cloud: null, plume: 0, ground: 0 };
  if (!Number.isFinite(t) || t >= 20) return { flash: 0, shock: null, cloud: null, plume: 1, ground: 1 };
  const s = (t - 0.15) / 3.6;
  // (A burst, then the cloud pushing out ever more slowly, as they do; the wind takes it while it thins.)
  const size = t < 0.1 ? 0 : 0.16 * inFrom(t, 0.1, 1.2) + 0.84 * (1 - Math.exp(-Math.max(0, t - 0.6) / 4.2)) / (1 - Math.exp(-11 / 4.2));
  const alpha = inFrom(t, 0.1, 0.7) * (1 - inFrom(t, 11.5, 20));
  return {
    flash: t < 1.6 ? (1 - t / 1.6) ** 1.4 : 0,
    shock: s > 0 && s < 1 ? { out: Math.sqrt(s), alpha: 0.7 * (1 - s) ** 1.5 } : null,
    cloud: size > 0 && alpha > 0.004 ? { size: Math.min(1.08, size), alpha, drift: 0.09 * Math.max(0, t - 5) ** 1.25, heat: 1 - inFrom(t, 0.4, 3.4), high: 1 - 0.45 * inFrom(t, 3, 12) } : null,
    plume: inFrom(t, 5, 13), ground: inFrom(t, 1.2, 6),
  };
}
/** How long the plume of an eruption stands (days at full strength), and what is left of each part so many days after. */
export const plumeDays = (vei: number) => 2 + vei;
export const eruptionLeft = (age: number, vei: number) => ({ plume: left(age, plumeDays(vei), 1), glow: left(age, plumeDays(vei) + 4, 6), slopes: Math.max(0.45, left(age, 3 * YEAR, 6 * YEAR)) });

/**
 * An impact `t` seconds into its play: the trail of what falls (`streak`: how far along it has come, then how much of
 * its trail is left), the flash, the fireball, the shock, the ground thrown up and out (`thrown`: how far, a share of
 * its reach), the dust, and what lies under it all.
 */
export interface ImpactMoment { streak: { come: number; alpha: number } | null; flash: number; fireball: { size: number; alpha: number } | null; shock: { out: number; alpha: number } | null; thrown: { out: number; alpha: number } | null; cloud: { size: number; alpha: number; drift: number; heat: number } | null; ground: number; fires: number }
/** When it strikes the ground, seconds into the play (its trail comes in first). */
export const IMPACT_HITS = 0.55;
export function impactMoment(t: number): ImpactMoment {
  if (!(t >= 0)) return { streak: null, flash: 0, fireball: null, shock: null, thrown: null, cloud: null, ground: 0, fires: 0 };
  if (!Number.isFinite(t) || t >= 20) return { streak: null, flash: 0, fireball: null, shock: null, thrown: null, cloud: null, ground: 1, fires: 1 };
  const h = t - IMPACT_HITS, s = (h - 0.15) / 5.4, th = h / 4.4;
  const alpha = inFrom(h, 0.25, 1.4) * (1 - inFrom(h, 8.5, 19));
  return {
    streak: t < 5 ? { come: clamp(t / IMPACT_HITS), alpha: h < 0 ? 1 : 0.55 * (1 - h / (5 - IMPACT_HITS)) ** 1.6 } : null,
    flash: h >= 0 && h < 0.9 ? (1 - h / 0.9) ** 1.3 : 0,
    fireball: h >= 0 && h < 4.6 ? { size: 0.35 + 0.65 * Math.sqrt(h / 4.6), alpha: (1 - h / 4.6) ** 0.85 } : null,
    shock: s > 0 && s < 1 ? { out: Math.sqrt(s), alpha: 0.75 * (1 - s) ** 1.5 } : null,
    thrown: th > 0 && th < 1 ? { out: 1 - (1 - th) ** 3, alpha: inFrom(th, 0, 0.1) * (1 - inFrom(th, 0.45, 1)) } : null,
    cloud: h > 0.2 && alpha > 0.004 ? { size: 0.13 + 0.87 * (1 - Math.exp(-h / 4)) / (1 - Math.exp(-19 / 4)), alpha, drift: 0.05 * Math.max(0, h - 4) ** 1.2, heat: 1 - inFrom(h, 0.4, 4.2) } : null,
    ground: inFrom(h, 0.5, 2.6), fires: inFrom(h, 1.6, 4),
  };
}
/** What is left of it: fires for some days, the burnt land greens, what was thrown out weathers over tens of years, the crater is for good. */
export const impactLeft = (age: number) => ({ fires: left(age, 1.2, 1.3), burnt: Math.max(0.12, left(age, 2 * YEAR, 4 * YEAR)), thrown: left(age, 10 * YEAR, 40 * YEAR), crater: Math.max(0.6, left(age, 30 * YEAR, 200 * YEAR)) });

/** A nuclear accident `t` seconds into its play: the blast, the steam and dust thrown up, the core burning on, how far its smoke has come downwind (`trail`, 0 to 1), the ruined site. */
export interface AccidentMoment { flash: number; cloud: { size: number; alpha: number; drift: number } | null; glow: number; trail: number; ground: number }
export function accidentMoment(t: number): AccidentMoment {
  if (!(t >= 0)) return { flash: 0, cloud: null, glow: 0, trail: 0, ground: 0 };
  if (!Number.isFinite(t) || t >= 20) return { flash: 0, cloud: null, glow: 1, trail: 1, ground: 1 };
  const alpha = inFrom(t, 0.05, 0.5) * (1 - inFrom(t, 5, 15));
  return { flash: t < 0.8 ? (1 - t / 0.8) ** 1.3 : 0, cloud: t > 0.05 && alpha > 0.004 ? { size: 0.25 + 0.75 * (1 - Math.exp(-t / 3)), alpha, drift: 0.12 * Math.max(0, t - 2) ** 1.15 } : null, glow: inFrom(t, 0.3, 1.5), trail: inFrom(t, 1, 13), ground: inFrom(t, 0.4, 2) };
}
/** What is left of it: the core burns for ten days; the pines downwind die within weeks and stand rust-brown for years; the site stays. */
export const accidentLeft = (age: number) => ({ glow: left(age, 10, 2), forest: smooth((age - 2) / 24) * left(age, 3 * YEAR, 5 * YEAR), site: Math.max(0.5, left(age, 5 * YEAR, 30 * YEAR)) });

/**
 * A slow one's life as it is shown on the screen when it is placed or played (its own dates then hold again): the age,
 * in days, it is shown at `sec` seconds in, of a play that lasts `play` seconds; `full`: when it has come to its full
 * extent; `now`: how old it is at the date. It runs from its first moment to its full extent, stands a while, and goes
 * back to the date.
 */
export const LIFE_SECONDS = 10;
export function lifeAge(sec: number, play: number, full: number, now: number): number {
  const f = clamp(sec / play);
  if (f >= 1) return now;
  // (Slowly at first, so that its beginning is seen.)
  if (f < 0.72) { const x = f / 0.72; return full * (0.35 * x + 0.65 * x * x); }
  if (f < 0.86) return full;
  return full + (now - full) * smooth((f - 0.86) / 0.14);
}

/** How long a slow one takes to come to its full extent, days, by its condition: what a life shown on the screen runs to. */
export const fullAfter = (s: Pick<FieldSource, 'grow' | 'rise' | 'hold' | 'shape' | 'spread'>): number => (s.shape === 'spread' && s.spread === 'flood' ? s.rise + 0.4 * s.hold : Math.max(s.grow + s.rise, 0.05));
/**
 * A slow one so many days after it began, by its main condition (a fire, floodwater, dried land): about how far it
 * reaches, km (it is drawn as a point from far while that is too small to see); whether it still runs (a fire burning,
 * water standing); how much of what it leaves is left.
 */
export function slowNow(kind: DisasterId, s: Pick<FieldSource, 'radiusKm' | 'grow' | 'rise' | 'hold' | 'decay'>, age: number): { reach: number; runs: number; left: number } {
  if (!(age >= 0)) return { reach: 0, runs: 0, left: 0 };
  const lives = (grown: number) => left(age, grown + s.hold, Math.max(1e-6, s.decay));
  if (kind === 'wildfire') { const g = Math.max(0.05, s.grow); return { reach: 0.5 * s.radiusKm * clamp(age / g), runs: 1 - smooth((age - g) / (0.15 * g + 1.5)), left: left(age, g + 240, 365) }; }
  if (kind === 'flood') { const v = lives(s.rise); return { reach: 0.6 * s.radiusKm * smooth(age / Math.max(1e-6, s.rise)) * Math.sqrt(v), runs: v, left: v }; }
  // (Land pales long after a drought has come to it: only what is to be seen counts, or from far there is nothing at all in its first weeks.)
  // (D13008: it reaches as far as it bears hard enough to pale most land: none in its first weeks, nearly all its area at its height.)
  const c = dryShare(s, age);
  return { reach: s.radiusKm * Math.max(0, 1 - DRY_MOST / Math.max(c, 1e-6)) ** (0.5 / DRY_FLAT) * smooth((c - DRY_FIRST) / 0.08), runs: lives(s.grow), left: lives(s.grow) };
}

// ---- The conditions of a disaster with a look named (`planDisaster` of `disasters.ts`).

/** A part's strength as chosen (0: off; usual 1). */
const much = (look: DisasterLook, part: KindPart) => look.style?.parts?.[part] ?? 1;
/** How long an earthquake's, an eruption's… look stays, brought into a condition's own life: gone `stays` days after it came. */
function lasting(s: Partial<FieldSource>, stays: number | undefined): Partial<FieldSource> {
  if (!stays) return s;
  const late = (s.shape === 'spread' && s.spread !== 'flood') || (s.shape === 'circle' && s.dress === 'dry') ? Math.min(s.grow ?? 0, 0.5 * stays) : 0, rise = Math.min(s.rise ?? 0, 0.3 * stays);
  if (late + rise + (s.hold ?? 0) + 8 * (s.decay ?? 0) <= stays) return s;
  // (As a sign does: whole for six sevenths of its stay, then going. A condition has faded after eight halvings.)
  return { ...s, rise, hold: Math.max(0, (6 / 7) * stays - rise - late), decay: stays / 56 };
}

/**
 * What is shown with another kind's look only when it is chosen, as conditions of its own (a strike's are in
 * `planNuclear`): a wildfire's and an accident's thin smoke, an impact's dust in the air, an accident's fallout lying on
 * the land in a streak for each wind. Not chosen, the plan does not have them.
 */
export function extrasPlan(kind: DisasterId, x: number, windDeg: number, look: DisasterLook): DisasterPlan['sources'] {
  const e = look.extras, out: DisasterPlan['sources'] = [];
  const turn = (d: number) => (((windDeg + d) % 360) + 360) % 360;
  if (kind === 'wildfire' && e?.smoke) out.push({ type: 'haze', name: 'Thin smoke', source: { shape: 'plume', radiusKm: Math.max(2, x / 6), intensity: 0.9, rise: 0.3, hold: Math.max(1, x / 10), decay: 1.2, windDeg, windKmPerDay: 200, patchy: 0.5, widen: 0.24 } });
  if (kind === 'meteor' && e?.smoke) { const rc = x / 100; out.push({ type: 'haze', name: 'Dust in the air', source: { shape: 'plume', radiusKm: 6 * rc, intensity: 0.9, rise: 0.15, hold: 2, decay: 2.5, windDeg, windKmPerDay: 60 + 60 * Math.sqrt(rc), patchy: 0.5, widen: 0.28 } }); }
  if (kind === 'accident') {
    const c = Math.cbrt(x / 5200);
    if (e?.fallout) for (const [name, dir, k, most] of [['Fallout on the ground', 0, 0.8, 280], ['Fallout, second wind', 115, 0.55, 200], ['Fallout, third wind', -125, 0.45, 160]] as const) out.push({ type: 'fallout', name, source: { shape: 'plume', radiusKm: 6 * c, intensity: k, rise: 2, hold: 10, decay: 11000, windDeg: turn(dir), windKmPerDay: 60, most: most * c, patchy: 0.95, widen: 0.12 } });
    if (e?.smoke) out.push({ type: 'haze', name: 'Thin smoke', source: { shape: 'plume', radiusKm: 3 * c, intensity: 0.8, rise: 0.1, hold: 10, decay: 2, windDeg, windKmPerDay: 120, patchy: 0.5, widen: 0.2 } });
  }
  return out;
}
/** The names those conditions go by: shown when chosen, with any look. */
export const EXTRA_CONDITIONS = ['Thin smoke', 'Dust in the air', 'Fallout on the ground', 'Fallout, second wind', 'Fallout, third wind'];

/**
 * A plan as the Realistic look shows it. What plays in seconds, and what an earthquake, an impact or an accident leaves,
 * the map draws itself (`render-engine/disaster-real.ts`): those conditions are kept but not shown (each can be switched
 * on, as ever). What spreads over the ground day by day keeps its condition, dressed (`FieldSource.dress`): a flood's
 * water and the mud it leaves, a fire's burning edge and the burnt land behind it, a volcano's lava, the rock it cools to
 * and its ash on the land, a drought's dried land. The parts switched off are not shown; a wave at sea and radiation in
 * the air stay as chosen, and so do smoke and fallout.
 */
export function realPlan(kind: DisasterId, plan: DisasterPlan, look: DisasterLook): DisasterPlan {
  const stays = look.style?.stays, colour = (key: RealColourKey) => look.style?.[key];
  const dressed = (s: Partial<FieldSource>, dress: FieldDress, parts: KindPart[], tint?: string, more?: Partial<FieldSource>): Partial<FieldSource> => {
    const { hidden: _h, outline: _o, tint: _t, much: _m, ...rest } = s, m = parts.map((p) => much(look, p));
    return { ...lasting({ ...rest, ...more, dress, ground: 'land' }, stays), ...(tint ? { tint } : {}), ...(m.some((v) => v !== 1) ? { much: m } : {}), ...(m.every((v) => v === 0) ? { hidden: true as const } : {}) };
  };
  const sources: DisasterPlan['sources'] = [];
  for (const p of plan.sources) {
    const s = p.source, keep = (source: Partial<FieldSource>) => sources.push({ ...p, source });
    if (p.type === 'wave' || p.type === 'airborne' || EXTRA_CONDITIONS.includes(p.name)) keep(EXTRA_CONDITIONS.includes(p.name) ? lasting(s, stays) : s);
    else if (kind === 'flood' && p.type === 'flood') keep(dressed(s, 'water', ['water'], colour('groundColour')));
    else if (kind === 'wildfire' && p.type === 'fire') { const g = s.grow ?? 1; keep(dressed(s, 'fire', ['fires', 'embers'], colour('fireColour'), { rise: 0.004 * g, hold: 0.01 * g, decay: Math.min(1.5, 0.05 * g) })); }
    else if (kind === 'wildfire' && p.name === 'Burnt land') keep(dressed(s, 'burnt', ['ground'], colour('groundColour'), { rise: 0.012 * (s.grow ?? 1), noise: DEFAULT_SOURCES.fire.noise }));
    else if (kind === 'drought' && p.type === 'drought') keep(dressed(s, 'dry', ['dry', 'dust'], colour('groundColour')));
    else if (kind === 'volcano' && p.name === 'Lava') keep(dressed(s, 'lava', ['lava'], colour('fireColour'), { rise: 0.02, hold: 1.5, decay: 3 }));
    else if (kind === 'volcano' && p.name === 'Ash on the ground') keep(dressed(s, 'ash', ['ash'], colour('groundColour')));
    else keep({ ...s, hidden: true });
  }
  // What only this look has: the mud a flood leaves where its water has been, and the rock its lava cools to (each as
  // uneven and as fast as what it comes of, so that in a set, where they are shapes by lot, the one lies on the other).
  const of = (type: string, name?: string) => plan.sources.find((p) => p.type === type && (!name || p.name === name))?.source;
  const water = kind === 'flood' ? of('flood') : undefined, lava = kind === 'volcano' ? of('fire', 'Lava') : undefined;
  if (water) sources.push({ type: 'damage', name: 'Mud it left', source: dressed(water, 'mud', ['mud'], undefined, { hold: 45, decay: 60, grow: water.grow ?? DEFAULT_SOURCES.flood.grow, noise: water.noise ?? DEFAULT_SOURCES.flood.noise }) });
  if (lava) sources.push({ type: 'damage', name: 'Cooled lava', source: dressed(lava, 'crust', ['lava'], undefined, { rise: 0.05, hold: 3650, decay: 3650 }) });
  // (An impact's crater is drawn by the look, finely at any zoom and as large as chosen; cut into the map's heights too it
  // would be a lake of a few squares, and there before anything has struck.)
  return { ...plan, sources, crater: null };
}
