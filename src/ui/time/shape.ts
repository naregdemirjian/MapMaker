// How History's timeline shares its height (D656, D677, D692), from the top: the user's periods, the years, the chapters, the
// events (one line of their marks, and their names in lanes under it), the planned events where they guide, then a row for
// each country, whose heading stands at the foot of the column beside the events. (Pixels.)
import { tallOf } from '../timeline/rows.ts';
import { RULER } from './axis.ts';
import { LOW_BAND } from './period-bands.ts';

/** A chapter's bar with the room under it; one of the thin lines of the other chapters; the countries' heading; a country's row, and its band at its highest. */
export const CHAPTER = 18, THIN = 4, HEAD = 20, ROW = 26, BAND = 19;
/** Lower than this, one row of chapters. */
export const LOW = 200;
/** The lines of periods there is room for: none where there is hardly any for the events, two at the usual height, more in a timeline made higher. */
const periodLines = (h: number): number => (h < 130 ? 0 : h < 280 ? 1 : Math.min(6, 2 + Math.max(0, Math.floor((h - 298) / 50))));
/** What is left for planned events where the countries have no rows. */
const SPARE = 46;

export interface Shape {
  /** How high the periods are; the years begin under them, and end at `under`. */
  periods: number; under: number;
  /** Where the chapters begin, and their thin lines; the events' row, how many lanes of names it has (none: on its line), where it ends. */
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
  const periods = Math.min(o.periods, periodLines(o.h)) * LOW_BAND.lane, under = periods + RULER, chapters = under + 3, thin = chapters + o.bars * CHAPTER, lane = o.bars || o.lines ? thin + o.lines * THIN : under, room = o.h - lane - o.guide;
  // (A lane of names, with the heading beside it, and a row at least; else the events have it all.)
  const fits = o.land !== 'none' && room - (o.land === 'rows' ? ROW : 0) >= tallOf(1), rows = fits && o.land === 'rows';
  const most = rows ? Math.min(9, 5 + Math.max(0, Math.floor((o.h - 298) / 48))) : 12, keep = rows ? Math.max(1, Math.min(3, (o.h - 96) / 60)) * ROW : o.h < LOW ? 0 : SPARE;
  let lanes = Math.min(Math.max(2, Math.ceil(o.events / 2.5)), most);
  while (lanes > (fits ? 1 : 0) && tallOf(lanes) > room - keep) lanes--;
  const foot = lane + tallOf(lanes), end = foot + o.guide;
  return { periods, under, chapters, thin, lane, lanes, foot, head: fits ? end - HEAD : o.h, rows: rows ? end : o.h };
}
