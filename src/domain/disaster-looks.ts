// The ready-made looks of a disaster (D13001, the overhaul's step 1: `docs/research/disasters/OVERHAUL_PLAN.md`). A look
// is a whole: Symbol (a plain sign that says what happened), Realistic (seen from straight above: what takes seconds
// plays on the screen's clock, what stays follows the dates) or Rings (a map of what it did). With any of them smoke,
// fallout, a danger zone and a name can be switched on: all off unless chosen. A disaster without a look named is one
// kept from before, and is drawn as before.
//
// Here: what a look is and its few settings, checked; the lot each strike draws from its own number (so that no two
// are alike, and each is the same in every frame); the seconds of the Realistic look as plain arithmetic (the drawing,
// `render-engine/disaster-draw.ts`, follows it; the tests check it).
import { seedNumber } from './fields.ts';

export type Appearance = 'symbol' | 'realistic' | 'rings';
export const APPEARANCES: Array<{ id: Appearance; name: string; about: string }> = [
  { id: 'symbol', name: 'Symbol', about: 'A plain sign: tells any viewer a nuclear bomb fell here' },
  { id: 'realistic', name: 'Realistic', about: 'From straight above: flash, fireball, shock wave and cloud play in seconds; the burnt ground and its fires stay' },
  { id: 'rings', name: 'Rings', about: 'A map of what it did: a named ring for each effect' },
];
export const isAppearance = (v: unknown): v is Appearance => v === 'symbol' || v === 'realistic' || v === 'rings';

/** What can be shown with any look; each off unless chosen. */
export interface LookExtras { smoke?: true; fallout?: true; zone?: true; name?: true }
export type ExtraId = keyof LookExtras;
export const EXTRAS: Array<{ id: ExtraId; name: string; about: string }> = [
  { id: 'smoke', name: 'Smoke', about: 'Thin grey smoke drifting downwind for a day or two' },
  { id: 'fallout', name: 'Fallout on the ground', about: 'A faint streak on the land downwind, fading over weeks' },
  { id: 'zone', name: 'Danger zone', about: 'A dashed line round the area kept out of' },
  { id: 'name', name: 'Its name and date', about: "Its event's name and the day it struck, under it" },
];

/** The signs of the Symbol look. */
export type StrikeSign = 'trefoil' | 'cloud' | 'burst' | 'target' | 'dot';
export const STRIKE_SIGNS: Array<{ id: StrikeSign; name: string }> = [
  { id: 'trefoil', name: 'Radiation sign' }, { id: 'cloud', name: 'Mushroom cloud' }, { id: 'burst', name: 'Burst' }, { id: 'target', name: 'Target' }, { id: 'dot', name: 'Dot' },
];
const isSign = (v: unknown): v is StrikeSign => STRIKE_SIGNS.some((s) => s.id === v);

/**
 * The few settings of a look; each absent where it has its usual value. `size`: the sign's width on the screen for a
 * megaton (design pixels); `byYield` false: every sign that size whatever its yield; `colour`: the sign's; `stays`: for
 * how many days the look stays on the map after it strikes (absent: for good); `yieldText` false: no yield under the
 * sign; `trueSize`: never drawn larger than it is (far out it may then be too small to see); `ringNames` false: the
 * rings without their names.
 */
export interface LookStyle { sign?: StrikeSign; size?: number; byYield?: false; colour?: string; stays?: number; yieldText?: false; trueSize?: true; ringNames?: false }
export const SIGN_SIZE = 28;
export const SIGN_SIZES: [number, number] = [12, 72];
export const SIGN_COLOUR = '#ffd23c';
/** How long a look stays, to choose from: days (null: for good) and words. */
export const STAYS: Array<[number | null, string]> = [[null, 'for good'], [3652.5, 'ten years'], [365.25, 'a year'], [30.44, 'a month'], [7, 'a week'], [1, 'a day']];

/** A look's part of a stored look, checked: nothing for a disaster kept from before (no look named). */
export function appearanceChecked(o: Record<string, unknown>): { appearance?: Appearance; extras?: LookExtras; style?: LookStyle } {
  if (!isAppearance(o.appearance)) return {};
  const e = (o.extras && typeof o.extras === 'object' ? o.extras : {}) as Record<string, unknown>, s = (o.style && typeof o.style === 'object' ? o.style : {}) as Record<string, unknown>;
  const extras: LookExtras = {};
  for (const x of EXTRAS) if (e[x.id] === true) extras[x.id] = true;
  const style: LookStyle = {};
  if (isSign(s.sign) && s.sign !== 'trefoil') style.sign = s.sign;
  if (typeof s.size === 'number' && Number.isFinite(s.size) && Math.round(s.size) !== SIGN_SIZE) style.size = Math.max(SIGN_SIZES[0], Math.min(SIGN_SIZES[1], Math.round(s.size)));
  if (s.byYield === false) style.byYield = false;
  if (typeof s.colour === 'string' && /^#[0-9a-f]{6}$/i.test(s.colour) && s.colour.toLowerCase() !== SIGN_COLOUR) style.colour = s.colour.toLowerCase();
  if (typeof s.stays === 'number' && s.stays > 0 && s.stays < 1e7) style.stays = s.stays;
  if (s.yieldText === false) style.yieldText = false;
  if (s.trueSize === true) style.trueSize = true;
  if (s.ringNames === false) style.ringNames = false;
  return { appearance: o.appearance, ...(Object.keys(extras).length ? { extras } : {}), ...(Object.keys(style).length ? { style } : {}) };
}

/** A yield in words ("1 Mt", "150 kt"). */
export function yieldText(kt: number): string {
  if (kt >= 1000) return `${+(kt / 1000).toFixed(kt >= 10000 ? 0 : 1)} Mt`;
  return kt >= 10 ? `${Math.round(kt)} kt` : `${+kt.toFixed(kt >= 1 ? 1 : 2)} kt`;
}

/**
 * A sign's width on the screen (design pixels): the size chosen for a megaton, larger for a larger yield and smaller
 * for a smaller one (by the yield's cube root, between two fifths and twice that), unless every sign is one size.
 */
export function signSize(style: LookStyle | undefined, kt: number): number {
  const base = style?.size ?? SIGN_SIZE;
  if (style?.byYield === false) return base;
  return base * Math.max(0.42, Math.min(2.1, (9 + 5.5 * Math.cbrt(Math.max(0, kt) / 100)) / (9 + 5.5 * Math.cbrt(10))));
}

/** How much of a look is left `age` days after it strikes (1, then fading out over the last seventh of its stay; 0 once gone). */
export function staysAt(style: LookStyle | undefined, age: number): number {
  if (!(age >= 0)) return 0;
  const stays = style?.stays;
  if (!stays) return 1;
  if (age >= stays) return 0;
  const fade = stays / 7;
  return age <= stays - fade ? 1 : (stays - age) / fade;
}

/** How brightly the fires in the ruins burn `age` days after a strike (1 for the first hours, dying down over days, 0 once out). */
export function firesAt(age: number): number {
  if (!(age >= 0)) return 0;
  const v = age <= 0.3 ? 1 : 0.5 ** ((age - 0.3) / 1.1);
  return v < 0.03 ? 0 : v;
}

/**
 * The lot of one strike, from its own number: which of the eight clouds and of the four burns it takes, how each is
 * turned, how large (a share), at what pace its seconds run (a fifth either way), how far its cloud spreads (fireball
 * radii), its cloud's tone (0 white to 1 pale dust) and stretch along the wind, how many fires burn, and when its sign's
 * glow flickers. The same whenever asked: nothing drawn takes its shape from the clock or the frame's number.
 */
export interface StrikeLot { turn: number; cloud: number; burn: number; scale: number; pace: number; reach: number; tone: number; stretch: number; fires: number; flicker: number }
export function strikeLot(seed: number): StrikeLot {
  const n = Math.abs(Math.round(seed)) % 16777216, h = (k: number) => seedNumber(n, 100 + k);
  return {
    turn: h(1) * 2 * Math.PI, cloud: Math.floor(h(2) * 8) % 8, burn: Math.floor(h(5) * 4) % 4, scale: 0.88 + 0.26 * h(3), pace: 0.8 + 0.4 * h(4),
    reach: 4.2 + 2 * h(8), tone: h(9), stretch: h(10), fires: 10 + Math.floor(14 * h(7)), flicker: h(11),
  };
}
/** The `k`th number (0 to 1) of a strike's lot beyond those named (where each of its fires burns, and how brightly). */
export const lotNumber = (seed: number, k: number) => seedNumber(Math.abs(Math.round(seed)) % 16777216, 1000 + k);

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Seconds on the screen after which a strike's Realistic look shows only what stays (at the slowest pace). */
export const STRIKE_SECONDS = 26;

/**
 * The Realistic look of a strike `sec` seconds on the screen after it struck (at its own pace): each part's share
 * (0: not drawn) and size, sizes in radii of its fireball at its largest. The flash: half a second of white. The
 * fireball: white through yellow and orange to dark red, gone by 3 s. The shock wave: a thin ring running out once, as
 * far as windows break, gone by 4 s. The cloud from above: rising from 1.5 s, full at 6 s, drifting and thinning from
 * 10 s, gone by 20 s. The burnt ground comes in under them and stays; its fires light up after a second. Past the end
 * (and where no clock runs: `sec` infinite) only what stays is left.
 */
export interface StrikeMoment {
  flash: { alpha: number; radius: number } | null;
  fireball: { alpha: number; radius: number } | null;
  shock: { alpha: number; radius: number; width: number } | null;
  cloud: { alpha: number; radius: number; drift: number; stretch: number; shadow: number } | null;
  /** The burnt ground and its fires: how far they have come in (1 once there). */
  ground: number; fires: number;
}
export function strikeMoment(sec: number, lot: Pick<StrikeLot, 'pace' | 'reach' | 'stretch'>): StrikeMoment {
  if (!(sec >= 0)) return { flash: null, fireball: null, shock: null, cloud: null, ground: 0, fires: 0 };
  const t = sec * lot.pace;
  if (!Number.isFinite(t) || t >= 20) return { flash: null, fireball: null, shock: null, cloud: null, ground: 1, fires: 1 };
  let cloud: StrikeMoment['cloud'] = null;
  if (t > 1.5) {
    const grow = smooth((t - 1.5) / 4.5), fade = 1 - smooth((t - 10) / 10);
    if (fade > 0.01) cloud = { alpha: fade * clamp(grow * 1.6), radius: lerp(1.1, lot.reach, grow), drift: 0.25 * Math.max(0, t - 6), stretch: 1 + 0.45 * lot.stretch * clamp((t - 4) / 8), shadow: 0.4 * fade * grow };
  }
  const shockF = (t - 0.3) / 3.7;
  return {
    flash: t < 0.5 ? { alpha: (1 - t / 0.5) ** 1.3, radius: lerp(6, 15, t / 0.5) } : null,
    fireball: t < 3.2 ? { alpha: (1 - t / 3.2) ** 0.8, radius: lerp(0.5, 1.25, Math.sqrt(t / 3.2)) } : null,
    shock: t > 0.3 && t < 4 ? { alpha: 0.75 * (1 - shockF) ** 1.5, radius: lerp(1.2, 14, Math.sqrt(shockF)), width: 0.22 * (1 - 0.5 * shockF) } : null,
    cloud, ground: clamp((t - 0.4) / 2), fires: clamp((t - 1.2) / 2),
  };
}

/**
 * A sign arriving, `sec` seconds on the screen after its strike: it grows to its size in a third of a second, with a
 * ring running out from it and its glow brighter for a second. Where no clock runs (`sec` infinite): the sign as it stays.
 */
export function signArrival(sec: number): { scale: number; glow: number; ring: { radius: number; alpha: number } | null } {
  if (!(sec >= 0) || !Number.isFinite(sec) || sec >= 1.2) return { scale: 1, glow: 1, ring: null };
  const k = smooth(sec / 0.32), f = sec / 0.9;
  return { scale: 0.55 + 0.45 * k + 0.12 * Math.sin(Math.PI * clamp(sec / 0.5)) * (1 - clamp(sec / 0.5)), glow: 1 + 1.6 * (1 - smooth(sec / 1.2)), ring: f < 1 ? { radius: lerp(0.6, 3.2, Math.sqrt(f)), alpha: 0.8 * (1 - f) ** 1.6 } : null };
}
