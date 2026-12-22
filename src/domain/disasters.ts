// Disasters (Stage 9, D104): one click places a whole disaster, from a template and a size: the
// conditions it leaves (on field layers of their kinds, D102 and D103), and for an impact the crater it
// leaves in the terrain for good (sculpting, D98), all in an event of its own (or the one being
// recorded), undone in one step. Temporary conditions and permanent changes stay apart: the conditions
// fade by themselves, the crater stays. The sizes are rough rules for a map, not physics.
import type { FieldSource, FieldType } from './fields.ts';
import { appearanceChecked, KIND_LOOKS, type Appearance, type ExtraId, type LookExtras, type LookStyle } from './disaster-looks.ts';
import { EXTRA_CONDITIONS, extrasPlan, realPlan } from './disaster-real.ts';

export type DisasterId = 'nuclear' | 'earthquake' | 'volcano' | 'flood' | 'wildfire' | 'meteor' | 'drought' | 'accident' | 'bombardment';

export interface DisasterTemplate {
  id: DisasterId; name: string; hint: string;
  /** Its size: what is asked, its unit, usual value and range; whether it has a plume carried by the wind. */
  size: { label: string; unit: string; value: number; min: number; max: number; step: number };
  wind: boolean;
  /**
   * On a flat map (D647): offered there, its name and its size there (in metres, the map's own heights for a flood);
   * absent: not offered on flat maps. `flatOnly`: offered on flat maps alone.
   */
  flat?: { name: string; hint: string; size: { label: string; unit: string; value: number; min: number; max: number; step: number } };
  flatOnly?: true;
}

export const DISASTERS: DisasterTemplate[] = [
  { id: 'nuclear', name: 'Nuclear strike', hint: 'Blast and burning around ground zero, and radioactive fallout carried downwind', size: { label: 'Yield', unit: 'kilotons', value: 1000, min: 1, max: 100000, step: 100 }, wind: true, flat: { name: 'Nuclear strike', hint: 'Blast and burning around ground zero, and radioactive fallout carried downwind', size: { label: 'Yield', unit: 'kilotons', value: 15, min: 0.01, max: 100000, step: 1 } } },
  { id: 'earthquake', name: 'Earthquake', hint: 'Destruction around the epicentre, lasting for years', size: { label: 'Magnitude', unit: '', value: 7, min: 4.5, max: 9.5, step: 0.1 }, wind: false, flat: { name: 'Earthquake', hint: 'Destruction around the epicentre, lasting for years', size: { label: 'Magnitude', unit: '', value: 6, min: 4.5, max: 9.5, step: 0.1 } } },
  { id: 'volcano', name: 'Volcanic eruption', hint: 'Lava running downhill, an ash plume carried downwind, and the ground ruined around the vent', size: { label: 'Explosivity (VEI)', unit: '', value: 4, min: 1, max: 8, step: 1 }, wind: true },
  { id: 'flood', name: 'Flood', hint: 'Water rising and filling the low ground around, then receding', size: { label: 'Water rises by', unit: 'm', value: 5, min: 0.5, max: 50, step: 0.5 }, wind: false, flat: { name: 'Flood', hint: 'Water rising to a height on the map\'s own ground from where you click (the sea, a river, a low place), filling what lies lower that it reaches, then receding', size: { label: 'Water rises to', unit: 'm high', value: 5, min: 0, max: 9000, step: 0.5 } } },
  { id: 'wildfire', name: 'Wildfire', hint: 'A fire spreading over the land, faster uphill and downwind, with its smoke', size: { label: 'Spreads up to', unit: 'km', value: 60, min: 2, max: 1000, step: 5 }, wind: true, flat: { name: 'Fire', hint: 'A fire spreading over the land, faster uphill and downwind, stopping at the sea and lakes, with its smoke and the burnt land it leaves', size: { label: 'Spreads up to', unit: 'm', value: 300, min: 20, max: 50000, step: 10 } } },
  { id: 'meteor', name: 'Meteor impact', hint: 'A crater left in the terrain for good, the land around it flattened and burnt, and dust carried downwind', size: { label: 'Meteor across', unit: 'm', value: 500, min: 10, max: 15000, step: 50 }, wind: true },
  { id: 'drought', name: 'Drought and desertification', hint: 'Land drying out over months and staying dry for years', size: { label: 'Reaches', unit: 'km', value: 500, min: 10, max: 5000, step: 50 }, wind: false },
  { id: 'accident', name: 'Nuclear accident', hint: 'Radioactive material released over days, carried by turning winds, left on the ground in tongues for decades', size: { label: 'Released', unit: 'PBq', value: 5200, min: 10, max: 20000, step: 100 }, wind: true },
  { id: 'bombardment', name: 'Bombardment', hint: 'Hits scattered over an area within hours: ruins where they fell, fires, and their smoke', size: { label: 'Area across', unit: 'm', value: 400, min: 20, max: 50000, step: 10 }, wind: true, flat: { name: 'Bombardment', hint: 'Hits scattered over an area within hours: ruins where they fell, fires, and their smoke', size: { label: 'Area across', unit: 'm', value: 400, min: 20, max: 50000, step: 10 } }, flatOnly: true },
];
export const isDisasterId = (v: unknown): v is DisasterId => DISASTERS.some((d) => d.id === v);
/** The disasters offered on a map (D647): on a flat map those with a flat size, else those of round maps. */
export const disastersOn = (flat: boolean): DisasterTemplate[] => DISASTERS.filter((d) => (flat ? !!d.flat : !d.flatOnly));
/** A disaster's name, hint and size as offered on a map (D647: on a flat map its own, in metres). */
export function asOffered(d: DisasterTemplate, flat: boolean): { name: string; hint: string; size: DisasterTemplate['size'] } {
  return flat && d.flat ? d.flat : d;
}

/**
 * How a disaster is drawn (D362): its wind (none, steady, or changing: a drift that bends), and where it lies (over
 * land and sea, on land only, at sea only). Given, it takes the shapes of D362 (each its own, from its seed); absent,
 * those before (what was placed before keeps its look; the examples and missile salvos keep theirs).
 */
export type DisasterWind = 'none' | 'steady' | 'changing';
/** (D13005: `nature`, each part where it belongs: what lies on the ground on the land, waves at sea, what is in the air over both.) */
export type DisasterGround = 'all' | 'land' | 'sea' | 'nature';
export interface DisasterLook {
  wind: DisasterWind; ground: DisasterGround;
  /**
   * (D13005) Placed, or given a look, since land and sea became each part's nature and spreading went place by place:
   * its conditions are planned so (`ways: 4` on each). Absent: one kept from before, planned and drawn as before.
   */
  ways?: 4;
  /** A nuclear strike in stages (D364): burst in the air or on the ground (absent: the strike of D362, three conditions). */
  burst?: 'air' | 'ground';
  /** A nuclear strike drawn as map rings with a legend (D364) instead of as it looks. */
  rings?: boolean;
  /** Danger zones drawn round it, with the warning sign (D365: a strike's or an accident's). */
  zones?: boolean;
  /** Its radiation shown in the air too, drifting with the winds (D365: a rare look, off unless chosen). */
  air?: boolean;
  /** An earthquake, an impact or an eruption in stages (D366): a fault, shaking, waves and aftershocks; shock waves. */
  stages?: boolean;
  /** A tsunami crossing the sea from it (D366: an earthquake's or an impact's), shown when chosen. */
  tsunami?: boolean;
  /** Placed on a flat map (D647): its size is the flat map's (in metres; a flood's the height its water rises to). */
  flat?: true;
  /**
   * Its ready-made look (D13001: `disaster-looks.ts`): a sign, as it looks from above, or rings; what is shown with it
   * only when chosen (smoke, fallout, a danger zone, its name); the look's few settings. Absent: one kept from before,
   * drawn as before.
   */
  appearance?: Appearance; extras?: LookExtras; style?: LookStyle;
  /** (D13003) The named look it wears: its id in the Looks page's store, which keeps such looks. Nothing here reads it; it is kept and handed on. */
  wears?: string;
}
/** A change to a strike's ready-made look (D13001): the look named, what is shown with it, its settings (undefined: back to the usual value). */
/** (D13003: a setting that is a small list by name, `parts`, `ringsShown`, `ringColours`, is changed name by name; `wears`: the named look it wears from now on, null: none.) */
/** (D13004: `appearance` null takes the look off again: drawn by its conditions, as one kept from before.) */
export interface LookChange { appearance?: Appearance | null; extras?: Partial<Record<ExtraId, boolean>>; style?: { [K in keyof LookStyle]?: (NonNullable<LookStyle[K]> extends object ? { [P in keyof NonNullable<LookStyle[K]>]?: NonNullable<LookStyle[K]>[P] | undefined } : LookStyle[K]) | undefined }; wears?: string | null }
export const isDisasterWind = (v: unknown): v is DisasterWind => v === 'none' || v === 'steady' || v === 'changing';
export const isDisasterGround = (v: unknown): v is DisasterGround => v === 'all' || v === 'land' || v === 'sea' || v === 'nature';
/** Where a kind lay unless chosen before D13005 (and still does on flat maps): droughts, earthquakes, wildfires and bombardments on land only. */
export const groundBefore = (id: DisasterId): 'all' | 'land' => (id === 'drought' || id === 'earthquake' || id === 'wildfire' || id === 'bombardment' ? 'land' : 'all');
/**
 * (D13005) Where a condition belongs by its nature: what lies on the ground on the land (ruin, fire and burnt land,
 * lava, drought, floodwater, shaking's tint, fallout and contamination, ash that has fallen); waves at sea; what is in
 * the air over both (null: flash, fireball, shock, cloud and its shadow, smoke, ash and dust in the air).
 */
export function natureOf(type: FieldType, name: string): 'land' | 'sea' | null {
  if (type === 'wave') return 'sea';
  if (type === 'damage' || type === 'fire' || type === 'drought' || type === 'flood' || type === 'radiation' || type === 'fallout' || type === 'shaking') return 'land';
  return type === 'smoke' && name === 'Ash on the ground' ? 'land' : null;
}
/**
 * A disaster's look unless chosen (the user's choice, 9 December 2026): no wind, but for fallout and volcanic ash (a
 * changing one); droughts, earthquakes and wildfires on land only.
 */
export function defaultLook(id: DisasterId): DisasterLook {
  // (D13005: each part where its nature puts it, spreading place by place. Flat maps take none of that: `lookChecked`.)
  return { ...lookBefore(id), ground: 'nature', ways: 4 };
}
/** The look a disaster got unless chosen before D13005: what was placed then has it, and is planned and drawn as then. */
export function lookBefore(id: DisasterId): DisasterLook {
  return {
    wind: id === 'nuclear' || id === 'volcano' || id === 'accident' ? 'changing' : 'none', ground: groundBefore(id),
    ...(id === 'nuclear' ? { burst: 'air' as const, rings: false, zones: false, air: false } : {}), ...(id === 'accident' ? { zones: true, air: false } : {}),
    ...(id === 'earthquake' || id === 'meteor' ? { stages: true, tsunami: false } : {}), ...(id === 'volcano' || id === 'wildfire' || id === 'flood' ? { stages: true } : {}),
  };
}
/** A look checked (null: not one): its wind and ground known; a strike's burst and rings kept when valid. */
export function lookChecked(v: unknown, kind: DisasterId = 'nuclear'): DisasterLook | null {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  if (!o || !isDisasterWind(o.wind) || !isDisasterGround(o.ground)) return null;
  // (D13005) The new ways on round maps only; a flat map's disaster lies where its kind did before.
  const flat = o.flat === true, ways = !flat && (o.ways === 4 || o.ground === 'nature');
  return {
    wind: o.wind, ground: flat && o.ground === 'nature' ? groundBefore(kind) : o.ground, ...(ways ? { ways: 4 as const } : {}), ...(o.burst === 'air' || o.burst === 'ground' ? { burst: o.burst, rings: o.rings === true } : {}),
    ...(typeof o.zones === 'boolean' ? { zones: o.zones } : {}), ...(typeof o.air === 'boolean' ? { air: o.air } : {}),
    ...(o.stages === true ? { stages: true } : {}), ...(typeof o.tsunami === 'boolean' ? { tsunami: o.tsunami } : {}),
    ...(o.flat === true ? { flat: true as const } : {}),
    // (D13001: a look named, on round maps; flat maps keep theirs.)
    ...(o.flat === true ? {} : appearanceChecked(o, kind)),
  };
}
/**
 * The look a strike placed with the Disasters tool gets (D13001): the staged strike of D364 with a ready-made look
 * named, a Symbol unless another is chosen; nothing shown with it unless chosen.
 */
export function strikeLook(base: DisasterLook, appearance: Appearance = 'symbol', extras?: LookExtras, style?: LookStyle, wears?: string, kind: DisasterId = 'nuclear'): DisasterLook {
  // (What the look before named is left behind: a setting back at its usual value is not stored.)
  const { appearance: _a, extras: _e, style: _s, wears: _w, ...had } = base;
  // (D13005) One kept from before takes the new ways with its look: each part where its nature puts it (a drought that
  // lay on the sea no longer does), spreading place by place.
  const rest: DisasterLook = had.ways === 4 || had.flat ? had : { ...had, ground: 'nature', ways: 4 };
  // (D13004) Another kind: its Symbol; its danger zones of before (an accident's) are the look's to show, when chosen.
  if (kind !== 'nuclear') return { ...rest, ...(rest.zones !== undefined ? { zones: false } : {}), ...appearanceChecked({ appearance, extras, style, wears }, kind) };
  return { ...rest, burst: base.burst ?? 'air', rings: false, zones: false, ...appearanceChecked({ appearance, extras, style, wears }) };
}
/** A look's settings after a change to them: each named setting replaced (undefined: back to its usual value); a small list by name changed name by name. */
export function styleAfter(style: LookStyle | undefined, change: LookChange['style']): LookStyle {
  const out: Record<string, unknown> = { ...style };
  for (const [k, v] of Object.entries(change ?? {})) out[k] = v && typeof v === 'object' ? { ...(out[k] as object | undefined), ...v } : v;
  return out as LookStyle;
}

/**
 * The look a strike has after a change to it (D13001): the look named (or kept; for one kept from before, Rings if it
 * was drawn as map rings, else a Symbol), what is shown with it switched on or off, its settings changed. One kept from
 * before keeps its wind, its burst and its danger zone.
 */
export function strikeLookAfter(th: { kind: DisasterId; look: DisasterLook | null }, change: LookChange): DisasterLook {
  const base = th.look ?? oldLook(th.kind), named = !!th.look?.appearance;
  const extras: Record<string, boolean | undefined> = { ...(named ? th.look!.extras : base.zones ? { zone: true } : {}), ...change.extras };
  const style = styleAfter(named ? th.look!.style : undefined, change.style);
  // (D13004) The look taken off: drawn by its conditions again, as one kept; a danger zone shown stays shown.
  if (change.appearance === null) {
    const { appearance: _a, extras: _e, style: _s, wears: _w, ...rest } = base;
    return { ...rest, ...(rest.zones !== undefined && extras.zone ? { zones: true } : {}) };
  }
  return strikeLook(base, change.appearance ?? th.look?.appearance ?? (base.rings ? 'rings' : 'symbol'), extras as LookExtras, style, change.wears === undefined ? th.look?.wears : change.wears ?? undefined, th.kind);
}

/**
 * The danger zones round a strike or an accident (D365), km, and for how many years they stay on the map: rough rules.
 * An accident's as Chernobyl's (a closed zone of 10 km, a no-go zone of 30) for its release, scaled by its cube root;
 * a strike's from its rings: in the air, houses falling and windows broken, for a year; on the ground, windows broken
 * and two and a half times as far, for ten years (its fallout).
 */
export function dangerZones(kind: DisasterId, size: number, look: DisasterLook | null): { closed: number; nogo: number; years: number } | null {
  if (kind === 'accident') { const c = Math.cbrt(size / 5200); return { closed: 10 * c, nogo: 30 * c, years: 50 }; }
  if (kind !== 'nuclear') return null;
  const ground = look?.burst === 'ground', rings = nuclearRings(size, ground ? 'ground' : 'air'), km = (k: string) => rings.find((r) => r.key === k)!.km;
  return ground ? { closed: km('light'), nogo: 2.5 * km('light'), years: 10 } : { closed: km('houses'), nogo: km('light'), years: 1 };
}

/**
 * Famous disasters to start from (D367): each its kind, size and look as roughly published, the way its wind or fault
 * ran, and where and when it happened (UTC; rough), so that it can be placed there and then on the Earth.
 */
export interface DisasterPreset {
  id: string; name: string; kind: DisasterId; size: number; windDeg: number; look: Partial<DisasterLook>;
  at: [number, number]; when: { year: number; month: number; day: number; hour?: number; minute?: number };
}
export const DISASTER_PRESETS: DisasterPreset[] = [
  { id: 'hiroshima', name: 'Hiroshima, 1945', kind: 'nuclear', size: 15, windDeg: 60, look: { burst: 'air' }, at: [132.4553, 34.3955], when: { year: 1945, month: 8, day: 5, hour: 23, minute: 15 } },
  { id: 'nagasaki', name: 'Nagasaki, 1945', kind: 'nuclear', size: 21, windDeg: 60, look: { burst: 'air' }, at: [129.8636, 32.7736], when: { year: 1945, month: 8, day: 9, hour: 2, minute: 2 } },
  { id: 'tsar', name: 'Tsar Bomba, 1961', kind: 'nuclear', size: 50000, windDeg: 90, look: { burst: 'air' }, at: [54.8, 73.8], when: { year: 1961, month: 10, day: 30, hour: 8, minute: 33 } },
  { id: 'castle-bravo', name: 'Castle Bravo, 1954 (on the ground)', kind: 'nuclear', size: 15000, windDeg: 80, look: { burst: 'ground' }, at: [165.27, 11.69], when: { year: 1954, month: 2, day: 28, hour: 18, minute: 45 } },
  { id: 'chernobyl', name: 'Chernobyl, 1986', kind: 'accident', size: 5200, windDeg: 300, look: {}, at: [30.0996, 51.3892], when: { year: 1986, month: 4, day: 25, hour: 21, minute: 23 } },
  { id: 'fukushima', name: 'Fukushima, 2011', kind: 'accident', size: 520, windDeg: 315, look: {}, at: [141.0328, 37.4211], when: { year: 2011, month: 3, day: 12, hour: 6, minute: 36 } },
  { id: 'tohoku', name: 'Tōhoku earthquake and tsunami, 2011', kind: 'earthquake', size: 9.1, windDeg: 15, look: { tsunami: true }, at: [142.373, 38.297], when: { year: 2011, month: 3, day: 11, hour: 5, minute: 46 } },
  { id: 'sumatra', name: 'Indian Ocean earthquake and tsunami, 2004', kind: 'earthquake', size: 9.1, windDeg: 160, look: { tsunami: true }, at: [95.98, 3.32], when: { year: 2004, month: 12, day: 26, hour: 0, minute: 58 } },
  { id: 'turkey', name: 'Kahramanmaraş earthquake, 2023', kind: 'earthquake', size: 7.8, windDeg: 60, look: {}, at: [37.04, 37.17], when: { year: 2023, month: 2, day: 6, hour: 1, minute: 17 } },
  { id: 'sanfrancisco', name: 'San Francisco earthquake, 1906', kind: 'earthquake', size: 7.9, windDeg: 145, look: {}, at: [-122.51, 37.75], when: { year: 1906, month: 4, day: 18, hour: 13, minute: 12 } },
  { id: 'krakatoa', name: 'Krakatoa, 1883', kind: 'volcano', size: 6, windDeg: 270, look: {}, at: [105.423, -6.102], when: { year: 1883, month: 8, day: 27, hour: 3, minute: 2 } },
  { id: 'tambora', name: 'Tambora, 1815', kind: 'volcano', size: 7, windDeg: 270, look: {}, at: [118.0, -8.25], when: { year: 1815, month: 4, day: 10 } },
  { id: 'sthelens', name: 'Mount St. Helens, 1980', kind: 'volcano', size: 5, windDeg: 70, look: {}, at: [-122.18, 46.2], when: { year: 1980, month: 5, day: 18, hour: 15, minute: 32 } },
  { id: 'tunguska', name: 'Tunguska, 1908', kind: 'meteor', size: 60, windDeg: 90, look: {}, at: [101.9, 60.9], when: { year: 1908, month: 6, day: 30, hour: 0, minute: 14 } },
  { id: 'chicxulub', name: 'Chicxulub (the dinosaurs\' end)', kind: 'meteor', size: 10000, windDeg: 90, look: { tsunami: true }, at: [-89.5, 21.4], when: { year: -65999999, month: 6, day: 1 } },
  { id: 'dustbowl', name: 'The Dust Bowl, 1934', kind: 'drought', size: 700, windDeg: 90, look: {}, at: [-101.5, 37], when: { year: 1934, month: 4, day: 1 } },
  { id: 'blacksummer', name: 'Black Summer fires, 2019', kind: 'wildfire', size: 300, windDeg: 120, look: { wind: 'steady' }, at: [149.6, -35.6], when: { year: 2019, month: 12, day: 1 } },
  { id: 'yangtze', name: 'China floods, 1931', kind: 'flood', size: 16, windDeg: 90, look: {}, at: [114.3, 30.6], when: { year: 1931, month: 7, day: 15 } },
];

/** Hours, in days. */
const HOUR = 1 / 24;
/** The air's wave round the world (D366): as far as the far side of the planet, at about 1,100 km an hour (Krakatoa's, Hunga Tonga's). */
const worldWave = (): DisasterPlan['sources'][number] => ({ type: 'shock', name: 'Wave round the world', source: { shape: 'ring', radiusKm: 20000, intensity: 0.8, rise: 0, grow: 18.2 * HOUR, hold: 18.2 * HOUR, decay: 0.5 * HOUR, noise: 0, even: true, widen: 0.08 } });
/** A tsunami (D366): crests crossing the sea at about 720 km an hour, as far as `km`; at sea only, shown when chosen. */
const tsunamiOf = (km: number): DisasterPlan['sources'][number] => ({ type: 'wave', name: 'Tsunami', source: { shape: 'ring', radiusKm: km, intensity: 1, rise: 0, grow: (km / 720) * HOUR, hold: (km / 720) * HOUR, decay: 0.05 * (km / 720) * HOUR, noise: 0, even: true, widen: 0.15, crests: 3, ground: 'sea', hidden: true } });

/**
 * An earthquake, an impact or an eruption in stages (D366). An earthquake: its fault, a line as long as its magnitude
 * makes it (Wells and Coppersmith's rule, rough), running the way chosen; the ruins and the shaking round it, the
 * shaking spreading out at about 3.5 km a second and gone within the day; its waves running out; a tsunami when chosen
 * (aftershocks are drawn along the fault by the map). An impact: as before, with its shock wave, a tsunami when chosen,
 * and from a kilometre across, the air's wave round the world. An eruption: as before, and from explosivity 6, the wave
 * round the world. The conditions of before keep their names and come first.
 */
function planStages(id: 'earthquake' | 'meteor' | 'volcano' | 'wildfire' | 'flood', x: number, windDeg: number): DisasterPlan {
  const before = planOf(id, x, windDeg);
  if (id === 'earthquake') {
    const r = 10 ** (0.5 * x - 1.8), fault = faultLength(x), sec = 1 / 86400;
    const line = { shape: 'line' as const, lineKm: fault, windDeg };
    return {
      ...before, sources: [
        { ...before.sources[0], source: { ...before.sources[0].source, ...line, radiusKm: 0.6 * r, grow: (0.6 * r / 3.5) * sec } },
        { type: 'shaking', name: 'Shaking', source: { ...line, radiusKm: 1.6 * r, intensity: Math.max(0.3, Math.min(1, (x - 4) / 4)), rise: 0, grow: (1.6 * r / 3.5) * sec, hold: 0.25, decay: 0.15, noise: 0.5 } },
        { type: 'shock', name: 'Seismic waves', source: { shape: 'ring', radiusKm: 3 * r + fault, intensity: 0.7, rise: 0, grow: ((3 * r + fault) / 3.5) * sec, hold: ((3 * r + fault) / 3.5) * sec, decay: 20 * sec, noise: 0, widen: 0.5 } },
        tsunamiOf(Math.min(15000, 1200 * 10 ** (0.75 * (x - 7)))),
      ],
    };
  }
  if (id === 'meteor') {
    const rc = (10 * x) / 1000, blast = 15 * rc, shock = 3 * blast, sec = 1 / 86400;
    return {
      ...before, sources: [
        { ...before.sources[0], source: { ...before.sources[0].source, grow: (blast / 0.36) * sec } },
        before.sources[1], before.sources[2],
        { type: 'shock', name: 'Shock wave', source: { shape: 'ring', radiusKm: shock, intensity: 1, rise: 0, grow: (shock / 0.36) * sec, hold: (shock / 0.36) * sec, decay: (0.3 * shock / 0.36) * sec, noise: 0 } },
        tsunamiOf(Math.min(15000, 5000 * Math.sqrt(x / 1000))),
        ...(x >= 1000 ? [worldWave()] : []),
      ],
    };
  }
  if (id === 'wildfire') {
    // (D367) The land it burnt, left black where the fire passed, greening back over two or three years.
    const fire = before.sources[0].source;
    return { ...before, sources: [...before.sources, { type: 'damage', name: 'Burnt land', source: { ...fire, intensity: 55, rise: 0.6, hold: 240, decay: 365, noise: 0.4 } }] };
  }
  if (id === 'flood') {
    // (D367) Its water's surface sloping down from where it rose: it stops along the lie of the land, not on a circle.
    return { ...before, sources: [{ ...before.sources[0], source: { ...before.sources[0].source, slope: true } }] };
  }
  // An eruption (D367): its column's cloud from above, drifting with the wind, and its shadow; ash lying on the ground
  // downwind for months, patchy; from explosivity 6, the air's wave round the world.
  const cloud = 3 + 3 * x, sec = 1 / 86400;
  return {
    ...before, sources: [
      ...before.sources,
      { type: 'smoke', name: 'Ash on the ground', source: { shape: 'plume', radiusKm: 4 * x, intensity: 3 * 2 ** (x - 2), rise: 0.5, hold: 2 + x, decay: 120, windDeg, windKmPerDay: 400, most: 60 * 2 ** (x - 2), patchy: 0.8, widen: 0.2 } },
      { type: 'shadow', name: 'Cloud shadow', source: { shape: 'circle', radiusKm: cloud, intensity: 1, rise: 600 * sec, grow: 1800 * sec, hold: 0.25 + x / 8, decay: 0.15, noise: 0.4, shift: [0.5 * cloud, -0.5 * cloud], windDeg, drift: 300 } },
      { type: 'cloud', name: 'Eruption cloud', source: { shape: 'circle', radiusKm: cloud, intensity: 0.85, rise: 600 * sec, grow: 1800 * sec, hold: 0.25 + x / 8, decay: 0.15, noise: 0.4, windDeg, drift: 300 } },
      ...(x >= 6 ? [worldWave()] : []),
    ],
  };
}

/** How long a fault breaks in an earthquake of a magnitude (D366), km: Wells and Coppersmith's rule (rough). */
export const faultLength = (magnitude: number) => 10 ** (-2.44 + 0.59 * magnitude);

/**
 * An earthquake's aftershocks (D366), drawn by the map along its fault: as many as its magnitude makes (rough), most of
 * them in the first days (Omori's law, roughly), each where and when its seed puts it (days after, km along the fault
 * from its middle and across it) and how large (a magnitude).
 */
export function aftershocks(magnitude: number, seed: number): Array<{ days: number; along: number; across: number; magnitude: number }> {
  const n = Math.max(4, Math.min(200, Math.round(8 * 10 ** (0.5 * (magnitude - 6))))), half = faultLength(magnitude) / 2, r = 10 ** (0.5 * magnitude - 1.8);
  let st = (seed * 2654435761) >>> 0;
  const rnd = () => { st = (Math.imul(st ^ (st >>> 15), 2246822519) + 0x9e3779b9) >>> 0; st ^= st >>> 13; return (st >>> 0) / 4294967296; };
  return Array.from({ length: n }, () => {
    const days = 90 * rnd() ** 3, along = (2 * rnd() - 1) * 1.1 * half, across = (rnd() + rnd() + rnd() - 1.5) * 0.12 * r;
    return { days, along, across, magnitude: magnitude - 1.2 - 2.2 * rnd() ** 0.6 };
  });
}

/** Seconds, in days. */
const SEC = 1 / 86400;
/**
 * The distances of a nuclear strike's effects (D364), km, for a yield in kilotons, burst in the air or on the ground:
 * rough rules from commonly published figures (an air burst at the height that spreads the blast farthest; a ground
 * burst's blast reaches about three quarters as far). The fireball's largest radius; heavy damage (about 20 psi:
 * concrete buildings destroyed); most houses fall (5 psi); third-degree burns; light damage (1 psi: windows break).
 */
export function nuclearRings(kt: number, burst: 'air' | 'ground'): Array<{ key: 'fireball' | 'heavy' | 'houses' | 'burns' | 'light'; name: string; km: number; color: string }> {
  const c = Math.cbrt(kt), g = burst === 'ground';
  return [
    { key: 'light', name: 'Light damage: windows broken', km: 1.56 * c * (g ? 0.65 : 1), color: '#7fb5e6' },
    { key: 'burns', name: 'Third-degree burns', km: 0.66 * kt ** 0.41 * (g ? 0.75 : 1), color: '#f39c34' },
    { key: 'houses', name: 'Most houses fall', km: 0.59 * c * (g ? 0.7 : 1), color: '#c9c9c9' },
    { key: 'heavy', name: 'Heavy damage: concrete falls', km: 0.29 * c * (g ? 0.85 : 1), color: '#e0453a' },
    { key: 'fireball', name: 'Fireball', km: 0.07 * kt ** 0.4, color: '#f5d547' },
  ];
}

/**
 * A nuclear strike in stages (D364): the flash, the fireball, the shock wave spreading out, the mushroom cloud (and its
 * shadow) drifting with the wind, then fires, their smoke, the ruins and the fallout: a ground burst's fallout heavy, an
 * air burst's light. The first three conditions are those of the strike before (the same order and names), so that a
 * strike placed then takes the others when given a burst.
 */
function planNuclear(x: number, windDeg: number, look: DisasterLook): DisasterPlan {
  const before = planOf('nuclear', x, windDeg), ground = look.burst === 'ground', c = Math.cbrt(x);
  const rings = nuclearRings(x, ground ? 'ground' : 'air'), km = (k: string) => rings.find((r) => r.key === k)!.km;
  const pulse = 0.0417 * x ** 0.44 * SEC, rb = 0.9 * c, cloud = 1.0 * c, still = look.wind === 'none';
  const shockT = km('light') / 0.36 * SEC;
  const sources: DisasterPlan['sources'] = [
    // (The ruins spread with the shock wave.)
    { ...before.sources[0], source: { ...before.sources[0].source, grow: (km('houses') / km('light')) * shockT } },
    before.sources[1],
    // (Patchy on the ground, D365: placed before D365 it was even, and stays so until changed.)
    { ...before.sources[2], source: { ...before.sources[2].source, intensity: (before.sources[2].source.intensity ?? 0) * (ground ? 1 : 0.2), patchy: 0.7 } },
    { type: 'smoke', name: 'Smoke', source: { shape: 'plume', radiusKm: 0.8 * rb, intensity: 6, rise: 0.08, hold: 1.5, decay: 1, windDeg, windKmPerDay: 250 } },
    { type: 'shadow', name: 'Cloud shadow', source: { shape: 'circle', radiusKm: cloud, intensity: 1, rise: 60 * SEC, grow: 600 * SEC, hold: 0.028, decay: 0.02, noise: 0.4, shift: [0.55 * cloud, -0.55 * cloud], windDeg, ...(still ? {} : { drift: 600 }) } },
    { type: 'cloud', name: 'Mushroom cloud', source: { shape: 'circle', radiusKm: cloud, intensity: 1, rise: 60 * SEC, grow: 600 * SEC, hold: 0.028, decay: 0.02, noise: 0.4, windDeg, ...(still ? {} : { drift: 600 }) } },
    { type: 'shock', name: 'Shock wave', source: { shape: 'ring', radiusKm: km('light'), intensity: 1, rise: 0, grow: shockT, hold: shockT, decay: 0.3 * shockT, noise: 0 } },
    { type: 'fireball', name: 'Fireball', source: { shape: 'circle', radiusKm: km('fireball'), intensity: 1, rise: pulse, grow: pulse, hold: 3 * pulse, decay: 3 * pulse, noise: 0.25 } },
    { type: 'flash', name: 'Flash', source: { shape: 'circle', radiusKm: 3 * km('burns'), intensity: 1, rise: 0, hold: 0.3 * pulse, decay: 0.6 * pulse, noise: 0 } },
    // (D365: its radiation in the air, shown only when chosen.)
    { type: 'airborne', name: 'Radiation in the air', source: { shape: 'plume', radiusKm: 2 * rb, intensity: 40 * Math.sqrt(x / 1000) * (ground ? 1 : 0.3), rise: 0.05, hold: 0.5, decay: 2, windDeg, windKmPerDay: 700, bend: 1, patchy: 0.5, hidden: true } },
  ];
  // (Drawn as map rings: the rings say what the blast, the heat and the fireball do; the fallout and smoke stay.)
  if (look.rings && !look.appearance) for (const [i, p] of sources.entries()) if (i !== 2 && i !== 3) sources[i] = { ...p, source: { ...p.source, hidden: true } };
  if (look.appearance) {
    // (D13001) A ready-made look: the map draws the sign, the seconds from above, the burnt ground and the rings itself
    // (`render-engine/disaster-draw.ts`), so the conditions of before are kept but not shown (they can be switched on
    // one by one, as ever); its radiation in the air as chosen. What is shown with it only when chosen: fallout lying on
    // the land downwind, a faint streak (a ground burst's longer and stronger), and thin smoke drifting for a day or
    // two. Both keep the wind's direction and kind; the fallout keeps to the land.
    for (const [i, p] of sources.entries()) if (p.type !== 'airborne') sources[i] = { ...p, source: { ...p.source, hidden: true } };
    const shown = (on: boolean | undefined) => (on ? {} : { hidden: true as const });
    sources.push(
      { type: 'fallout', name: 'Fallout on the ground', source: { shape: 'plume', radiusKm: 0.55 * rb, intensity: ground ? 1 : 0.62, rise: 0.08, hold: 3, decay: 30, windDeg, windKmPerDay: 90, most: (ground ? 16 : 9) * rb, patchy: 0.75, widen: 0.2, ground: 'land', ...shown(look.extras?.fallout) } },
      { type: 'haze', name: 'Thin smoke', source: { shape: 'plume', radiusKm: 0.6 * rb, intensity: 0.9, rise: 0.06, hold: 1, decay: 0.8, windDeg, windKmPerDay: 160, patchy: 0.5, widen: 0.22, ...shown(look.extras?.smoke) } },
    );
  }
  return { name: before.name, sources, crater: ground ? { radiusKm: 0.03 * c, depthM: 6 * c } : null };
}
/** What a disaster drawn the way before D362 amounts to: over land and sea, its plume carried by a steady wind. */
export function oldLook(id: DisasterId): DisasterLook {
  return { wind: DISASTERS.find((d) => d.id === id)!.wind ? 'steady' : 'none', ground: 'all' };
}
/** How far a changing wind bends a plume's path (D362: 0 to 1). */
export const CHANGING_BEND = 0.7;
/** How uneven a plume of the shapes of D362 is. */
const PLUME_NOISE = 0.6;

/**
 * A plan's conditions in the shapes of D362: each of its own shape; those on the ground (destruction, fire, drought)
 * where the look says (plumes in the air go over both); plumes carried by the wind chosen, or with none, spreading
 * round their place as a cloud three times as wide.
 */
function withLook(plan: DisasterPlan, look: DisasterLook): DisasterPlan {
  const ways = look.ways === 4 && !look.flat;
  const sources = plan.sources.map((p) => {
    const src: Partial<FieldSource> = { ...p.source, form: 2 };
    if (ways) {
      // (D13005) Each part where its nature puts it; or, chosen by hand, what lies on the ground where that says.
      const nature = natureOf(p.type, p.name), g = look.ground === 'nature' ? nature : look.ground === 'all' ? null : nature === 'land' ? look.ground : null;
      src.ways = 4;
      if (g) src.ground = g; else if (look.ground !== 'nature' && nature === 'land') delete src.ground;
    } else if (look.ground !== 'all' && look.ground !== 'nature' && (p.type === 'damage' || p.type === 'fire' || p.type === 'drought' || p.type === 'shaking')) src.ground = look.ground;
    // (Without wind a cloud stays over its place, D367.)
    if (look.wind === 'none' && src.drift) delete src.drift;
    // (A tsunami, D366: shown only when chosen.)
    if (p.type === 'wave') { if (look.tsunami) delete src.hidden; else src.hidden = true; }
    // (Radiation in the air, D365: shown only when chosen.)
    if (p.type === 'airborne') { if (look.air) delete src.hidden; else src.hidden = true; }
    if (src.shape === 'plume') {
      if (look.wind === 'none') { Object.assign(src, { shape: 'circle', radiusKm: 3 * (src.radiusKm ?? 1), grow: (src.rise ?? 0) + (src.hold ?? 0), noise: PLUME_NOISE, windKmPerDay: 0 }); delete src.bend; delete src.most; }
      else if (look.wind === 'changing') Object.assign(src, { noise: PLUME_NOISE, bend: Math.max(src.bend ?? 0, CHANGING_BEND) });
      else { src.noise = PLUME_NOISE; delete src.bend; }
    } else if (src.shape === 'spread' && src.windKmPerDay && look.wind === 'none') src.windKmPerDay = 0;
    return { ...p, source: src };
  });
  return { ...plan, sources };
}

/** What a disaster leaves: its conditions (each on a layer of its kind) and, for an impact, a crater. */
export interface DisasterPlan {
  name: string;
  sources: Array<{ type: FieldType; name: string; source: Partial<FieldSource> }>;
  crater: { radiusKm: number; depthM: number } | null;
}

const fmt = (v: number) => (v >= 1000 && v % 1000 === 0 ? `${v / 1000} Mt` : `${v} kt`);

/**
 * The conditions (and crater) of a disaster of a size, the wind carrying its plumes towards `windDeg`; drawn as `look`
 * says (D362), or without it as before.
 */
export function planDisaster(id: DisasterId, size: number, windDeg = 90, look?: DisasterLook): DisasterPlan {
  if (look?.flat) return planFlat(id, size, windDeg, look);
  // (D13004) Another kind with a look named: its Symbol, or (D13007) as it looks from above: that is made of conditions
  // some kinds have only in their stages (a fire's burnt land, an eruption's ash on the ground), whether told so or not
  // (a brushed set, one placed before D366).
  if (id !== 'nuclear' && look?.appearance) return look.appearance === 'realistic' ? realPlan(id, planned(id, size, windDeg, id === 'volcano' || id === 'wildfire' || id === 'flood' ? { ...look, stages: true } : look), look) : asSymbol(id, planned(id, size, windDeg, look), look);
  return planned(id, size, windDeg, look);
}

/**
 * (D13004) A plan as the Symbol look shows it: the map draws its sign and words itself
 * (`render-engine/disaster-draw.ts`), so its conditions are kept but not shown (each can be switched on, as ever).
 * A kind that covers ground keeps the one condition that says where it lies (a drought's dry land, a flood's water,
 * a wildfire's burnt land), drawn as a quiet outline in the sign's colour and kept to the land, unless its settings
 * say no. A wave at sea and radiation in the air stay as chosen.
 */
function asSymbol(id: DisasterId, plan: DisasterPlan, look: DisasterLook): DisasterPlan {
  const k = KIND_LOOKS[id], colour = look.style?.colour ?? k.colour, area = k.area && look.style?.area !== false ? areaPart(plan) : -1;
  return {
    ...plan, sources: plan.sources.map((p, i) => {
      if (i === area) { const { hidden: _h, ...src } = p.source; return { ...p, source: { ...src, outline: colour, ground: 'land' as const } }; }
      // (D13006) A wildfire: where it burns now, as a soft bright band inside its outline.
      if (area >= 0 && id === 'wildfire' && p.type === 'fire') { const { hidden: _h, ...src } = p.source; return { ...p, source: { ...src, ...FRONT(src.grow ?? 1), outline: colour, dress: 'front' as const, ground: 'land' as const } }; }
      // (D13007: what is shown with it only when chosen, thin smoke or fallout, likewise.)
      return p.type === 'wave' || p.type === 'airborne' || EXTRA_CONDITIONS.includes(p.name) ? p : { ...p, source: { ...p.source, hidden: true as const } };
    }),
  };
}
/** A front's life at one place (D13006), by how many days its fire spreads: a thin line at any size of fire. */
const FRONT = (grow: number) => ({ rise: 0.006 * grow, hold: 0.012 * grow, decay: 0.022 * grow });
/** Which condition of a plan says where the disaster lies on the ground: what stays longest of burnt land, dry land or water. */
export function areaPart(plan: DisasterPlan): number {
  const named = plan.sources.findIndex((p) => p.name === 'Burnt land');
  return named >= 0 ? named : plan.sources.findIndex((p) => p.type === 'drought' || p.type === 'flood' || p.type === 'fire');
}

/**
 * (D13005) A plan's numbers for the new ways, kind by kind (what was placed before keeps the plan before): a drought
 * is one area that spreads from its middle over two years, softly, its edge ragged, and leaves from its edge (D13007; in
 * patches all over its area before: those placed so keep them); a wildfire is a thin bright front with embers behind it,
 * not a broad burning band.
 */
function inWays(id: DisasterId, plan: DisasterPlan, look?: DisasterLook): DisasterPlan {
  if (look?.ways !== 4 || look.flat) return plan;
  return {
    ...plan, sources: plan.sources.map((p) => {
      if (id === 'drought' && p.type === 'drought') return { ...p, source: { ...p.source, patches: 0.06, rise: 200, grow: 600, noise: 0.34 } };
      // (A fire's front: a place burns a day or so, its embers longer; the burnt land shows as the fire there dies.)
      if (id === 'wildfire' && p.type === 'fire') return { ...p, source: { ...p.source, rise: 0.08, hold: 0.15, decay: 0.4, lot: 2 } };
      if (id === 'wildfire' && p.type === 'damage') return { ...p, source: { ...p.source, rise: 3, lot: 2 } };
      return p;
    }),
  };
}

function planned(id: DisasterId, size: number, windDeg: number, look?: DisasterLook): DisasterPlan {
  // (D13007) What another kind's look shows only when chosen: conditions of its own, after the others.
  const more = (plan: DisasterPlan): DisasterPlan => {
    if (id === 'nuclear' || !look?.appearance || !look.extras) return plan;
    const r = DISASTERS.find((d) => d.id === id)!.size, extra = extrasPlan(id, Math.max(r.min, Math.min(r.max, Number.isFinite(size) ? size : r.value)), windDeg, look);
    return extra.length ? { ...plan, sources: [...plan.sources, ...extra] } : plan;
  };
  if (look?.stages && (id === 'earthquake' || id === 'meteor' || id === 'volcano' || id === 'wildfire' || id === 'flood')) {
    const t = DISASTERS.find((d) => d.id === id)!;
    return withLook(more(inWays(id, planStages(id, Math.max(t.size.min, Math.min(t.size.max, Number.isFinite(size) ? size : t.size.value)), windDeg), look)), look);
  }
  if (id === 'nuclear' && look?.burst) {
    const t = DISASTERS.find((d) => d.id === id)!;
    return withLook(planNuclear(Math.max(t.size.min, Math.min(t.size.max, Number.isFinite(size) ? size : t.size.value)), windDeg, look), look);
  }
  const plan = more(inWays(id, planOf(id, size, windDeg), look));
  // (D13002) Many strikes at once, placed with a look named: one thing, drawn by the map itself from its recipe
  // (`render-engine/disaster-draw.ts`), its smoke and fallout too when chosen. Its three conditions of before are kept,
  // not shown, as a single strike's are.
  if (id === 'nuclear' && look?.appearance) plan.sources = plan.sources.map((p) => ({ ...p, source: { ...p.source, hidden: true as const } }));
  return look ? withLook(plan, look) : plan;
}

/**
 * A disaster on a flat map (D647), sized there: a fire in metres, spreading through blocks and woods over hours or days
 * and leaving burnt land; a flood rising to a height on the map's own ground; a bombardment over an area; a strike or an
 * earthquake as on a round map (no crater: the flat map's ground is its own).
 */
function planFlat(id: DisasterId, size: number, windDeg: number, look: DisasterLook): DisasterPlan {
  // (D13005: flat maps keep the ways before.)
  const { ways: _w, ...kept } = look, before: DisasterLook = { ...kept, ground: look.ground === 'nature' ? groundBefore(id) : look.ground };
  const t = DISASTERS.find((d) => d.id === id)!, r = (t.flat ?? t).size;
  const x = Math.max(r.min, Math.min(r.max, Number.isFinite(size) ? size : r.value));
  let plan: DisasterPlan;
  if (id === 'wildfire') {
    // (A city's fire: the Great Fire of London burnt some 2 km in four days.)
    const km = x / 1000, grow = Math.max(0.25, 2 * km);
    const fire: Partial<FieldSource> = { shape: 'spread', spread: 'fire', radiusKm: km, intensity: 0.9, rise: 0.05, hold: 0.5, decay: 1, grow, windDeg, windKmPerDay: 150 };
    plan = {
      name: `Fire (${x >= 1000 ? `${Math.round(x / 100) / 10} km` : `${x} m`})`, crater: null,
      sources: [
        { type: 'fire', name: 'Fire', source: fire },
        { type: 'smoke', name: 'Smoke', source: { shape: 'plume', radiusKm: Math.max(0.03, km / 6), intensity: 4, rise: 0.05, hold: grow, decay: 1, windDeg, windKmPerDay: 250 } },
        { type: 'damage', name: 'Burnt land', source: { ...fire, intensity: 55, rise: 0.3, hold: 240, decay: 365, noise: 0.4 } },
      ],
    };
  } else if (id === 'flood') {
    plan = { name: `Flood (to ${x} m)`, crater: null, sources: [{ type: 'flood', name: 'Floodwater', source: { shape: 'spread', spread: 'flood', level: true, radiusKm: 1, intensity: x, rise: 0.5, hold: 2, decay: 2 } }] };
  } else if (id === 'bombardment') plan = planOf('bombardment', x, windDeg);
  else plan = { ...planDisaster(id, x, windDeg, { ...before, flat: undefined }), crater: null };
  return withLook(plan, before);
}

function planOf(id: DisasterId, size: number, windDeg: number): DisasterPlan {
  const t = DISASTERS.find((d) => d.id === id)!;
  const x = Math.max(t.size.min, Math.min(t.size.max, Number.isFinite(size) ? size : t.size.value));
  switch (id) {
    case 'nuclear': {
      const rb = 0.9 * Math.cbrt(x);
      return {
        name: `Nuclear strike (${fmt(x)})`, crater: null,
        sources: [
          { type: 'damage', name: 'Blast', source: { shape: 'circle', radiusKm: rb, intensity: 95, rise: 0, hold: 3650, decay: 3650, grow: 0, noise: 0.2 } },
          { type: 'fire', name: 'Firestorm', source: { shape: 'circle', radiusKm: 1.6 * rb, intensity: 1, rise: 0.05, hold: 1, decay: 0.5, grow: 0.1, noise: 0.4 } },
          { type: 'radiation', name: 'Fallout', source: { shape: 'plume', radiusKm: rb, intensity: 300 + 30 * Math.cbrt(x), rise: 0.05, hold: 0.5, decay: 3, windDeg, windKmPerDay: 300 } },
        ],
      };
    }
    case 'earthquake': {
      const r = 10 ** (0.5 * x - 1.8);
      return { name: `Earthquake (magnitude ${x})`, crater: null, sources: [{ type: 'damage', name: 'Destruction', source: { shape: 'circle', radiusKm: r, intensity: Math.max(10, Math.min(100, (x - 4.5) * 25)), rise: 0, hold: 365, decay: 365, grow: 0, noise: 0.5 } }] };
    }
    case 'volcano':
      return {
        name: `Volcanic eruption (VEI ${x})`, crater: null,
        sources: [
          { type: 'fire', name: 'Lava', source: { shape: 'spread', spread: 'lava', radiusKm: 4 + 3 * x, intensity: 1, rise: 0.2, hold: 10, decay: 5, grow: 3 + x } },
          { type: 'smoke', name: 'Ash', source: { shape: 'plume', radiusKm: 5 * x, intensity: 5 * 2 ** (x - 2), rise: 0.2, hold: 2 + x, decay: 10, windDeg, windKmPerDay: 400 } },
          { type: 'damage', name: 'Pyroclastic flows', source: { shape: 'circle', radiusKm: 2 * x, intensity: 90, rise: 0, hold: 3650, decay: 3650, grow: 0.2, noise: 0.5 } },
        ],
      };
    case 'flood':
      return { name: `Flood (${x} m)`, crater: null, sources: [{ type: 'flood', name: 'Floodwater', source: { shape: 'spread', spread: 'flood', radiusKm: 50 + 20 * x, intensity: x, rise: 2, hold: 5, decay: 6 } }] };
    case 'wildfire':
      return {
        name: `Wildfire (${x} km)`, crater: null,
        sources: [
          { type: 'fire', name: 'Fire', source: { shape: 'spread', spread: 'fire', radiusKm: x, intensity: 0.9, rise: 0.3, hold: 1, decay: 2, grow: Math.max(1, x / 10), windDeg, windKmPerDay: 150 } },
          { type: 'smoke', name: 'Smoke', source: { shape: 'plume', radiusKm: Math.max(2, x / 6), intensity: 4, rise: 0.3, hold: Math.max(1, x / 10), decay: 2, windDeg, windKmPerDay: 250 } },
        ],
      };
    case 'meteor': {
      // A crater about twenty times as wide as the meteor, a fifth as deep (shallower when larger).
      const rc = (10 * x) / 1000;
      return {
        name: `Meteor impact (${x >= 1000 ? `${x / 1000} km` : `${x} m`} across)`,
        crater: { radiusKm: rc, depthM: Math.min(4000, 400 * rc) },
        sources: [
          { type: 'damage', name: 'Blast', source: { shape: 'circle', radiusKm: 15 * rc, intensity: 100, rise: 0, hold: 3650, decay: 3650, grow: 0, noise: 0.3 } },
          { type: 'fire', name: 'Fires', source: { shape: 'circle', radiusKm: 25 * rc, intensity: 0.8, rise: 0.05, hold: 2, decay: 3, grow: 0.1, noise: 0.5 } },
          { type: 'smoke', name: 'Dust', source: { shape: 'plume', radiusKm: 5 * rc, intensity: 30, rise: 0.05, hold: 5, decay: 20, windDeg, windKmPerDay: 500 } },
        ],
      };
    }
    case 'drought':
      return { name: `Drought (${x} km)`, crater: null, sources: [{ type: 'drought', name: 'Drought', source: { shape: 'circle', radiusKm: x, intensity: 0.8, rise: 180, hold: 3650, decay: 3650, grow: 365, noise: 0.6 } }] };
    case 'bombardment': {
      // (D647) Hits over an area within a couple of hours: ruins in spots where they fell, fires in spots, their smoke.
      const km = x / 2000;
      return {
        name: `Bombardment (${x >= 1000 ? `${Math.round(x / 100) / 10} km` : `${x} m`} across)`, crater: null,
        sources: [
          { type: 'damage', name: 'Hits', source: { shape: 'circle', radiusKm: km, intensity: 85, rise: 0, grow: 0.08, hold: 3650, decay: 3650, noise: 0.6, spots: 0.85 } },
          { type: 'fire', name: 'Fires', source: { shape: 'circle', radiusKm: 0.9 * km, intensity: 0.9, rise: 0.02, grow: 0.08, hold: 0.5, decay: 0.5, noise: 0.6, spots: 0.7 } },
          { type: 'smoke', name: 'Smoke', source: { shape: 'plume', radiusKm: Math.max(0.02, 0.6 * km), intensity: 5, rise: 0.03, hold: 0.6, decay: 0.5, windDeg, windKmPerDay: 200 } },
        ],
      };
    }
    case 'accident': {
      // (D365) Released over ten days as the winds turn: fallout that halves in a week (iodine), and contamination in
      // three tongues, one for each wind, halving in thirty years (caesium); its radiation in the air shown when chosen.
      // Rough rules, scaled from Chernobyl's (about 5,200 PBq) by the cube root of the release (reach) and its square
      // root (strength).
      const c = Math.cbrt(x / 5200), q = Math.sqrt(x / 5200), turn = (d: number) => (((windDeg + d) % 360) + 360) % 360;
      const tongue = (name: string, dir: number, k: number, most: number) => ({ type: 'radiation' as const, name, source: { shape: 'plume' as const, radiusKm: 6 * c, intensity: 250 * q * k, rise: 2, hold: 10, decay: 11000, windDeg: turn(dir), windKmPerDay: 60, most: most * c, patchy: 1, widen: 0.12 } });
      return {
        name: `Nuclear accident (${x >= 1000 ? `${(x / 1000).toFixed(x % 1000 ? 1 : 0)} thousand` : x} PBq)`, crater: null,
        sources: [
          { type: 'radiation', name: 'Fallout', source: { shape: 'plume', radiusKm: 6 * c, intensity: 900 * q, rise: 0.3, hold: 10, decay: 8, windDeg, windKmPerDay: 80, most: 350 * c, patchy: 0.9, widen: 0.15 } },
          tongue('Contamination', 0, 1, 280),
          tongue('Contamination, second wind', 115, 0.6, 200),
          tongue('Contamination, third wind', -125, 0.45, 160),
          { type: 'airborne', name: 'Radiation in the air', source: { shape: 'plume', radiusKm: 20 * c, intensity: 60 * q, rise: 0.3, hold: 10, decay: 3, windDeg, windKmPerDay: 700, bend: 1, patchy: 0.6, hidden: true } },
        ],
      };
    }
  }
}
