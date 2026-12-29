// How a flat or city map is seen (D498, flatcity-5): the close-up, the heights (with their hour) and the tilt. They
// were three ticks in the top bar of Map Studio alone, and each tick a step of Undo. They are ways to see the map, so
// they are in the View button's menu, under Map, on every page; kept with the map (its pictures and exports show the
// same), and no step of Undo (world-model/view-fields.ts).
import { store, type AppStore } from './store.ts';
import { flatOf, setFlatView, CLOSE_VERSION, type FlatSettings } from '../domain/flat.ts';
import { TOWN_LOOKS, TOWN_VERSION, type TownLook } from '../domain/flat-town-look.ts';

export type FlatTickId = 'close' | 'heights' | 'tilt';
export interface FlatTick { id: FlatTickId; name: string; hint: string; on: (f: FlatSettings) => boolean }

export const FLAT_TICKS: FlatTick[] = [
  { id: 'close', name: 'Close-up', hint: 'Pavements, lane lines, trees and lamps, as each kind of line has them, drawn when you come near (from about 1 m to a pixel)', on: (f) => f.close > 0 },
  { id: 'heights', name: 'Building heights', hint: 'Every building coloured by how high it stands (the low ones as ever), with its shadow', on: (f) => f.heights },
  { id: 'tilt', name: 'Tilted', hint: 'Every building whose height is known stands up from the plan; the plan under it stays true', on: (f) => f.tilt },
];
/** The hours of the day the shadows can be drawn at. */
export const SHADOW_HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

/** The flat map in view, or null (a planet map, a map of space, a star map with borders). */
export function flatNow(s: AppStore = store): { f: FlatSettings; spaceId: string } | null {
  const f = flatOf(s.world?.get('map_space', s.spaceId));
  return f ? { f, spaceId: s.spaceId } : null;
}

/** The ticks that are on, by name ("Heights, Tilted"): the mark on the View button. */
export const flatTicksOn = (f: FlatSettings): string[] => FLAT_TICKS.filter((t) => t.on(f)).map((t) => t.name);

/** A tick set: kept with the map, no step of Undo (the store saves how a map is seen apart from the steps). */
export function setFlatTick(id: FlatTickId, on: boolean, s: AppStore = store): void {
  const here = flatNow(s);
  if (!here) return;
  const [patch, label]: [Partial<Pick<FlatSettings, 'close' | 'heights' | 'tilt'>>, string] = id === 'close' ? [{ close: on ? CLOSE_VERSION : 0 }, on ? 'Show the close-up' : 'Hide the close-up']
    : id === 'heights' ? [{ heights: on }, on ? 'Show the heights' : 'Hide the heights']
    : [{ tilt: on }, on ? 'Tilt the map' : 'The map flat again'];
  s.execute((w) => setFlatView(w, here.spaceId, patch, label));
}

/** (D8050) How the map's buildings are drawn: lit roofs, a plan, or as before there was a choice (maps made before keep that until it is changed here). */
export const townNow = (f: Pick<FlatSettings, 'town' | 'townLook'>): TownLook | 'before' => (f.town ? f.townLook : 'before');
export function setTownLook(id: string, s: AppStore = store): void {
  const here = flatNow(s), look = TOWN_LOOKS.find((l) => l.id === id);
  if (here && look) s.execute((w) => setFlatView(w, here.spaceId, look.id === 'before' ? { town: 0 } : { town: TOWN_VERSION, townLook: look.id }, `Buildings drawn as ${look.name.toLowerCase()}`));
}

/** The hour the shadows are drawn at. */
export function setShadowHour(hour: number, s: AppStore = store): void {
  const here = flatNow(s);
  if (here) s.execute((w) => setFlatView(w, here.spaceId, { hour }, 'Change the hour of the shadows'));
}

/** (flatcity-41, D584) The side view along a line: drawn on the map (the Skyline step's line, from anywhere), or along a chosen thing. */
export function startSideLine(s: AppStore = store): void {
  if (s.pageNow() !== 'map') s.jumpTo('map');
  s.set({ tool: 'build', flatTool: { ...s.flatTool, step: 'skyline' }, flatDraft: [], flatSideDraw: true });
}
/** The side view along a road or river (its ends), or across a building (its longest way, reaching past it). */
export function sideAlong(t: { kind: string; geom: number[] }, s: AppStore = store): void {
  const g = t.geom;
  if (g.length < 4) return;
  let line: number[];
  if (t.kind === 'road' || t.kind === 'river') line = [g[0], g[1], g[g.length - 2], g[g.length - 1]];
  else {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); y0 = Math.min(y0, g[i + 1]); y1 = Math.max(y1, g[i + 1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0, r = Math.max(w, h) * 1.5 + 40;
    line = w >= h ? [cx - r, cy, cx + r, cy] : [cx, cy - r, cx, cy + r];
  }
  const old = s.flatSide?.space === s.spaceId ? s.flatSide : null;
  s.set({ flatSide: { space: s.spaceId, line, band: old?.band ?? 60, tall: old?.tall ?? 1 }, flatSideDraw: false });
}
