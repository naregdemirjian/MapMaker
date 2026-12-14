// Colour arithmetic for the look of a star map: mixing, lightening and darkening, how different two
// colours look (also to people with the common kinds of colour blindness), and palettes to offer.

export type RGB = [number, number, number];

/** A colour written as #rgb or #rrggbb (anything else gives mid grey). */
export function rgbOf(hex: string): RGB {
  const h = /^#[0-9a-f]{3}$/i.test(hex) ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  if (!/^#[0-9a-f]{6}$/i.test(h)) return [136, 136, 136];
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexOf([r, g, b]: RGB): string {
  const c = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function isHex(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
}

/** `a` mixed towards `b` by t (0: all a, 1: all b). */
export function mix(a: string, b: string, t: number): string {
  const A = rgbOf(a), B = rgbOf(b), k = Math.max(0, Math.min(1, t));
  return hexOf([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]);
}

/** A colour made lighter (tone above 0, towards white) or darker (below 0, towards black); tone runs from −1 to 1. */
export function toned(hex: string, tone: number): string {
  return tone >= 0 ? mix(hex, '#ffffff', tone) : mix(hex, '#000000', -tone);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = rgbOf(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/** How light a colour looks, from 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const linear = (v: number): number => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const encode = (c: number): number => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055);

/** A colour in CIE L*a*b* (D65), where equal distances look about equally different. */
export function labOf(rgb: RGB): [number, number, number] {
  const r = linear(rgb[0]), g = linear(rgb[1]), b = linear(rgb[2]);
  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047), y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b), z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export type Sight = 'full' | 'protan' | 'deutan' | 'tritan';
export const SIGHTS: Sight[] = ['full', 'protan', 'deutan', 'tritan'];
export const SIGHT_WORDS: Record<Sight, string> = { full: 'full colour vision', protan: 'red-blind viewers', deutan: 'green-blind viewers', tritan: 'blue-blind viewers' };

// What a colour looks like without one kind of cone (Machado, Oliveira and Fernandes 2009, severity 1), in linear RGB.
const BLIND: Record<Exclude<Sight, 'full'>, number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

/** A colour as someone with that sight sees it. */
export function seenAs(rgb: RGB, sight: Sight): RGB {
  if (sight === 'full') return rgb;
  const m = BLIND[sight], r = linear(rgb[0]), g = linear(rgb[1]), b = linear(rgb[2]);
  return [encode(m[0] * r + m[1] * g + m[2] * b), encode(m[3] * r + m[4] * g + m[5] * b), encode(m[6] * r + m[7] * g + m[8] * b)].map((v) => Math.max(0, Math.min(255, v))) as RGB;
}

/** How different two colours look to that sight (0: the same; about 2: just noticeable; 100: black against white). */
export function difference(a: string, b: string, sight: Sight = 'full'): number {
  const A = labOf(seenAs(rgbOf(a), sight)), B = labOf(seenAs(rgbOf(b), sight));
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}

/**
 * Below this difference two territories are hard to tell apart at a glance. The second figure is for
 * colours as someone wholly without one kind of cone sees them: that is the worst case of colour
 * blindness, so the bar is set lower (the well-known colour-blind-safe palettes clear it).
 */
export const ALIKE = 16;
export const ALIKE_BLIND = 7;

export interface AlikePair { a: string; b: string; sight: Sight; difference: number }

/**
 * The pairs among these that look too much alike: to everyone, or only to viewers with one kind of
 * colour blindness (the sight that tells them apart worst is given). `pairs` limits the check to
 * those pairs (neighbours); without it every pair is checked.
 */
export function alikePairs(colours: Array<{ id: string; color: string }>, pairs?: Array<[string, string]>): AlikePair[] {
  const by = new Map(colours.map((c) => [c.id, c.color]));
  const list: Array<[string, string]> = pairs ?? colours.flatMap((x, i) => colours.slice(i + 1).map((y) => [x.id, y.id] as [string, string]));
  const out: AlikePair[] = [];
  for (const [a, b] of list) {
    const ca = by.get(a), cb = by.get(b);
    if (!ca || !cb || a === b) continue;
    const full = difference(ca, cb, 'full');
    if (full < ALIKE) { out.push({ a, b, sight: 'full', difference: full }); continue; }
    let worst: Sight = 'protan', least = Infinity;
    for (const s of SIGHTS) { if (s === 'full') continue; const d = difference(ca, cb, s); if (d < least - 1e-9) { least = d; worst = s; } }
    if (least < ALIKE_BLIND) out.push({ a, b, sight: worst, difference: least });
  }
  return out.sort((x, y) => x.difference - y.difference);
}

export interface Palette { id: string; name: string; note: string; colours: string[] }

/** Sets of colours to give to powers. The first two stay distinct for viewers with any common colour blindness. */
export const PALETTES: Palette[] = [
  { id: 'clear', name: 'Clear', note: 'Eight colours that stay apart for colour-blind viewers (Okabe and Ito)', colours: ['#0072b2', '#e69f00', '#009e73', '#cc79a7', '#56b4e9', '#d55e00', '#f0e442', '#999999'] },
  { id: 'bright', name: 'Bright', note: 'Seven vivid colours that stay apart for colour-blind viewers (Tol)', colours: ['#4477aa', '#ee6677', '#228833', '#ccbb44', '#66ccee', '#aa3377', '#bbbbbb'] },
  { id: 'signal', name: 'Signal', note: 'Hard, saturated colours for dark screens', colours: ['#2f8cff', '#ff3b3b', '#ffd21f', '#22d07a', '#c05cff', '#ff8a1f', '#19d3e6', '#ff5fb0', '#a4e02b', '#f2f2f2'] },
  { id: 'atlas', name: 'Atlas', note: 'Softer colours for pale backgrounds and print', colours: ['#3f7fd0', '#d8545f', '#e0a12e', '#3aa57a', '#8a68c8', '#d9783a', '#3aa3b8', '#c2589a', '#7d9a3a', '#6b7280'] },
  { id: 'ink', name: 'Ink', note: 'Muted inks for old charts', colours: ['#3e5f8f', '#a33b33', '#b88a2a', '#4f7a56', '#6d4b7c', '#a8632c', '#3f7f86', '#8f4a6a', '#6f7a34', '#5c5248'] },
  { id: 'dusk', name: 'Dusk', note: 'Deep jewel colours that glow on black', colours: ['#4aa8ff', '#ff5a6e', '#ffbf47', '#3fdca0', '#b58cff', '#ff8f4a', '#4fd6e8', '#ff7fc4', '#b7e05a', '#d9dfee'] },
];

/** The colours of a palette for `n` powers: its own colours first, then lighter and darker turns of them. */
export function paletteColours(p: Palette, n: number): string[] {
  const out: string[] = [];
  for (let i = 0; out.length < n; i++) {
    const base = p.colours[i % p.colours.length], turn = Math.floor(i / p.colours.length);
    // Once round the palette as it is; then lighter, darker, lighter still, darker still…
    const step = Math.ceil(turn / 2);
    out.push(turn === 0 ? base : toned(base, turn % 2 ? 1 - 0.62 ** step : -(1 - 0.7 ** step)));
  }
  return out;
}
