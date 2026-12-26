// (P6, D1191) How fine the globe is drawn while it moves: the picture gives way when it comes too slowly, and comes back when
// there is room again. On a graphics card as it always was. Where a processor draws, a picture that takes long is no pause but
// what it can do: it is counted, and the fineness goes down by as much as it is too slow, not by an eighth at a time.

/** The share of the screen's dots along each side that is drawn at the least: on a card, and by a processor. */
const LEAST = [0.5, 0.35];
/** A gap between two pictures longer than this (ms) is a pause and says nothing: on a card, and by a processor. */
const PAUSE = [250, 2000];
/** What a processor is brought to, where it can be: a picture in so many ms. */
const FAIR = 40;

/** Whether a gap between two pictures (ms) says how fast they come. */
export const counts = (gap: number, soft: boolean): boolean => gap < PAUSE[+soft];

/** The fineness from here on (1: every dot of the screen; the same: as it is), by the last gaps between pictures and the card's own time for one (ms; null: it does not say). */
export function fineness(now: number, gaps: readonly number[], card: number | null, soft: boolean): number {
  if (gaps.length < (soft ? 4 : 6)) return now;
  const mid = [...gaps].sort((a, b) => a - b)[gaps.length >> 1], slow = card !== null ? card > 13 : mid > 19, quick = card !== null ? card < 8 : mid < 15;
  if (slow) return Math.min(now, Math.max(LEAST[+soft], now * (soft ? Math.max(0.6, Math.min(0.88, Math.sqrt(FAIR / mid))) : 0.88)));
  return quick ? Math.min(1, now * 1.06) : now;
}
