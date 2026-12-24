// Disasters on the globe (D13010). The globe lays the map's flat picture over the sphere and draws it again whenever
// the project or the date changes (the Globe area's D1012), at the flat map's own moment of Play (D1016). What of ours
// changes without either is told to it here, beside Borders' routine: seconds running on the screen's clock (a strike
// just placed, given a look, passed by the date, or played with "Play"; a flood living its days after it is placed), a
// look tried by pointing at its picture, seconds held for a photograph. The picture is then drawn as the working map
// draws it at that very moment, so the globe shows what the flat map would.
import { asWorkingMap, lastLooks, looksOutside, looksPlaying } from '../render-engine/disaster-draw.ts';

/** A moment of the screen's clock at which something of ours is under way (ms, as `performance.now()`). */
export interface LooksMoment { at: number }

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Whether anything of ours is running on the screen's clock: the globe then draws the map's picture again and again. */
export const looksUnderWay = (): boolean => looksPlaying(now());

/** The moment of the next picture (asked once for each): null while nothing of ours runs. */
export function looksMoment(): LooksMoment | null { const at = now(); return looksPlaying(at) ? { at: Math.round(at) } : null; }

/** What a picture shows of ours beyond the project and its date, as a part of its key ('' : nothing). */
export function looksKey(m: LooksMoment | null): string {
  const o = looksOutside();
  return `${o ? `|tried-${o}` : ''}${m ? `|looks-${m.at}` : ''}`;
}

/** For the app's tests: how many pictures of the map were drawn for the globe, and what ours drew in the last. */
export const globeLooks = { pictures: 0, last: { ...lastLooks } };
/**
 * Draws a picture of the map for the globe with ours as the working map has them at the moment taken. `film`: the
 * picture is drawn by the clock of History's Play (borders are on their way): ours go by that clock too, as on the flat
 * map then.
 */
export function drawnWithLooks<T>(m: LooksMoment | null, film: boolean, draw: () => T): T {
  const out = film ? draw() : asWorkingMap(m?.at ?? now(), draw);
  globeLooks.pictures++; globeLooks.last = { ...lastLooks };
  return out;
}
if (typeof window !== 'undefined') (window as unknown as { __disasterGlobe: unknown }).__disasterGlobe = globeLooks;
