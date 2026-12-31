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
  { id: 'build', key: 'B', group: 'land', name: 'Build', hint: 'Middle or right drag: move the map' },
  { id: 'select', key: 'V', group: 'select', name: 'Select', hint: 'Click: choose · Ctrl+click: add or remove · Shift+drag: box round several · Ctrl+Shift+drag: every country passed over' },
  { id: 'lasso', key: 'B', group: 'draw', name: 'Territory brush', hint: 'Draw around an area freehand. It goes to the one chosen in Give to, above the map (a click on a country in the Countries list chooses it too; I, or Ctrl+Shift+click, takes the country under the pointer; 1 to 9 the ones chosen last, 0 nobody).' },
  { id: 'polygon', key: 'G', group: 'draw', name: 'Precise shape', hint: 'An exact outline of corners and curves; click its line to add a point.' },
  { id: 'pen', key: 'P', group: 'draw', name: 'Border pen', hint: 'Draw a border at your own pace, in curves or freehand; drafts are kept.' },
  { id: 'vertex', key: 'A', group: 'borders', name: 'Border points', hint: 'Drag a border point to correct the border shape for all time. Double-click a border to add a point; Delete removes the point under the cursor.' },
  { id: 'split', key: 'K', group: 'borders', name: 'Split', hint: 'Cut a country with a line, then click the part that changes hands.' },
  { id: 'regions', key: 'R', group: 'borders', name: 'Regions', hint: 'Pick today\'s states or countries on the map, then give them to a country.' },
  { id: 'reach', key: 'M', group: 'borders', name: 'Advance and buffer zone', hint: 'Grow a country into its neighbour, make a buffer zone, or split land among cities.' },
  { id: 'erase', key: 'E', group: 'borders', name: 'Border eraser', hint: 'Drag across borders: the country you start in takes the land; start outside to clear.' },
  { id: 'feature', key: 'L', group: 'things', name: 'Areas, lines and points', hint: 'Claims, fronts, roads, arrows, battles: drawn freely, never changing who holds the land.' },
  { id: 'place', key: 'C', group: 'things', name: 'People and cities', hint: 'Put a person or a city on the map; with Select, drag it to move.' },
  { id: 'sculpt', key: 'T', group: 'land', name: 'Terrain', hint: 'Sculpt the terrain: raise and lower ground, draw mountain ranges and valleys, make craters and islands, paint land and sea, smooth, flatten, roughen or erode. A stroke holds at every date or from the date viewed on.' },
  { id: 'disaster', key: 'D', group: 'land', name: 'Disasters', hint: 'Strikes, quakes, eruptions, floods, fires, impacts, droughts: choose one, then click the map.' },
  { id: 'field', key: 'F', group: 'land', name: 'Conditions', hint: 'Place fire, smoke, floods, radiation or heatmaps that rise and fade by themselves.' },
  { id: 'lanes', key: 'N', group: 'space', name: 'Lanes', hint: 'Click two stars for a lane between them: a route, jump lane or supply line.' },
  { id: 'treaty', key: 'L', group: 'space', name: 'Treaty line', hint: 'On a galaxy\'s 2D map: a line between two powers that their border follows.' },
  { id: 'draw-pen', key: 'P', group: 'design', name: 'Pen', hint: 'Draw lines and shapes on the chosen country\'s design; Select moves their points.' },
  { id: 'shape', key: 'U', group: 'design', name: 'Shapes', hint: 'Drag for a rectangle or ellipse on the chosen country\'s design.' },
  { id: 'draw-brush', key: 'B', group: 'design', name: 'Brush', hint: 'Paint a smoothed stroke by hand on the chosen country\'s design.' },
  { id: 'draw-text', key: 'T', group: 'design', name: 'Text', hint: 'Click to write words on the chosen country\'s design; double-click with Select to edit.' },
  { id: 'systems', key: 'S', group: 'space', name: 'Star systems', hint: 'Give stars to a country or faction; its realm glows around them.' },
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
/** (D3060) The tools that draw on a galaxy seen as its 2D map, beside those (the store says which map is seen so); what the first two do there. */
export const HAND_TOOLS: string[] = ['lasso', 'polygon', 'treaty'];
export const drawnOn = { galaxy: (_spaceId: string): boolean => false };
const HAND_SAID: Partial<Record<Tool, string>> = { lasso: 'Paint ground for a power, whatever systems lie in it, or keep a place clear of all.', polygon: 'Ground set corner by corner, whatever systems lie in it.' };
/** The keys of these there, for the line at the foot of the window (null: not on such a map). */
export const handKeysOf = (id: string, spaceId: string): string | null => (!drawnOn.galaxy(spaceId) ? null : id === 'lasso' ? 'Alt: take away · [ and ]: narrower, wider · 1–9: who gets it · 0: nobody · I: whose ground is under the pointer.' : id === 'polygon' || id === 'treaty' ? 'Enter: finish · Backspace: the last one back · Esc: give it up.' : null);
/** A tool in the words of the map it is in hand on, where that is a galaxy's 2D map. */
export const handSaid = (t: ToolInfo, spaceId: string): ToolInfo => (HAND_SAID[t.id] && drawnOn.galaxy(spaceId) ? { ...t, hint: HAND_SAID[t.id]! } : t);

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
export function selectHint(w: World | null, spaceId: string, page: string, row = false): string {
  const sp = w?.get('map_space', spaceId);
  // (The solar system side by side, D5000: its own mouse.)
  if (row && isSpaceMap(sp)) return 'Click a planet or moon to choose it; drag to move the row; right-drag or Shift+drag to turn it; double-click a planet to bring it to the middle; the wheel zooms.';
  if (isSpaceMap(sp)) return 'Click a star or planet to choose it; drag to turn the view (on a chart, to move it); right-drag or Shift+drag to move it (on a chart, to turn it); double-click a star to turn round it; the wheel zooms.';
  if (sp?.kind === 'plane') return `Click a thing to choose it (its settings are at the right); Shift+click adds one or takes it out; Shift+drag a box round several${page === 'map' ? '' : '; Ctrl+click picks a district'}. Drag to move the map; the wheel zooms.`;
  if (page === 'map') return 'Click a place to see it; drag to move the map; the wheel zooms.';
  if (page === 'looks') return 'Click a place to inspect it; drag to move the map; the wheel zooms.';
  return TOOLS.find((x) => x.id === 'select')!.hint;
}

/** The tools a map has in a page (Map Studio's or History's), in the order of the strip. */
export function toolsFor(w: World, spaceId: string, page: ToolPage = 'history'): ToolInfo[] {
  const sp = w.get('map_space', spaceId), space = isSpaceMap(sp);
  return TOOLS.filter((t) => toolOnPage(t.id, page) && (t.id !== 'sculpt' || terrainSourceOf(sp)) && (t.id !== 'build' || sp?.kind === 'plane') && (t.id !== 'field' || sp?.kind === 'sphere') && (t.id !== 'disaster' || sp?.kind === 'sphere' || sp?.kind === 'plane')
    // (D538, history-42) Today's Earth regions only where the map is the Earth: not on invented planets, the ancient
    // Earth, flat maps or city maps.
    && (t.id !== 'regions' || (sp?.kind !== 'plane' && !['planet', 'sim', 'paleo'].includes(terrainSourceOf(sp) ?? '')))
    && (!space || SPACE_TOOLS.includes(t.id) || (HAND_TOOLS.includes(t.id) && drawnOn.galaxy(spaceId))) && ((t.id !== 'systems' && t.id !== 'lanes' && t.id !== 'treaty') || space)).map((t) => handSaid(t, spaceId));
}

/** The tool a plain key takes in hand on a map in a page, if it has one for it there. */
export function toolForKey(key: string, w: World, spaceId: string, page: ToolPage = 'history'): ToolInfo | null {
  return toolsFor(w, spaceId, page).find((t) => t.key.toLowerCase() === key.toLowerCase()) ?? null;
}
