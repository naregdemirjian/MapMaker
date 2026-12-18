// (D503, comfort-4) Letters on a coloured bar: dark on a bright bar, light on a dark one, whichever reads better.

/** A colour written #rgb or #rrggbb as red, green and blue (0 to 255); null for any other writing. */
export function rgbOf(c: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
const lin = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
/** The relative brightness the contrast of letters is reckoned by (0 black, 1 white). */
export const luminance = ([r, g, b]: [number, number, number]): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const contrast = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export const DARK_INK = '#141414', LIGHT_INK = '#ffffff';
/** The letters that read better on a bar of this colour (light where the colour is not known). */
export function inkOn(bar: string): string {
  const rgb = rgbOf(bar);
  if (!rgb) return LIGHT_INK;
  const l = luminance(rgb);
  return contrast(l, luminance([20, 20, 20])) > contrast(l, 1) ? DARK_INK : LIGHT_INK;
}
/** A colour with some white laid over it (0: as it is, 1: white), as #rrggbb. */
export function mixWhite(c: string, a: number): string {
  const rgb = rgbOf(c);
  if (!rgb) return c;
  return `#${rgb.map((v) => Math.round(v + (255 - v) * a).toString(16).padStart(2, '0')).join('')}`;
}
