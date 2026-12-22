// (D663) The interface's typeface for words drawn on a canvas (the Timeline, the Time strip, measures and signs on the
// maps): the letters and sizes of the style sheet, which ships the same files (styles.css, "App Inter").
const FACE = '"App Inter", Inter, "Helvetica Neue", Arial, sans-serif';

/** A canvas font of the interface: 11 small, 12 ordinary, 13 names; weight 400 or 600; `scale`: the screen's own pixels per pixel. */
export const uiFont = (size: 11 | 12 | 13 | 15 = 12, weight: 400 | 600 = 400, scale = 1): string => `${weight} ${size * scale}px ${FACE}`;

/** Resolves when both weights are in, so what was drawn in a stand-in before can be drawn again. */
export async function uiFontReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  await Promise.allSettled([document.fonts.load(uiFont(12, 400)), document.fonts.load(uiFont(12, 600))]);
}
