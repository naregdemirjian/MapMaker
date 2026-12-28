// (D10001) The story line seen as a sheet of paper ("Fixed"): laid out once, by what is on it alone, and only seen from
// nearer or farther; nothing gathers, moves or is left out as one zooms. (The other way, "Adapts": laid anew at each zoom.)
import { pageRows } from './charts/rows-layout.ts';
import { pageRowWidth } from './story-turn.ts';

/** The room between moments on the sheet: names above and below in turn have room, and a long story is no thinner a ribbon than it must be. */
export const SHEET_STEP = 100;
/** The least it is seen at (its words some two pixels high; the whole of a longer one smaller still), and the most. */
export const SHEET_LEAST = 0.15, SHEET_MOST = 3;
/** Its shape, width by height, where that can be chosen (rows, a wrapped line): a wide window's. */
const SHAPE = 2;

/** Down to one of few values, so that an event more or less does not lay everything anew. */
const settled = (x: number): number => 2 ** (Math.floor(Math.log2(x) * 2 + 1e-6) / 2);
/** Rows and years: the room between moments that gives the sheet its shape. */
export const sheetRowsStep = (lay: (step: number) => { width: number; height: number }, column: number): number => settled(pageRows(lay, column, SHAPE));
/** A wrapped line: how long its rows are. */
export const sheetRowWidth = (length: number, pitch: number, lead: number, down: boolean): number => Math.max(900, Math.round(pageRowWidth(length, pitch, lead, down ? 1 / SHAPE : SHAPE) / 200) * 200);

export interface Sheet { /** How large it is seen with all of it in view. */ whole: number; /** The least it can be seen at. */ least: number }
/** `along`, `across`: the sheet's size; `w`, `h`: the room on screen for them. */
export function sheetIn(along: number, across: number, w: number, h: number): Sheet {
  const whole = Math.max(0.005, Math.min(SHEET_MOST, w / Math.max(1, along), h / Math.max(1, across)));
  return { whole, least: Math.min(SHEET_LEAST, whole) };
}
export const sheetScale = (z: number, least: number): number => Math.max(least, Math.min(SHEET_MOST, z));
