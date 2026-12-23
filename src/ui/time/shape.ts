// How History's timeline shares its height (D656, D677), from the top: the years, the user's periods (D687), the chapters,
// the events in lanes, the planned events where they guide, then the countries' rows with their heading. (Pixels.)
import { LANE } from '../timeline-layout.ts';
import { RULER } from './axis.ts';
import { LOW_BAND } from './period-bands.ts';

/** A chapter's bar in its row; one of the thin lines of the other chapters; the countries' heading; a country's row, and its band at its highest. */
export const CHAPTER = 18, THIN = 4, HEAD = 20, ROW = 26, BAND = 19;
/** Lower than this, one row of chapters. */
export const LOW = 200;
/** The lines of periods there is room for: none where there is hardly any for the events, two at the usual height, more in a timeline made higher. */
const periodLines = (h: number): number => (h < 130 ? 0 : h < 280 ? 1 : Math.min(6, 2 + Math.max(0, Math.floor((h - 298) / 50))));
/** Room over and under the lanes of events. */
const PAD = 3;

export interface Shape {
  /** How high the periods are, under the years. */
  periods: number;
  /** Where the chapters begin, and their thin lines; the first lane of events, how many there are, where they end. */
  chapters: number; thin: number; lane: number; lanes: number; foot: number;
  /** The countries' heading and their first row (both at the foot where there is no room for them). */
  head: number; rows: number;
}
export interface ShapeOf {
  h: number;
  /** Lines of the user's periods wanted. */
  periods: number;
  /** Rows of chapters and thin lines of the others. */
  bars: number; lines: number;
  events: number;
  /** Rows for the countries: with them, only their heading (they are not wanted now), or none on this map. */
  land: 'rows' | 'head' | 'none';
  /** Room for planned events that guide. */
  guide: number;
}

export function shapeOf(o: ShapeOf): Shape {
  const periods = Math.min(o.periods, periodLines(o.h)) * LOW_BAND.lane, chapters = RULER + periods + 2, thin = chapters + o.bars * CHAPTER, top = o.bars || o.lines ? thin + o.lines * THIN + 3 : RULER + periods, room = o.h - top - 2 * PAD - o.guide;
  // (A lane, the heading and a row at least; else the events have it all.)
  const fits = o.land !== 'none' && room - HEAD - (o.land === 'rows' ? ROW : 0) >= LANE, rows = fits && o.land === 'rows';
  const most = rows ? Math.min(8, 4 + Math.max(0, Math.floor((o.h - 298) / 60))) : 12, keep = rows ? HEAD + Math.max(1, Math.min(2.5, (o.h - 96) / 60)) * ROW : fits ? HEAD : 0;
  const lanes = Math.max(1, Math.min(Math.max(2, Math.ceil(o.events / 4)), most, Math.floor((room - keep) / LANE)));
  const foot = top + 2 * PAD + lanes * LANE, head = fits ? foot + o.guide : o.h;
  return { periods, chapters, thin, lane: top + PAD, lanes, foot, head, rows: rows ? head + HEAD : o.h };
}
