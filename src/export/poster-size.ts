// (D375) What a poster's size allows, shared by the window that asks for it and the data service that writes it: the
// largest picture (10,000 million pixels), and a rough guess of the file's size, so that the disk is checked before
// hours of drawing begin.

/** The kinds of file a poster is written as: a PNG picture, a PDF of a paper's size, or a zoomable picture (a folder of tiles with a page that shows them). */
export type PosterFormat = 'png' | 'pdf' | 'tiles';

/** The most pixels a poster may have, and the most across or down. */
export const POSTER_MOST_PIXELS = 10e9;
export const POSTER_MOST_SIDE = 400_000;

/** A zoomable picture's tiles: pixels a side. */
export const ZOOM_TILE = 256;

/**
 * A rough guess of a poster's file in bytes (measured on the Earth's maps with their relief, D375: a PNG about 0.8
 * bytes a pixel, a zoomable picture's tiles about 0.25 with all their smaller copies); a little over, to be safe.
 */
export function posterBytesGuess(width: number, height: number, format: PosterFormat): number {
  const px = width * height;
  return format === 'tiles' ? px * 0.35 : px * 1.0;
}
