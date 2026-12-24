// (D6015) The Command table's plain arithmetic: the line of the map's own facts in its header, the glow of a lit
// screen, the hatching's directions, a blip's size, the boxed tag of a power's name. No drawing here
// (render-engine/star-command.ts draws), so that the tests can check every word and number.
import type { LookReader } from './frame-room.ts';
import { rgbOf, hexOf, isHex, type RGB } from './colour.ts';

const num = (v: unknown, or = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : or);

/**
 * How strongly bright strokes bloom, as on a lit screen (`screen.glow`): only a look whose ground is a display
 * (`space.kind`: screen) has it. 0: every stroke is crisp.
 */
export function screenGlow(get: LookReader): number {
  return get('space.kind') === 'screen' ? Math.max(0, Math.min(1, num(get('screen.glow')))) : 0;
}

export interface MapFacts {
  /** The map's radius in light-years. */
  radiusLy?: number;
  /** How many powers hold ground at the moment shown. */
  powers?: number;
  /** How many stars the map shows. */
  stars?: number;
  /** The date shown, already written out; '' or absent where the map has no dates. */
  date?: string;
}

/**
 * The map's own facts, each as one short entry: "RADIUS 50 LY", "3 POWERS", "120 STARS", the date. Only what is
 * known is written, and nothing else is ever added: no status words, no codes.
 */
export function mapFacts(f: MapFacts): string[] {
  const out: string[] = [];
  if (f.radiusLy !== undefined && Number.isFinite(f.radiusLy) && f.radiusLy > 0) out.push(`RADIUS ${Number(f.radiusLy.toFixed(1))} LY`);
  if (f.powers !== undefined && f.powers > 0) out.push(`${f.powers} POWER${f.powers === 1 ? '' : 'S'}`);
  if (f.stars !== undefined && f.stars >= 0) out.push(`${f.stars} STAR${f.stars === 1 ? '' : 'S'}`);
  if (f.date && f.date.trim()) out.push(f.date.trim().toUpperCase());
  return out;
}

/** The directions hatching can run in (`hatch.angle`), in degrees on the picture: 45 rises to the right. */
export const HATCH_ANGLES = [45, -45, 0, 90] as const;

/** The hatching's direction for a power's own ground, and for the ground it holds of another (or disputes): always across the first. */
export function hatchAngles(angle: number): { own: number; other: number } {
  const own = HATCH_ANGLES.includes(angle as (typeof HATCH_ANGLES)[number]) ? angle : 45;
  return { own, other: own === 0 ? 90 : own === 90 ? 0 : -own };
}

/** The distance between two hatch lines on the picture (whole pixels, so that the lines stay even): `gap` sheet points at `unit` pixels a point. */
export function hatchPeriod(gap: number, unit: number): number {
  return Math.max(3, Math.round(gap * unit));
}

/** The half-size of each blip, in design pixels, before the look's own sizes. */
export const BLIP = { faint: 2.1, middle: 2.7, bright: 3.3, major: 4, capital: 4.8 };

/**
 * The half-size of a star's blip: by its standing and, for an ordinary star, by its true brightness in three steps
 * (0 faint, 1 middle, 2 bright; `contrast` 0 makes them one size).
 */
export function blipRadius(rank: number, step: 0 | 1 | 2, contrast: number, capitalSize: number, majorSize: number): number {
  if (rank === 2) return BLIP.capital * capitalSize;
  if (rank === 1) return BLIP.major * majorSize;
  const base = step === 2 ? BLIP.bright : step === 1 ? BLIP.middle : BLIP.faint;
  return Math.max(1.2, BLIP.middle + (base - BLIP.middle) * contrast);
}

/** How far out a blip's corner brackets stand, and how long each arm is, for a blip of half-size `r`. */
export function bracketOf(r: number): { reach: number; arm: number } {
  return { reach: r * 1.95 + 1.6, arm: r * 0.85 + 0.8 };
}

export interface TagBox { w: number; h: number; padX: number; bar: number; gap: number; text: number }

/**
 * The boxed tag of a power's name: its letters `size` high with `spacing` ems between them, a solid bar of the
 * power's colour at its left end. `widths` are the letters' widths in ems.
 */
export function tagBox(widths: number[], size: number, spacing: number): TagBox {
  const gap = Math.max(0, spacing) * size, text = widths.reduce((a, b) => a + b, 0) * size + gap * Math.max(0, widths.length - 1);
  const padX = size * 0.5, bar = Math.max(2, size * 0.3);
  return { w: bar + padX * 2 + text, h: size * 1.62, padX, bar, gap, text };
}

/** A colour with its hue turned by `degrees` round the colour wheel; as light and as strong as it was. Greys stay grey. */
export function hueTurn(colour: string, degrees: number): string {
  const turn = ((degrees % 360) + 360) % 360;
  if (!turn || !isHex(colour)) return colour;
  const [r, g, b] = rgbOf(colour).map((v) => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d < 1e-9) return colour;
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (((h * 60 + turn) % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return hexOf([r1, g1, b1].map((v) => Math.round((v + m) * 255)) as RGB);
}

const turned = new Map<string, string>();

/**
 * One of the display's own colours as it is drawn (`screen.hue`): its hue turned by as many degrees as the look
 * says, so that one setting gives a blue, an amber or a green display while each part's own colour stays what the
 * user set. Only a look whose ground is a display has it; 0: every colour as set. The colours of powers and the
 * warning colours (hazards, range rings, routes) never go through here.
 */
export function displayInk(get: LookReader, colour: string): string {
  if (get('space.kind') !== 'screen') return colour;
  const hue = num(get('screen.hue'));
  if (!hue) return colour;
  const key = `${colour}|${hue}`;
  let out = turned.get(key);
  if (out === undefined) { out = hueTurn(colour, hue); if (turned.size > 400) turned.clear(); turned.set(key, out); }
  return out;
}
