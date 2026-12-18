// The tools (D198): their names, what they do, the key that takes each in hand, and the group it stands in
// on the tool strip. Which of them a map has depends on the map, and on the studio worked in (D235): the ground's
// (terrain and water) in Map Studio, the history's (land held, borders, places, areas, conditions and disasters) in
// History; Select in both. The Looks studio has its own (S8, D251): Select and the tools to design by hand.
import type { Tool } from './store.ts';
import type { World } from '../world-model/world.ts';
import { terrainSourceOf, isSpaceMap } from '../world-model/world-settings.ts';

export interface ToolInfo { id: Tool; key: string; group: 'select' | 'draw' | 'borders' | 'things' | 'land' | 'space' | 'design'; name: string; hint: string; stack?: string }

/** Tools stacked in one place on the strip (D205): the one last used shows, the others slide out from it. */
export const STACKS: Record<string, Tool[]> = { territory: ['lasso', 'pen', 'polygon'] };
export const stackOf = (id: Tool): string | null => Object.keys(STACKS).find((k) => STACKS[k].includes(id)) ?? null;

export const TOOLS: ToolInfo[] = [
  { id: 'build', key: 'B', group: 'land', name: 'Build', hint: 'Make a flat map with the building tools at the left, in any order: its ground, water, land, roads, buildings, symbols, names, pictures and sheet. Middle or right button drags the map; Enter finishes a line or an area, Backspace takes back its last point, Esc gives it up.' },
  { id: 'select', key: 'V', group: 'select', name: 'Select', hint: 'Click to inspect a place; drag to move the map; wheel to zoom. Several countries: Ctrl+click adds or removes one, Shift+drag a box round them, Ctrl+Shift+drag over them.' },
  { id: 'lasso', key: 'B', group: 'draw', name: 'Territory brush', hint: 'Draw around an area freehand. It is given to the owner chosen in Give to, above the map (a click on a country in the Countries list chooses it too; Ctrl+Shift+click on the map picks up the owner under the pointer).' },
  { id: 'polygon', key: 'G', group: 'draw', name: 'Precise shape', hint: 'Click for a corner, press and drag for a curve; click the line to add a point; drag points and handles to reshape (Alt: one handle alone). Click the first point, double-click or Enter to finish; Esc to cancel.' },
  { id: 'pen', key: 'P', group: 'draw', name: 'Border pen', hint: 'Draw a border at your own pace, in curves (click for a corner, drag for a curve, click the line to add a point) or freehand; pan and zoom, carry on later. Enter finishes; Backspace takes back the last point. Drafts are kept with the project.' },
  { id: 'vertex', key: 'A', group: 'borders', name: 'Border points', hint: 'Drag a border point to correct the border shape for all time. Double-click a border to add a point; Delete removes the point under the cursor.' },
  { id: 'split', key: 'K', group: 'borders', name: 'Split', hint: 'Draw a line right across a country, then click the part that changes hands: it goes to a new country or another one, from the date viewed, as a correction or in an event. Esc starts the line again.' },
  { id: 'regions', key: 'R', group: 'borders', name: 'Regions', hint: 'Choose today\'s states and provinces, or today\'s countries, on the map (a click toggles one, a box takes all inside it), then give them to a country, from the date viewed, as a correction or in an event.' },
  { id: 'reach', key: 'M', group: 'borders', name: 'Advance & buffer zone', hint: 'Advance: the country chosen takes the land of the neighbour you click within a distance of their border, by travel through the land (slower over mountains and water). Buffer zone: click beside a border; the land within the distance either side goes to nobody or the owner chosen. Zones of control: click a country; its land is divided among its cities by travel. From the date viewed, as a correction or in an event.' },
  { id: 'erase', key: 'E', group: 'borders', name: 'Border eraser', hint: 'Drag across borders to erase them: the country where you start takes the land across each border you cross, from the date viewed (or in the event being recorded). Start outside any country to clear land.' },
  { id: 'feature', key: 'L', group: 'things', name: 'Areas, lines & points', hint: 'Draw on a layer of areas, lines or points: claims and zones, front lines, roads and arrows, battles and sites. They overlap freely and never change who holds the land.' },
  { id: 'place', key: 'C', group: 'things', name: 'Characters & cities', hint: 'Click the map to put the chosen character or city there from the date being viewed (a point, no borders). With Select, drag one to move it.' },
  { id: 'sculpt', key: 'T', group: 'land', name: 'Terrain', hint: 'Sculpt the terrain: raise and lower ground, draw mountain ranges and valleys, make craters and islands, paint land and sea, smooth, flatten, roughen or erode. A stroke holds at every date or from the date viewed on.' },
  { id: 'disaster', key: 'D', group: 'land', name: 'Disasters', hint: 'Nuclear strikes, earthquakes, eruptions, floods, wildfires, meteor impacts and droughts: choose one and its size, then click the map. It is placed as an event from the date viewed, its conditions rising and fading by themselves (an impact leaves its crater in the terrain); one undo takes it all back.' },
  { id: 'field', key: 'F', group: 'land', name: 'Conditions', hint: 'Radiation, fire, smoke and ash, floods, destruction and heatmaps: click the map to place a source on a field layer from the date viewed (or in the event being recorded). It rises, lasts and fades by itself.' },
  { id: 'lanes', key: 'N', group: 'space', name: 'Lanes', hint: 'On a star map: click a star, then another: a lane between them (a route, a jump lane, a supply line) from the date viewed, belonging to the country or faction chosen. Recorded into an event with a length, it grows from the first star to the second over the event: an expedition or a fleet on its way.' },
  { id: 'draw-pen', key: 'P', group: 'design', name: 'Pen', hint: 'Click for a corner, press and drag for a curve; click the line to add a point, drag points and handles to reshape (Alt: one handle alone). Click the first point to close the shape; Enter or a double-click finishes it open, as a line; Backspace takes back the last point; Esc gives up. Drawn on the design of the country chosen. With Select, the points of the drawing chosen are moved.' },
  { id: 'shape', key: 'U', group: 'design', name: 'Shapes', hint: 'Drag on the map for a rectangle or an ellipse (Shift: a square or a circle), drawn on the design of the country chosen: into its drawing chosen in Parts, or a new one. Fixed to the land; its borders cut it.' },
  { id: 'draw-brush', key: 'B', group: 'design', name: 'Brush', hint: 'Drag on the map to paint a stroke by hand, smoothed as it is let go, in the line of the drawing chosen (its width and colour above), on the design of the country chosen: into its drawing chosen in Parts, or a new one. Fixed to the land; its borders cut it.' },
  { id: 'draw-text', key: 'T', group: 'design', name: 'Text', hint: 'Click on the map to write words there, on the design of the country chosen: into its drawing chosen in Parts, or a new one, in the size and font set above, in the fill\'s colour (the line\'s if there is no fill), outlined by the line if there are both. With Select, a text is dragged to move it and double-clicked to write it again.' },
  { id: 'systems', key: 'S', group: 'space', name: 'Star systems', hint: 'On a star map: click a star to give it to the country or faction chosen, from the date viewed (or in the event being recorded); hold Ctrl and drag a box to give every star in it. Their realm glows around the stars they hold.' },
];

/**
 * (history-76, D542) A tool in the words of the map it is used on: on a solar system, Star systems gives planets and
 * Lanes join planets.
 */
export function toolSaid(t: ToolInfo, solar: boolean): ToolInfo {
  if (!solar) return t;
  if (t.id === 'systems') return { ...t, name: 'Planets', hint: 'On a solar system: click a planet to give it to the country or faction chosen, from the date viewed (or in the event being recorded); hold Ctrl and drag a box to give every planet in it. Their realm glows around the planets they hold.' };
  if (t.id === 'lanes') return { ...t, hint: 'On a solar system: click a planet, then another: a lane between them (a route, a supply line) from the date viewed, belonging to the country or faction chosen. Recorded into an event with a length, it grows from the first planet to the second over the event.' };
  return t;
}
/** Whether the map open is a solar system (its tools speak of planets). */
export const solarMap = (w: World | null | undefined, spaceId: string): boolean => {
  const m = w?.get('map_space', spaceId);
  if (!m || !isSpaceMap(m)) return false;
  try { return JSON.parse(m.settings || '{}')?.space?.catalogue === 'solar'; } catch { return false; }
};

/** The tools that work on a space map (D110); the others draw on the surface of a world. */
export const SPACE_TOOLS: string[] = ['select', 'systems', 'lanes'];

/** The tools of the ground (D235): Map Studio's. Select is in every studio that draws; the rest are History's. */
export const GROUND_TOOLS: string[] = ['sculpt', 'build'];
/** The tools to design by hand (S8, D251): the Looks studio's, with Select. */
export const DESIGN_TOOLS: string[] = ['draw-pen', 'shape', 'draw-brush', 'draw-text'];
/** The pages with tools to draw with, and which tools each has. */
export type ToolPage = 'map' | 'history' | 'looks';
/**
 * (D506, mapstudio-5) The tool a list's click or a new layer puts in hand on a page: the asked one where the page has
 * it (History's drawing tools on History), else the tool already in hand: there the click only chooses.
 */
export const toolIfHere = (id: Tool, page: string, now: Tool): Tool => ((page === 'map' || page === 'history' || page === 'looks') && toolOnPage(id, page) ? id : now);
export const toolOnPage = (id: string, page: ToolPage): boolean =>
  id === 'select' || (DESIGN_TOOLS.includes(id) ? page === 'looks' : page !== 'looks' && (page === 'map') === GROUND_TOOLS.includes(id));

/**
 * (D508, flatcity-1) The Select tool's hint fitted to the map and the page: the keys for several countries only where
 * countries are chosen (History on a round map); a space map's own mouse; a flat map's things and districts.
 */
export function selectHint(w: World | null, spaceId: string, page: string): string {
  const sp = w?.get('map_space', spaceId);
  if (isSpaceMap(sp)) return 'Click a star or planet to choose it; drag to turn the view (on a chart, to move it); right-drag or Shift+drag to move it (on a chart, to turn it); double-click a star to turn round it; the wheel zooms.';
  if (sp?.kind === 'plane') return `Click a thing to choose it (its settings are at the right); Shift+click adds one or takes it out; Shift+drag a box round several${page === 'map' ? '' : '; Ctrl+click picks a district'}. Drag to move the map; the wheel zooms.`;
  if (page === 'map') return 'Click a place to see it; drag to move the map; the wheel zooms.';
  if (page === 'looks') return 'Click a place to inspect it; drag to move the map; the wheel zooms.';
  return TOOLS.find((x) => x.id === 'select')!.hint;
}

/** The tools a map has in a page (Map Studio's or History's), in the order of the strip. */
export function toolsFor(w: World, spaceId: string, page: ToolPage = 'history'): ToolInfo[] {
  const sp = w.get('map_space', spaceId), space = isSpaceMap(sp);
  return TOOLS.filter((t) => toolOnPage(t.id, page) && (t.id !== 'sculpt' || terrainSourceOf(sp)) && (t.id !== 'build' || sp?.kind === 'plane') && ((t.id !== 'field' && t.id !== 'disaster') || sp?.kind === 'sphere')
    // (D538, history-42) Today's Earth regions only where the map is the Earth: not on invented planets, the ancient
    // Earth, flat maps or city maps.
    && (t.id !== 'regions' || (sp?.kind !== 'plane' && !['planet', 'sim', 'paleo'].includes(terrainSourceOf(sp) ?? '')))
    && (!space || SPACE_TOOLS.includes(t.id)) && ((t.id !== 'systems' && t.id !== 'lanes') || space));
}

/** The tool a plain key takes in hand on a map in a page, if it has one for it there. */
export function toolForKey(key: string, w: World, spaceId: string, page: ToolPage = 'history'): ToolInfo | null {
  return toolsFor(w, spaceId, page).find((t) => t.key.toLowerCase() === key.toLowerCase()) ?? null;
}
