// Fields (Stage 9, D102): conditions that cover the map with a strength at every place and moment,
// such as radiation, fire, smoke and ash, floodwater, destruction, or heat for a heatmap. A field
// layer holds sources: a strike, a fire, a release of something. Each source starts at its moment
// (the change that places it, in an event or not), rises to its peak, holds, then decays (a half-life)
// and is gone; its footprint grows from its place to its size, a circle with uneven edges, or a plume
// carried downwind. The layer's value at a place is the sum of its sources there, coloured by the
// field's ramp (see FIELD_TYPES). Temporary conditions are kept apart from permanent changes, which
// change the terrain itself (sculpting, D98; the sea level, D96).
//
// The arithmetic here is the reference the field shader follows (render-engine/fields-gl.ts), and
// what tests check.
import type { Instant } from '../core-time/index.ts';
import { scatterOut, scatterOf, scatterItems, sizeFactors, SIZE_STEPS, type Scatter } from './scatter.ts';

/** The kinds of field, each with its own colours. */
export type FieldType = 'radiation' | 'fire' | 'smoke' | 'flood' | 'damage' | 'drought' | 'heat' | 'custom'
  // A nuclear strike's stages (D364): its flash, fireball, shock wave, mushroom cloud and the cloud's shadow.
  | 'flash' | 'fireball' | 'shock' | 'cloud' | 'shadow'
  // Radiation carried in the air (D365: the rare look of a cloud of it drifting over a continent).
  | 'airborne'
  // An earthquake's shaking, and a tsunami's waves at sea (D366).
  | 'shaking' | 'wave'
  // Shown with a strike's look only when chosen (D13001): fallout lying on the ground as a faint streak, thin smoke.
  | 'fallout' | 'haze';

/** A colour ramp: [share of the full value (0 to 1), red, green, blue, opacity (0 to 1)], in order. */
export type FieldRamp = Array<[number, number, number, number, number]>;

export const FIELD_TYPES: Record<FieldType, { name: string; unit: string; full: number; ramp: FieldRamp; about: string }> = {
  radiation: { name: 'Radiation', unit: 'mSv/h', full: 1000, about: 'Fallout and contamination: yellow, red, then purple where it is deadly', ramp: [[0, 250, 230, 60, 0], [0.02, 250, 230, 60, 0.35], [0.15, 250, 160, 30, 0.55], [0.45, 225, 40, 30, 0.7], [1, 120, 20, 120, 0.8]] },
  fire: { name: 'Fire', unit: 'intensity', full: 1, about: 'Burning ground and lava: bright yellow where hottest, through orange and red to dark embers', ramp: [[0, 90, 10, 5, 0], [0.05, 120, 20, 10, 0.55], [0.35, 200, 50, 15, 0.85], [0.7, 250, 140, 30, 0.95], [1, 255, 230, 120, 0.95]] },
  smoke: { name: 'Smoke and ash', unit: 'cm of ash', full: 50, about: 'Smoke, dust and ashfall: light grey to near black', ramp: [[0, 200, 200, 200, 0], [0.05, 190, 190, 190, 0.3], [0.4, 120, 118, 115, 0.6], [1, 40, 38, 36, 0.85]] },
  flood: { name: 'Flood', unit: 'm of water', full: 5, about: 'Floodwater: pale where shallow, deep blue where deep', ramp: [[0, 120, 180, 230, 0], [0.02, 120, 180, 230, 0.45], [0.3, 60, 120, 210, 0.7], [1, 20, 50, 140, 0.85]] },
  damage: { name: 'Destruction', unit: '% destroyed', full: 100, about: 'Ruin and burnt ground: brown to black', ramp: [[0, 120, 90, 60, 0], [0.05, 140, 100, 60, 0.35], [0.5, 80, 55, 35, 0.65], [1, 25, 20, 18, 0.85]] },
  drought: { name: 'Drought', unit: 'dryness', full: 1, about: 'Land drying out: pale ochre to deep tan', ramp: [[0, 210, 180, 110, 0], [0.05, 215, 185, 115, 0.3], [0.5, 200, 160, 90, 0.55], [1, 170, 120, 60, 0.75]] },
  heat: { name: 'Heatmap', unit: 'value', full: 1, about: 'Any quantity: blue for little, through green and yellow, to red for most', ramp: [[0, 40, 80, 220, 0], [0.05, 40, 80, 220, 0.4], [0.3, 40, 200, 120, 0.55], [0.6, 250, 220, 50, 0.7], [1, 230, 40, 30, 0.8]] },
  custom: { name: 'Custom', unit: 'value', full: 1, about: 'One colour, more opaque where stronger', ramp: [[0, 230, 120, 200, 0], [1, 230, 120, 200, 0.8]] },
  flash: { name: 'Flash', unit: 'brightness', full: 1, about: 'The flash of a nuclear strike: the land lit white', ramp: [[0, 255, 250, 232, 0], [0.08, 255, 250, 232, 0.25], [0.5, 255, 251, 238, 0.75], [1, 255, 253, 245, 0.96]] },
  fireball: { name: 'Fireball', unit: 'brightness', full: 1, about: 'A fireball: white at its heart through yellow to orange', ramp: [[0, 255, 110, 20, 0], [0.08, 255, 120, 25, 0.6], [0.4, 255, 175, 60, 0.95], [0.75, 255, 225, 140, 1], [1, 255, 250, 225, 1]] },
  shock: { name: 'Shock wave', unit: 'strength', full: 1, about: 'A shock wave spreading out: a pale ring', ramp: [[0, 255, 255, 255, 0], [0.1, 250, 250, 245, 0.2], [0.5, 252, 252, 248, 0.55], [1, 255, 255, 255, 0.85]] },
  cloud: { name: 'Mushroom cloud', unit: 'thickness', full: 1, about: 'A cloud seen from above: grey at its edge, white and lumpy in the middle', ramp: [[0, 190, 188, 186, 0], [0.04, 185, 183, 181, 0.55], [0.2, 212, 210, 207, 0.9], [0.55, 236, 234, 230, 0.96], [1, 252, 250, 246, 0.98]] },
  shaking: { name: 'Shaking', unit: 'strength', full: 1, about: 'How hard the ground shook: green where weak, through yellow and orange to red where violent', ramp: [[0, 110, 220, 140, 0], [0.04, 110, 220, 140, 0.35], [0.25, 225, 230, 80, 0.5], [0.5, 245, 170, 50, 0.6], [0.78, 230, 70, 40, 0.7], [1, 175, 20, 45, 0.78]] },
  wave: { name: 'Tsunami', unit: 'height', full: 1, about: 'A tsunami crossing the sea: pale crests', ramp: [[0, 215, 238, 255, 0], [0.1, 215, 238, 255, 0.3], [0.5, 235, 247, 255, 0.65], [1, 255, 255, 255, 0.92]] },
  airborne: { name: 'Radiation in the air', unit: 'kBq/m³', full: 100, about: 'Radioactive air drifting with the winds: pale yellow where thin, through orange to red', ramp: [[0, 255, 240, 170, 0], [0.01, 255, 236, 150, 0.2], [0.08, 255, 205, 95, 0.4], [0.35, 250, 130, 60, 0.55], [1, 220, 40, 70, 0.68]] },
  shadow: { name: 'Cloud shadow', unit: 'darkness', full: 1, about: 'The shadow a cloud casts on the ground', ramp: [[0, 8, 10, 16, 0], [0.1, 8, 10, 16, 0.15], [1, 8, 10, 16, 0.42]] },
  fallout: { name: 'Fallout on the ground', unit: 'strength', full: 1, about: 'Fallout lying on the land downwind: a faint, patchy, yellow-grey stain', ramp: [[0, 206, 190, 92, 0], [0.06, 206, 190, 92, 0.1], [0.45, 206, 190, 92, 0.3], [1, 198, 178, 78, 0.46]] },
  haze: { name: 'Thin smoke', unit: 'thickness', full: 1, about: 'Thin grey smoke drifting with the wind', ramp: [[0, 172, 162, 150, 0], [0.08, 172, 162, 150, 0.1], [0.5, 164, 154, 142, 0.3], [1, 150, 140, 132, 0.44]] },
};
export const isFieldType = (v: unknown): v is FieldType => typeof v === 'string' && v in FIELD_TYPES;

/**
 * A field layer's look: its kind, and how opaque it is drawn (1 as its ramp says). A heatmap may be
 * worked out from a layer of points (D105: `from`, a point layer's id): each point in force there is a
 * soft spot `kernelKm` across, worth 1, and the colours are full where `full` of them overlap.
 */
export interface FieldLayerStyle { type: FieldType; opacity: number; from: string | null; kernelKm: number; full: number | null }
export function fieldLayerStyleOf(styleJson: string | undefined): FieldLayerStyle {
  let o: Record<string, unknown> = {};
  try { o = styleJson ? (JSON.parse(styleJson) as Record<string, unknown>) ?? {} : {}; } catch { o = {}; }
  const f = (o.field ?? {}) as Record<string, unknown>;
  const n = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);
  return {
    type: isFieldType(f.type) ? f.type : 'custom', opacity: n(f.opacity, 0, 1) ?? 1,
    from: typeof f.from === 'string' && f.from ? f.from : null, kernelKm: n(f.kernelKm, 1, 5000) ?? 200, full: n(f.full, 0.01, 1e6),
  };
}

/** (D13007) What a condition can be dressed as, from the ground up: the order they are laid in, whichever layers they are on. */
export type FieldDress = 'dry' | 'ash' | 'burnt' | 'mud' | 'water' | 'crust' | 'lava' | 'fire';
export const DRESSES: readonly FieldDress[] = ['dry', 'ash', 'burnt', 'mud', 'water', 'crust', 'lava', 'fire'];
/** What a source is dressed as (null: drawn by its colours or as an outline). */
export const dressOf = (s: FieldSource): FieldDress | null => (s.dress && s.dress !== 'front' ? s.dress : null);

/**
 * A source of a field: how strong at its peak (in the field's unit), how large (km), its shape, and
 * its life in days: rising to its peak, holding, then halving every `decay` days (0: gone at once
 * after holding); its footprint grows to full size over `grow` days. `noise` makes a circle's edge
 * uneven (0 round, 1 very ragged; `seed` chooses how). A plume is carried by the wind towards
 * `windDeg` (0 north, 90 east) at `windKmPerDay`, widening as it goes.
 */
export interface FieldSource {
  /**
   * A circle, a plume, or a spread over the terrain (`spread`: a fire, lava or a flood, D103); a ring spreading out to
   * `radiusKm` over `grow` days (a shock wave, D364); round a line `lineKm` long, running towards `windDeg` (a fault, D366).
   */
  shape: 'circle' | 'plume' | 'spread' | 'ring' | 'line';
  spread: 'fire' | 'lava' | 'flood';
  intensity: number; radiusKm: number;
  rise: number; hold: number; decay: number; grow: number;
  noise: number; seed: number;
  windDeg: number; windKmPerDay: number;
  /** Many of it at once (D233): scattered by a brush, each of its own place, size and moment. */
  scatter?: Scatter;
  /**
   * The shapes of D362 (absent: those before, so that what was placed keeps its look): a circle an uneven shape of
   * its own (its seed chooses it: stretched, turned, its edge and its inside uneven), a plume uneven along and across.
   */
  form?: 2;
  /** Where it lies (D362): on land only, or at sea only (absent: over both). */
  ground?: 'land' | 'sea';
  /** A plume carried by a changing wind (D362): how far its path bends as the wind turns (0 to 1; absent: straight). */
  bend?: number;
  /** Not shown (D363: a condition of a disaster switched off); it stays kept, and can be shown again. */
  hidden?: true;
  /**
   * (D13004) Drawn as a quiet outline of where it lies, with a faint tint, in this colour ('#rrggbb'), in place of its
   * colours: the area of a disaster with the Symbol look, or a condition shown as an outline.
   */
  outline?: string;
  /** (D13009) Its name written on the map where it lies (a condition placed with the Conditions tool). */
  label?: true;
  /**
   * (D13006) How it is dressed. `front`: with an `outline`, only what is strong now, as a soft band in that colour and no
   * line (a wildfire's burning front in the Symbol look). (D13007) The others, the Realistic look's: in place of its
   * colours it is drawn as the thing it is, seen from above (`render-engine/disaster-dress.ts`): a flood's water and mud,
   * a fire's burning edge and burnt land, lava and the rock it cools to, dried land, ash. `tint`: its colour where one is
   * chosen; `much`: how strongly each of its parts is drawn (absent: 1).
   */
  dress?: 'front' | FieldDress; tint?: string; much?: number[];
  /**
   * (D13007) A circle standing for a fire or lava that spread over the ground (one of many at once), dressed: each of
   * its places lives its own life from when it came there, as a spread's do. Never stored: `scatterSizes` gives it.
   */
  lives?: true;
  /** (D13007) A circle standing for a flood that ran over the ground (one of many at once), dressed: it reaches out in arms, as water fills valleys (`armsAt`). Never stored. */
  arms?: true;
  /** Where it lies off its place (D364: a cloud's shadow), km east and north. */
  shift?: [number, number];
  /** Carried by the wind as a whole (D364: a mushroom cloud drifting), km a day towards `windDeg`. */
  drift?: number;
  /** A plume of the shapes of D362 patchy (D365: fallout in tongues and hot spots, where rain brought it down), 0 to 1. */
  patchy?: number;
  /** How far a plume reaches at most (D365: what lies on the ground stays where it fell), km. */
  most?: number;
  /** How fast a plume of the shapes of D362 widens as it goes (D365: tongues of fallout narrower), km across each km along (absent: 0.375); a ring's width, a share of the usual (D366). */
  widen?: number;
  /** A line's length (D366: a fault), km. */
  lineKm?: number;
  /** A ring's crests, one behind another (D366: a tsunami's waves); absent, one. */
  crests?: number;
  /** A ring spreading at an even pace (D366: a tsunami, the air's wave round the world), not fast at first and slower after. */
  even?: true;
  /** A flood whose water's surface slopes down away from its source (D367): it stops along the lie of the land, not on a circle. */
  slope?: true;
  /**
   * A flood on a flat map (D647): the water rises to `intensity` metres on the map's own heights (not by so much), from
   * the ground where it starts, filling what it reaches and lies lower, over the whole map.
   */
  level?: true;
  /** A circle of the shapes of D362 broken into spots (D647: a bombardment's hits and fires), 0 to 1. */
  spots?: number;
  /**
   * (D13005) It comes and goes place by place, not as a whole. A circle or a line of the shapes of D362 lies at its full
   * size from the start and each place of it has its own moment of arrival over the days it grows (`patches` 0: a front
   * running out from its middle; under a half, D13007: one area from its middle all the same, its edge ragged; towards 1:
   * patches all over that join, a drought of before); it leaves place by place too, its
   * edges and thin places first. A plume leaves from its far end. A spread is worked out and drawn by the ways of
   * `spread-ways.ts`. Absent: as before (what was placed before keeps its look).
   */
  ways?: 4;
  patches?: number;
  /** (D13007) Its chance drawn the second way (absent: as before): a fire's lobes of all sizes and directions, not along its grid. */
  lot?: 2;
}

/** Each kind's usual source (what a click places before anything is changed). */
export const DEFAULT_SOURCES: Record<FieldType, FieldSource> = {
  radiation: { shape: 'plume', spread: 'fire', intensity: 600, radiusKm: 15, rise: 0.05, hold: 0.5, decay: 8, grow: 0, noise: 0.3, seed: 1, windDeg: 90, windKmPerDay: 120 },
  fire: { shape: 'spread', spread: 'fire', intensity: 0.9, radiusKm: 40, rise: 0.3, hold: 2, decay: 1.5, grow: 6, noise: 0.5, seed: 1, windDeg: 90, windKmPerDay: 0 },
  smoke: { shape: 'plume', spread: 'fire', intensity: 20, radiusKm: 25, rise: 0.2, hold: 2, decay: 4, grow: 0, noise: 0.3, seed: 1, windDeg: 90, windKmPerDay: 300 },
  flood: { shape: 'spread', spread: 'flood', intensity: 3, radiusKm: 60, rise: 2, hold: 5, decay: 6, grow: 2, noise: 0.6, seed: 1, windDeg: 0, windKmPerDay: 0 },
  damage: { shape: 'circle', spread: 'fire', intensity: 90, radiusKm: 8, rise: 0, hold: 3650, decay: 3650, grow: 0, noise: 0.25, seed: 1, windDeg: 0, windKmPerDay: 0 },
  drought: { shape: 'circle', spread: 'fire', intensity: 0.8, radiusKm: 300, rise: 180, hold: 3650, decay: 3650, grow: 365, noise: 0.6, seed: 1, windDeg: 0, windKmPerDay: 0 },
  heat: { shape: 'circle', spread: 'fire', intensity: 0.5, radiusKm: 300, rise: 0, hold: 36500, decay: 0, grow: 0, noise: 0, seed: 1, windDeg: 0, windKmPerDay: 0 },
  custom: { shape: 'circle', spread: 'fire', intensity: 1, radiusKm: 100, rise: 1, hold: 10, decay: 10, grow: 1, noise: 0.3, seed: 1, windDeg: 0, windKmPerDay: 0 },
  flash: { shape: 'circle', spread: 'fire', intensity: 1, radiusKm: 30, rise: 0, hold: 2e-6, decay: 1e-5, grow: 0, noise: 0, seed: 1, windDeg: 0, windKmPerDay: 0 },
  fireball: { shape: 'circle', spread: 'fire', intensity: 1, radiusKm: 1, rise: 1e-5, hold: 2e-5, decay: 2e-5, grow: 1e-5, noise: 0.2, seed: 1, windDeg: 0, windKmPerDay: 0 },
  shock: { shape: 'circle', spread: 'fire', intensity: 1, radiusKm: 15, rise: 0, hold: 5e-4, decay: 2e-4, grow: 5e-4, noise: 0, seed: 1, windDeg: 0, windKmPerDay: 0 },
  cloud: { shape: 'circle', spread: 'fire', intensity: 1, radiusKm: 10, rise: 0.002, hold: 0.02, decay: 0.02, grow: 0.007, noise: 1, seed: 1, windDeg: 0, windKmPerDay: 0 },
  shaking: { shape: 'circle', spread: 'fire', intensity: 1, radiusKm: 50, rise: 0, hold: 0.25, decay: 0.15, grow: 0, noise: 0.5, seed: 1, windDeg: 0, windKmPerDay: 0 },
  wave: { shape: 'circle', spread: 'fire', intensity: 1, radiusKm: 1000, rise: 0, hold: 0.1, decay: 0.01, grow: 0.1, noise: 0, seed: 1, windDeg: 0, windKmPerDay: 0 },
  airborne: { shape: 'plume', spread: 'fire', intensity: 50, radiusKm: 30, rise: 0.3, hold: 10, decay: 3, grow: 0, noise: 0.6, seed: 1, windDeg: 90, windKmPerDay: 700 },
  shadow: { shape: 'circle', spread: 'fire', intensity: 1, radiusKm: 10, rise: 0.002, hold: 0.02, decay: 0.02, grow: 0.007, noise: 1, seed: 1, windDeg: 0, windKmPerDay: 0 },
  fallout: { shape: 'plume', spread: 'fire', intensity: 1, radiusKm: 4, rise: 0.1, hold: 2, decay: 20, grow: 0, noise: 0.6, seed: 1, windDeg: 90, windKmPerDay: 60 },
  haze: { shape: 'plume', spread: 'fire', intensity: 1, radiusKm: 4, rise: 0.05, hold: 1, decay: 0.7, grow: 0, noise: 0.6, seed: 1, windDeg: 90, windKmPerDay: 200 },
};

const num = (v: unknown, def: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def);
/** A stored source, completed and checked (anything missing or wrong takes the kind's usual value). */
export function fieldSourceOf(raw: unknown, type: FieldType = 'custom'): FieldSource {
  const d = DEFAULT_SOURCES[type], r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof FieldSource, unknown>>;
  return {
    shape: r.shape === 'plume' || r.shape === 'circle' || r.shape === 'spread' || ((r.shape === 'ring' || r.shape === 'line') && r.form === 2) ? r.shape : d.shape,
    spread: r.spread === 'fire' || r.spread === 'lava' || r.spread === 'flood' ? r.spread : d.spread,
    intensity: num(r.intensity, d.intensity, 0, 1e9), radiusKm: num(r.radiusKm, d.radiusKm, 0.01, 20000),
    rise: num(r.rise, d.rise, 0, 1e6), hold: num(r.hold, d.hold, 0, 1e7), decay: num(r.decay, d.decay, 0, 1e7), grow: num(r.grow, d.grow, 0, 1e6),
    noise: num(r.noise, d.noise, 0, 1), seed: Math.round(num(r.seed, d.seed, 0, 1e9)),
    windDeg: ((num(r.windDeg, d.windDeg, -1e6, 1e6) % 360) + 360) % 360, windKmPerDay: num(r.windKmPerDay, d.windKmPerDay, 0, 1e5),
    ...(scatterOf(r.scatter) ? { scatter: scatterOf(r.scatter)! } : {}),
    ...(r.form === 2 ? { form: 2 as const } : {}),
    ...(r.ground === 'land' || r.ground === 'sea' ? { ground: r.ground } : {}),
    ...(typeof r.bend === 'number' && r.bend > 0 ? { bend: Math.min(1, r.bend) } : {}),
    ...(r.hidden === true ? { hidden: true as const } : {}),
    ...(typeof r.outline === 'string' && /^#[0-9a-f]{6}$/i.test(r.outline) ? { outline: r.outline.toLowerCase() } : {}),
    ...(r.label === true ? { label: true as const } : {}),
    ...(r.dress === 'front' || DRESSES.includes(r.dress as FieldDress) ? { dress: r.dress as FieldSource['dress'] } : {}),
    ...(typeof r.tint === 'string' && /^#[0-9a-f]{6}$/i.test(r.tint) ? { tint: r.tint.toLowerCase() } : {}),
    ...(Array.isArray(r.much) && r.much.length > 0 && r.much.length <= 4 && r.much.every((v) => typeof v === 'number' && v >= 0 && v <= 4) ? { much: r.much.slice() as number[] } : {}),
    ...(Array.isArray(r.shift) && r.shift.length === 2 && r.shift.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e4) ? { shift: [r.shift[0], r.shift[1]] as [number, number] } : {}),
    ...(typeof r.drift === 'number' && r.drift > 0 && r.drift < 1e5 ? { drift: r.drift } : {}),
    ...(typeof r.patchy === 'number' && r.patchy > 0 ? { patchy: Math.min(1, r.patchy) } : {}),
    ...(typeof r.most === 'number' && r.most > 0 && r.most < 1e6 ? { most: r.most } : {}),
    ...(typeof r.widen === 'number' && r.widen > 0 && r.widen <= 1 ? { widen: r.widen } : {}),
    ...(typeof r.lineKm === 'number' && r.lineKm > 0 && r.lineKm < 1e5 ? { lineKm: r.lineKm } : {}),
    ...(typeof r.crests === 'number' && r.crests >= 2 && r.crests <= 8 ? { crests: Math.round(r.crests) } : {}),
    ...(r.even === true ? { even: true as const } : {}),
    ...(r.slope === true ? { slope: true as const } : {}),
    ...(r.level === true ? { level: true as const } : {}),
    ...(typeof r.spots === 'number' && r.spots > 0 ? { spots: Math.min(1, r.spots) } : {}),
    ...(r.ways === 4 ? { ways: 4 as const } : {}),
    ...(r.ways === 4 && typeof r.patches === 'number' && r.patches > 0 ? { patches: Math.min(1, r.patches) } : {}),
    ...(r.lot === 2 ? { lot: 2 as const } : {}),
  };
}

/** Days from one moment to another. */
export const daysBetween = (a: Instant, b: Instant) => (b.day - a.day) + (b.ms - a.ms) / 86_400_000;

/** How strong a source is `age` days after it starts, as a share of its peak (0 before it starts and once it has faded). */
export function strengthAt(s: FieldSource, age: number): number {
  if (!(age >= 0)) return 0;
  if (age < s.rise) { const x = age / s.rise; return x * x * (3 - 2 * x); }
  if (age <= s.rise + s.hold) return 1;
  if (s.decay <= 0) return 0;
  const v = 0.5 ** ((age - s.rise - s.hold) / s.decay);
  return v < FADED ? 0 : v;
}
/** Below this share of its peak a source counts as gone (it is not drawn). */
export const FADED = 0.004;

/** How long a source lasts (days), until it has faded. */
export function lifespan(s: FieldSource): number {
  return lateDays(s) + s.rise + s.hold + (s.decay > 0 ? s.decay * Math.log2(1 / FADED) : 0);
}
/**
 * (D13005) The days a fire or lava of `ways: 4` spreads: each place lives its own life from when it is reached, so the
 * whole lasts that much longer than one place (0 for every other source).
 */
export const lateDays = (s: FieldSource) => (s.ways === 4 && ((s.shape === 'spread' && s.spread !== 'flood') || s.lives) && s.grow > 0 ? s.grow : 0);
/** Whether a source is still there at an age (over 0), and how strong its liveliest place: `strengthAt`, but for those of `lateDays`. */
export function aliveAt(s: FieldSource, age: number): number {
  const late = lateDays(s);
  return late > 0 && age >= 0 ? Math.max(strengthAt(s, age), strengthAt(s, Math.max(s.rise, age - late))) : strengthAt(s, age);
}

/** The share of its full size a source's footprint has `age` days after it starts. */
export const sizeAt = (s: FieldSource, age: number) => (s.grow > 0 ? Math.sqrt(Math.max(0, Math.min(1, age / s.grow))) : age >= 0 ? 1 : 0);

/** The uneven edge of a circle: how much farther (or nearer) it reaches towards a bearing (radians). */
export function edgeAt(s: FieldSource, bearing: number): number {
  if (s.noise <= 0) return 1;
  const p = (k: number) => ((s.seed * 9301 + k * 49297) % 233280) / 233280 * 2 * Math.PI;
  const n = 0.5 * Math.sin(3 * bearing + p(1)) + 0.3 * Math.sin(5 * bearing + p(2)) + 0.2 * Math.sin(11 * bearing + p(3));
  return Math.max(0.2, 1 + 0.45 * s.noise * n);
}

const R = 6371.0088;
/** Distance (km) and bearing (radians from north, clockwise) from one place to another on the Earth's sphere (of radius `radiusKm`). */
export function distanceBearing(from: [number, number], to: [number, number], radiusKm = R): [number, number] {
  const r = Math.PI / 180, p1 = from[1] * r, p2 = to[1] * r, dl = (to[0] - from[0]) * r;
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  const d = 2 * radiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
  const b = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl));
  return [d, b];
}

// ---- The shapes of D362: each its own, from its seed. The field shader (render-engine/fields-gl.ts) does the same
// arithmetic, its integers exactly (its hashes are 32-bit integer arithmetic, alike in both), its decimals in single
// precision.

/** A 32-bit integer hash (as the shader's). */
export function hash32(x: number): number {
  x >>>= 0;
  x = (x ^ (x >>> 16)) >>> 0; x = Math.imul(x, 0x7feb352d) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 0x846ca68b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}
/** The `k`th hash of a seed. */
export const seedHash = (seed: number, k: number) => hash32((Math.imul(seed, 747796405) + Math.imul(k, -1403630843)) >>> 0);
/** The `k`th number (0 to 1) drawn from a seed. */
export const seedNumber = (seed: number, k: number) => seedHash(seed, k) / 4294967296;
/** A source's seed as the shader takes it (a whole number below 2^24, exact in single precision). */
export const shapeSeed = (s: FieldSource) => s.seed % 16777216;

const corner = (ix: number, iy: number, sm: number) => hash32((Math.imul(ix, 0x8da6b343) ^ Math.imul(iy, 0xd8163841) ^ sm) >>> 0) / 4294967295 * 2 - 1;
/** Smooth noise (-1 to 1) at a place of the plane, of whole-number cells. */
function valueNoise(x: number, y: number, sm: number): number {
  x += 4096; y += 4096;
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = corner(ix, iy, sm), b = corner(ix + 1, iy, sm), c = corner(ix, iy + 1, sm), d = corner(ix + 1, iy + 1, sm);
  const ab = a + (b - a) * sx, cd = c + (d - c) * sx;
  return ab + (cd - ab) * sy;
}
/** Noise of three scales (-1 to 1): the coarse half of it, finer a third, finest a fifth. */
export function shapeNoise(x: number, y: number, sm: number): number {
  return 0.5 * valueNoise(x, y, sm) + 0.3 * valueNoise(2 * x + 5.2, 2 * y + 1.3, (sm ^ 0x68bc21eb) >>> 0) + 0.2 * valueNoise(4 * x + 9.7, 4 * y + 3.1, (sm ^ 0x02e5be93) >>> 0);
}

/**
 * A shape of its own (D362): how it is turned (radians), stretched, how far a circle's edge is pushed about (a share
 * of its radius) and a plume's (a share of its width), and its noise's scale.
 */
export function shapeOf(s: FieldSource): { turn: number; stretch: number; warp: number; plumeWarp: number; scale: number } {
  const n = shapeSeed(s);
  return { turn: seedNumber(n, 1) * Math.PI, stretch: 1 + 0.8 * s.noise * seedNumber(n, 2), warp: 0.8 * s.noise, plumeWarp: 0.6 * s.noise, scale: 1.2 + 0.6 * seedNumber(n, 3) };
}

/** The value (0 to about 1.3) of a circle of the shapes of D362 at a place `x` km east and `y` km north of its middle, its radius `r`. */
export function blobAt(s: FieldSource, x: number, y: number, r: number): number {
  const { turn, stretch, warp, scale } = shapeOf(s), n = shapeSeed(s);
  const ct = Math.cos(turn), st = Math.sin(turn);
  const qx = ((x * ct + y * st) / r) / stretch, qy = ((-x * st + y * ct) / r) * stretch;
  const ux = qx + warp * shapeNoise(qx * scale, qy * scale, seedHash(n, 4)), uy = qy + warp * shapeNoise(qx * scale + 31.7, qy * scale + 11.3, seedHash(n, 5));
  const u2 = ux * ux + uy * uy;
  if (u2 >= 1) return 0;
  const v = (1 - u2) ** 2 * Math.max(0, 1 + 0.3 * s.noise * shapeNoise(qx * 2.7 * scale, qy * 2.7 * scale, seedHash(n, 6)));
  // (In spots, D647: broken into spots of its own, a bombardment's hits, as strong all over but near its edge.)
  return s.spots ? Math.min(1, 4 * v) * spotsAt(s.spots, qx * scale, qy * scale, seedHash(n, 8)) : v;
}
/** How much of a circle in spots is left at a place (D647): 0 between its spots, 1 in them; `p` how much in spots (0 to 1). */
export function spotsAt(p: number, x: number, y: number, sm: number): number {
  const v = shapeNoise(6 * x + 1.7, 6 * y + 0.3, sm), e = Math.max(0, Math.min(1, (v - 0.05) / 0.2));
  return 1 - p + p * e * e * (3 - 2 * e);
}

// ---- (D13005) Coming and going place by place (`ways: 4`). The shader's third program follows this arithmetic.

/** Over how much of its leaving a place leaves (a share): the band between what has gone and what has not begun to. */
export const LEAVE_BAND = 0.3;
/**
 * (D13007) The same for what lies on the ground seen from above, burnt land, the mud a flood left, the rock lava cooled to
 * (`heals`): it stays where it lies and greens over by degrees everywhere at once, a little sooner here and later there,
 * not patch by patch, and mud does not draw back to where the water was deepest.
 */
export const HEAL_BAND = 0.7;
export const heals = (d: FieldSource['dress']): boolean => d === 'burnt' || d === 'mud' || d === 'crust';
/** How long a source is seen (days): until it has faded; what greens over, until it is green to the eye, long before its last trace has gone. */
export const seenFor = (s: FieldSource): number => lifespan(s) - (heals(s.dress) && s.decay > 0 ? s.decay * (Math.log2(1 / FADED) - 4.6) : 0);
const c01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth01 = (x: number) => { const v = c01(x); return v * v * (3 - 2 * v); };

/**
 * A circle (or line) of `ways: 4` at a place `x` km east and `y` km north of its middle, at its full size: its value
 * there once it has come (as `blobAt`'s), when it comes (`a`: 0 the first places, 1 the last, of the days it grows) and
 * how long it stays when it leaves (`g`: 0 the first to go, 1 the last). By `patches` its coming is a front running out
 * from its middle (0) or patches of its own all over that join (towards 1). Its edges and thin places leave first.
 * (D13007: with a few patches, under a half, it is one area from first to last: its shape goes by the direction from its
 * middle and is as uneven, and as finely so, as it is far out: a line round it at any moment is one line. It leaves from
 * its edge inwards.)
 */
export function placeAt(s: FieldSource, x: number, y: number): { f: number; a: number; g: number } {
  const r = s.radiusKm, { turn, stretch, warp, scale } = shapeOf(s), n = shapeSeed(s);
  const ct = Math.cos(turn), st = Math.sin(turn);
  const qx = ((x * ct + y * st) / r) / stretch, qy = ((-x * st + y * ct) / r) * stretch;
  const p = s.patches ?? 0, dry = dries(s), one = dry || (p > 0 && p < 0.5);
  let u2: number;
  if (one) {
    const d = Math.hypot(qx, qy) || 1e-9, k = (1.15 * scale * (0.25 + 0.75 * Math.sqrt(d))) / d;
    u2 = (d / (1 + warp * Math.max(-1, Math.min(1, 1.6 * shapeNoise(qx * k + 5.3, qy * k + 8.1, seedHash(n, 4)))))) ** 2;
  } else {
    const ux = qx + warp * shapeNoise(qx * scale, qy * scale, seedHash(n, 4)), uy = qy + warp * shapeNoise(qx * scale + 31.7, qy * scale + 11.3, seedHash(n, 5));
    u2 = ux * ux + uy * uy;
  }
  if (u2 >= 1) return { f: 0, a: 1, g: 0 };
  // (D13008: dried land seen from above: how hard the drought bears on a place, nearly as hard far out as at its middle; when a place dries is the land's to say.)
  if (dry) return { f: (1 - u2 ** DRY_FLAT) * Math.max(0, 1 + 0.3 * s.noise * shapeNoise(qx * 2.7 * scale, qy * 2.7 * scale, seedHash(n, 6))), a: 0, g: 1 };
  const v = (1 - u2) ** 2 * Math.max(0, 1 + 0.3 * s.noise * shapeNoise(qx * 2.7 * scale, qy * 2.7 * scale, seedHash(n, 6)));
  const f = s.arms ? armsAt(n, qx * scale, qy * scale, Math.sqrt(u2)) : s.spots ? Math.min(1, 4 * v) * spotsAt(s.spots, qx * scale, qy * scale, seedHash(n, 8)) : v;
  const n1 = p > 0 ? c01(0.5 + 1.25 * shapeNoise(qx * PATCH_SCALE * scale + 17.3, qy * PATCH_SCALE * scale + 4.1, seedHash(n, 11))) : 0;
  const n2 = c01(0.5 + 1.25 * shapeNoise(qx * 3.1 * scale + 2.9, qy * 3.1 * scale + 23.7, seedHash(n, 12)));
  if (one) return { f, a: c01(u2 * (1 + 2 * p * (n1 - 0.5))), g: c01(1 - u2 * (1 + 0.12 * (n2 - 0.5))) };
  return { f, a: c01((1 - p) * u2 + p * (0.2 * u2 + 0.8 * n1)), g: c01(0.6 * (1 - u2) + 0.4 * n2) };
}
/**
 * (D13007) How deep a flood of a set is at a place (0 to 1), where none runs over the ground of its own: full about its
 * middle, farther out only along winding valleys, large and small, ever thinner. `u`: how far out, a share of its reach.
 * (`fields-gl.ts` has the same.)
 */
export function armsAt(n: number, x: number, y: number, u: number): number {
  const wind = 0.22 * shapeNoise(2.6 * x + 4.4, 2.6 * y + 8.8, seedHash(n, 16)), valley = (k: number, m: number) => 1 - Math.min(1, 3.2 * Math.abs(shapeNoise(k * (x + wind) + m, k * (y - wind) - m, seedHash(n, 14 + (k > 2 ? 1 : 0)))));
  return smooth01((1.5 * (1 - u) + 0.85 * valley(1.5, 3.1) + 0.4 * valley(3.7, 7.7) - 1.1) / 0.55);
}
/** How many patches across a patchy circle's radius (about): the scale of the noise its arrival is drawn from. */
export const PATCH_SCALE = 3;

/**
 * A source of `ways: 4` at an age, for all its places: `t` its age and `grow` the days it grows, both counted in the
 * time one place takes to come on (its rise; at least a small share of its growing, so that a front is never a hard
 * line); `gone` how far its leaving has got (0 to 1: fast at first, slower after, done when it has faded).
 */
export function waysAt(s: Pick<FieldSource, 'rise' | 'grow' | 'hold' | 'decay'>, age: number): { t: number; grow: number; gone: number } {
  const front = Math.max(s.rise, 0.06 * s.grow);
  const k = age <= s.rise + s.hold ? 1 : s.decay > 0 ? 0.5 ** ((age - s.rise - s.hold) / s.decay) : 0;
  return { t: front > 0 ? age / front : age >= 0 ? 1e6 : -1, grow: front > 0 ? s.grow / front : 0, gone: k >= 1 ? 0 : k < FADED ? 1 : (1 - Math.sqrt(k)) / (1 - Math.sqrt(FADED)) };
}
/**
 * What the drawing is given of a source of `ways: 4` at an age (null: one of the ways before, a ring, or a spread): its
 * full size, its strength at its height (a plume's rising as a whole in its first hours), and `waysAt`'s numbers with
 * how patchy its coming is.
 */
export function waysDrawn(s: FieldSource, age: number): { radius: number; value: number; ways: [number, number, number, number]; life?: [number, number] } | null {
  if (s.ways !== 4 || s.form !== 2 || s.shape === 'ring' || s.shape === 'spread') return null;
  // (D13007: each place by itself: its age, the days it runs and those a place takes to come on; and how long one lasts.)
  if (s.lives) return { radius: s.radiusKm, value: s.intensity, ways: [age, s.grow, s.rise, s.dress === 'lava' || s.dress === 'crust' ? -2 : -1], life: [s.hold, s.decay] };
  // (D13008: dried land: how hard it bears on all its places at this age, and -4.)
  if (dries(s)) return { radius: s.radiusKm, value: s.intensity, ways: [dryShare(s, age), 0, 0, -4] };
  const w = waysAt(s, age), plume = s.shape === 'plume' && s.windKmPerDay > 0;
  return { radius: s.radiusKm, value: s.intensity * (plume && age < s.rise ? strengthAt(s, age) : 1), ways: [w.t, w.grow, w.gone, plume ? 0 : s.arms ? -3 : s.patches ?? 0] };
}
/** How far a place has come on (0 to 1), its arrival `a` (see `placeAt`), and how many times sooner than usual (1). */
export const comeShare = (w: { t: number; grow: number }, a: number, by = 1) => smooth01((w.t - w.grow * a) * by);
/** (D13007) How much sooner the heart of a dressed drought comes on, so that a first pale tint is there within the month. */
const sooner = (a: number) => 1 + 0.8 * (1 - Math.min(1, a / 0.12));
/** (D13007) How far the heart of a dressed drought has come on (0 to 1): the first of it that is to be seen. */
export const heartShare = (s: Pick<FieldSource, 'rise' | 'grow' | 'hold' | 'decay'>, age: number): number => comeShare(waysAt(s, age), 0, sooner(0));
/**
 * (D13008) A drought dressed as dried land (the Realistic look) does not travel over its area: it bears on all of it at
 * once, ever harder over the days it comes on, and each place dries when that passes what the place withstands, which
 * the drawing reads from the land itself (`render-engine/disaster-dress.ts`: low plains and sunny slopes first, valleys,
 * river banks and high ground last). It leaves the same way backwards. Its value at a place is how hard it bears there.
 */
export const dries = (s: Pick<FieldSource, 'ways' | 'form' | 'shape' | 'dress'>): boolean => s.ways === 4 && s.form === 2 && s.shape === 'circle' && s.dress === 'dry';
/** (D13008) How hard such a drought bears at an age (0 to 1): rising over the days it comes on, quickly at first; falling as it leaves. */
export function dryShare(s: Pick<FieldSource, 'rise' | 'grow' | 'hold' | 'decay'>, age: number): number {
  if (!(age >= 0)) return 0;
  return c01(age / Math.max(1e-6, s.grow + s.rise)) ** 0.7 * (1 - waysAt(s, age).gone);
}
/** (D13008) How hard it must bear before the first land pales (about: plains at its middle), and before most of it has. */
export const DRY_FIRST = 0.1, DRY_MOST = 0.37;
/** (D13008) How flat its bearing lies over its area: it falls off as the distance from its middle to twice this power. */
export const DRY_FLAT = 1.1;
/** Whether a place has come at all (0 to 1, soon 1): what an outline of where it lies goes by. */
export const seenShare = (w: { t: number; grow: number }, a: number) => smooth01(8 * (w.t - w.grow * a));
/** How much of a place is left as the whole leaves (1 to 0), its staying power `g`: gone place by place, and a little paler all over. */
export function stayShare(gone: number, g: number, band = LEAVE_BAND): number {
  if (gone <= 0) return 1;
  const l = band + (1 - band) * g;
  return (1 - smooth01((gone - (l - band)) / band)) * (1 - 0.5 * gone);
}
/** As `stayShare`, for an outline of where it still lies: all there, or gone. */
export function stayEdge(gone: number, g: number): number {
  if (gone <= 0) return 1;
  const l = LEAVE_BAND + (1 - LEAVE_BAND) * g;
  return 1 - smooth01((gone - (l - 0.5 * LEAVE_BAND)) / (0.5 * LEAVE_BAND));
}
/**
 * (D13007) How much of a place is there `la` days after a fire or lava came to it (0 to 1): it comes on over the rise,
 * holds, and goes by its staying power `g`, as a spread's places do (`fields-gl.ts`).
 */
export function placeLife(s: Pick<FieldSource, 'rise' | 'hold' | 'decay' | 'dress'>, la: number, g: number): number {
  if (!(la > 0)) return 0;
  const end = s.rise + s.hold, k = la <= end ? 1 : s.decay > 0 ? 0.5 ** ((la - end) / s.decay) : 0, come = s.rise > 0 ? smooth01(la / s.rise) : 1;
  return come * come * stayShare(k >= 1 ? 0 : k < FADED ? 1 : (1 - Math.sqrt(k)) / (1 - Math.sqrt(FADED)), g, heals(s.dress) ? HEAL_BAND : LEAVE_BAND);
}
/**
 * (D13007) Lava in a set, where none runs over the ground of its own: five tongues out of the vent, one reaching the
 * whole way, each bending by lot. At a place (in radii from the vent, east and north): how far inside a tongue's side it
 * lies (in radii; outside all of them less than nothing) and when it comes there (0 to 1). (`fields-gl.ts` has the same.)
 */
export function tonguesAt(n: number, x: number, y: number): { inside: number; a: number } {
  const turn = 2 * Math.PI * seedNumber(n, 20);
  let inside = 0.1 - Math.hypot(x, y), a = 0;
  for (let i = 0; i < 5; i++) {
    const h = turn + 0.4 * Math.PI * (i + 0.8 * (seedNumber(n, 21 + i) - 0.5)), long = i === 0 ? 1 : 0.35 + 0.6 * seedNumber(n, 26 + i), p = 2 * Math.PI * seedNumber(n, 31 + i);
    const along = x * Math.sin(h) + y * Math.cos(h);
    if (!(along > 0) || along >= long) continue;
    const across = x * Math.cos(h) - y * Math.sin(h) - along * (0.24 * Math.sin(4.3 * along + p) + 0.07 * Math.sin(13 * along + 2.3 * p)), e = along / long, end = Math.max(0, (e - 0.8) / 0.2);
    const d = (0.055 + 0.045 * seedNumber(n, 36 + i)) * (0.75 + 0.8 * e) * Math.sqrt(Math.max(0, 1 - end * end)) - Math.abs(across);
    if (d > inside) { inside = d; a = e ** 1.6; }
  }
  return { inside, a };
}
/** (D13007) A circle whose places each live their own life, at a place: how much of its strength it has there (1 but for its rim), when it comes (0 the first, 1 the last) and its staying power. */
export function livesAt(s: FieldSource, x: number, y: number): { f: number; a: number; g: number } {
  const r = s.radiusKm, { turn, stretch, warp, scale } = shapeOf(s), n = shapeSeed(s);
  if (s.dress === 'lava' || s.dress === 'crust') {
    const t = tonguesAt(n, x / r, y / r);
    return { f: smooth01(t.inside / 0.02 + 0.5), a: t.a, g: c01(0.5 + 1.1 * shapeNoise((6 * x) / r + 2.9, (6 * y) / r + 23.7, seedHash(n, 12))) };
  }
  const ct = Math.cos(turn), st = Math.sin(turn);
  const qx = ((x * ct + y * st) / r) / stretch, qy = ((-x * st + y * ct) / r) * stretch;
  const ux = qx + warp * shapeNoise(qx * scale, qy * scale, seedHash(n, 4)), uy = qy + warp * shapeNoise(qx * scale + 31.7, qy * scale + 11.3, seedHash(n, 5));
  const u2 = ux * ux + uy * uy;
  if (u2 >= 1) return { f: 0, a: 1, g: 0 };
  return { f: smooth01((1 - u2) / 0.12), a: c01(Math.sqrt(u2) * (1 + 0.24 * shapeNoise(qx * 5 * scale + 8.3, qy * 5 * scale + 1.9, seedHash(n, 13)))), g: c01(0.5 + 1.1 * shapeNoise(qx * 6 * scale + 2.9, qy * 6 * scale + 23.7, seedHash(n, 12))) };
}

/** A plume's staying power at a place `a` km along its path `L` km long (D13005): its far end leaves first, its thin places before its thick. */
export function plumeStay(s: FieldSource, a: number, c: number, r: number, L: number): number {
  const { scale } = shapeOf(s), n = shapeSeed(s);
  const along = Math.max(0, Math.min(L, a)), width = r + (s.widen ?? 0.375) * along;
  const px = Math.log(1 + Math.max(0, a) / r) * 1.3 * scale, py = (c / width) * scale;
  return c01(0.75 * (1 - c01(L > 0 ? a / L : 0)) ** 0.8 + 0.25 * c01(0.5 + 0.9 * shapeNoise(2 * px + 7.1, 2 * py, seedHash(n, 7))));
}

/** Segments of a bent plume's path (D362). */
export const PATH_STEPS = 16;
/** A changing wind (D362): its heading (radians from north) `s` km along a plume's path. */
function headingAt(src: FieldSource, sKm: number): number {
  const w = (src.windDeg * Math.PI) / 180, bend = src.bend ?? 0;
  if (!(bend > 0) || !(src.windKmPerDay > 0)) return w;
  const n = shapeSeed(src), v = src.windKmPerDay;
  const l1 = v * (0.6 + 0.8 * seedNumber(n, 7)), l2 = v * (0.25 + 0.3 * seedNumber(n, 8)), p1 = 2 * Math.PI * seedNumber(n, 9), p2 = 2 * Math.PI * seedNumber(n, 10);
  return w + bend * 0.8 * (0.6 * (Math.sin(sKm / l1 + p1) - Math.sin(p1)) + 0.4 * (Math.sin(sKm / l2 + p2) - Math.sin(p2)));
}
/** A plume's path `L` km long, as PATH_STEPS + 1 places (km east and north of its start). */
export function plumePath(src: FieldSource, L: number): Array<[number, number]> {
  const out: Array<[number, number]> = [[0, 0]], ds = L / PATH_STEPS;
  let x = 0, y = 0;
  for (let i = 0; i < PATH_STEPS; i++) {
    const h = headingAt(src, (i + 0.5) * ds);
    x += ds * Math.sin(h); y += ds * Math.cos(h);
    out.push([x, y]);
  }
  return out;
}
/** Where a place (`x` km east, `y` km north of a plume's start) lies along its path and across it (km; across: positive to the right of the wind). */
export function alongAcross(src: FieldSource, L: number, x: number, y: number): [number, number] {
  if (!((src.bend ?? 0) > 0) || !(L > 1e-6)) {
    const w = (src.windDeg * Math.PI) / 180;
    return [x * Math.sin(w) + y * Math.cos(w), x * Math.cos(w) - y * Math.sin(w)];
  }
  const P = plumePath(src, L), ds = L / PATH_STEPS;
  let best = Infinity, a = 0, c = 0;
  for (let j = 0; j < PATH_STEPS; j++) {
    const vx = P[j + 1][0] - P[j][0], vy = P[j + 1][1] - P[j][1], dx = x - P[j][0], dy = y - P[j][1];
    let t = (dx * vx + dy * vy) / (ds * ds);
    if (j > 0) t = Math.max(0, t);
    if (j < PATH_STEPS - 1) t = Math.min(1, t);
    const ex = dx - t * vx, ey = dy - t * vy, e = ex * ex + ey * ey;
    if (e < best) { best = e; a = (j + t) * ds; c = (vy * dx - vx * dy) / ds; }
  }
  return [a, c];
}

/**
 * The value (0 to about 1.35) of a plume of the shapes of D362, at `a` km along its path and `c` across: widening as
 * it goes, its edges and its front uneven, thicker and thinner along it; its eddies larger the farther it has gone.
 */
export function plumeAt(s: FieldSource, a: number, c: number, r: number, L: number): number {
  const { plumeWarp: warp, scale } = shapeOf(s), n = shapeSeed(s);
  const along = Math.max(0, Math.min(L, a)), width = r + (s.widen ?? 0.375) * along, front = r + 0.3 * L;
  const px = Math.log(1 + Math.max(0, a) / r) * 1.3 * scale, py = (c / width) * scale;
  const c2 = c + warp * width * (0.7 * shapeNoise(px, 0.5, seedHash(n, 4)) + 0.5 * shapeNoise(px, py, seedHash(n, 5)));
  // (Its front ragged on the scale of its front; its tail only on its own width's, D364: else streaks reached upwind.)
  const a2 = a + warp * (r + (front - r) * Math.max(0, Math.min(1, L > 0 ? a / L : 0))) * shapeNoise(0.5 * px + 3.3, py, seedHash(n, 6));
  const ends = a2 < 0 ? Math.exp(-2 * (a2 / r) ** 2) : a2 > L ? Math.exp(-2 * ((a2 - L) / front) ** 2) : 1;
  // (Patchy, D365: tongues and hot spots, larger the farther out.)
  const patch = s.patchy ? Math.max(0, 1 + 1.8 * s.patchy * shapeNoise(2.3 * px + 1.7, 2.3 * py, seedHash(n, 8))) : 1;
  return Math.exp(-2 * (c2 / width) ** 2) * ends * (r / width) * Math.max(0, 1 + 0.35 * s.noise * shapeNoise(2 * px + 7.1, 2 * py, seedHash(n, 7))) * patch;
}

/**
 * The value of a source at a place (`d` km away, towards `bearing`), `age` days after it starts: its
 * strength times its footprint there. A circle: full at its middle, falling smoothly to nothing at
 * its edge. A plume: from its place downwind, as far as the wind has carried it, widening and
 * thinning as it goes.
 */
export function sourceValue(s: FieldSource, d: number, bearing: number, age: number): number {
  const k = s.lives ? aliveAt(s, age) : strengthAt(s, age);
  if (k <= 0) return 0;
  if (s.ways === 4 && s.form === 2 && s.shape !== 'ring' && s.shape !== 'spread') {
    // (D13005) Place by place: a circle or a line at its full size, each place come as far as it has and left as far.
    const x = d * Math.sin(bearing), y = d * Math.cos(bearing), w = waysAt(s, age);
    if (s.shape === 'plume' && s.windKmPerDay > 0) {
      const L = plumeLength(s, age), [a, c] = alongAcross(s, L, x, y);
      return s.intensity * (age < s.rise ? k : 1) * plumeAt(s, a, c, s.radiusKm, L) * stayShare(w.gone, plumeStay(s, a, c, s.radiusKm, L));
    }
    if (s.lives) { const p = livesAt(s, x, y); return s.intensity * p.f * placeLife(s, age - s.grow * p.a, p.g); }
    if (dries(s)) return s.intensity * placeAt(s, x, y).f * dryShare(s, age);
    const [qx, qy] = s.shape === 'line' ? offLine(s, x, y) : [x, y], p = placeAt(s, qx, qy);
    return s.intensity * p.f * comeShare(w, p.a, dressOf(s) && s.patches ? sooner(p.a) : 1) * stayShare(w.gone, p.g, heals(s.dress) ? HEAL_BAND : LEAVE_BAND);
  }
  const r = s.radiusKm * sizeAt(s, age);
  if (r <= 0) return 0;
  let f: number;
  if (s.shape === 'ring' && s.form === 2) {
    const g = ringAt(s, age);
    return s.intensity * k * g.fade * ringValue(s, g, d);
  }
  if (s.form === 2) {
    const x = d * Math.sin(bearing), y = d * Math.cos(bearing);
    if (s.shape === 'plume' && s.windKmPerDay > 0) {
      const L = plumeLength(s, age), [a, c] = alongAcross(s, L, x, y);
      f = plumeAt(s, a, c, r, L);
    } else if (s.shape === 'line') { const [a, c] = offLine(s, x, y); f = blobAt(s, a, c, r); } else f = blobAt(s, x, y, r);
  } else if (s.shape === 'plume' && s.windKmPerDay > 0) {
    // Along the wind (a) and across it (c), in km on the ground near the source.
    const w = (s.windDeg * Math.PI) / 180, a = d * Math.cos(bearing - w), c = d * Math.sin(bearing - w);
    const L = plumeLength(s, age), along = Math.max(0, Math.min(L, a));
    const width = r * (1 + (1.5 * along) / Math.max(r, 1e-6) * 0.25);
    // (Its front thins out over a distance that grows as it travels.)
    const front = r + 0.3 * L;
    const ends = a < 0 ? Math.exp(-2 * (a / r) ** 2) : a > L ? Math.exp(-2 * ((a - L) / front) ** 2) : 1;
    f = Math.exp(-2 * (c / width) ** 2) * ends * (r / width);
  } else {
    const u = d / (r * edgeAt(s, bearing));
    f = u >= 1 ? 0 : (1 - u * u) ** 2;
  }
  return s.intensity * k * f;
}

/** How far a plume has been carried `age` days after it starts (km): as far as the wind took it, at most `most` (D365). */
export const plumeLength = (s: FieldSource, age: number) => Math.min(s.most ?? Infinity, s.windKmPerDay * Math.max(0, age));

/** A ring spreading out (D364: a shock wave) `age` days after it starts: how far out it is (km), how wide, and how strong (a share: fading as it goes). */
export function ringAt(s: FieldSource, age: number): { at: number; width: number; fade: number; spacing: number } {
  const k = s.grow > 0 ? Math.max(0, age) / s.grow : 1;
  const at = s.even ? s.radiusKm * Math.min(k, 1) : s.radiusKm * Math.pow(Math.min(k, 1.6), 0.8);
  const width = (s.widen ?? 1) * (0.03 * s.radiusKm + 0.06 * at);
  return { at, width, fade: Math.max(0, 1 - 0.65 * Math.min(1, k)), spacing: 2.5 * width };
}
/** A ring's value (0 to 1) `d` km from its middle: its crests, each behind the one before and weaker (D366). */
export function ringValue(s: FieldSource, g: { at: number; width: number; spacing: number }, d: number): number {
  let v = 0;
  for (let i = 0; i < (s.crests ?? 1); i++) { const e = (d - (g.at - i * g.spacing)) / g.width; v += 0.75 ** i * Math.exp(-2 * e * e); }
  return v;
}
/** Where a place (`x` km east, `y` km north of a line's middle) lies off the line (D366: a fault): along it past its ends, and across it. */
export function offLine(s: FieldSource, x: number, y: number): [number, number] {
  const w = (s.windDeg * Math.PI) / 180, h = (s.lineKm ?? 0) / 2;
  const a = x * Math.sin(w) + y * Math.cos(w), c = x * Math.cos(w) - y * Math.sin(w);
  return [a - Math.max(-h, Math.min(h, a)), c];
}

/** Where a source lies `age` days after it starts (D364): its place, shifted, and carried by the wind if it drifts ([lon, lat] degrees). */
export function sourcePlace(s: FieldSource, lon: number, lat: number, age: number, radiusKm = R): [number, number] {
  const w = (s.windDeg * Math.PI) / 180, go = (s.drift ?? 0) * Math.max(0, age);
  const east = (s.shift?.[0] ?? 0) + go * Math.sin(w), north = (s.shift?.[1] ?? 0) + go * Math.cos(w);
  if (!east && !north) return [lon, lat];
  // (Along the great circle, as far as it has gone, the way it went.)
  const d = Math.hypot(east, north) / radiusKm, b = Math.atan2(east, north), r = Math.PI / 180, p1 = lat * r;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = lon * r + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [((((l2 / r) + 540) % 360) - 180), p2 / r];
}

/**
 * How many widths out a plume's value is still seen (D362): where it has fallen to `1 / ratio` of its value in the
 * middle, `ratio` its value there over the least that shows (at least 1.6, as before). A strong plume is seen farther
 * out than a weak one: boxes cut to a fixed 1.6 cut strong plumes off in straight lines (D361).
 */
export const plumeSpan = (ratio = 0) => Math.max(1.6, Math.sqrt(Math.log(Math.max(1, 1.35 * ratio)) / 2));

/** How far from its place a source can reach at `age` (km): beyond, its value is nothing (a plume: none seen, `ratio` as in plumeSpan). */
export function sourceReach(s: FieldSource, age: number, ratio = 0): number {
  if (s.shape === 'ring' && s.form === 2) { const g = ringAt(s, age); return g.at + 1.6 * g.width; }
  // (D13005: a circle of `ways: 4` lies at its full size from the start.)
  const r = s.radiusKm * (s.ways === 4 && s.form === 2 && age >= 0 ? 1 : sizeAt(s, age));
  if (s.shape === 'plume' && s.windKmPerDay > 0) {
    const L = plumeLength(s, age), k = plumeSpan(ratio * (1 + 1.8 * (s.patchy ?? 0))), w = s.form === 2 ? shapeOf(s).plumeWarp : 0, front = r + 0.3 * L;
    // (Along its path to its front and beyond it, and across it to its widest.)
    return Math.max(1.6 * L + 3 * r, L + (k + w) * front + (r + (s.widen ?? 0.375) * L) * (k + 1.2 * w));
  }
  if (s.form === 2) { const { stretch, warp } = shapeOf(s); return r * stretch * (1 + 1.42 * warp) + (s.shape === 'line' ? (s.lineKm ?? 0) / 2 : 0); }
  return r * (1 + 0.45 * s.noise);
}

/**
 * The box (west, south, east, north, degrees) a plume's value lies in at `age` (D233), fitted to the plume, long and
 * narrow, where `sourceReach` gives a circle as wide as it is long: along its path from a little behind its place to a
 * little beyond its front, and across it to where its value has all but gone (`ratio` as in plumeSpan, D362: farther for
 * a stronger plume). Null for a circle, or where a flat reckoning will not do (a plume thousands of km long, or near a
 * pole): then the circle's box.
 */
export function plumeBounds(s: FieldSource, age: number, lon: number, lat: number, radiusKm = R, ratio = 0): [number, number, number, number] | null {
  if (s.shape !== 'plume' || !(s.windKmPerDay > 0)) return null;
  const r = s.radiusKm * sizeAt(s, age), L = plumeLength(s, age);
  const k = plumeSpan(ratio * (1 + 1.8 * (s.patchy ?? 0))), w = s.form === 2 ? shapeOf(s).plumeWarp : 0, front = r + 0.3 * L;
  const behind = (k + w) * r + w * front, ahead = (k + w) * front, half = (along: number) => (r + (s.form === 2 ? s.widen ?? 0.375 : 0.375) * along) * (k + 1.2 * w);
  if (L + ahead + half(L) > 2500 || Math.abs(lat) > 70) return null;
  const kDeg = 180 / Math.PI / radiusKm, cosLat = Math.cos((lat * Math.PI) / 180);
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  // (Each place with room across the plume's way there, `h` its heading: as far either side as it is wide.)
  const add = (x: number, y: number, pad: number, h: number) => {
    for (const k2 of [-1, 1]) {
      const X = lon + ((x + k2 * pad * Math.cos(h)) * kDeg) / cosLat, Y = lat + (y - k2 * pad * Math.sin(h)) * kDeg;
      west = Math.min(west, X); east = Math.max(east, X); south = Math.min(south, Y); north = Math.max(north, Y);
    }
  };
  // Its path (straight, or bending with a changing wind).
  const h0 = (s.windDeg * Math.PI) / 180;
  const P = s.form === 2 && (s.bend ?? 0) > 0 && L > 1e-6 ? plumePath(s, L) : Array.from({ length: 5 }, (_, i) => { const a = (L * i) / 4; return [a * Math.sin(h0), a * Math.cos(h0)] as [number, number]; });
  const heading = (i: number) => { const j = Math.min(i, P.length - 2); return P.length > 1 && (P[j + 1][0] !== P[j][0] || P[j + 1][1] !== P[j][1]) ? Math.atan2(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) : h0; };
  P.forEach(([x, y], i) => { const a = (L * i) / (P.length - 1); add(x, y, half(a), heading(Math.max(0, i - 1))); add(x, y, half(a), heading(i)); });
  // Behind its start and beyond its front, along the first and the last of its path.
  const [x1, y1] = P[P.length - 1], hl = heading(P.length - 2);
  add(-behind * Math.sin(h0), -behind * Math.cos(h0), half(0), h0);
  add(x1 + ahead * Math.sin(hl), y1 + ahead * Math.cos(hl), half(L), hl);
  return [west, south, east, north];
}

/**
 * When a source started, at moment `t`: the start of the run of its shapes in force at `t` (moving
 * it does not start it again); null when it does not exist at `t`.
 */
export function onsetOf(history: Array<{ t: Instant; parts: number[][] | null }>, t: Instant, compare: (a: Instant, b: Instant) => number): Instant | null {
  let k = -1;
  for (let i = 0; i < history.length; i++) if (compare(history[i].t, t) <= 0) k = i; else break;
  if (k < 0 || !history[k].parts) return null;
  while (k > 0 && history[k - 1].parts) k--;
  return history[k].t;
}

/** A source in force at a moment, as drawn: where, how (its settings), how old (days) and how strong (share of its peak). */
export interface ActiveSource { id: string; name: string; lon: number; lat: number; source: FieldSource; age: number; strength: number; /** How many it stands for (D233: one of a scatter drawn for several); absent, one. */ weight?: number }

interface FieldWorld {
  get(table: 'layer', id: string): { style: string } | undefined;
  get(table: 'feature', id: string): { id: string; name: string; style: string } | undefined;
}
interface FieldEngine {
  featuresAt(layerId: string, t: Instant): Array<{ feature: string; parts: number[][]; since: Instant }>;
  featureHistory(featureId: string): Array<{ t: Instant; parts: number[][] | null }>;
}
/** A condition's settings as read, with what is worked out from them once: a scatter's sizes, and each of its sources. */
interface Read { type: FieldType; source: FieldSource; sizes?: FieldSource[]; own?: FieldSource[] }
const parsed = new WeakMap<object, Read>();

/**
 * The settings of a scattered source's disasters (D233), one for each step of size: its reach and strength scaled,
 * a circle where the source spreads over the terrain (thousands of those could not each be worked out), and an
 * uneven edge of its own.
 */
/**
 * (D13005) One of many at once that would spread over the terrain (a fire, lava, a flood) is drawn as a shape of its
 * own this share of its reach across: a spread covers only part of the circle it may reach, and hundreds of whole
 * circles ran into one very large area.
 */
export const SET_SPREAD = 0.45;
function scatterSizes(src: FieldSource): FieldSource[] {
  const sc = src.scatter!, out: FieldSource[] = [];
  for (let k = 0; k < SIZE_STEPS; k++) {
    const f = sizeFactors(sc, k);
    // (In the shapes before D362, their wind steady: thousands at once draw fast enough only so. Each step of size still
    // has an edge of its own, and they keep where they lie.)
    // (D13005) Of `ways: 4`: in the shapes of D362, each of them its own (its seed is given it where it is drawn).
    if (src.ways === 4) { out.push({ ...src, scatter: undefined, shape: src.shape === 'spread' ? 'circle' : src.shape, radiusKm: src.radiusKm * f.reach * (src.shape === 'spread' ? SET_SPREAD : 1), intensity: src.intensity * f.strength, ...(src.shape === 'spread' && dressOf(src) ? (src.spread === 'flood' ? { arms: true as const } : { lives: true as const }) : {}) }); continue; }
    out.push({ ...src, scatter: undefined, form: undefined, bend: undefined, shape: src.shape === 'spread' ? 'circle' : src.shape, radiusKm: src.radiusKm * f.reach, intensity: src.intensity * f.strength, seed: src.seed + k * 7919 });
  }
  return out;
}

/**
 * A condition `age` days after it began, as the sources it comes to: itself, or each of a scatter's that has begun (at
 * most `most` of them drawn, each standing for several); none once it has faded. `shown` (D13007): how old each is to
 * be shown, by its own age (a slow disaster whose life plays on the screen, a look being tried).
 */
function addSources(out: ActiveSource[], id: string, name: string, lon: number, lat: number, p: Read, age: number, most: number, shown?: (age: number) => number): void {
  // Many at once (D233): each of the scattered disasters in force, at its own place, size and moment.
  if (p.source.scatter) {
    const sizes = p.sizes ?? (p.sizes = scatterSizes(p.source)), items = scatterItems(p.source.scatter);
    // (More than `most` of them, as drawing allows: every so many of them, each standing for as many; they were laid out
    // at random, so those taken are spread as evenly as the rest.)
    const every = Math.max(1, Math.ceil(items.length / Math.max(1, most))), gone = scatterOut(p.source.scatter);
    for (let j = 0; j < items.length; j += every) {
      // (D13009: one taken out of the set is a thing of its own.)
      if (gone?.has(j)) continue;
      const it = items[j], since = age - it.delay;
      // (D13008: one yet to begin is asked for too where a life is shown on the screen; it says whether it is seen.)
      if (since < 0 && !shown) continue;
      const own = shown ? shown(since) : since;
      if (!(own >= 0)) continue;
      let src = sizes[it.size];
      // (D13007: `aliveAt`, a circle's liveliest place; the same as before for every other.)
      const strength = aliveAt(src, own);
      if (strength <= 0) continue;
      // (D13005) Each its own shape: no two of a set alike.
      if (src.ways === 4) src = (p.own ??= [])[j] ??= { ...src, seed: (src.seed + 7919 * (j + 1)) % 1e9 };
      out.push({ id: `${id}#${j}`, name, lon: it.lon, lat: it.lat, source: src, age: own, strength, ...(every > 1 ? { weight: every } : {}) });
    }
    return;
  }
  const own = shown && age >= 0 ? shown(age) : age, strength = aliveAt(p.source, own);
  if (strength > 0) out.push({ id, name, lon, lat, source: p.source, age: own, strength });
}
const readOnce = new WeakMap<FieldSource, Read>();
/** (D13007) One condition's sources `age` days after it began, each shown as old as `shown` says (see `addSources`). */
export function sourcesShown(id: string, name: string, type: FieldType, source: FieldSource, lon: number, lat: number, age: number, most: number, shown: (age: number) => number): ActiveSource[] {
  let p = readOnce.get(source);
  if (!p) { p = { type, source }; readOnce.set(source, p); }
  const out: ActiveSource[] = [];
  addSources(out, id, name, lon, lat, p, age, most, shown);
  return out;
}

/**
 * The sources of a field layer in force at moment `t` (placed, and not yet faded), each with its age
 * and strength. `compare` orders moments (core-time's).
 */
export function activeSources(world: FieldWorld, engine: FieldEngine, layerId: string, t: Instant, compare: (a: Instant, b: Instant) => number, mostScattered = Infinity): ActiveSource[] {
  const layer = world.get('layer', layerId);
  if (!layer) return [];
  const type = fieldLayerStyleOf(layer.style).type, out: ActiveSource[] = [];
  for (const fa of engine.featuresAt(layerId, t)) {
    const f = world.get('feature', fa.feature);
    if (!f || !fa.parts.length) continue;
    // (Each row's settings read once: a changed source is a new row.)
    let p = parsed.get(f);
    if (!p || p.type !== type) {
      let own: Record<string, unknown> = {};
      try { own = JSON.parse(f.style || '{}') ?? {}; } catch { own = {}; }
      p = { type, source: fieldSourceOf(own.source, type) };
      parsed.set(f, p);
    }
    if (p.source.hidden) continue;
    const onset = onsetOf(engine.featureHistory(fa.feature), t, compare) ?? fa.since;
    addSources(out, f.id, f.name, fa.parts[0][0], fa.parts[0][1], p, daysBetween(onset, t), mostScattered);
  }
  return out;
}

/** A field layer's value at a place (the sum of its sources there), on a planet of `radiusKm`. */
export function fieldValueAt(sources: ActiveSource[], lon: number, lat: number, radiusKm = R): number {
  let v = 0;
  for (const s of sources) {
    const [d, b] = distanceBearing(sourcePlace(s.source, s.lon, s.lat, s.age, radiusKm), [lon, lat], radiusKm);
    if (d <= sourceReach(s.source, s.age, 1e6)) v += sourceValue(s.source, d, b, s.age) * (s.weight ?? 1);
  }
  return v;
}

/** The colour (red, green, blue 0-255, opacity 0-1) of a value on a field's ramp. */
export function rampColour(type: FieldType, value: number): [number, number, number, number] {
  const { ramp, full } = FIELD_TYPES[type], x = Math.max(0, value / full);
  if (x <= ramp[0][0]) return [ramp[0][1], ramp[0][2], ramp[0][3], ramp[0][4]];
  for (let i = 1; i < ramp.length; i++) {
    if (x <= ramp[i][0]) {
      const a = ramp[i - 1], b = ramp[i], u = (x - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u, a[4] + (b[4] - a[4]) * u];
    }
  }
  const z = ramp[ramp.length - 1];
  return [z[1], z[2], z[3], z[4]];
}
