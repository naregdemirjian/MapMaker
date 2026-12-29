// (D643) The locators of flat maps' sheets: a small picture of the wider map round the place a flat map sits, made
// apart from the drawing (presentation/locator.ts: it draws another map) and kept here; the sheet draws the one ready.
// Drawing never waits: a locator missing or out of date is asked for, and the map drawn again when it is there.
import type { World } from '../world-model/world.ts';
import { linkOf } from '../domain/links.ts';
import { flatOf } from '../domain/flat.ts';
import { noteAssetArrived } from './assets.ts';

/** A locator made: the picture, the flat map's outline on it (x, y pairs in its pixels), its width, and what it shows. */
export interface Locator { key: string; picture: CanvasImageSource & { width: number; height: number }; ring: number[]; px: number }

const made = new Map<string, Locator>();
let maker: ((spaceId: string) => void) | null = null;

/** What a flat map's locator shows (it is made again when this changes): the wider map, the link, the map's size. */
export function locatorKey(world: World, spaceId: string): string | null {
  const sp = world.get('map_space', spaceId), l = sp ? linkOf(world, sp) : null, f = flatOf(sp);
  return l && f ? `${l.on.id}|${JSON.stringify(l.link)}|${f.width}x${f.height}${f.at ? `@${f.at.join()}` : ''}` : null;
}

/** The locator of a flat map ready to draw (an older one stands in while a new one is made). */
export function locatorNow(world: World, spaceId: string): Locator | null {
  const key = locatorKey(world, spaceId), had = made.get(spaceId);
  if (key && (!had || had.key !== key)) maker?.(spaceId);
  return key && had ? had : null;
}
/** A locator as kept, whatever it shows (for the maker). */
export const locatorKept = (spaceId: string): Locator | undefined => made.get(spaceId);
/** A locator made: kept, and the map drawn again. */
export function keepLocator(spaceId: string, loc: Locator): void { made.set(spaceId, loc); noteAssetArrived(); }
/** Who makes locators asked for while drawing (the app, with its engine and date). */
export function setLocatorMaker(fn: ((spaceId: string) => void) | null): void { maker = fn; }
