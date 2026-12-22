// (D6012) The moods of "Deep space": six ways the same map can feel, one click each. A mood is no drawing of its own
// and no theme: it writes a handful of the look's settings in one step (one Undo), and every one of them can then be
// adjusted like anything else. "Natural" is the look as it was designed (the values of space-fields.ts).
// The trial's values for cold, warm, less and more dust: docs/research/star-maps/looks/BUILD.md, part 3.
import type { LookValue, LookValues } from './fields.ts';
import { SPACE_VALUES } from './space-fields.ts';

export interface SpaceMood { id: string; name: string; /** What is seen, in a line. */ note: string; /** What it sets otherwise than the design. */ values: LookValues }

export const SPACE_MOODS: SpaceMood[] = [
  { id: 'natural', name: 'Natural', note: 'The look as designed: grey-blue dust, warm where it is thick, bluish star light', values: {} },
  {
    id: 'cold', name: 'Cold', note: 'Blue dust and steel light, deep blue shadows',
    values: {
      'mood.shadows': '#c7deff', 'mood.lights': '#e9f5ff', 'mix.dustTint': '#b3d5ff', 'mix.light': 1.75, 'light.blue': 1.25,
      'sky.glowColour': '#b4c8ff', 'dust.glowColour': '#eef4ff', 'dust.thick': '#dfe6f2', 'light.redden': 0.15, 'lens.saturation': 1.12,
    },
  },
  {
    id: 'warm', name: 'Warm', note: 'Amber dust and golden light, brown shadows',
    values: {
      'mood.shadows': '#ffe4d9', 'mood.lights': '#fff5e7', 'mix.dustTint': '#ffd3b5', 'light.tint': '#fff0d9', 'light.blue': 0.35,
      'sky.glowColour': '#ffdcc0', 'dust.glowColour': '#fff0df', 'dust.thin': '#f2d9c4', 'dust.thick': '#f5d6b4', 'light.redden': 0.6, 'dust.glow': 1.7,
    },
  },
  {
    id: 'clear', name: 'Clear', note: 'Thin veils of dust, a crowded far sky, crisp stars',
    values: {
      'dust.amount': 0.5, 'dust.from': 0.5, 'dust.knots': 0.5, 'dust.opacity': 1, 'sky.stars': 1.45, 'sky.gain': 1.25, 'sky.glow': 0.75,
      'mix.light': 1.9, 'lens.bloom': 0.8, 'lens.grain': 0.6, 'lens.corners': 0.16, 'mood.shadows': '#edf2ff',
    },
  },
  {
    id: 'heavy', name: 'Heavy', note: 'Thick dark banks with deep shadows; the stars burn through',
    values: {
      'dust.amount': 2, 'dust.from': 0.42, 'dust.knots': 1.5, 'dust.opacity': 1.7, 'dust.glow': 1.15, 'light.shadow': 1.6, 'light.relief': 0.8, 'dust.relief': 0.8,
      'sky.stars': 0.8, 'sky.glow': 0.7, 'mix.light': 2, 'lens.corners': 0.34, 'lens.bloom': 1.2, 'mood.shadows': '#ddedff',
    },
  },
  {
    id: 'dawn', name: 'Dawn', note: 'A pale, soft light from one side; rose dust against it',
    values: {
      'sky.side': 1.6, 'sky.glowColour': '#ffd9c8', 'sky.glow': 1.3, 'dust.side': 180, 'dust.sideMore': 0.75, 'dust.glow': 2.6, 'dust.glowColour': '#ffe6d6',
      'dust.relief': 0.85, 'dust.thin': '#ffd2c8', 'dust.thick': '#ecd8c6', 'dust.amount': 1, 'mix.light': 1.1, 'light.blue': 0.6,
      'mood.shadows': '#e6e7ff', 'mood.lights': '#fff5e9', 'lens.bloom': 1.35, 'lens.corners': 0.14, 'lens.saturation': 1,
    },
  },
];
export const MOOD_BY_ID = new Map(SPACE_MOODS.map((m) => [m.id, m]));

/** Every setting some mood writes: choosing a mood sets all of these (to its own value, or back to the design's). */
export const MOOD_KEYS: string[] = [...new Set(SPACE_MOODS.flatMap((m) => Object.keys(m.values)))];

/** The complete values of a mood: its own, and the design's for everything another mood would have set. */
export function moodValues(mood: SpaceMood): LookValues {
  return Object.fromEntries(MOOD_KEYS.map((k) => [k, mood.values[k] ?? SPACE_VALUES[k]]));
}

const same = (a: LookValue | undefined, b: LookValue | undefined): boolean => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 : String(a).toLowerCase() === String(b).toLowerCase());

/**
 * What choosing a mood writes on a map: each of the moods' settings at the mood's value; where that is the theme's
 * own value the map's change is taken away instead (undefined), so that nothing is marked as changed without cause.
 * Everything no mood touches (the cloud size, the arrangement, the stars' brightness, the quality…) stays the user's.
 */
export function moodPatch(mood: SpaceMood, themeValues: LookValues): Record<string, LookValue | undefined> {
  const want = moodValues(mood);
  return Object.fromEntries(MOOD_KEYS.map((k) => [k, same(want[k], themeValues[k]) ? undefined : want[k]]));
}

/** The mood a look is in (every one of the moods' settings at that mood's value), or null once any was adjusted. `get`: the look's value of a setting. */
export function moodOf(get: (key: string) => LookValue | undefined): SpaceMood | null {
  return SPACE_MOODS.find((m) => { const want = moodValues(m); return MOOD_KEYS.every((k) => same(get(k), want[k])); }) ?? null;
}
