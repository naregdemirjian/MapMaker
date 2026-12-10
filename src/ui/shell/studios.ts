// The studios (S1, D234), each its own software: Map Studio, History, Timeline, Looks, Presentation (two pages:
// Shots and Export), and the Globe (D401: the Earth in space, apart from the project's maps). Each page has its own arrangement of docking panels (dock.ts): the one worked in, kept on this
// computer, and the one saved with Save workspace, which Reset workspace returns to (else to the page's first).
// Only data and pure functions here (the panels themselves are drawn by shell/panels.tsx).
import { stack, split, cleanLayout, VIEWER, type DockLayout, type PanelId } from './dock.ts';

export type Studio = 'map' | 'history' | 'timeline' | 'looks' | 'present' | 'globe';
export type Page = 'map' | 'history' | 'timeline' | 'looks' | 'shots' | 'export' | 'globe';

export const STUDIOS: Array<{ id: Studio; name: string; hint: string; pages: Page[] }> = [
  { id: 'map', name: 'Map Studio', hint: 'The ground: the maps of this project and how each is set up', pages: ['map'] },
  { id: 'history', name: 'History', hint: 'Who holds what, when: countries and their borders, places, areas, conditions and disasters', pages: ['history'] },
  { id: 'timeline', name: 'Timeline', hint: 'Events in order: when they happen, their groups and types, alternative timelines', pages: ['timeline'] },
  { id: 'looks', name: 'Looks', hint: 'How each thing is drawn, designed in depth', pages: ['looks'] },
  { id: 'present', name: 'Presentation', hint: 'Shots, then the export', pages: ['shots', 'export'] },
  // (Last, so that the others keep their shortcuts, Alt+1 to Alt+5.)
  { id: 'globe', name: 'Globe', hint: 'The Earth as a globe in space, with the real Sun for any date and time', pages: ['globe'] },
];
export const PAGES: Array<{ id: Page; studio: Studio; name: string }> = [
  { id: 'map', studio: 'map', name: 'Map Studio' }, { id: 'history', studio: 'history', name: 'History' }, { id: 'timeline', studio: 'timeline', name: 'Timeline' },
  { id: 'looks', studio: 'looks', name: 'Looks' }, { id: 'shots', studio: 'present', name: 'Shots' }, { id: 'export', studio: 'present', name: 'Export' },
  { id: 'globe', studio: 'globe', name: 'Globe' },
];
export const studioOf = (p: Page): Studio => PAGES.find((x) => x.id === p)!.studio;
/** Whether a page works on shots (the presentation view of the map) or on the world itself. */
export const presents = (p: Page): boolean => p === 'shots' || p === 'export';
/** Whether a page has tools to draw on the map with (the others choose and inspect only). */
export const drawsOn = (p: Page): boolean => p === 'map' || p === 'history';
/** The pages with tools in hand (D251): those that draw on the map, and the Looks studio, which designs by hand. */
export const hasTools = (p: Page): boolean => drawsOn(p) || p === 'looks';
export const isPage = (v: unknown): v is Page => PAGES.some((p) => p.id === v);

const WORLD: Page[] = ['map', 'history', 'timeline', 'looks'];
const SHOTS: Page[] = ['shots', 'export'];

/** Every panel there is: its name on its tab, the pages it can be opened in, the least it may measure. */
export interface PanelInfo { id: PanelId; title: string; pages: Page[]; hint: string; minW?: number; minH?: number; closable?: boolean }
export const PANELS: PanelInfo[] = [
  { id: VIEWER, title: 'Map', pages: [...WORLD, ...SHOTS], hint: 'The map being viewed (in Presentation, the shot’s preview)', minW: 200, minH: 120, closable: false },
  { id: 'tools', title: 'Tools', pages: ['map', 'history', 'looks'], hint: 'The tools to draw on the map with', minW: 40 },
  { id: 'gallery', title: 'New map', pages: ['map'], hint: 'Every kind of map: choose one, set it up, create it', minW: 260 },
  { id: 'maps', title: 'Maps', pages: WORLD, hint: 'The maps of this project' },
  { id: 'layers', title: 'Layers', pages: WORLD, hint: 'The layers of the map being viewed: which are shown, which is drawn on' },
  { id: 'countries', title: 'Countries', pages: WORLD, hint: 'Countries and factions, and the groups they are kept in' },
  { id: 'places', title: 'Places', pages: WORLD, hint: 'Characters, cities and other points on the map' },
  { id: 'areas', title: 'Areas', pages: WORLD, hint: 'Areas, lines and points drawn on feature layers' },
  { id: 'events', title: 'Events', pages: WORLD, hint: 'The events of the timeline being viewed' },
  { id: 'properties', title: 'Properties', pages: WORLD, hint: 'What is selected (with nothing selected, the map)' },
  { id: 'looks', title: 'Looks', pages: ['history', 'timeline', 'looks', 'shots'], hint: 'How the thing chosen is drawn: its colour, fill, borders, label, marker (Design, Ctrl+D); in Shots, everywhere or this shot only', minW: 200 },
  { id: 'effects', title: 'Effects', pages: ['history', 'timeline', 'looks', 'shots'], hint: 'Every effect, in folders: drag one onto a country on the map, into the Looks panel or onto a row of the lists; double-click gives it to what is chosen', minW: 170 },
  { id: 'timeline', title: 'Timeline', pages: WORLD, hint: 'The date viewed, playing history, and the events on their tracks' },
  // (History's compact time bar, D244: the full timeline is the Timeline studio's, and opened here from the Window menu.)
  { id: 'timebar', title: 'Time', pages: ['history'], hint: 'One line of time: the event drawn into, the date viewed and the changes near it, playing history; Open Timeline for the events themselves', minH: 84 },
  // (The Timeline studio's own, D241.)
  { id: 'groups', title: 'Groups', pages: ['timeline'], hint: 'The groups of events: each a track of the timeline, shown or not, its colour, name and place', minW: 200 },
  { id: 'types', title: 'Types', pages: ['timeline'], hint: 'Event types: their colours, how territory drawn into their events spreads, how long a new one lasts', minW: 200 },
  { id: 'branches', title: 'Branches', pages: ['timeline'], hint: 'Alternative timelines: the one viewed, a new one from the date viewed, each changed or deleted', minW: 200 },
  { id: 'statistics', title: 'Statistics', pages: ['timeline'], hint: 'Numbers kept over time on the map viewed, shown counting in shots as {name}', minW: 200 },
  { id: 'calendar', title: 'Calendar', pages: ['timeline'], hint: 'The calendar the map viewed is dated in: the Gregorian, or one of its own (its months, leap years, eras, week and day)', minW: 240 },
  { id: 'event-outline', title: 'Outline', pages: ['timeline'], hint: 'The events as an outline, chapter by chapter: each under the longer one that holds it; folded, opened and gone through with the arrow keys', minW: 280 },
  { id: 'story-design', title: 'Story line design', pages: WORLD, hint: 'The story line: its look in every part (themes, lines, stops, names, cards, collapsing, background), the event or line chosen, and the pictures, notes, words and lines placed on it', minW: 260 },
  { id: 'event-table', title: 'Table', pages: ['timeline'], hint: 'The events as a table: dates, names, types and groups changed in place; drawn or still to draw; a list read or written as a CSV file', minW: 320 },
  // (The Looks studio's own, D248.)
  { id: 'parts', title: 'Parts', pages: ['looks'], hint: 'The thing designed and its parts, top to bottom as they are drawn; a part chosen brings its settings forward in the Looks panel', minW: 200 },
  { id: 'shots', title: 'Shots', pages: SHOTS, hint: 'The shots of this project' },
  { id: 'shot', title: 'Shot', pages: ['shots'], hint: 'The settings of the shot chosen' },
  { id: 'export', title: 'Export', pages: ['export'], hint: 'What is exported, how and where' },
  { id: 'shot-timeline', title: 'Shot timeline', pages: SHOTS, hint: 'The shots as clips, and the frame shown' },
  // (The Globe studio's own, D401: it takes nothing from the others, and they nothing from it.)
  { id: 'globe', title: 'Globe', pages: ['globe'], hint: 'The Earth as a globe in space: day and night, the air, clouds, city lights and stars for the date and time', minW: 200, minH: 120, closable: false },
  { id: 'globe-look', title: 'Look', pages: ['globe'], hint: 'How the globe looks: clouds, city lights, relief, the air, the stars, the camera', minW: 240 },
  { id: 'globe-speed', title: 'Pictures and films', pages: ['globe'], hint: 'Pictures and films saved (D405: along the camera’s paths, the clock running), how the globe is drawn, the frame meter, a test of its speed on this computer', minW: 240 },
  { id: 'globe-time', title: 'Time', pages: ['globe'], hint: 'The date and time shown, and the clock running', minH: 40 },
];
export const panelInfo = (id: PanelId): PanelInfo | undefined => PANELS.find((p) => p.id === id);
/** Whether a panel can be opened in a page. */
export const panelOn = (id: PanelId, page: Page): boolean => !!panelInfo(id)?.pages.includes(page);

/** Each page's first arrangement: what Reset workspace returns to until another is saved. */
export function defaultDock(page: Page): DockLayout {
  const lists = (front: PanelId, panels: PanelId[], width: number) => stack(panels, width, front);
  switch (page) {
    case 'map':
      return { root: split('col', [split('row', [stack(['tools'], 44), lists('maps', ['maps', 'layers'], 230), stack([VIEWER, 'gallery']), stack(['properties'], 350)]), stack(['timeline'], 130)]), floats: [] };
    case 'history':
      // (One line of time under the map, D244: organising events is the Timeline studio's work.)
      return { root: split('col', [historyTop(), stack(['timebar'], 84)]), floats: [] };
    case 'timeline':
      // (The timeline takes the room; a small map follows the date above the studio's own panels, D241.)
      return { root: split('row', [split('col', [stack([VIEWER], 200), lists('groups', ['groups', 'types', 'branches', 'statistics', 'calendar'], 0)], 290), stack(['timeline', 'event-table', 'event-outline']), split('col', [stack(['properties']), stack(['looks', 'story-design'])], 320)]), floats: [] };
    case 'looks':
      // (As drawn, D248: the thing's parts at the left, before the lists; the stage; its Looks over the Effects panel.)
      return { root: split('row', [stack(['tools'], 44), lists('parts', ['parts', 'countries', 'layers', 'places', 'areas'], 250), stack([VIEWER]), split('col', [stack(['looks']), stack(['effects'], 300)], 380)]), floats: [] };
    case 'shots':
      // (The Looks and Effects panels beside the shot, under its settings, D239.)
      return { root: split('col', [split('row', [stack(['shots'], 250), stack([VIEWER]), split('col', [stack(['shot']), stack(['looks', 'effects'])], 330)]), stack(['shot-timeline'], 150)]), floats: [] };
    case 'export':
      return { root: split('col', [split('row', [stack(['shots'], 230), stack([VIEWER]), stack(['export'], 380)]), stack(['shot-timeline'], 110)]), floats: [] };
    case 'globe':
      // (The globe takes the room; its look beside it, its time under it.)
      return { root: split('col', [split('row', [stack(['globe']), stack(['globe-look', 'globe-speed'], 320)]), stack(['globe-time'], 46)]), floats: [] };
  }
}

/** History's panels over its time bar: the tools, the lists, the map, Properties over the Looks panel. */
function historyTop() {
  return split('row', [stack(['tools'], 44), stack(['layers', 'countries', 'places', 'areas', 'events', 'maps', 'effects'], 250, 'countries'), stack([VIEWER]), split('col', [stack(['properties']), stack(['looks'])], 310)]);
}

/**
 * Where a panel goes when it is opened in a page whose first arrangement does not hold it (else it would float): in
 * History, the timeline under the map, over the time bar (D244). The page's first arrangement otherwise.
 */
export function homeDock(page: Page): DockLayout {
  if (page === 'history') return { root: split('col', [historyTop(), stack(['timeline'], 190), stack(['timebar'], 84)]), floats: [] };
  return defaultDock(page);
}

/** A page's arrangement now, and the one saved for it (null: none saved; Reset returns to the first). */
export interface PageDock { live: DockLayout; saved: DockLayout | null }
export type Docks = Record<Page, PageDock>;

/** Whatever was kept, made valid page by page. */
export function cleanDocks(raw: unknown): Docks {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = {} as Docks;
  for (const { id } of PAGES) {
    const v = (r[id] && typeof r[id] === 'object' ? r[id] : {}) as Record<string, unknown>;
    const known = (p: PanelId) => panelOn(p, id);
    const first = defaultDock(id);
    // (Every page holds its viewer: the map, or in the Globe studio the globe.)
    const required = [id === 'globe' ? 'globe' : VIEWER];
    const saved = v.saved ? cleanLayout(v.saved, known, first, required) : null;
    out[id] = { live: cleanLayout(v.live, known, saved ?? first, required), saved };
  }
  return out;
}

const KEY = 'mapmaker.docks', KEY_PAGE = 'mapmaker.page';
export function loadDocks(): Docks {
  try { return cleanDocks(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return cleanDocks(null); }
}
export function saveDocks(v: Docks): void {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage may be unavailable */ }
}
/** The page last worked in, if it was one on the world (a session never opens in Presentation, nor in the Globe). */
export function loadPage(): Page {
  try { const v = localStorage.getItem(KEY_PAGE); return isPage(v) && !presents(v) && v !== 'globe' ? v : 'history'; } catch { return 'history'; }
}
export function savePage(p: Page): void {
  try { localStorage.setItem(KEY_PAGE, p); } catch { /* storage may be unavailable */ }
}
