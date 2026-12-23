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
import type { DisasterId } from './disasters.ts';
import { COLOURS_OF, PARTS_OF, REAL_ABOUT, hasReal, usualColour, type KindPart } from './disaster-real.ts';

export type Appearance = 'symbol' | 'realistic' | 'rings';
export const APPEARANCES: Array<{ id: Appearance; name: string; about: string }> = [
  { id: 'symbol', name: 'Symbol', about: 'A plain sign: tells any viewer a nuclear bomb fell here' },
  { id: 'realistic', name: 'Realistic', about: 'From straight above: flash, fireball, shock wave and cloud play in seconds; the burnt ground and its fires stay' },
  { id: 'rings', name: 'Rings', about: 'A map of what it did: a named ring for each effect' },
];
export const isAppearance = (v: unknown): v is Appearance => v === 'symbol' || v === 'realistic' || v === 'rings';

/** (D13007) The looks a kind can have: a strike all three; every other kind on round maps its Symbol and how it looks from above. */
export const appearancesOf = (kind: DisasterId): typeof APPEARANCES => (kind === 'nuclear' ? APPEARANCES : APPEARANCES.filter((a) => a.id === 'symbol' || (a.id === 'realistic' && hasReal(kind))));
/** What a look of a kind shows, in a sentence (for the picture that picks it). */
export const aboutLook = (kind: DisasterId, a: Appearance): string => (kind === 'nuclear' ? APPEARANCES.find((x) => x.id === a)!.about : a === 'realistic' && kind !== 'bombardment' ? REAL_ABOUT[kind] : `A plain sign: tells any viewer that ${/^[aeiou]/.test(KIND_LOOKS[kind].one) ? 'an' : 'a'} ${KIND_LOOKS[kind].one} happened here`);

/** What can be shown with any look; each off unless chosen. (`aftershocks`, D13007: an earthquake's.) */
export interface LookExtras { smoke?: true; fallout?: true; zone?: true; name?: true; aftershocks?: true }
export type ExtraId = keyof LookExtras;
/** (A strike's four.) */
export const EXTRAS: Array<{ id: Exclude<ExtraId, 'aftershocks'>; name: string; about: string }> = [
  { id: 'smoke', name: 'Smoke', about: 'Thin grey smoke drifting downwind for a day or two' },
  { id: 'fallout', name: 'Fallout on the ground', about: 'A faint streak on the land downwind, fading over weeks' },
  { id: 'zone', name: 'Danger zone', about: 'A dashed line round the area kept out of' },
  { id: 'name', name: 'Its name and date', about: "Its event's name and the day it struck, under it" },
];

/** The signs of the Symbol look: a strike's five, then (D13004) one for each other kind of disaster. */
export type StrikeSign = 'trefoil' | 'cloud' | 'burst' | 'target' | 'dot' | 'quake' | 'cone' | 'water' | 'flame' | 'falling' | 'sun' | 'warning' | 'bombs';
export const STRIKE_SIGNS: Array<{ id: StrikeSign; name: string }> = [
  { id: 'trefoil', name: 'Radiation sign' }, { id: 'cloud', name: 'Mushroom cloud' }, { id: 'burst', name: 'Burst' }, { id: 'target', name: 'Target' }, { id: 'dot', name: 'Dot' },
];
export const SIGNS: Array<{ id: StrikeSign; name: string }> = [
  ...STRIKE_SIGNS,
  { id: 'quake', name: 'Shaking ground' }, { id: 'cone', name: 'Volcano' }, { id: 'water', name: 'Water' }, { id: 'flame', name: 'Flame' }, { id: 'falling', name: 'Falling body' },
  { id: 'sun', name: 'Dry sun' }, { id: 'warning', name: 'Radiation warning' }, { id: 'bombs', name: 'Bombs' },
];
const isSign = (v: unknown): v is StrikeSign => SIGNS.some((s) => s.id === v);

/**
 * (D13004) The Symbol look of each kind of disaster: its own sign and colour (what a new one gets; absent in its
 * settings), whether it covers ground (then its true area is shown as a quiet outline, kept to the land), what one is
 * called in a sentence, and its size's range (for a sign larger for a larger one; `log`: sizes run over many tens).
 * A strike's are those of D13001.
 */
export const KIND_LOOKS: Record<DisasterId, { sign: StrikeSign; colour: string; area: boolean; one: string; many: string; range: [number, number]; log: boolean }> = {
  nuclear: { sign: 'trefoil', colour: '#ffd23c', area: false, one: 'strike', many: 'strikes', range: [1, 100000], log: true },
  earthquake: { sign: 'quake', colour: '#f1f1ee', area: false, one: 'earthquake', many: 'earthquakes', range: [4.5, 9.5], log: false },
  volcano: { sign: 'cone', colour: '#ff8a3c', area: false, one: 'eruption', many: 'eruptions', range: [1, 8], log: false },
  flood: { sign: 'water', colour: '#62b8f2', area: true, one: 'flood', many: 'floods', range: [0.5, 50], log: true },
  wildfire: { sign: 'flame', colour: '#ff9a2e', area: true, one: 'wildfire', many: 'wildfires', range: [2, 1000], log: true },
  meteor: { sign: 'falling', colour: '#f1f1ee', area: false, one: 'impact', many: 'impacts', range: [10, 15000], log: true },
  drought: { sign: 'sun', colour: '#f0d98c', area: true, one: 'drought', many: 'droughts', range: [10, 5000], log: true },
  accident: { sign: 'warning', colour: '#ffd23c', area: false, one: 'accident', many: 'accidents', range: [10, 20000], log: true },
  bombardment: { sign: 'bombs', colour: '#ff7a66', area: false, one: 'bombardment', many: 'bombardments', range: [20, 50000], log: true },
};
/** The signs a kind's Symbol can be given: its own first (a strike's five). */
export const signsOf = (kind: DisasterId): Array<{ id: StrikeSign; name: string }> => (kind === 'nuclear' ? STRIKE_SIGNS : [SIGNS.find((g) => g.id === KIND_LOOKS[kind].sign)!, ...STRIKE_SIGNS.filter((g) => g.id === 'burst' || g.id === 'target' || g.id === 'dot')]);
export const signOfKind = (kind: DisasterId, style?: LookStyle): StrikeSign => style?.sign ?? KIND_LOOKS[kind].sign;
export const colourOfKind = (kind: DisasterId, style?: LookStyle): string => style?.colour ?? KIND_LOOKS[kind].colour;
/** What can be shown with a kind's look (each off unless chosen): a strike's four; every kind's name; and (D13007) what else belongs to it (an earthquake's aftershocks with the Realistic look alone, whose drawing marks them). */
export const extrasOf = (kind: DisasterId, look: Appearance = 'symbol'): Array<{ id: ExtraId; name: string; about: string }> => (kind === 'nuclear' ? EXTRAS : [...(MORE_OF[kind] ?? []).filter((x) => x.id !== 'aftershocks' || look === 'realistic'), EXTRAS.find((x) => x.id === 'name')!]);
const MORE_OF: Partial<Record<DisasterId, Array<{ id: ExtraId; name: string; about: string }>>> = {
  accident: [{ id: 'zone', name: 'Danger zone', about: 'A dashed line round the area kept out of' }, { id: 'fallout', name: 'Fallout on the ground', about: 'Faint streaks on the land downwind, one for each wind while it lasted' }, { id: 'smoke', name: 'Smoke', about: 'Thin smoke drifting downwind while the core burns' }],
  wildfire: [{ id: 'smoke', name: 'Smoke', about: 'Thin grey smoke drifting downwind while it burns' }],
  meteor: [{ id: 'smoke', name: 'Dust in the air', about: 'A thin veil of dust drifting downwind for some days' }],
  earthquake: [{ id: 'aftershocks', name: 'Aftershocks', about: 'A small mark along the fault where and when the ground shook again, for some weeks' }],
};
/**
 * A disaster's size as the yield whose sign is as large (D13004): so that signs of every kind are sized, ordered and
 * thinned out together by the one rule of the strikes. The least of a kind as 5 kt, the most as 20 Mt.
 */
export function sizeAsYield(kind: DisasterId, size: number): number {
  if (kind === 'nuclear') return size;
  const k = KIND_LOOKS[kind], [lo, hi] = k.range, x = Math.max(lo, Math.min(hi, Number.isFinite(size) ? size : lo));
  const share = k.log ? Math.log(x / lo) / Math.log(hi / lo) : (x - lo) / (hi - lo);
  return 10 ** (0.7 + 3.6 * share);
}
/** A disaster's size in the words under its sign ("Magnitude 7.5", "Reaches 500 km", "1 Mt"). */
export function sizeText(kind: DisasterId, size: number): string {
  const n = (v: number) => (+v.toFixed(v < 10 ? 1 : 0)).toLocaleString('en'), across = (m: number) => (m >= 1000 ? `${n(m / 1000)} km across` : `${n(m)} m across`);
  switch (kind) {
    case 'nuclear': return yieldText(size);
    case 'earthquake': return `Magnitude ${size.toFixed(1)}`;
    case 'volcano': return `Explosivity ${Math.round(size)}`;
    case 'flood': return `Water up ${n(size)} m`;
    case 'wildfire': return `Spreads ${n(size)} km`;
    case 'meteor': return across(size);
    case 'drought': return `Reaches ${n(size)} km`;
    case 'accident': return `${Math.round(size).toLocaleString('en')} PBq`;
    case 'bombardment': return across(size);
  }
}
/** (D13007) The sizes of a brushed set, from its least to its most, what both say said once ("Spreads 10 to 40 km", "300 m to 1.5 km across"). */
export function sizeSpan(kind: DisasterId, least: number, most: number): string {
  const a = sizeText(kind, least).split(' '), b = sizeText(kind, most).split(' ');
  let head = 0, tail = 0;
  while (head < a.length && a[head] === b[head]) head++;
  if (head === a.length) return a.join(' ');
  while (a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  return [...a.slice(0, a.length - tail), 'to', ...b.slice(head)].join(' ');
}

/**
 * The few settings of a look; each absent where it has its usual value. `size`: the sign's width on the screen for a
 * megaton (design pixels); `byYield` false: every sign that size whatever its yield; `colour`: the sign's; `stays`: for
 * how many days the look stays on the map after it strikes (absent: for good); `yieldText` false: no yield under the
 * sign; `trueSize`: never drawn larger than it is (far out it may then be too small to see); `ringNames` false: the
 * rings without their names.
 *
 * How it plays (D13003; all absent: as before them). **Symbol**: `arrive` how the sign comes (usual: it grows) in
 * `arriveSeconds`; `shake` how hard it trembles as it comes (0 to 1; usual none); `waves` how many rings run out from it
 * (usual one), `waveReach` how far (sign widths), `waveColour` (usual: the sign's); `flash` a white flash first (0 to 1;
 * usual none); `glow` its glow's strength (0 to 2; usual 1); `disc` false: the mark alone, without its dark disc;
 * `faint` how much of it is left once it has come (usual all); `image` the user's own picture as the sign (a picture of
 * the project). **Realistic**: `playSeconds` how long the whole play lasts on the screen (usual 20); `parts` each
 * part's strength (0: off; usual 1; to 2); `fireColour`, `cloudColour`; `larger` so many times larger than life.
 * **Rings**: `ringsShown` (false: that ring left out), `ringColours`, `ringWidth` the line's (design pixels),
 * `ringTint` the tint's strength (0 to 3; usual 1), `ringSeconds` in how long they run out from the middle.
 */
export interface LookStyle {
  sign?: StrikeSign; size?: number; byYield?: false; colour?: string; stays?: number; yieldText?: false; trueSize?: true; ringNames?: false;
  /** (D13004) A kind that covers ground (a drought, a flood, a wildfire): false, its area is not outlined. */
  area?: false;
  arrive?: Exclude<SignArrive, 'grow'>; arriveSeconds?: number; shake?: number; waves?: number; waveReach?: number; waveColour?: string; flash?: number; glow?: number; disc?: false; faint?: number; image?: string;
  /** (`groundColour`, D13007: another kind's broken, burnt or dried ground, its ash or its water.) */
  playSeconds?: number; parts?: Partial<Record<RealPart, number>>; fireColour?: string; cloudColour?: string; groundColour?: string; larger?: number;
  ringsShown?: Partial<Record<RingKey, false>>; ringColours?: Partial<Record<RingKey, string>>; ringWidth?: number; ringTint?: number; ringSeconds?: number;
}
/** How a sign comes. */
export type SignArrive = 'grow' | 'once' | 'drop' | 'fade' | 'flash';
export const SIGN_ARRIVES: Array<{ id: SignArrive; name: string; about: string }> = [
  { id: 'grow', name: 'Grows', about: 'It grows to its size' }, { id: 'once', name: 'At once', about: 'It is there at once' }, { id: 'drop', name: 'Drops in', about: 'It falls into its place from above' },
  { id: 'fade', name: 'Fades in', about: 'It comes out of nothing' }, { id: 'flash', name: 'Flashes', about: 'It is there at once and blinks brightly three times' },
];
/** The usual values of how a look plays, and the range of each (least, most). */
export const ARRIVE_SECONDS = 0.32, ARRIVE_SECONDS_RANGE: [number, number] = [0.1, 5];
export const WAVES = 1, WAVES_MOST = 5, WAVE_REACH = 1.6, WAVE_REACH_RANGE: [number, number] = [0.5, 8];
export const GLOW_MOST = 2, FAINT_LEAST = 0.15;
export const PLAY_SECONDS = 20, PLAY_SECONDS_RANGE: [number, number] = [4, 90];
export const PART_MOST = 2, LARGER_MOST = 20;
export const RING_WIDTH = 1.5, RING_WIDTH_RANGE: [number, number] = [0.5, 5], RING_TINT_MOST = 3, RING_SECONDS = 0.5, RING_SECONDS_MOST = 10;
/** The parts of the Realistic look, in the order they play (a strike's here; D13007: each other kind's in `disaster-real.ts`). */
export type RealPart = KindPart;
export const REAL_PARTS: Array<{ id: RealPart; name: string }> = [
  { id: 'flash', name: 'Flash' }, { id: 'fireball', name: 'Fireball' }, { id: 'shock', name: 'Shock wave' }, { id: 'cloud', name: 'Cloud' }, { id: 'ground', name: 'Burnt ground' }, { id: 'fires', name: 'Fires' },
];
/** (D13007) The parts of a kind's Realistic look, and the colours of it that can be chosen (what each picker starts from). */
export const partsOf = (kind: DisasterId): Array<{ id: RealPart; name: string }> => (kind === 'nuclear' ? REAL_PARTS : kind === 'bombardment' ? [] : PARTS_OF[kind]);
export const coloursOf = (kind: DisasterId): Array<{ key: 'fireColour' | 'cloudColour' | 'groundColour'; name: string; usual: string }> => (kind === 'nuclear' ? [{ key: 'fireColour', name: 'Fireball', usual: FIRE_COLOUR }, { key: 'cloudColour', name: 'Cloud', usual: CLOUD_COLOUR }] : kind === 'bombardment' ? [] : COLOURS_OF[kind]);
/** The rings of the Rings look, from the outermost in, each with its usual colour (those of `nuclearRings`). */
export type RingKey = 'light' | 'burns' | 'houses' | 'heavy' | 'fireball';
export const RINGS: Array<{ id: RingKey; name: string; colour: string }> = [
  { id: 'light', name: 'Light damage', colour: '#7fb5e6' }, { id: 'burns', name: 'Burns', colour: '#f39c34' }, { id: 'houses', name: 'Houses fall', colour: '#c9c9c9' }, { id: 'heavy', name: 'Heavy damage', colour: '#e0453a' }, { id: 'fireball', name: 'Fireball', colour: '#f5d547' },
];
/** The usual colours of the Realistic look's fireball and cloud (what the colour pickers start from). */
export const FIRE_COLOUR = '#ff8219', CLOUD_COLOUR = '#ffffff';
export const SIGN_SIZE = 28;
export const SIGN_SIZES: [number, number] = [12, 72];
export const SIGN_COLOUR = '#ffd23c';
/** How long a look stays, to choose from: days (null: for good) and words. */
export const STAYS: Array<[number | null, string]> = [[null, 'for good'], [3652.5, 'ten years'], [365.25, 'a year'], [30.44, 'a month'], [7, 'a week'], [1, 'a day']];

/** A look's part of a stored look, checked: nothing for a disaster kept from before (no look named). */
/** (D13004: `kind`, whose usual sign and colour are not stored. D13007: a kind's own parts and colours; a look it does not have is its Symbol.) */
export function appearanceChecked(o: Record<string, unknown>, kind: DisasterId = 'nuclear'): { appearance?: Appearance; extras?: LookExtras; style?: LookStyle; wears?: string } {
  if (!isAppearance(o.appearance)) return {};
  const usual = KIND_LOOKS[kind] ?? KIND_LOOKS.nuclear;
  const e = (o.extras && typeof o.extras === 'object' ? o.extras : {}) as Record<string, unknown>, s = (o.style && typeof o.style === 'object' ? o.style : {}) as Record<string, unknown>;
  const extras: LookExtras = {};
  for (const x of extrasOf(kind, 'realistic')) if (e[x.id] === true) extras[x.id] = true;
  const style: LookStyle = {};
  if (isSign(s.sign) && s.sign !== usual.sign) style.sign = s.sign;
  if (s.area === false && usual.area) style.area = false;
  if (typeof s.size === 'number' && Number.isFinite(s.size) && Math.round(s.size) !== SIGN_SIZE) style.size = Math.max(SIGN_SIZES[0], Math.min(SIGN_SIZES[1], Math.round(s.size)));
  if (s.byYield === false) style.byYield = false;
  if (typeof s.colour === 'string' && /^#[0-9a-f]{6}$/i.test(s.colour) && s.colour.toLowerCase() !== usual.colour) style.colour = s.colour.toLowerCase();
  if (typeof s.stays === 'number' && s.stays > 0 && s.stays < 1e7) style.stays = s.stays;
  if (s.yieldText === false) style.yieldText = false;
  if (s.trueSize === true) style.trueSize = true;
  if (s.ringNames === false) style.ringNames = false;
  // (D13003) How it plays: each kept only where it is not its usual value.
  const num = (v: unknown, usual: number, least: number, most: number, step = 0.01): number | undefined => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
    const x = Math.round(Math.max(least, Math.min(most, v)) / step) * step, r = Number(x.toFixed(4));
    return r === usual ? undefined : r;
  };
  const colour = (v: unknown, usual?: string): string | undefined => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) && v.toLowerCase() !== usual ? v.toLowerCase() : undefined);
  const put = <K extends keyof LookStyle>(k: K, v: LookStyle[K] | undefined) => { if (v !== undefined) style[k] = v; };
  if (s.arrive !== 'grow' && SIGN_ARRIVES.some((a) => a.id === s.arrive)) style.arrive = s.arrive as LookStyle['arrive'];
  put('arriveSeconds', num(s.arriveSeconds, ARRIVE_SECONDS, ...ARRIVE_SECONDS_RANGE));
  put('shake', num(s.shake, 0, 0, 1));
  put('waves', num(s.waves, WAVES, 0, WAVES_MOST, 1));
  put('waveReach', num(s.waveReach, WAVE_REACH, ...WAVE_REACH_RANGE, 0.1));
  put('waveColour', colour(s.waveColour));
  put('flash', num(s.flash, 0, 0, 1));
  put('glow', num(s.glow, 1, 0, GLOW_MOST));
  if (s.disc === false) style.disc = false;
  put('faint', num(s.faint, 1, FAINT_LEAST, 1));
  if (typeof s.image === 'string' && s.image && s.image.length <= 200 && !/[\\/]|^data:/.test(s.image)) style.image = s.image;
  put('playSeconds', num(s.playSeconds, PLAY_SECONDS, ...PLAY_SECONDS_RANGE, 0.5));
  const record = <T,>(v: unknown, keys: readonly string[], one: (x: unknown, k: string) => T | undefined): Record<string, T> | undefined => {
    if (!v || typeof v !== 'object') return undefined;
    const out: Record<string, T> = {};
    for (const k of keys) { const x = one((v as Record<string, unknown>)[k], k); if (x !== undefined) out[k] = x; }
    return Object.keys(out).length ? out : undefined;
  };
  put('parts', record(s.parts, partsOf(kind).map((p) => p.id), (x) => num(x, 1, 0, PART_MOST)));
  put('fireColour', colour(s.fireColour, usualColour(kind, 'fireColour') ?? FIRE_COLOUR));
  put('cloudColour', colour(s.cloudColour, usualColour(kind, 'cloudColour') ?? CLOUD_COLOUR));
  if (kind !== 'nuclear') put('groundColour', colour(s.groundColour, usualColour(kind, 'groundColour') ?? undefined));
  put('larger', num(s.larger, 1, 1, LARGER_MOST, 0.1));
  put('ringsShown', record(s.ringsShown, RINGS.map((r) => r.id), (x) => (x === false ? false as const : undefined)));
  put('ringColours', record(s.ringColours, RINGS.map((r) => r.id), (x, k) => colour(x, RINGS.find((r) => r.id === k)!.colour)));
  put('ringWidth', num(s.ringWidth, RING_WIDTH, ...RING_WIDTH_RANGE, 0.1));
  put('ringTint', num(s.ringTint, 1, 0, RING_TINT_MOST));
  put('ringSeconds', num(s.ringSeconds, RING_SECONDS, 0, RING_SECONDS_MOST, 0.1));
  // (A look with a name: the mark of whose it is, kept by the Looks page's store; nothing here reads it.)
  const wears = typeof o.wears === 'string' && o.wears && o.wears.length <= 120 ? o.wears : undefined;
  return { appearance: appearancesOf(kind).some((a) => a.id === o.appearance) ? o.appearance : 'symbol', ...(Object.keys(extras).length ? { extras } : {}), ...(Object.keys(style).length ? { style } : {}), ...(wears ? { wears } : {}) };
}

/**
 * (D13006) The words under a sign: its size where that is shown, and where its name is shown, its name and day. One
 * with no name of its own is named by its size, which is then said once, with its day ("1 Mt · 14 March 2031").
 */
export function signWords(o: { size: string; sizeShown: boolean; nameShown: boolean; ownName: string | null; day: string | null }): string[] {
  const dated = (s: string) => (o.day ? `${s} · ${o.day}` : s);
  if (!o.nameShown) return o.sizeShown ? [o.size] : [];
  if (o.ownName === null) return [dated(o.size)];
  return [...(o.sizeShown ? [o.size] : []), dated(o.ownName)];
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

/** Seconds on the screen after which a strike's Realistic look shows only what stays (at the slowest pace, at its usual length). */
export const STRIKE_SECONDS = 26;
/** How long a look plays on the screen, seconds: the Realistic look's whole play at the slowest pace (longer or shorter as chosen), or a sign's coming. */
export function playLength(style?: LookStyle): number {
  return Math.max(STRIKE_SECONDS * ((style?.playSeconds ?? PLAY_SECONDS) / PLAY_SECONDS), arrivalSeconds(style));
}

/** A part's strength (0: off; usual 1), and how much larger a part stronger than usual is drawn. */
export const partOf = (style: LookStyle | undefined, part: RealPart) => style?.parts?.[part] ?? 1;
export const partSize = (strength: number) => (strength > 1 ? 1 + 0.3 * (strength - 1) : 1);

/**
 * The Realistic look of a strike `sec` seconds on the screen after it struck (at its own pace): each part's share
 * (0: not drawn) and size, sizes in radii of its fireball at its largest. The flash: half a second of white. The
 * fireball: white through yellow and orange to dark red, gone by 3 s. The shock wave: a thin ring running out once, as
 * far as windows break, gone by 4 s. The cloud from above: rising from 1.5 s, full at 6 s, drifting and thinning from
 * 10 s, gone by 20 s. The burnt ground comes in under them and stays; its fires light up after a second. Past the end
 * (and where no clock runs: `sec` infinite) only what stays is left. With a `style` (D13003): the whole play in
 * `playSeconds` instead of 20; each part as strong as chosen (off at 0: not there; stronger than usual: brighter and
 * a little larger).
 */
export interface StrikeMoment {
  flash: { alpha: number; radius: number } | null;
  fireball: { alpha: number; radius: number } | null;
  shock: { alpha: number; radius: number; width: number } | null;
  cloud: { alpha: number; radius: number; drift: number; stretch: number; shadow: number } | null;
  /** The burnt ground and its fires: how far they have come in (1 once there; times their strength where one is chosen). */
  ground: number; fires: number;
}
export function strikeMoment(sec: number, lot: Pick<StrikeLot, 'pace' | 'reach' | 'stretch'>, style?: LookStyle): StrikeMoment {
  const p = style?.parts, sFlash = p?.flash ?? 1, sFire = p?.fireball ?? 1, sShock = p?.shock ?? 1, sCloud = p?.cloud ?? 1, sGround = p?.ground ?? 1, sFires = p?.fires ?? 1;
  if (!(sec >= 0)) return { flash: null, fireball: null, shock: null, cloud: null, ground: 0, fires: 0 };
  const t = sec * lot.pace * (style?.playSeconds ? PLAY_SECONDS / style.playSeconds : 1);
  if (!Number.isFinite(t) || t >= 20) return { flash: null, fireball: null, shock: null, cloud: null, ground: sGround, fires: sFires };
  let cloud: StrikeMoment['cloud'] = null;
  if (t > 1.5 && sCloud > 0) {
    const grow = smooth((t - 1.5) / 4.5), fade = 1 - smooth((t - 10) / 10);
    if (fade > 0.01) cloud = { alpha: fade * clamp(grow * 1.6) * sCloud, radius: lerp(1.1, lot.reach, grow) * partSize(sCloud), drift: 0.25 * Math.max(0, t - 6), stretch: 1 + 0.45 * lot.stretch * clamp((t - 4) / 8), shadow: 0.4 * fade * grow * Math.min(1, sCloud) };
  }
  const shockF = (t - 0.3) / 3.7;
  return {
    flash: t < 0.5 && sFlash > 0 ? { alpha: (1 - t / 0.5) ** 1.3 * sFlash, radius: lerp(6, 15, t / 0.5) * partSize(sFlash) } : null,
    fireball: t < 3.2 && sFire > 0 ? { alpha: (1 - t / 3.2) ** 0.8 * sFire, radius: lerp(0.5, 1.25, Math.sqrt(t / 3.2)) * partSize(sFire) } : null,
    shock: t > 0.3 && t < 4 && sShock > 0 ? { alpha: 0.75 * (1 - shockF) ** 1.5 * sShock, radius: lerp(1.2, 14, Math.sqrt(shockF)), width: 0.22 * (1 - 0.5 * shockF) * partSize(sShock) } : null,
    cloud, ground: clamp((t - 0.4) / 2) * sGround, fires: clamp((t - 1.2) / 2) * sFires,
  };
}

/**
 * A sign arriving, `sec` seconds on the screen after its strike: it grows to its size in a third of a second, with a
 * ring running out from it and its glow brighter for a second. Where no clock runs (`sec` infinite): the sign as it stays.
 *
 * With a `style` (D13003) it comes as chosen, in `arriveSeconds`: growing (the usual), at once, dropping in from above
 * (`lift`: how far above its place it still is, in sign widths), fading in (`alpha`), or at once and blinking three
 * times; trembling as it comes (`shift`, sign widths; `phase`, 0 to 1, from its own lot, so no two tremble alike);
 * with so many waves running out so far (`waves`, radii in half sign widths; `ring` is the first), a white flash first
 * (`flash`: its share and width in sign widths), and fainter once it has come (`alpha`). What lands (a sign dropping
 * in) sends its waves, flash and trembling out when it lands.
 */
export interface SignMoment { scale: number; glow: number; ring: { radius: number; alpha: number } | null; alpha: number; lift: number; shift: [number, number] | null; waves: Array<{ radius: number; alpha: number }> | null; flash: { alpha: number; size: number } | null }
/** When a sign has come to its place, seconds (one dropping in: when it lands; else at once). */
const landsAt = (style?: LookStyle) => (style?.arrive === 'drop' ? style.arriveSeconds ?? ARRIVE_SECONDS : 0);
/** Seconds on the screen after which a sign shows only as it stays. */
export function arrivalSeconds(style?: LookStyle): number {
  if (!style) return 1.2;
  const T = style.arriveSeconds ?? ARRIVE_SECONDS, land = landsAt(style), waves = style.waves ?? WAVES;
  const own = style.arrive === 'flash' ? Math.max(0.6, 3 * T) : style.arrive === undefined ? T * (0.5 / ARRIVE_SECONDS) : T;
  const end = Math.max(land + 1.2, own, waves > 0 ? land + 0.9 + 0.3 * (waves - 1) : 0, style.shake ? land + 0.7 : 0, style.flash ? land + 0.4 : 0);
  return end + ((style.faint ?? 1) < 1 ? 0.8 : 0);
}
export function signArrival(sec: number, style?: LookStyle, phase = 0): SignMoment {
  const faint = style?.faint ?? 1;
  if (!(sec >= 0) || !Number.isFinite(sec)) return { scale: 1, glow: 1, ring: null, alpha: faint, lift: 0, shift: null, waves: null, flash: null };
  const end = arrivalSeconds(style);
  if (sec >= end) return { scale: 1, glow: 1, ring: null, alpha: faint, lift: 0, shift: null, waves: null, flash: null };
  const mode: SignArrive = style?.arrive ?? 'grow', T = style?.arriveSeconds ?? ARRIVE_SECONDS, land = landsAt(style), since = sec - land;
  let scale = 1, alpha = 1, lift = 0, glow = since >= 0 ? 1 + 1.6 * (1 - smooth(since / 1.2)) : 1;
  if (mode === 'grow') { const s = sec * (ARRIVE_SECONDS / T), k = smooth(s / 0.32); scale = 0.55 + 0.45 * k + 0.12 * Math.sin(Math.PI * clamp(s / 0.5)) * (1 - clamp(s / 0.5)); }
  else if (mode === 'drop') {
    // (It falls ever faster, and gives a little as it lands.)
    const f = clamp(sec / T);
    lift = 1.8 * (1 - f * f); alpha = smooth(f / 0.25);
    if (since >= 0) scale = 1 + 0.14 * Math.sin(Math.PI * clamp(since / 0.3)) * (1 - clamp(since / 0.3));
  } else if (mode === 'fade') alpha = smooth(sec / T);
  else if (mode === 'flash') {
    const D = Math.max(0.6, 3 * T), f = clamp(sec / D), blink = (0.5 + 0.5 * Math.cos(2 * Math.PI * 3 * f)) * (1 - f);
    glow = 1 + 2.2 * blink; scale = 1 + 0.08 * blink;
  }
  // Waves running out, one after another, from when it has come.
  const n = Math.round(style?.waves ?? WAVES), reach = 2 * (style?.waveReach ?? WAVE_REACH);
  let waves: SignMoment['waves'] = null;
  for (let i = 0; i < n; i++) {
    const f = (since - 0.3 * i) / 0.9;
    if (f >= 0 && f < 1) (waves ??= []).push({ radius: lerp(0.6, reach, Math.sqrt(f)), alpha: 0.8 * (1 - f) ** 1.6 });
  }
  let shift: SignMoment['shift'] = null;
  if (style?.shake && since >= 0 && since < 0.7) {
    const u = since / 0.7, amp = 0.16 * style.shake * (1 - u) * (1 - u), ph = 2 * Math.PI * phase;
    shift = [amp * Math.sin(2 * Math.PI * 9 * u + ph), amp * Math.cos(2 * Math.PI * 7 * u + 1.7 * ph)];
  }
  const flash = style?.flash && since >= 0 && since < 0.4 ? { alpha: style.flash * (1 - since / 0.4) ** 1.3, size: 4 + 5 * (since / 0.4) } : null;
  // (Fainter once it has come: over the last part of its coming.)
  if (faint < 1) alpha *= lerp(1, faint, smooth((sec - (end - 0.8)) / 0.8));
  return { scale, glow, ring: waves?.[0] ?? null, alpha, lift, shift, waves, flash };
}
