// (D627) Page sizes for a saved story line: the picture is made on a page of its shape, the story line centred with
// a margin all round (a share of the page's shorter side). Sizes for print are in millimetres (150 dots to the inch);
// those for screens in pixels.
export interface PageSize { id: string; name: string; w: number; h: number; unit: 'mm' | 'px' }
export const PAGES: PageSize[] = [
  { id: 'a4', name: 'A4', w: 297, h: 210, unit: 'mm' },
  { id: 'a3', name: 'A3', w: 420, h: 297, unit: 'mm' },
  { id: 'letter', name: 'Letter', w: 279.4, h: 215.9, unit: 'mm' },
  { id: 'tabloid', name: 'Tabloid (11 × 17 in)', w: 431.8, h: 279.4, unit: 'mm' },
  { id: 'poster', name: 'Poster (24 × 36 in)', w: 914.4, h: 609.6, unit: 'mm' },
  { id: 'slide', name: 'Slide (16:9)', w: 1920, h: 1080, unit: 'px' },
  { id: 'square', name: 'Square', w: 2000, h: 2000, unit: 'px' },
];
export const pageOf = (id: string): PageSize => PAGES.find((p) => p.id === id) ?? PAGES[0];
/** The page's width and height as set (landscape as listed, or turned upright). */
export const pageShape = (p: PageSize, portrait: boolean) => (portrait && p.w !== p.h ? { w: p.h, h: p.w } : { w: p.w, h: p.h });

/**
 * The size, in the story line's own units, of a page of that shape that holds a story line `cw` x `ch` with the margin
 * (a share of the shorter side) all round: the smallest such page, so the story line is as large on it as it can be.
 */
export function pageFit(cw: number, ch: number, shape: { w: number; h: number }, margin: number): { w: number; h: number } {
  const f = Math.max(0, Math.min(0.4, margin)), A = shape.w / shape.h;
  // Shorter side s: (w, h) = (s, s / A) if upright, else (s A, s); the content must fit inside s (1 - 2f) on that side's scale.
  if (A >= 1) { const h = Math.max(cw / (A - 2 * f), ch / (1 - 2 * f), 1); return { w: h * A, h }; }
  const w = Math.max(cw / (1 - 2 * f), ch / (1 / A - 2 * f), 1);
  return { w, h: w / A };
}
/** Pixels across for a PNG: print sizes at 150 dots to the inch, screen sizes as they are. */
export function pagePixels(p: PageSize, portrait: boolean): { w: number; h: number } {
  const s = pageShape(p, portrait), k = p.unit === 'mm' ? 150 / 25.4 : 1;
  return { w: Math.round(s.w * k), h: Math.round(s.h * k) };
}
export const pageLabel = (p: PageSize, portrait: boolean) => `${p.name}${p.w === p.h ? '' : portrait ? ', upright' : ', across'}`;
