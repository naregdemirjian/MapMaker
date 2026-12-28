// The studios (S1, D234), each its own software: Map Studio, History, Timeline (its events, and the story line, D10000),
// Looks, Presentation (two pages: Shots and Export). (The globe is no studio, D439: it is a view of the map open, chosen with the View button and
// shown in the Map panel's place.) Each page has its own arrangement of docking panels (dock.ts): the one worked in, kept on this
// computer, and the one saved with Save workspace, which Reset workspace returns to (else to the page's first).
// Only data and pure functions here (the panels themselves are drawn by shell/panels.tsx).
import { stack, split, cleanLayout, sameShape, withTabFirst, withTabs, VIEWER, type DockLayout, type DockNode, type PanelId } from './dock.ts';

export type Studio = 'map' | 'history' | 'timeline' | 'looks' | 'present';
export type Page = 'map' | 'history' | 'timeline' | 'looks' | 'shots' | 'charts' | 'export';

export const STUDIOS: Array<{ id: Studio; name: string; hint: string; pages: Page[] }> = [
  { id: 'map', name: 'Map Studio', hint: 'Make maps; set up their ground', pages: ['map'] },
  { id: 'history', name: 'History', hint: 'Who holds what, when: countries and their borders, places, areas, conditions and disasters', pages: ['history'] },
  { id: 'timeline', name: 'Timeline', hint: 'Events in order; chapters, types, branches; the story line', pages: ['timeline', 'charts'] },
  { id: 'looks', name: 'Looks', hint: 'How each thing is drawn, designed in depth', pages: ['looks'] },
  { id: 'present', name: 'Presentation', hint: 'Shots of the story, to show others; then the export', pages: ['shots', 'export'] },
];
export const PAGES: Array<{ id: Page; studio: Studio; name: string }> = [
  { id: 'map', studio: 'map', name: 'Map Studio' }, { id: 'history', studio: 'history', name: 'History' }, { id: 'timeline', studio: 'timeline', name: 'Timeline' }, { id: 'charts', studio: 'timeline', name: 'Story line' },
  { id: 'looks', studio: 'looks', name: 'Looks' }, { id: 'shots', studio: 'present', name: 'Shots' }, { id: 'export', studio: 'present', name: 'Export' },
];
export const studioOf = (p: Page): Studio => PAGES.find((x) => x.id === p)!.studio;
/** Whether a page works on shots (the presentation view of the map) or on the world itself (the story line, of its events, D691). */
export const presents = (p: Page): boolean => p === 'shots' || p === 'export';
/** (D691) Whether a page is of the story's events, a map at most a small one beside them: the Timeline page, as rows, a list or the story line. */
export const ofEvents = (p: Page): boolean => p === 'timeline' || p === 'charts';
/** The panel a page cannot be without: the map (or the shot's preview); the Timeline page's timeline (D685), with the map in its corner; the chart. */
export const mainPanel = (p: Page): PanelId => (p === 'timeline' ? 'timeline' : p === 'charts' ? 'story-line' : VIEWER);
/** Whether a page has tools to draw on the map with (the others choose and inspect only). */
export const drawsOn = (p: Page): boolean => p === 'map' || p === 'history';
/** The pages with tools in hand (D251): those that draw on the map, and the Looks studio, which designs by hand. */
export const hasTools = (p: Page): boolean => drawsOn(p) || p === 'looks';
export const isPage = (v: unknown): v is Page => PAGES.some((p) => p.id === v);

const WORLD: Page[] = ['map', 'history', 'timeline', 'looks'];
const SHOTS: Page[] = ['shots', 'export'];
const EVERY: Page[] = PAGES.map((p) => p.id);

/**
 * (D656, D674) The same five lists in every room, in the same order and the same place: the story (its chapters and
 * events), its cast (countries, people, cities, areas), the maps, the shots, the notes. Learnt once.
 */
export const ORGANISER: PanelId[] = ['story', 'cast', 'maps', 'shots', 'notes'];
/** `more`: a room's own lists, before or after them. */
const organiser = (front: PanelId, size = 300, before: PanelId[] = [], after: PanelId[] = []) => stack([...before, ...ORGANISER, ...after], size, front);
/** Which of the five holds what a list of its own also shows: where a link to that list leads when it is not open itself. */
const WITHIN: Record<string, PanelId> = { countries: 'cast', places: 'cast', areas: 'cast', layers: 'maps' };
export const listHome = (id: PanelId, open: (p: PanelId) => boolean): PanelId => (!open(id) && WITHIN[id]) || id;

/** (D524, timeline-135) Whether a panel can be closed on a page: the Timeline on its own page cannot, nor the story line
 * on its own (one slip would empty the page's middle); there the small map can. */
export function closableOn(id: PanelId, page: Page): boolean { return mainPanel(page) === VIEWER ? panelInfo(id)?.closable !== false : id !== mainPanel(page); }

/** Every panel there is: its name on its tab, the pages it can be opened in, the least it may measure. */
export interface PanelInfo { id: PanelId; title: string; pages: Page[]; hint: string; minW?: number; minH?: number; closable?: boolean }
export const PANELS: PanelInfo[] = [
  { id: VIEWER, title: 'Map', pages: EVERY, hint: 'The map, as set by the View button', minW: 200, minH: 120, closable: false },
  { id: 'tools', title: 'Tools', pages: ['map', 'history', 'looks'], hint: 'The tools to draw on the map with', minW: 40 },
  { id: 'gallery', title: 'New map', pages: ['map'], hint: 'Every kind of map: choose one, set it up, create it', minW: 260 },
  { id: 'story', title: 'Story', pages: EVERY, hint: 'The chapters of the story and the events in them, as a table of contents; or every event by its date' },
  { id: 'cast', title: 'Cast', pages: EVERY, hint: 'All who and what is in the story: countries and their groups, people, cities, areas' },
  { id: 'maps', title: 'Maps', pages: EVERY, hint: 'The maps of this project, and the layers of the one viewed' },
  { id: 'shots', title: 'Shots', pages: EVERY, hint: 'The shots of this project' },
  { id: 'notes', title: 'Notes', pages: EVERY, hint: 'What is written in Plan: a click turns to the note' },
  // (One kind alone, for those who want it beside the five.)
  { id: 'layers', title: 'Layers', pages: WORLD, hint: 'The layers of the map being viewed: which are shown, which is drawn on' },
  { id: 'countries', title: 'Countries', pages: WORLD, hint: 'Countries and factions, and the groups they are kept in' },
  { id: 'places', title: 'People and cities', pages: WORLD, hint: 'People, cities and other points on the map' },
  { id: 'areas', title: 'Areas', pages: WORLD, hint: 'Areas, lines and points drawn on the map: claims, fronts, roads, battles' },
  { id: 'properties', title: 'Properties', pages: EVERY, hint: 'What is selected (with nothing selected, the map)' },
  { id: 'looks', title: 'Looks', pages: ['history', 'timeline', 'looks', 'shots', 'charts'], hint: 'How the chosen thing is drawn: colour, borders, label (Ctrl+D)', minW: 200 },
  { id: 'effects', title: 'Effects', pages: ['history', 'timeline', 'looks', 'shots'], hint: 'The effects of what is chosen; with nothing chosen all of them, to drag onto something on the map or in the lists', minW: 170 },
  // (D688) Its events as the story or as a list: the Table and the Outline of before.
  { id: 'timeline', title: 'Timeline', pages: WORLD, hint: 'The date viewed, playing history, and the events, as the story or as a list' },
  // (D378, D691) The story line (its charts: a line that parts and meets, or rows and years). (D10000) On the Timeline page again.
  { id: 'story-line', title: 'Story line', pages: ['charts'], hint: 'The story as a line: its events as stops on a line that splits where things happen at once' },
  // (History's compact time bar, D244: the full timeline is the Timeline studio's, and opened here from the Window menu.)
  // (D530, mapstudio-1, shell-27) Map Studio has the same slim line of time: the ground needs only the date.
  { id: 'timebar', title: 'Time', pages: ['map', 'history'], hint: 'The date viewed, the event drawn into, playing history', minH: 84 },
  // (The Timeline studio's own, D241.)
  { id: 'types', title: 'Types', pages: ['timeline'], hint: 'Event types: colours, how territory spreads, default length', minW: 200 },
  { id: 'branches', title: 'Branches', pages: ['timeline'], hint: 'Branches, alternative timelines that split off at a date: view, make, edit, delete', minW: 200 },
  { id: 'statistics', title: 'Statistics', pages: ['timeline'], hint: 'Numbers that change over time (people, armies…), shown as counters in shots', minW: 200 },
  { id: 'calendar', title: 'Calendar', pages: ['timeline'], hint: 'This map\'s calendar: the Gregorian, or your own months and eras', minW: 240 },
  { id: 'story-design', title: 'Story line design', pages: ['charts'], hint: 'How the story line looks, and what is placed on it', minW: 260 },
  // (The Looks studio's own, D248.)
  { id: 'library', title: 'Library', pages: ['looks'], hint: 'The whole map\'s looks, and your own with names: how many wear each', minW: 200 },
  { id: 'parts', title: 'Parts', pages: ['looks'], hint: 'The thing\'s parts as drawn; choose one to edit it in Looks', minW: 200 },
  // (shell-115) Names that cannot be mixed up: the list of shots, one shot's settings, the shots as clips.
  { id: 'shot', title: 'Shot settings', pages: ['shots'], hint: 'The settings of the shot chosen' },
  { id: 'export', title: 'Export', pages: ['export'], hint: 'What is exported, how and where' },
  { id: 'shot-timeline', title: 'Clips', pages: SHOTS, hint: 'The shots as clips, and the frame shown' },
];
export const panelInfo = (id: PanelId): PanelInfo | undefined => PANELS.find((p) => p.id === id);
/** Whether a panel can be opened in a page. */
export const panelOn = (id: PanelId, page: Page): boolean => !!panelInfo(id)?.pages.includes(page);

/**
 * (D530) Whether a panel's things can be on the map viewed: a panel shows only where they can. A flat or city map has
 * no countries: its districts and owners are the Countries panel's there, worked on in History (and designed in Looks),
 * so the panel is left out of Map Studio and the Timeline on such a map; nor has it statistics. Left out is only not
 * drawn: the layout keeps the panel, and it is back on a map that can hold its things.
 */
export function panelFits(id: PanelId, page: Page, space: { kind: string } | null | undefined, powers = true): boolean {
  // (space-105, -106, D583) A map of space takes no drops and draws on no layer: Effects, Layers and Areas are folded there.
  // (looks-17) Its Looks page: no countries' lists unless the project has powers; no places.
  if (space?.kind === 'space') {
    if (page === 'looks' && id === 'countries') return powers;
    if (page === 'looks' && id === 'places') return false;
    return id !== 'effects' && id !== 'layers' && id !== 'areas' && id !== 'library';
  }
  if (space?.kind !== 'plane') return true;
  if (id === 'countries') return page === 'history' || page === 'looks';
  return id !== 'statistics';
}

/**
 * (D530, mapstudio-88) The arrangements kept: one for each page, and a second for Map Studio on a flat or city map,
 * where only the tools stand left of the map and Maps and Layers are tabs above Properties at the right.
 */
export type DockKey = Page | 'map-flat';
export const DOCK_KEYS: DockKey[] = [...PAGES.map((p) => p.id), 'map-flat'];
/** The page an arrangement is of. */
export const pageOfKey = (k: DockKey): Page => (k === 'map-flat' ? 'map' : k);

/**
 * Each page's first arrangement: what Reset workspace returns to until another is saved. (shell-29, D553) On a window
 * narrower than 1,600 points (a laptop's 1,440) the side columns start narrower, so the map keeps about two thirds of
 * the width; their least widths still hold, and a column dragged wider keeps its width.
 */
export function defaultDock(page: DockKey): DockLayout {
  const l = firstDock(page);
  const w = typeof window === 'undefined' ? 0 : window.innerWidth;
  if (!w || w >= 1600) return l;
  const k = Math.max(0.75, (w / 1600) ** 2);
  const narrow = (n: DockNode, across: boolean): DockNode => {
    const size = across && n.size > 60 ? Math.round(n.size * k) : n.size;
    return n.kind === 'stack' ? { ...n, size } : { ...n, size, children: n.children.map((c) => narrow(c, n.dir === 'row')) };
  };
  return { ...l, root: narrow(l.root, false) };
}
function firstDock(page: DockKey): DockLayout {
  switch (page) {
    case 'map-flat':
      return { root: split('col', [split('row', [stack(['tools'], 44), stack([VIEWER]), split('col', [organiser('layers', 240, ['layers']), stack(['properties'])], 350)]), stack(['timebar'], 84)]), floats: [] };
    case 'map':
      return mapDock(narrowWindow());
    case 'history':
      // (D677) The map, and under it, as wide as it, the timeline: seven parts and three.
      return { root: historyRow(stack(['timebar'], timeHeight())), floats: [] };
    case 'timeline':
      // (D685) The events take the room; the small map that follows the date stands in the timeline's own corner, the five
      // lists are folded to a strip (each chapter's row has its name), and the page of what is chosen comes with a choice.
      // Types, Branches (the ⑂ button), Statistics and Calendar open into the lists' group from its ≡ menu and the Window menu.
      return timelineDock();
    case 'looks':
      return looksDock();
    case 'shots':
      // (The Looks and Effects panels beside the shot, under its settings, D239.) (D528, present-26, -27, -76) The Shots
      // list folded to a strip (the clips under the preview choose shots, "+ Shot" first among them); the Shot panel the
      // whole column, Looks and Effects folded at its foot until a country is clicked; the timeline only as tall as it needs.
      // (D7001) The effects are in the Looks panel, for what is chosen; the Effects panel opens from the Window menu.
      return shotsDock();
    case 'charts':
      return chartsDock();
    case 'export':
      // (present-108) The Shots list as wide as on the Shots page.
      return exportDock(organiser('shots'));
  }
}

/** (D530, mapstudio-12) A laptop's window or smaller: Map Studio's side columns start folded to slim edges. */
const narrowWindow = (): boolean => typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth < 1600;

/** Maps over Layers, one above the other: Map Studio's lists before the five (D530, mapstudio-11; the Maps list holds both now). */
const mapsOverLayers = () => split('col', [stack(['maps'], 190), stack(['layers'])], 230);
/**
 * Map Studio's first arrangement (D530, D674): the tools; the five lists, the maps in front; the map
 * (the gallery of new maps is a window over it now, flatcity-85); Properties; under them History's slim line of time
 * (mapstudio-1, shell-27; the full Timeline from its ≡ menu, the Window menu or the Timeline page). On a small window
 * the two side columns start folded to slim edges that open with one click (mapstudio-12).
 */
function mapDock(narrow = false, left: DockNode = organiser('maps')): DockLayout {
  const right = stack(['properties'], 350);
  if (narrow) { left.folded = true; right.folded = true; }
  return { root: split('col', [split('row', [stack(['tools'], 44), left, stack([VIEWER]), right]), stack(['timebar'], 84)]), floats: [] };
}

/**
 * The Looks page (D248; D533; D7001): the lists at the left, Events among them (looks-6), folded to a strip on a laptop
 * (looks-100); the stage; at the right the Looks panel alone, one part at a time (Parts and Effects open from Window).
 */
function looksDock(right: ReturnType<typeof stack> | ReturnType<typeof split> = stack(['looks'], 380), narrow = typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth < 1600, lists: ReturnType<typeof stack> = organiser('library', 320, ['library'])): DockLayout {
  // (D7004, D674, D7009) The Library the first of the lists, and in front: the whole project is in it.
  return { root: split('row', [stack(['tools'], 44), { ...lists, ...(narrow ? { folded: true } : {}) }, stack([VIEWER]), right]), floats: [] };
}
/** Its lists before the five (D674), with the Library (D7004) and before it. */
const looksLists = (library: boolean) => stack([...(library ? ['library'] : []), 'countries', 'layers', 'places', 'areas', 'events'], 230, 'countries');
/** (D7001) Its right column before: the thing's Parts over its Looks, over the Effects panel. */
const exportDock = (lists: ReturnType<typeof stack>): DockLayout => ({ root: split('col', [split('row', [lists, stack([VIEWER]), stack(['export'], 380)]), stack(['shot-timeline'], 96)]), floats: [] });
const shotsDock = (effects = false, lists = organiser('shots')): DockLayout => ({ root: split('col', [split('row', [{ ...lists, folded: true }, stack([VIEWER]), split('col', [stack(['shot']), { ...stack(['looks']), folded: true }, ...(effects ? [{ ...stack(['effects'], 220), folded: true }] : [])], 330)]), stack(['shot-timeline'], 96)]), floats: [] });
/** (D691, D10000) The story line, laid out as the Timeline: the lists folded to a strip, the Story in front; its design (and what is chosen) at the right. `map`: where a small map goes when it is asked for. */
function chartsDock(after: PanelId[] = [], map = false, front: PanelId = 'story'): DockLayout {
  const right = stack(['story-design', 'properties', ...(map ? ['looks'] : [])], 330);
  return { root: split('row', [{ ...organiser(front, 300, [], after), folded: true }, stack(['story-line']), map ? split('col', [stack([VIEWER], 210), { ...right, size: 0 }], 330) : right]), floats: [] };
}
/** The right side of the Looks page before D7001. */
const looksRightD533 = () => split('col', [stack(['parts'], 210), stack(['looks']), stack(['effects'])], 380);

function timelineDock(after: PanelId[] = []): DockLayout {
  return { root: split('row', [{ ...organiser('story', 300, [], after), folded: true }, stack(['timeline']), stack(['properties', 'looks'], 360, 'properties')]), floats: [] };
}
/** Its first arrangement before the map stood in the timeline's corner (D674). */
function timelineDockD674(after: PanelId[] = []): DockLayout {
  // (D674, D659) The small map in the corner is a small one: it follows the date, no more; the story has the column.
  return { root: split('row', [split('col', [stack([VIEWER], 196), organiser('story', 0, [], after)], 300), stack(['timeline', 'story-line']), stack(['properties', 'looks', 'story-design'], 320, 'properties')]), floats: [] };
}
/** The Timeline page's first arrangement before the five lists (D553). */
function timelineDockD553(own: PanelId[]): DockLayout {
  // (D518, timeline-28) Properties has the whole right column, Looks and the chart's design (then here) one tab away beside it;
  // (timeline-95) the small map taller, nearer the Earth's shape, over the Chapters tab; (shell-10, D553) a share of the
  // column's height (half), not a fixed strip, and the column a little wider.
  return { root: split('row', [split('col', [stack([VIEWER], 0), stack(own, 0, 'groups')], 320), stack(['timeline', 'story-line']), stack(['properties', 'looks', 'story-design'], 320, 'properties')]), floats: [] };
}
/** The Timeline page's arrangement before D518: Properties over Looks and Story line design. */
function timelineDockD501(own: PanelId[]): DockLayout {
  return { root: split('row', [split('col', [stack([VIEWER], 200), stack(own, 0, 'groups')], 290), stack(['timeline']), split('col', [stack(['properties']), stack(['looks', 'story-design'])], 320)]), floats: [] };
}

/** (D677) From this height on the time bar is History's timeline, lower a line of time: a strip as high as in the other rooms. */
export const TIME_TALL = 150, TIME_STRIP = 84;
/** How high History's timeline is at first: three tenths of the window, and no more than it can use. */
export const timeHeight = (): number => (typeof window === 'undefined' || !window.innerHeight ? 334 : Math.round(Math.max(TIME_TALL, Math.min(334, window.innerHeight * 0.3))));
/**
 * History's panels: the tools, the lists, the map (with the timeline under it, D677), Properties over the Looks panel.
 * (D501, history-8 and 9) The lists show the four of drawing history, every name readable; Layers, Maps and Effects open
 * into the same group from its ≡ menu (`all`: where they go) and the Window menu.
 */
function historyRow(time: DockNode | null, all = false) {
  // (D674) The five lists, the cast in front; `all`: where one kind alone goes when it is asked for (the Window menu).
  // (D537, history-10) Looks a tab behind Properties, which gets the whole height ("Design…" and Ctrl+D bring Looks
  // forward). (history-11) On a small window (a laptop's 1,440 pixels or less) the lists start folded to a thin strip.
  const listStack = organiser('cast', 300, [], all ? ['countries', 'places', 'areas', 'layers', 'effects'] : []);
  if (!all && smallWindow()) listStack.folded = true;
  return split('row', [stack(['tools'], 44), listStack, time ? split('col', [stack([VIEWER]), time]) : stack([VIEWER]), stack(['properties', 'looks'], 310, 'properties')]);
}
/** History's first arrangement before D677: a line of time under everything, the full Timeline over it where it was open. */
export const historyD674 = (timeline = false): DockLayout => ({ root: split('col', [historyRow(null), ...(timeline ? [stack(['timeline'], 190)] : []), stack(['timebar'], TIME_STRIP)]), floats: [] });
/** (D537) A window of a laptop's size or smaller, when the first layouts are made. */
const smallWindow = () => typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 1500;
/** History's first arrangement before the five lists (D537). */
const historyD537 = (): DockLayout => ({ root: split('col', [split('row', [stack(['tools'], 44), stack(['countries', 'places', 'events', 'areas'], 270, 'countries'), stack([VIEWER]), stack(['properties', 'looks'], 310, 'properties')]), stack(['timebar'], 84)]), floats: [] });
/** History's arrangement of D501 (Properties over Looks), for an untouched layout to become the new one. */
function historyD501() {
  return { root: split('col', [split('row', [stack(['tools'], 44), stack(['countries', 'places', 'events', 'areas'], 270, 'countries'), stack([VIEWER]), split('col', [stack(['properties']), stack(['looks'])], 310)]), stack(['timebar'], 84)]), floats: [] } as DockLayout;
}

/**
 * Where a panel goes when it is opened in a page whose first arrangement does not hold it (else it would float): in
 * History, the full Timeline a tab beside the one under the map (D677). The page's first arrangement otherwise.
 */
export function homeDock(page: DockKey): DockLayout {
  if (page === 'history') return { root: historyRow(stack(['timebar', 'timeline'], timeHeight()), true), floats: [] };
  if (page === 'timeline') return timelineDock(['types', 'branches', 'statistics', 'calendar', 'countries', 'places', 'areas', 'layers']);
  if (page === 'charts') return chartsDock(['countries', 'places', 'areas', 'layers'], true);
  if (page === 'looks') return looksDock(undefined, undefined, organiser('library', 320, ['library'], ['countries', 'layers', 'places', 'areas']));
  // (D530) In Map Studio the full Timeline goes over the line of time, as in History; the gallery beside the map.
  if (page === 'map') { const d = mapDock(); return { root: split('col', [split('row', [stack(['tools'], 44), organiser('maps', 300, [], ['layers', 'countries', 'places', 'areas']), stack([VIEWER, 'gallery']), stack(['properties'], 350)]), stack(['timeline'], 190), stack(['timebar'], 84)]), floats: d.floats }; }
  return defaultDock(page);
}

/**
 * The first layouts before D501, by page: a layout still as it was at first (never arranged by hand) becomes the new
 * first one, so the fewer tabs reach those who never changed them. One arranged by hand is never changed.
 */
const BEFORE_D501: Partial<Record<DockKey, () => DockLayout[]>> = {
  // (D674) Each room's own lists, before the same five stood in every one.
  'map-flat': () => [({ root: split('col', [split('row', [stack(['tools'], 44), stack([VIEWER]), split('col', [stack(['maps', 'layers'], 220, 'layers'), stack(['properties'])], 350)]), stack(['timebar'], 84)]), floats: [] })],
  // (D530) Map Studio's first layout before: Maps and Layers as two tabs, the gallery beside the map, the full Timeline.
  map: () => [mapDock(false, mapsOverLayers()), ({ root: split('col', [split('row', [stack(['tools'], 44), stack(['maps', 'layers'], 230, 'maps'), stack([VIEWER, 'gallery']), stack(['properties'], 350)]), stack(['timeline'], 130)]), floats: [] })],
  // (D528) Presentation's first layouts before stage 3e: replaced only where they are still exactly as they were at first.
  shots: () => [shotsDock(false, stack(['shots'], 250)), shotsDock(true, stack(['shots'], 250)), ({ root: split('col', [split('row', [stack(['shots'], 250), stack([VIEWER]), split('col', [stack(['shot']), stack(['looks', 'effects'])], 330)]), stack(['shot-timeline'], 150)]), floats: [] })],
  export: () => [exportDock(stack(['shots'], 250)), ({ root: split('col', [split('row', [stack(['shots'], 230), stack([VIEWER]), stack(['export'], 380)]), stack(['shot-timeline'], 110)]), floats: [] })],
  // (D537) And History's of D501, Properties over Looks: the new one, Looks a tab behind Properties.
  history: () => [historyD674(), historyD674(true), historyD537(), ({ root: split('col', [split('row', [stack(['tools'], 44), stack(['layers', 'countries', 'places', 'areas', 'events', 'maps', 'effects'], 250, 'countries'), stack([VIEWER]), split('col', [stack(['properties']), stack(['looks'])], 310)]), stack(['timebar'], 84)]), floats: [] }), historyD501()],
  // (D518) And the Timeline page's of D501, never arranged by hand: the new one.
  // (D685) And D674's, the small map over the lists.
  timeline: () => [timelineDockD674(), timelineDockD553(['groups', 'types']), timelineDockD553(['groups', 'types', 'branches', 'statistics', 'calendar']), timelineDockD501(['groups', 'types', 'branches', 'statistics', 'calendar']), timelineDockD501(['groups', 'types'])],
  // (D10000) The story line's when it was a page of Presentation, the shots in front.
  charts: () => [chartsDock([], false, 'shots')],
  // (D533) The Looks page's first one before D533; (D7001) and D533's, its lists open or folded.
  looks: () => [{ root: split('row', [stack(['tools'], 44), stack(['parts', 'countries', 'layers', 'places', 'areas'], 250, 'parts'), stack([VIEWER]), split('col', [stack(['looks']), stack(['effects'], 300)], 380)]), floats: [] }, ...[false, true].flatMap((narrow) => [looksDock(looksRightD533(), narrow, looksLists(false)),
    // (D7004) And D7001's, without the Library; (D674) and D7004's.
    looksDock(undefined, narrow, looksLists(false)), looksDock(undefined, narrow, looksLists(true))])],
};

/** Two layouts alike in every part: their groups, sizes and folds (not the groups' own ids). */
function sameExactly(a: DockLayout, b: DockLayout): boolean {
  const sig = (n: DockLayout['root']): string => `${n.size}${n.folded ? 'f' : ''}` + (n.kind === 'stack' ? `[${n.panels.join(',')}:${n.active}]` : `${n.dir}(${n.children.map(sig).join(' ')})`);
  return sig(a.root) === sig(b.root) && !a.floats.length && !b.floats.length;
}

/** A page's arrangement now, and the one saved for it (null: none saved; Reset returns to the first). */
export interface PageDock { live: DockLayout; saved: DockLayout | null }
export type Docks = Record<DockKey, PageDock>;

/** Whatever was kept, made valid page by page. */
export function cleanDocks(raw: unknown): Docks {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = {} as Docks;
  for (const id of DOCK_KEYS) {
    const v = (r[id] && typeof r[id] === 'object' ? r[id] : {}) as Record<string, unknown>;
    const known = (p: PanelId) => panelOn(p, pageOfKey(id));
    const first = defaultDock(id);
    const required = [mainPanel(pageOfKey(id))];
    const saved = v.saved ? cleanLayout(v.saved, known, first, required) : null;
    const live = cleanLayout(v.live, known, saved ?? first, required), before = (BEFORE_D501[id]?.() ?? []).map((b) => cleanLayout(b, known, b, required));
    // (Presentation's pages: only a layout still exactly as it was at first, its sizes too.)
    const exact = id === 'shots' || id === 'export';
    // ((D7004) A layout kept from before the Library: its tab put in once, so that one closed since stays closed.)
    const lib = (l: DockLayout) => (id === 'looks' && !r.library ? withTabFirst(l, 'countries', 'library') : l);
    // ((D674) And from before the five lists: those it lacks put among the lists it has, once.)
    const five = (l: DockLayout) => (r.organiser ? l : withTabs(l, ORGANISER, [...ORGANISER, 'library', 'countries', 'places', 'areas', 'layers']));
    // ((D7009) And from before the Library was in front: the first layout just as it was, once; one arranged by hand stays.)
    const front = id === 'looks' && !r.front && [false, true].some((narrow) => sameExactly(live, looksDock(undefined, narrow, organiser('cast', 320, ['library']))));
    const tab = (l: DockLayout) => five(lib(l));
    out[id] = { live: front || before.some((b) => (exact ? sameExactly(live, b) : sameShape(live, b))) && !live.floats.length ? first : tab(live), saved: saved && tab(saved) };
  }
  return out;
}

const KEY = 'mapmaker.docks', KEY_PAGE = 'mapmaker.page';
export function loadDocks(): Docks {
  try { return cleanDocks(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return cleanDocks(null); }
}
export function saveDocks(v: Docks): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...v, library: 1, organiser: 1, front: 1 })); } catch { /* storage may be unavailable */ }
}
/** The page last worked in, if it was one on the world (a session never opens in Presentation). */
export function loadPage(): Page {
  try { const v = localStorage.getItem(KEY_PAGE); return isPage(v) && studioOf(v) !== 'present' ? v : 'history'; } catch { return 'history'; }
}
export function savePage(p: Page): void {
  try { localStorage.setItem(KEY_PAGE, p); } catch { /* storage may be unavailable */ }
}
