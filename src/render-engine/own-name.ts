// Names in letters of their own (D7008): a city's, a person's, an area's, a line's, a point's. What is not set comes
// from the letters names of that kind are written in today; a name nothing is set for is drawn as it always was. One
// reading for the renderer, the panels and the pictures of looks. Pure.
import { effectListOf } from './country-look.ts';
import { DEFAULT_LABEL_STYLE, resolveLabelStyle, type CityStyle, type CountryLabel, type LabelStyle } from './label-style.ts';

/** The settings of a name that are its letters: not whether it shows, what it says or where it stands. */
export const LETTER_KEYS = ['font', 'weight', 'italic', 'uppercase', 'letterSpacing', 'color', 'haloColor', 'haloWidth', 'sizeScale', 'opacity', 'effects'] as const;
/** Settings of a name each thing keeps for itself: no look and no layer gives them. */
export const NAME_OWN_KEYS: readonly string[] = ['hidden', 'text', 'at', 'angle'];

/** The letters set in one or more labels, the later ones winning (null: none set at all). */
export function lettersIn(...labels: Array<CountryLabel | null | undefined>): Partial<LabelStyle> | null {
  let out: Record<string, unknown> | null = null;
  for (const l of labels) if (l) for (const k of LETTER_KEYS) { const v = l[k]; if (v !== undefined && v !== null) (out ??= {})[k] = v; }
  return out as Partial<LabelStyle> | null;
}

/** The letters a kind of name is written in where nothing is set. `edge`: the outline's width in design pixels. */
export interface NameBase { font: string; stack: string; weight: number; italic: boolean; color: string; haloColor: string; edge: number }

export const FEATURE_NAME: NameBase = { font: 'Georgia', stack: '"Georgia", "Times New Roman", serif', weight: 600, italic: true, color: '#f4efe6', haloColor: 'rgba(10,16,24,0.85)', edge: 3.5 };
/** (Its outline grows with the marker: `k`, the size of people at this zoom.) */
export const personName = (k = 1): NameBase => ({ font: 'Segoe UI', stack: '"Segoe UI"', weight: 600, italic: false, color: '#ffffff', haloColor: 'rgba(10,16,24,0.85)', edge: 4 * k });
export const cityName = (cs: CityStyle, weight = 600, color: string = cs.color): NameBase => ({ font: cs.font, stack: `"${cs.font.replace(/["\\]/g, '')}", Roboto`, weight, italic: false, color, haloColor: cs.haloColor, edge: cs.haloWidth });
/** A kind's name's size at a scale of a region, design pixels: for its outline as a share of it, and for pictures. */
export const NAME_SIZE = { city: 12, person: 20, feature: 15 } as const;

/** Those letters as a complete style, for a page or a picture (the outline a share of the size, as countries' names keep it). */
export function baseLetters(b: NameBase, size: number): LabelStyle {
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(b.haloColor), hex = m ? `#${[1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join('')}` : b.haloColor;
  return { ...DEFAULT_LABEL_STYLE, font: b.font, weight: b.weight, italic: b.italic, color: b.color, haloColor: hex, haloWidth: Math.round((100 * b.edge) / size) / 100, sizeScale: 1 };
}

/** A name to be written in letters of its own. `edge`: its outline in design pixels (null: a share of its size, as set). */
export interface OwnName { style: LabelStyle; edge: number | null }

/** A name's letters over those of its kind (null: nothing set, it is written as ever). */
export function ownName(base: NameBase, ...labels: Array<CountryLabel | null | undefined>): OwnName | null {
  const set = lettersIn(...labels);
  if (!set) return null;
  const { effects, ...rest } = set;
  const style = resolveLabelStyle({ font: base.stack, weight: base.weight, italic: base.italic, color: base.color, haloColor: base.haloColor, haloWidth: 0 }, rest);
  const worn = effects ? effectListOf(effects) : [];
  if (worn.length) style.effects = worn;
  return { style, edge: set.haloWidth === undefined ? base.edge : null };
}

/** What a name says: its own text where one is written. */
export const saidBy = (name: string, label: CountryLabel | null | undefined): string => label?.text?.trim() || name;

const labels = new Map<string, CountryLabel | null>();
/** The name's settings in a stored style (read once for each text). */
export function labelOf(style: string | null | undefined): CountryLabel | null {
  if (!style || !style.includes('"label"')) return null;
  let v = labels.get(style);
  if (v === undefined) {
    try { const l = (JSON.parse(style) as { label?: unknown } | null)?.label; v = l && typeof l === 'object' && !Array.isArray(l) ? l as CountryLabel : null; } catch { v = null; }
    if (labels.size > 6000) labels.clear();
    labels.set(style, v);
  }
  return v;
}

/** The boxes along a name `w` by `h` about x, y turned by `angle` degrees: several small ones, so that a slanting name takes only its own room. */
export function boxesAlong(x: number, y: number, w: number, h: number, angle: number): Array<[number, number, number, number]> {
  if (!angle) return [[x - w / 2, y - h / 2, x + w / 2, y + h / 2]];
  const a = (angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), n = Math.max(1, Math.min(40, Math.ceil(w / Math.max(1, h)))), d = w / n;
  const hw = (Math.abs(d * c) + Math.abs(h * s)) / 2, hh = (Math.abs(d * s) + Math.abs(h * c)) / 2;
  return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) * d - w / 2, X = x + t * c, Y = y + t * s; return [X - hw, Y - hh, X + hw, Y + hh] as [number, number, number, number]; });
}
