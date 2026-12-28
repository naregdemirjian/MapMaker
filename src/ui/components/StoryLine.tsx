import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLive, store } from '../store.ts';
import { toApproxYear, fromApproxYear, fromStore, instant, compare, MS_PER_DAY, type Instant } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { listedHere } from '../events-here.ts';
import { branchTree, branchStart } from '../../temporal-engine/branches.ts';
import { MAIN_BRANCH, isBaseEvent, undated } from '../../world-model/schema.ts';
import * as cmd from '../../domain/commands.ts';
import { eventFilterSet, sortedGroups } from './EventGroups.tsx';
import { filterKey } from '../chapter.ts';
import { layoutStoryline, labelRect, storyCrossings, lineCrossings, type SLEvent, type SLStop, type SLLaid, type SLMetrics } from '../storyline-layout.ts';
import { periodName, periodRows, periods, rowName } from '../../domain/periods.ts';
import { choosePeriod } from '../period-acts.ts';
import { openMenu, eventMenu } from './ContextMenu.tsx';
import type { MenuItem } from '../store.ts';
import { nameMatches } from '../name-match.ts';
import { typeColor, eventTypes as eventTypesOf } from '../../domain/event-types.ts';
import { type KeyData, type KeyEntry } from '../story-key.ts';
import { Api } from '../api.ts';
import { assetUrl } from '../../render-engine/assets.ts';
import { newItem, sectionSpans, type StoryPage, type StoryItem, type StoryEnd, type StorySettings, type SectionSpan, type StorySection } from '../../domain/story.ts';
import { newId } from '../../world-model/world.ts';
import { storyNow, styleOf, changeStory, previewStory, setItem, removeItems, storyIdOf, orderItem, duplicateItem, lockItem, lockItems, chosenItems, chosenOf, toggleChosen } from '../story-state.ts';
import { linePath, linkPath, colour, FONTS, type StoryStyle, type FontId } from '../story-style.ts';
import { textWidth, wrapText, fitText, fontsOf } from '../story-text.ts';
import { wheelOf, wheelPixels, zoomFactor, spaceHeld, spaceUsed } from '../gestures.ts';
import { saveToExports } from '../save-export.ts';
import { facts, titleBox, drawTitle, keyBox, drawKey } from './StoryDesignItems.tsx';
import { iconPath, iconTransform } from '../story-icons.ts';
import { pageOf, pageShape, pageFit, pagePixels } from '../story-pages.ts';
import { pinAnchor, pinnedPlace, pinAt, moveTo, nearestEvent, type Anchor } from '../story-pin.ts';
import { snapNear, dateAt, dropAt, planStopDrop, applyDrop, pullOut, type Snap, type DropPlan } from '../story-move.ts';
import { takesPartOf, partLine, partLines, suggestedTakesPartAll, type TakesPart } from '../../domain/takes-part.ts';
import { countryLines, countryOrder, type CountryLine } from '../../domain/story-countries.ts';
import { characterJourneys, journeyMeetings, type Journey } from '../../domain/story-journeys.ts';
import type { SLSpan } from '../storyline-layout.ts';
import { rowBreaks, makeTurn, pageRowWidth, turnBox, rowBands, type Span, type Drawn } from '../story-turn.ts';
import { whenSays } from '../../domain/event-when.ts';
import { chooseUnit, ticks } from '../time/axis.ts';
import { fitRows, layoutRows, pageRows, rowYears } from '../charts/rows-layout.ts';
import { SHEET_STEP, sheetIn, sheetRowWidth, sheetRowsStep, sheetScale } from '../story-sheet.ts';
import { HEAD_LINE, RowNames, RowsGround, YearLines, YearsOver, yearsTop, type RowsLook } from '../charts/RowsParts.tsx';

const ONE = '__story';
/** (D627) The least a stop is drawn when a type has an icon on it (the icon needs room). */
const ICON_STOP = 22;
/** A date as short as it can be said: its year alone on the first day of a year. */
function dateText(t: Instant): string {
  const cal = calendarNow(), c = cal.toCivil(t);
  return cal.format(t, c.month === 1 && c.day === 1 && t.ms === 0 ? 'year' : 'day');
}
const dayOf = (y: number): Instant => { const t = fromApproxYear(y); return instant(Math.round(t.day + t.ms / MS_PER_DAY)); };
const yearText = (y: number) => calendarNow().format(dayOf(y), 'year');

/** A name's box as drawn: plain (its lines and date) or a card (a picture, the name, date and description). */
interface Label { card: boolean; lines: string[]; date: string; w: number; h: number; pic: string | null; picH: number; desc: string[]; /** (D627) Words quoted on a card. */ quote: string[]; pill: string }
type Fonts = ReturnType<typeof fontsOf>;

function plainLabel(name: string, date: string, st: StoryStyle, f: Fonts): Label {
  const lines = wrapText(name, f.name, st.names.maxWidth, 3);
  const w = Math.max(...lines.map((l) => textWidth(l, f.name)), st.names.dates ? textWidth(date, f.date) : 0);
  return { card: false, lines, date, w: Math.ceil(w), h: lines.length * f.nameLine + (st.names.dates ? f.dateLine : 0), pic: null, picH: 0, desc: [], quote: [], pill: fitText(name, f.name, st.names.maxWidth) };
}
/** (D691) On a timeline a name stands on one line, its date after it. */
function rowLabel(name: string, date: string, st: StoryStyle, f: Fonts): Label {
  const line = fitText(name, f.name, LONGEST), d = st.names.dates ? date : '';
  return { card: false, lines: [line], date: d, w: Math.ceil(textWidth(line, f.name) + (d ? 8 + textWidth(d, f.date) : 0)), h: f.nameLine, pic: null, picH: 0, desc: [], quote: [], pill: line };
}
/** (D691) How long a name may be on a timeline before it is cut; how wide a row's name is before it goes on in the next line; the room the tools take on screen. */
const LONGEST = 420, HEAD_WIDE = 168, TOOLS = 56;
function cardLabel(name: string, date: string, pic: string | null, text: string, st: StoryStyle, f: Fonts, quote = ''): Label {
  const inner = st.cards.width - 16;
  const lines = wrapText(name, f.name, inner, 3);
  const picH = pic ? Math.round(inner * 0.6) : 0;
  const desc = st.cards.lines > 0 && text ? wrapText(text, f.text, inner, st.cards.lines) : [];
  // (D627) A quote: in italics under the words, in quotation marks, behind a thin rule.
  const q = quote.trim() ? wrapText(`\u201C${quote.trim().replace(/^[\u201C"]|[\u201D"]$/g, '')}\u201D`, `italic ${f.text}`, inner - 10, 5) : [];
  const h = 8 + (pic ? picH + 6 : 0) + lines.length * f.nameLine + (st.names.dates ? f.dateLine : 0) + (desc.length ? 4 + desc.length * f.textLine : 0) + (q.length ? 6 + q.length * f.textLine : 0) + 8;
  return { card: true, lines, date, w: st.cards.width, h, pic, picH, desc, quote: q, pill: fitText(name, f.name, st.names.maxWidth) };
}

/**
 * The room between two moments made larger or smaller (the story line's zoom). Crowded events gather when far out.
 * (D649) Seen smaller to have it all in view: zooming in makes it larger again first, up to as drawn.
 * (D10001) Fixed: the whole sheet seen nearer or farther, about the middle of the view (`held`: about the pointer).
 */
export function storyZoom(f: number, held = false): void {
  const z = store.story.scale ?? 1;
  if (store.storyFixed) { if (!held) window.dispatchEvent(new Event('mapmaker:story-hold')); seeSheet(z * f); return; }
  if (z < 1 && f > 1) { const nz = Math.min(1, z * f); store.set({ story: { step: store.story.step, ...(nz < 0.999 ? { scale: nz } : {}) } }); return; }
  setStoryStep(store.story.step * f, z);
}
const seeSheet = (z: number): void => store.set({ story: { step: store.story.step, scale: sheetScale(z, store.storyLaid?.sheet?.least ?? 0) } });
/** (D10001) Fixed, or laid anew as one zooms: the date in the middle of the view stays there. */
export function setStoryFixed(on: boolean): void {
  if (store.storyFixed === on) return;
  window.dispatchEvent(new Event('mapmaker:story-hold'));
  fitting = 0;
  const key = store.world ? storyIdOf(store.world) ?? '' : '';
  store.set({ storyFixed: on, story: on ? { step: SHEET_STEP, scale: store.storyScales[key] ?? 1 } : { step: store.storySteps[key] ?? store.story.step } });
}
function setStoryStep(step: number, scale: number): void {
  const st = store.world ? styleOf(storyNow(store.world)) : null;
  const least = st?.layout.form === 'rows' ? 0.05 : st?.collapse.on ? 0.5 : 30;
  store.set({ story: { step: Math.max(least, Math.min(420, step)), ...(scale < 0.999 ? { scale } : {}) } });
}
/**
 * All of the story line in view (in a few passes: zoomed out, events gather and the line grows shorter still). (D649)
 * Its lines too, seen smaller, where they need no more than a little smaller to fit and names stay readable (`all`:
 * however small: every line in view).
 */
let fitting = 0, fitAll = false;
/** (D649) The least a story line is seen at by Fit: names still readable (about 9 px). */
const READABLE = 0.7;
export function storyFit(all = false): void {
  if (store.storyFixed) { fitting = 0; seeSheet(Math.min(1, store.storyLaid?.sheet?.whole ?? 1)); window.dispatchEvent(new Event('mapmaker:story-home')); return; }
  const l = store.storyLaid, whole = l?.whole?.(all);
  // (D691) A timeline: at once.
  if (whole) { fitting = 0; setStoryStep(whole.step, whole.scale); window.dispatchEvent(new Event('mapmaker:story-home')); return; }
  fitting = 6; fitAll = all;
  // (D636) Down the page, the view's height; wrapped, as many rows as the view holds.
  if (l && l.width > 0) setStoryStep(store.story.step * Math.max(0.02, Math.min(4, (l.fit ?? l.view.w - 40) / l.width)), store.story.scale ?? 1);
  window.dispatchEvent(new Event('mapmaker:story-home'));
}
/** A story line seen for the first time: all of it; fixed, all of it where its names can be read then, else as large as drawn. */
function storyOpens(): void {
  if (!store.storyFixed) { storyFit(); return; }
  const whole = store.storyLaid?.sheet?.whole ?? 1;
  if (whole >= READABLE) storyFit();
}
/** Every longer event with events in it folded, or all opened. */
export function storyFoldAll(fold: boolean): void {
  if (!fold) { changeStory((s) => ({ ...s, folded: [] }), 'Open every longer event'); return; }
  const ids = new Set(store.world ? storyNow(store.world).folded : []);
  for (const g of store.storyLaid?.grounds ?? []) ids.add(g.id);
  changeStory((s) => ({ ...s, folded: [...ids] }), 'Fold every longer event');
}

/** The size of a note as drawn: its title, picture and text in lines. */
function noteLayout(i: Extract<StoryItem, { kind: 'note' }>, stack: string) {
  const inner = i.w - 20, tf = `700 ${i.size * 1.1}px ${stack}`, bf = `400 ${i.size}px ${stack}`;
  const title = i.title ? wrapText(i.title, tf, inner, 4) : [];
  const picH = i.file ? Math.round(inner * 0.62) : 0;
  const text = i.text ? wrapText(i.text, bf, inner, 60) : [];
  const h = 10 + title.length * i.size * 1.35 + (picH ? picH + 8 : 0) + text.length * i.size * 1.4 + 10;
  return { title, text, picH, h: Math.max(30, h), tf, bf };
}
const textFont = (i: Extract<StoryItem, { kind: 'text' }>) => `${i.italic ? 'italic ' : ''}${i.bold ? 700 : 400} ${i.size}px ${(FONTS[i.font as FontId] ?? FONTS.serif).stack}`;
/** The first zoom of the story line (`store.story.step`), at which things placed before D505 were laid out. */
const FIRST_STEP = 150;
/**
 * (D505, storyline-4) How large a thing placed is drawn: as made at the zoom it was placed at, and smaller with the line
 * when zoomed out further, so an arrangement keeps its order at any zoom (never larger than made: zoomed in, the line's
 * room grows and things keep their size).
 */
export function itemScale(i: StoryItem, step: number): number {
  return i.kind === 'link' ? 1 : Math.max(0.05, Math.min(1, step / (i.z ?? FIRST_STEP)));
}
/** Where a thing placed lies (in the line's own room: x along it, y down from its top); with `step`, as drawn at that zoom. */
export function itemBox(i: StoryItem, xOf: (t: number) => number, stack: string, step?: number, down = false): { x0: number; y0: number; x1: number; y1: number } | null {
  if (i.kind === 'link') return null;
  // (D636) Down the page, a thing placed is drawn upright from its place: its box turned about it.
  if (down) {
    const b = itemBox(i, xOf, stack, step);
    return b && turnBox(b, xOf(i.t), i.y);
  }
  if (step !== undefined) {
    const b = itemBox(i, xOf, stack), k = itemScale(i, step), ax = xOf(i.t);
    return b && { x0: ax + (b.x0 - ax) * k, y0: i.y + (b.y0 - i.y) * k, x1: ax + (b.x1 - ax) * k, y1: i.y + (b.y1 - i.y) * k };
  }
  const x = xOf(i.t);
  if (i.kind === 'title') return titleBox(i, x);
  if (i.kind === 'key') return keyBox(i, x, stack);
  if (i.kind === 'picture') return { x0: x, y0: i.y, x1: x + i.w, y1: i.y + i.h + (i.caption ? 22 : 0) };
  if (i.kind === 'note') return { x0: x, y0: i.y, x1: x + i.w, y1: i.y + noteLayout(i, stack).h };
  const lines = i.text.split('\n'), w = Math.max(10, ...lines.map((l) => textWidth(l, textFont(i))));
  const x0 = i.align === 'middle' ? x - w / 2 : i.align === 'end' ? x - w : x;
  return { x0, y0: i.y, x1: x0 + w, y1: i.y + lines.length * i.size * 1.2 };
}

interface Built { /** The room between moments it is laid at. */ step: number; /** (D691) A timeline: laid at any room between moments; its rows' names, in lines, how wide they stand. */ lay: (step: number) => SLLaid; heads: Map<string, string[]>; column: number; headFont: string;
  /** (D650) Lines drawn dashed (branches). */ dashed: Set<string>; laid: SLLaid; labels: Map<string, Label>; info: Map<string, LineInfo>; inactive: Set<string>; names: Map<string, string>; f: Fonts; m: Partial<SLMetrics>; spans: Map<string, SectionSpan & { head: string; date: string }>; secFont: string; sub: string; keyData: KeyData; /** (D628) Who each one's line is for. */ parts: Map<string, TakesPart>;
  /** (D648) What each event's map changes name (with a line for each country); (D649) whom its placements move (each character). */ named: Map<string, string[]>;
  /** (D649) Where characters are at one place at once: who, the place, the dates (with a line for each character). */ places: Map<string, PlaceMeet> }
/** (D649) Characters at one place at one time, as drawn: the place's name, their names, the dates written. */
interface PlaceMeet { place: string; who: string[]; date: string; t0: number }
/** (D649) The stops of characters meeting at a place (not events). */
const PLACE = 'place:';
export const isPlaceStop = (id: string) => id.startsWith(PLACE);
const PLACE_FIXED = 'Where people meet follows where they are on the map: move them there (People and cities) to change it.';

/** A line's name and colour; (D629) for one who takes part, its name at its first event and its later names along it. */
interface LineInfo { name: string; color: string; renames?: Array<{ t: number; name: string }> }

/** (D623) A section added to the story line being viewed (one undo step). */
export function addSection(sec: Omit<StorySection, 'id'>, label: string): void {
  changeStory((x) => ({ ...x, sections: [...x.sections, { id: newId('sec'), ...sec }] }), label);
}

/** Where an end of a drawn line is, and how far from there the line stops (off a stop, or at the edge of a box). */
type Spot = { x: number; y: number; r: number; box: { x0: number; y0: number; x1: number; y1: number } | null };

/** The tools on the story line. */
const ICONS: Record<string, string> = {
  select: 'M5 3l12 9-6 1-3 6z',
  note: 'M4 4h16v12l-4 4H4zM16 20v-4h4M8 9h8M8 13h5',
  text: 'M5 5h14M12 5v15M9 20h6',
  link: 'M5 19C9 9 14 15 19 5M15 5h4v4',
  picture: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5a1.5 1.5 0 1 0 0-.01',
  // (D520, timeline-91) A sheet laid behind another, unlike the picture's single frame.
  reference: 'M7 3h14v12M3 7h14v14H3zM3 18l4-4 3 3 3-3 4 4',
  // (D627) A heading, and a key (a swatch and its words, twice).
  title: 'M4 6h16M12 6v13M8 19h8',
  key: 'M4 7h4M11 7h9M4 12h4M11 12h9M4 17h4M11 17h9',
  design: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15 15h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8zM7.5 11.5a1 1 0 1 0 0-.01M10.5 7.5a1 1 0 1 0 0-.01M15 8a1 1 0 1 0 0-.01',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  eyeOff: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 4l16 16',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  // (D522, storyline-58) Open: the shackle lifted to one side.
  unlock: 'M6 11h12v9H6zM8.5 11V7a3.5 3.5 0 0 1 7 0',
};
export const StoryIcon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const STORY_ICONS = ICONS;

/** Pictures added to the story line: each uploaded to the project, placed in turn from `at`. */
export async function addStoryPictures(files: FileList | File[], at: { t: number; y: number }, reference: boolean): Promise<void> {
  const pid = store.projectId;
  if (!pid || !files.length) return;
  const made: StoryItem[] = [];
  let dy = 0;
  for (const file of Array.from(files)) {
    try {
      const a = await Api.uploadAsset(pid, file);
      const ratio = await new Promise<number>((done) => { const im = new Image(); im.onload = () => done(im.naturalHeight / Math.max(1, im.naturalWidth) || 0.7); im.onerror = () => done(0.7); im.src = assetUrl(a.file); });
      const w = reference ? 520 : 260;
      made.push(newItem('picture', { t: at.t, y: at.y + dy }, { z: store.story.step, file: a.file, w, h: Math.round(w * ratio), reference, opacity: reference ? 0.5 : 1, caption: '', name: file.name.replace(/\.[^.]+$/, '') }));
      dy += 30;
    } catch (e) { store.toast((e as Error).message, 'error'); }
  }
  if (!made.length) return;
  changeStory((s) => ({ ...s, items: reference ? [...made, ...s.items] : [...s.items, ...made] }), reference ? 'Add a reference picture' : 'Add a picture');
  store.set({ storyItem: made[made.length - 1].id, storyTab: 'chosen', selection: null, multi: null });
  store.openPanel('story-design'); // (D523, storyline-26) As notes and words do.
}

/**
 * The story line (D378, D379): the events as stops on a line that splits where things happen at once, drawn in a
 * look that can be changed in every part; pictures, notes, words and lines placed on it by hand.
 */
/** How light a colour is (0 to 1). */
const lightness = (c: string) => { const n = parseInt(c.slice(1, 7), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; };
/** (D519, storyline-38) Room kept between stops and longer events that meet along the line. */
const GAP = 2;
/** (D519, storyline-17) The thing placed last copied (kept while the app is open, from one story line to another). */
let storyClip: StoryItem | null = null;

export function StoryLine() {
  const s = useLive();
  const wrap = useRef<HTMLDivElement | null>(null);
  const files = useRef<HTMLInputElement | null>(null);
  const [size, setSize] = useState({ w: 800, h: 300 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [box, setBox] = useState<null | { x0: number; y0: number; x1: number; y1: number }>(null);
  /** (D577, storyline-68) Guide lines while a placed thing is dragged: where its edges or middle meet another's, or an event's stop (scene coordinates). */
  const [guides, setGuides] = useState<{ xs: number[]; ys: number[] }>({ xs: [], ys: [] });
  const [linking, setLinking] = useState<null | { from: StoryEnd; x: number; y: number }>(null);
  /** (D626) A stop being dragged: where it would go (scene coordinates), and what that would do, or why it cannot. */
  const [moving, setMoving] = useState<null | { ids: string[]; x: number; y: number; px: number; py: number; box: string | null; line: string | null; tip: string; refused: boolean }>(null);
  /** (D626) When a stop was last let go of after a drag: the click that follows chooses nothing. */
  const dropped = useRef(0);
  const [pictureRef, setPictureRef] = useState(false);
  const [exporting, setExporting] = useState<null | 'png' | 'svg'>(null);
  /** (D518, storyline-6) The picture being saved names every event: none gathered into a count. */
  const [namesAll, setNamesAll] = useState(false);
  /** (D518, storyline-7, -8) A note's, words' or line's words being typed right on the story line. */
  const [editing, setEditing] = useState<null | { id: string; select: boolean }>(null);
  const exportSvg = useRef<SVGSVGElement | null>(null);
  const exportAsk = useRef<StoryExportAsk | null>(null);
  type Drag =
    | { kind: 'pan'; x: number; y: number; px: number; py: number }
    | { kind: 'box'; x0: number; y0: number; base: string[]; /** (storyline-16) Things placed chosen before, kept with Ctrl. */ items?: string[] }
    | { kind: 'move'; id: string; x: number; y: number; ix: number; iy: number; moved: boolean; /** (storyline-16) The others chosen, moved with it. */ others?: Array<{ id: string; ix: number; iy: number }> }
    | { kind: 'resize'; id: string; x: number; y: number; w: number; h: number; left?: { ix: number; iy: number } }
    | { kind: 'link'; from: StoryEnd }
    | { kind: 'end'; id: string; which: 'from' | 'to' }
    | { kind: 'bend'; id: string }
    /** (D626) An event's stop held: moved once dragged a few pixels (`sx`, `sy`: where its stop was; `others`: the events chosen with it). */
    | { kind: 'stop'; id: string; line: string; x: number; y: number; sx: number; sy: number; moved: boolean; others: string[]; snaps: Snap[] }
    /** (D649) Where characters meet, held: it cannot be dragged (it follows where they are on the map); said so. */
    | { kind: 'place'; x: number; y: number; sx: number; sy: number; moved: boolean };
  const drag = useRef<Drag | null>(null);
  /** The layout drawn last (for the keys, D519). */
  const laidNow = useRef<SLLaid | null>(null);
  /** (D636) The room between moments a picture saved on a page is made at (down the page). */
  const fillStep = useRef<number | null>(null);
  /** (D691) A timeline laid at any room between moments, and how wide its rows' names stand. */
  const rowsNow = useRef<{ lay: (step: number) => SLLaid; column: number } | null>(null);
  /** (D568) The things placed where they are drawn (pinned ones beside their events), and where an event is. */
  const placedNow = useRef<StoryItem[]>([]);
  const anchorNow = useRef<(event: string) => Anchor | null>(() => null);
  /** Where the view is (for pasting, D519). */
  const viewNow = useRef({ ox: 0, oy: 0, w: 800, h: 300 });
  /** A date held under the pointer while the room between moments changes. */
  // (D691) On a timeline its row too, and how far down it: the rows grow and shrink as the years do.
  const hold = useRef<null | { t: number; sx: number; sy: number; fy: number; row?: { id: string; at: number } | null; /** (D10001) Fixed: the place on the sheet that stays at a place on the screen. */ at?: { u: number; v: number; px: number; py: number }; /** The date that comes to the middle. */ mid?: boolean }>(null);
  const holdMiddle = useRef<() => void>(() => undefined);
  const wayWas = useRef(s.storyFixed);
  const showItem = useRef<((it: StoryItem) => void) | null>(null);
  /** (D568) Pin a thing placed to the event nearest it (from the design panel). */
  const pinNow = useRef<((id: string) => void) | null>(null);
  const unpinNow = useRef<((id: string) => void) | null>(null);
  const world = s.world!;
  const settings = storyNow(world);
  const st = styleOf(settings);
  // (D636) Time down the page (the layout's "along" drawn downwards), and wrapped onto rows (down: columns).
  // (D691) The other kind of chart, a timeline: always across, its rows as high as their names need.
  const rows = settings.kind === 'timeline', down = !rows && settings.direction === 'down', wrapOn = !rows && settings.wrap === true;
  // (D636) Saved on a page, down the page and not wrapped: the room between moments made such that the story line is
  // as long, beside its width, as the page is (wrapped, the rows do that).
  const pageFill = !!exporting && !!exportAsk.current?.page && exportAsk.current.part !== 'view' && (rows || (down && !wrapOn));
  if (!exporting) fillStep.current = null;
  else if (pageFill && fillStep.current === null) {
    const l = laidNow.current, sh = pageShape(pageOf(settings.page.size), settings.page.portrait), r = rowsNow.current;
    fillStep.current = rows && r ? pageRows(r.lay, r.column, sh.w / sh.h) : l && l.width > 0 ? Math.max(s.story.step * 0.25, Math.min(s.story.step * 8, (s.story.step * (l.height * sh.h / sh.w)) / l.width)) : s.story.step;
  }
  // (D10001) Seen as a fixed sheet: laid out by what is on it alone, whatever the zoom and the window.
  const fixed = s.storyFixed;
  const asked = pageFill && fillStep.current !== null ? fillStep.current : fixed ? SHEET_STEP : s.story.step;
  /** The view's length along time, and across the lines; (D649) seen smaller (`z` below 1), the view holds more of it. */
  const z = s.story.scale && (fixed || s.story.scale < 1) ? s.story.scale : 1;
  const vw = (down ? size.h : size.w) / z, vh = (down ? size.w : size.h) / z;
  // (D519, storyline-19) Each story line keeps its own zoom, with the project's view: what was arranged at a zoom
  // looks the same after reopening, and in the pictures saved.
  const storyKey = storyIdOf(world) ?? '';
  useEffect(() => {
    if (fixed) {
      const seen = store.storyScales[storyKey];
      if (seen && seen !== store.story.scale) store.set({ story: { step: store.story.step, scale: seen } });
      if (!seen) { const t = setTimeout(storyOpens, 80); return () => clearTimeout(t); }
      return;
    }
    const kept = store.storySteps[storyKey];
    if (kept && kept !== store.story.step) store.set({ story: { step: kept } });
    // (D520, timeline-72) A story line seen for the first time opens fitted to the whole story, as its Fit button does.
    if (!kept) { const t = setTimeout(() => storyFit(), 80); return () => clearTimeout(t); }
  }, [storyKey, fixed]);
  useEffect(() => { if (fixed) store.storyScales[storyKey] = s.story.scale ?? 1; else store.storySteps[storyKey] = s.story.step; }, [s.story.step, s.story.scale, storyKey, fixed]);
  // (D691) Turned into the other kind of chart (or back, by an undo): fitted anew.
  // (D10001) Fixed, another shape is another sheet: how large the one before was seen says nothing of it.
  const form = [rows, down, wrapOn, settings.ruler, st.layout.form].join(), kindWas = useRef({ key: storyKey, rows, form });
  useEffect(() => {
    const was = kindWas.current;
    kindWas.current = { key: storyKey, rows, form };
    if (was.key && was.key !== storyKey) return;
    if (was.form !== form) { delete store.storyScales[storyKey]; if (fixed) store.set({ story: { step: store.story.step } }); }
    if (fixed ? was.form === form : was.rows === rows) return;
    const t = setTimeout(storyOpens, 30);
    return () => clearTimeout(t);
  }, [storyKey, rows, form]);

  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => { if (el.clientWidth) setSize({ w: el.clientWidth, h: el.clientHeight }); });
    ro.observe(el);
    const home = () => setPan({ x: 0, y: 0 });
    window.addEventListener('mapmaker:story-home', home);
    const middle = () => holdMiddle.current();
    window.addEventListener('mapmaker:story-hold', middle);
    // (A thing placed chosen in the design panel's list: brought into view.)
    const show = (e: Event) => { const it = (e as CustomEvent<StoryItem>).detail; showItem.current?.(it); };
    window.addEventListener('mapmaker:story-show', show);
    const pinIt = (e: Event) => pinNow.current?.((e as CustomEvent<string>).detail);
    window.addEventListener('mapmaker:story-pin', pinIt);
    const unpin = (e: Event) => unpinNow.current?.((e as CustomEvent<string>).detail);
    window.addEventListener('mapmaker:story-unpin', unpin);
    const save = (e: Event) => { const d = (e as CustomEvent<StoryExportAsk>).detail; exportAsk.current = d; setNamesAll(d.names); setExporting(d.kind); };
    window.addEventListener('mapmaker:story-export', save);
    // (Escape used, D497: only a press that gives nothing up here lets go of an event chosen, App.tsx.)
    const esc = (e: KeyboardEvent) => { if (e.defaultPrevented || store.menu || document.querySelector('.context-menu')) return; // (D522, storyline-22) Esc closes an open menu only.
    if (e.key === 'Escape' && drag.current?.kind === 'link') { e.preventDefault(); drag.current = null; setLinking(null); return; }
    if (e.key === 'Escape' && drag.current?.kind === 'stop') { e.preventDefault(); if (drag.current.moved) dropped.current = performance.now(); drag.current = null; setMoving(null); return; } if (e.key === 'Escape' && (store.storyTool !== 'select' || store.storyItem)) { e.preventDefault(); store.set({ storyTool: 'select', storyItem: null }); }
    // (D523, storyline-21) Esc lets go of a chosen event too, as it does a note.
    else if (e.key === 'Escape' && store.pageNow() === 'charts' && (store.selection?.kind === 'event' || store.multi) && !(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLSelectElement)) { e.preventDefault(); store.set({ selection: null, multi: null }); } };
    window.addEventListener('keydown', esc);
    // (D519, storyline-15) The arrows nudge the thing placed that is chosen (Shift: ten times as far), not the date.
    const nudge = (e: KeyboardEvent) => {
      if (copyPaste(e)) return;
      const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      const t = e.target as HTMLElement | null;
      if (!d || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const id = store.storyItem, w = store.world;
      if (!id || !w || store.selection || store.multi || store.pageNow() !== 'charts') return;
      const it = placedNow.current.find((i) => i.id === id), l = laidNow.current;
      if (!it || it.kind === 'link' || it.locked || !l) return;
      e.preventDefault(); e.stopPropagation();
      const k = e.shiftKey ? 10 : 1;
      // (D568) Pinned: its distance from its event's stop changed. (storyline-16: every thing chosen, but those locked.)
      const all = chosenItems().map((x) => placedNow.current.find((i) => i.id === x)).filter((i): i is Exclude<StoryItem, { kind: 'link' }> => !!i && i.kind !== 'link' && !i.locked);
      changeStory((st0) => all.reduce((acc, i) => setItem(i.id, moveTo(i, l.xOf(i.t) + d[0] * k, i.y + d[1] * k, anchorNow.current, itemScale(i, store.story.step), l.tOf) as Partial<StoryItem>)(acc), st0), 'Nudge on the story line');
    };
    // (D519, storyline-17) Ctrl+C and Ctrl+V for notes, words and pictures, also from one story line to another.
    const copyPaste = (e: KeyboardEvent): boolean => {
      const k = e.key.toLowerCase(), t = e.target as HTMLElement | null;
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (k !== 'c' && k !== 'v') || t?.closest?.('input, textarea, select, [contenteditable="true"]')) return false;
      const w = store.world, l = laidNow.current, v = viewNow.current;
      if (!w || !l || store.pageNow() !== 'charts') return false;
      if (k === 'c') {
        const it = !store.selection && !store.multi ? storyNow(w).items.find((i) => i.id === store.storyItem) : undefined;
        if (!it || it.kind === 'link') return false;
        storyClip = it;
        e.preventDefault(); e.stopPropagation();
        store.toast(`${it.kind === 'picture' ? 'Picture' : it.kind === 'note' ? 'Note' : it.kind === 'title' ? 'Title' : it.kind === 'key' ? 'Key' : 'Words'} copied`, 'info');
        return true;
      }
      if (!storyClip || storyClip.kind === 'link') return false;
      e.preventDefault(); e.stopPropagation();
      const same = storyNow(w).items.some((i) => i.id === storyClip!.id);
      const at = same ? { t: storyClip.t, y: storyClip.y + 24 } : { t: l.tOf(v.ox + v.w / 2), y: v.oy + v.h / 2 };
      const pin = same && storyClip.pin ? { pin: { ...storyClip.pin, dy: storyClip.pin.dy + 24 } } : { pin: undefined };
      const copy = { ...storyClip, id: newItem(storyClip.kind, { t: 0, y: 0 }).id, ...at, ...pin } as StoryItem;
      storyClip = copy;
      changeStory((x) => ({ ...x, items: [...x.items, copy] }), 'Paste on the story line');
      store.set({ storyItem: copy.id, selection: null, multi: null });
      return true;
    };
    window.addEventListener('keydown', nudge, true);
    return () => { window.removeEventListener('keydown', nudge, true); ro.disconnect(); window.removeEventListener('mapmaker:story-home', home); window.removeEventListener('mapmaker:story-hold', middle); window.removeEventListener('mapmaker:story-show', show); window.removeEventListener('mapmaker:story-pin', pinIt); window.removeEventListener('mapmaker:story-unpin', unpin); window.removeEventListener('mapmaker:story-export', save); window.removeEventListener('keydown', esc); };
  }, []);

  const { items: _items, ...shape } = settings;
  const key = [world.serial, world.tableRevision('event'), world.tableRevision('event_group'), world.tableRevision('meta'), world.tableRevision('event_group_member'), world.tableRevision('event_type'), world.tableRevision('entity'), s.branch, filterKey(),
    asked, fixed && !pageFill ? 'fixed' : '', JSON.stringify(shape), s.engine?.revision ?? 0, calendarNow().id ?? '', namesAll && exporting ? 'all' : '', fixed ? '' : Math.round(vh / 40)].join('|');
  const built: Built = useMemo(() => {
    const step = asked;
    const f = fontsOf(st);
    const filter = eventFilterSet();
    const groups = sortedGroups(world), known = new Set(groups.map((g) => g.id)), flat = cmd.groupsApart(world);
    const evs: SLEvent[] = [], labels = new Map<string, Label>(), inactive = new Set<string>(), names = new Map<string, string>();
    let first = Infinity, last = -Infinity;
    const typesUsed = new Set<string>();
    // (D623) An event made a section is drawn as its band, not as a stop.
    const sectionEvents = new Set(settings.sections.map((x) => x.event).filter((x): x is string => !!x));
    // (D628) A line for each who takes part: who takes part in each event drawn, and the lines in the order they first do.
    const byParts = settings.lines === 'takesPart', partsOf: Array<{ t0: number; parts: TakesPart[] }> = [];
    // (D629) The first and last dates each one takes part on (its name is shown as at the first, and as it changes).
    const partSpan = new Map<string, { a: Instant; b: Instant }>();
    const partName = (one: TakesPart) => ('entity' in one ? world.get('entity', one.entity)?.name ?? '' : one.name);
    // (D648) A line for each country: each country's line from the map's history, and an event on the lines of the
    // countries it involves (who takes part, and who its map changes name).
    const byCountries = settings.lines === 'countries', engine = store.engine;
    const cLines: CountryLine[] = byCountries && engine ? countryLines(world, engine) : [];
    const cOf = new Map(cLines.map((x) => [x.entity, x])), named = byCountries ? suggestedTakesPartAll(world) : new Map<string, string[]>();
    const withEvents = new Set<string>();
    // (D649) A line for each character: each one's journey through places (where it is placed on the maps), an event
    // on the lines of the characters ticked as taking part and of those its placements move.
    const byChars = settings.lines === 'characters';
    const journeys: Journey[] = byChars && engine ? characterJourneys(world, engine) : [];
    // (D650) A branch's line starts at the moment it splits, off its parent's line, and does not rejoin; dashed.
    const moves = new Map<string, string[]>();
    for (const j of journeys) for (const sy of j.stays) for (const id of sy.events) { const l = moves.get(id) ?? []; if (!l.includes(j.entity)) l.push(j.entity); moves.set(id, l); }
    const charFirst = new Map<string, number>();
    // (D650) A line for each branch: the main timeline and each branch, every event on the line of its own timeline.
    const byBranches = settings.lines === 'branches', brLine = (b: string) => `branch:${b}`;
    const brTree = byBranches ? branchTree(world) : [], brKnown = new Set(brTree.map((b) => b.id));
    const brSpans = new Map<string, SLSpan>(), dashed = new Set<string>();
    for (const b of brTree) if (b.row) { const l = brLine(b.id); brSpans.set(l, { t0: toApproxYear(branchStart(b.row)), t1: null, from: brKnown.has(b.row.parent_id) ? brLine(b.row.parent_id) : brLine(MAIN_BRANCH) }); dashed.add(l); }
    for (const e of world.all('event')) {
      if (!(byBranches ? !isBaseEvent(e.id) && !undated(e) : listedHere(e)) || !cmd.eventShown(world, e.id, filter) || sectionEvents.has(e.id)) continue;
      const look = settings.looks[e.id] ?? {};
      if (look.hidden) continue;
      if (e.variant_group && !e.variant_active) { if (settings.variants === 'hide') continue; inactive.add(e.id); }
      const start = fromStore(e.start_day, e.start_ms), end = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null;
      const t0 = toApproxYear(start), t1 = end ? toApproxYear(end) : null;
      let name = look.name?.trim() || e.name;
      if (st.names.upper) name = name.toUpperCase();
      names.set(e.id, name);
      const date = end && t1! > t0 ? `${dateText(start)} – ${dateText(end)}` : dateText(start);
      const pic = cmd.picturesOf(world, { kind: 'event', id: e.id })[0] ?? null, desc = (e.description ?? '').trim();
      // (D627) A quote asks for a card (unless the card is turned off for it).
      const quote = (look.quote ?? '').trim();
      const card = look.card === 'on' || (look.card !== 'off' && (!!quote || (st.cards.show === 'pictures' ? !!pic : st.cards.show === 'all' ? !!(pic || desc) : false)));
      const label = card ? cardLabel(name, date, pic, desc, st, f, quote) : rows ? rowLabel(name, whenSays(start, end, calendarNow(), e.precision, true), st, f) : plainLabel(name, date, st, f);
      typesUsed.add(e.type_id);
      labels.set(e.id, label);
      const gs = cmd.groupsOfEvent(world, e.id).filter((g) => known.has(g));
      const ticked = takesPartOf(e.presentation, world), parts = byParts ? ticked : [];
      const countries = byCountries ? [...new Set([...ticked.flatMap((x) => ('entity' in x ? [x.entity] : [])), ...(named.get(e.id) ?? [])])].filter((id) => cOf.has(id)) : [];
      for (const c of countries) withEvents.add(c);
      const chars = byChars ? [...new Set([...ticked.flatMap((x) => ('entity' in x && world.get('entity', x.entity)?.type_id === 'character' ? [x.entity] : [])), ...(moves.get(e.id) ?? [])])] : [];
      for (const c of chars) if (!(charFirst.get(c)! <= t0)) charFirst.set(c, t0);
      if (parts.length) {
        partsOf.push({ t0, parts });
        const last = end ?? start;
        for (const one of parts) { const k = partLine(one), had = partSpan.get(k); partSpan.set(k, had ? { a: compare(start, had.a) < 0 ? start : had.a, b: compare(last, had.b) > 0 ? last : had.b } : { a: start, b: last }); }
      }
      const lines = settings.lines === 'groups' ? (gs.length ? gs : [cmd.UNGROUPED]) : byParts ? (parts.length ? parts.map(partLine) : [cmd.UNGROUPED])
        : byCountries ? (countries.length ? countries.map((c) => partLine({ entity: c })) : [cmd.UNGROUPED])
        : byChars ? (chars.length ? chars.map((c) => partLine({ entity: c })) : [cmd.UNGROUPED])
        : byBranches ? [brLine(brKnown.has(e.branch_id || MAIN_BRANCH) ? e.branch_id || MAIN_BRANCH : MAIN_BRANCH)] : [ONE];
      evs.push({
        // (D648) Whose it is: in the Bars look a moment sits only on a bar of someone it shares.
        who: [...new Set([...gs, ...ticked.map(partLine), ...countries.map((c) => partLine({ entity: c })), ...chars.map((c) => partLine({ entity: c }))])],
        // (D636) Down the page a name's box lies across the line as it is wide, and along it as it is high.
        id: e.id, t0, t1: t1 !== null && t1 > t0 ? t1 : null, lines, kin: gs, box: down ? { w: label.h, h: label.w } : { w: label.w, h: label.h },
        titleW: textWidth(name, f.title) + (st.names.dates ? textWidth(date, f.date) + 12 : 0) + 30, pillW: textWidth(label.pill, f.name),
        // (D642) Inside a bar: its whole name (no wider than the look lets names be).
        barW: rows ? textWidth(name, f.name) + (iconPath(settings.typeLooks[e.type_id]?.icon) ? f.nameLine : 0) : Math.min(textWidth(name, f.name), st.names.maxWidth),
        side: look.side === 'above' ? -1 : look.side === 'below' ? 1 : undefined,
        apart: look.apart === true || cmd.eventApart(e.presentation) || gs.some((g) => flat.has(g)),
      });
      first = Math.min(first, t0); last = Math.max(last, t1 ?? t0);
    }
    const partList = byParts ? partLines(partsOf, partName) : [];
    // (D648) The countries drawn (those with events, or every one), each after the one it broke away from (the latest
    // nearest: an earlier one's bend then passes where the later's line is not yet), with their own dates.
    // (D691) On a timeline no line bends to another: in the order each first has an event (without one: its first land).
    const cGiven = byCountries ? cLines.filter((x) => settings.allCountries || withEvents.has(x.entity)) : [], cFirst = new Map<string, number>();
    if (rows) { for (const e of evs) for (const l of e.lines) cFirst.set(l, Math.min(cFirst.get(l) ?? Infinity, e.t0)); }
    const cAt = (x: (typeof cGiven)[number]) => cFirst.get(partLine({ entity: x.entity })) ?? (x.start ? toApproxYear(x.start) : 1e12);
    const cShown = rows ? [...cGiven].sort((a, b) => cAt(a) - cAt(b)) : countryOrder(cGiven);
    const cSpans = new Map<string, SLSpan>();
    {
      const shown = new Set(cShown.map((x) => x.entity)), yr = (t: Instant | null) => (t ? toApproxYear(t) : null);
      for (const x of cShown) {
        const gaps: Array<[number, number]> = [];
        for (let i = 1; i < x.spans.length; i++) { const a = x.spans[i - 1].end, b = x.spans[i].start; if (a && b) gaps.push([toApproxYear(a), toApproxYear(b)]); }
        cSpans.set(partLine({ entity: x.entity }), { t0: yr(x.start), t1: yr(x.end), from: x.parent && shown.has(x.parent) ? partLine({ entity: x.parent }) : null, into: x.joined && shown.has(x.joined) ? partLine({ entity: x.joined }) : null, ...(gaps.length ? { gaps } : {}) });
      }
    }
    // (D649) The characters: each placed on a map (from its first place to its last, dashed where it is off the map), and
    // each ticked in an event though never placed; in the order they first appear. Where two or more are at one place at
    // one time, a stop of its own on each of their lines (named after the place; it holds nothing): their lines meet there.
    const yr = (t: Instant | null) => (t ? toApproxYear(t) : null);
    const jOf = new Map(journeys.map((j) => [j.entity, j]));
    const firstOf = (id: string) => Math.min(charFirst.get(id) ?? Infinity, jOf.get(id)?.stays[0] ? yr(jOf.get(id)!.stays[0].from) ?? -Infinity : Infinity);
    const seqOf = (id: string) => world.get('entity', id)?.created_seq ?? 0;
    const chShown = byChars ? [...new Set([...journeys.map((j) => j.entity), ...charFirst.keys()])].sort((a, b) => firstOf(a) - firstOf(b) || seqOf(a) - seqOf(b)) : [];
    const chSpans = new Map<string, SLSpan>(), placeEvs: SLEvent[] = [], places = new Map<string, PlaceMeet>();
    if (byChars) {
      for (const j of journeys) {
        const a = j.stays[0], b = j.stays[j.stays.length - 1];
        chSpans.set(partLine({ entity: j.entity }), { t0: a.from === null ? null : yr(a.from), t1: b.to === null ? null : yr(b.to), ...(j.away.length ? { gaps: j.away.map((g): [number, number] => [toApproxYear(g.from), toApproxYear(g.to)]) } : {}) });
      }
      const shown = new Set(chShown.filter((c) => !settings.lineLooks[partLine({ entity: c })]?.hidden));
      const meets = (rows ? [] : journeyMeetings(world, journeys)).map((mt) => ({ mt, who: mt.who.filter((c) => shown.has(c)) })).filter((x) => x.who.length > 1);
      // (A meeting from the beginning or to the end: from the first date of the story, to its last.)
      const known = [...evs.flatMap((e) => [e.t0, e.t1 ?? e.t0]), ...meets.flatMap(({ mt }) => [yr(mt.from), yr(mt.to)]).filter((t): t is number => t !== null)];
      const lo = known.length ? Math.min(...known) : 0, hi = known.length ? Math.max(...known) : 0;
      meets.forEach(({ mt, who }, i) => {
        const t0 = yr(mt.from) ?? lo, t1 = Math.max(t0, yr(mt.to) ?? hi), id = `${PLACE}${i}:${mt.place.id ?? mt.place.name}`;
        const date = mt.from && mt.to && compare(mt.from, mt.to) < 0 ? `${dateText(mt.from)} – ${dateText(mt.to)}` : mt.from ? dateText(mt.from) : mt.to ? `until ${dateText(mt.to)}` : '';
        const name = st.names.upper ? mt.place.name.toUpperCase() : mt.place.name, label = plainLabel(name, date, st, f);
        labels.set(id, label); names.set(id, name);
        places.set(id, { place: mt.place.name, who: who.map((c) => world.get('entity', c)?.name ?? 'Someone'), date, t0 });
        placeEvs.push({ id, t0, t1: t1 > t0 ? t1 : null, lines: who.map((c) => partLine({ entity: c })), box: down ? { w: label.h, h: label.w } : { w: label.w, h: label.h },
          titleW: textWidth(name, f.title) + 30, pillW: textWidth(label.pill, f.name), barW: Math.min(textWidth(name, f.name), st.names.maxWidth), apart: true, hollow: true, who: who.map((c) => partLine({ entity: c })) });
        first = Math.min(first, t0); last = Math.max(last, t1);
      });
    }
    const lines = settings.lines === 'groups' ? [...groups.map((g) => g.id), cmd.UNGROUPED] : byParts ? [...partList.map((p) => p.line), cmd.UNGROUPED]
      : byCountries ? [...cShown.map((x) => partLine({ entity: x.entity })), cmd.UNGROUPED]
      : byChars ? [...chShown.map((c) => partLine({ entity: c })), cmd.UNGROUPED]
      : byBranches ? brTree.map((b) => brLine(b.id)) : [ONE];
    const pxPerYear = last > first ? (Math.max(4, evs.length) * step * 1.5) / (last - first) : 1;
    const m: Partial<SLMetrics> = {
      stem: st.names.stem, stop: Math.max(st.stops.size, Object.values(settings.typeLooks).some((t) => iconPath(t.icon)) ? ICON_STOP : 0), line: st.lines.width, laneGap: st.layout.laneGap, lineGap: st.layout.lineGap, bend: st.layout.bendLength,
      groundPad: st.grounds.pad, head: st.grounds.titleSize + 12, pill: Math.max(22, st.names.size + 12), pillText: down ? Math.ceil(textWidth('8888 \u2013 8888 \u00B7 888 events', f.date)) + 8 : f.dateLine,
      // (D642) Columns: every name on one side (down the page: at the right), across starting at its stop. Bars: as thick as a name.
      place: st.layout.form === 'columns' ? 'below' : st.layout.place, form: st.layout.form, bar: Math.ceil(f.nameLine + 8), align: st.layout.form === 'columns' && !down ? 'start' : 'middle',
      // (D636) Down the page a name needs along the line only its height.
      gather: st.collapse.on && !fixed && !(namesAll && exporting) ? (down ? Math.max(40, st.collapse.room * 0.4) : st.collapse.room) : 0,
      gatherBox: { w: Math.ceil(Math.max(Math.min(st.names.maxWidth, 150), textWidth('888 events', f.name), st.names.dates ? textWidth('8888 – 8888', f.date) * 1.3 : 0)) + 4, h: f.nameLine + (st.names.dates ? f.dateLine : 0) },
    };
    if (down) m.gatherBox = { w: m.gatherBox!.h, h: m.gatherBox!.w };
    // (D569, storyline-35) Zoomed out, names stacked in the room the view has above and below each line before
    // crowded events are gathered: the view's height shared among the lines that have events.
    const used = new Set([...evs, ...placeEvs].flatMap((e) => e.lines.filter((l) => !settings.lineLooks[l]?.hidden)));
    for (const l of chSpans.keys()) if (!settings.lineLooks[l]?.hidden) used.add(l);
    for (const l of brSpans.keys()) if (!settings.lineLooks[l]?.hidden) used.add(l);
    // (D623) The sections: where each lies, its heading and dates, the room the heading takes.
    const secFont = `700 ${st.sections.titleSize}px ${f.stack}`;
    const spans = new Map<string, SectionSpan & { head: string; date: string }>();
    for (const sp of sectionSpans(settings.sections, (id) => {
      const e = world.get('event', id);
      if (!e || undated(e)) return null;
      return { t0: toApproxYear(fromStore(e.start_day, e.start_ms)), t1: e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : null, name: settings.looks[id]?.name?.trim() || e.name };
    }, (d) => toApproxYear(instant(d)), (row) => periods(world).filter((x) => x.row === row).map((x) => ({ id: x.id, name: periodName(x, calendarNow()), t0: toApproxYear(x.start), t1: toApproxYear(x.end), color: x.color })))) {
      // (Until the next: its last year is the one before the next begins, not the next's first.)
      const end = sp.t1 === null ? null : yearText(sp.untilNext ? sp.t1 - 1 / 366 : sp.t1);
      const date = !st.names.dates ? '' : end === null ? `from ${yearText(sp.t0)}` : yearText(sp.t0) === end ? end : `${yearText(sp.t0)} – ${end}`;
      spans.set(sp.id, { ...sp, head: st.sections.upper ? sp.name.toUpperCase() : sp.name, date });
    }
    const headW = (h: { head: string; date: string }) => Math.ceil(textWidth(h.head, secFont) * (st.sections.upper ? 1.08 : 1) + (h.date ? 12 + textWidth(h.date, f.date) : 0));
    m.sectionHead = Math.round(st.sections.titleSize * 1.3 + 10);
    const sections = [...spans.values()].map((sp) => ({ id: sp.id, t0: sp.t0, t1: sp.t1, w: headW(sp), ...(rows ? { name: headW({ head: sp.head, date: '' }) } : {}) }));
    m.reach = fixed ? 0 : Math.max(0, (vh - 40 - (sections.length ? m.sectionHead : 0)) / Math.max(1, used.size) - st.layout.lineGap) / 2;
    const info = new Map<string, LineInfo>([[ONE, { name: '', color: st.lines.color }], [cmd.UNGROUPED, { name: 'Other events', color: st.lines.color }]]);
    for (const g of groups) info.set(g.id, { name: g.name, color: g.color });
    // (D628) Each one's line in its colour on the map. (D629) Named as the map names it at its first event (a typed
    // name as first written), and where it is renamed along its line, the new name there.
    for (const p of partList) {
      const span = partSpan.get(p.line), ent = 'entity' in p.one ? p.one.entity : null;
      const at = ent && span && engine ? engine.nameAt(ent, span.a) : null;
      const renames = ent && span && engine ? engine.namesOf(ent).filter((r) => compare(r.t, span.a) > 0 && compare(r.t, span.b) <= 0).map((r) => ({ t: toApproxYear(r.t), name: r.name })) : [];
      info.set(p.line, { name: (at ?? partName(p.one)) || 'Someone', color: (ent ? world.get('entity', ent)?.color : '') || st.lines.color, ...(renames.length ? { renames } : {}) });
    }
    // (D648) Each country's line in its colour, named as at its start (from the beginning: as before its first rename),
    // and its later names along it.
    for (const x of cShown) {
      const ent = world.get('entity', x.entity), all = engine ? engine.namesOf(x.entity) : [];
      const at = x.start && engine ? engine.nameAt(x.entity, x.start) : null;
      const renames = all.filter((r) => Number.isFinite(r.t.day) && (!x.start || compare(r.t, x.start) > 0) && (!x.end || compare(r.t, x.end) < 0)).map((r) => ({ t: toApproxYear(r.t), name: r.name }));
      info.set(partLine({ entity: x.entity }), { name: at ?? (x.start ? null : all.find((r) => !Number.isFinite(r.t.day))?.name) ?? ent?.name ?? 'A country', color: ent?.color || st.lines.color, ...(renames.length ? { renames } : {}) });
    }
    // (D649) Each character's line in its colour, named as at its first place (or its first event).
    for (const c of chShown) {
      const ent = world.get('entity', c), j = jOf.get(c), t = j?.stays[0]?.from ?? j?.stays[0]?.to ?? null;
      info.set(partLine({ entity: c }), { name: (t && engine ? engine.nameAt(c, t) : null) ?? ent?.name ?? 'Someone', color: ent?.color || st.lines.color });
    }
    for (const b of brTree) info.set(brLine(b.id), { name: b.row?.name || 'Main timeline', color: b.row?.color || st.lines.color });
    const seenLines = (l: string) => !settings.lineLooks[l]?.hidden;
    const given = [...evs, ...placeEvs].filter((e) => e.lines.some(seenLines)).map((e) => ({ ...e, lines: e.lines.filter(seenLines) }));
    const how = { ruler: settings.ruler, step, pxPerYear, lines: lines.filter(seenLines), folded: new Set(settings.folded), m, sections, meet: settings.meet === true && settings.lines !== 'one', ...(byCountries ? { spans: cSpans } : byBranches ? { spans: brSpans } : byChars ? { spans: chSpans, reorder: true } : {}) };
    // (D691) A timeline: its rows' names at the left, each row at least as high as its name and the names it takes later.
    const heads = new Map<string, string[]>(), headFont = `700 13px ${f.stack}`, least = new Map<string, number>(), over = new Map<string, number>();
    if (rows && st.layout.lineNames) for (const l of how.lines) {
      const x = info.get(l), words = x?.name ? wrapText(x.name, headFont, HEAD_WIDE, 3) : [];
      if (!words.length) continue;
      heads.set(l, words); least.set(l, words.length * HEAD_LINE + 4);
      if (x!.renames?.length) over.set(l, HEAD_LINE - 2);
    }
    const column = heads.size ? Math.ceil(Math.max(40, ...[...heads.values()].flat().map((t) => textWidth(t, headFont)))) + 24 : 0;
    const lay = (at: number): SLLaid => layoutRows(given, { ...how, step: at, pxPerYear: (pxPerYear * at) / step, least, over });
    const drawnAt = rows && fixed && !pageFill ? sheetRowsStep(lay, column) : step;
    const laid = rows ? lay(drawnAt) : layoutStoryline(given, how);
    // (D627) A title's second line, and the key: each group's line and each type of event drawn (a colour in use, or an icon).
    const sub = first < last || evs.length ? `${yearText(first)}${last > first ? ` \u2013 ${yearText(last)}` : ''} \u00B7 ${evs.length} ${evs.length === 1 ? 'event' : 'events'}` : '';
    const keyData: KeyData = { lines: [], types: [] };
    if (settings.lines !== 'one') for (const l of lines) if (used.has(l) && !settings.lineLooks[l]?.hidden) keyData.lines.push({ kind: 'line', label: info.get(l)?.name || 'Other events', color: colour(settings.lineLooks[l]?.color ?? (st.lines.colorBy === 'group' ? info.get(l)?.color ?? st.lines.color : st.lines.color), '#6b9bd1') });
    for (const t of eventTypesOf(world)) {
      if (!typesUsed.has(t.id)) continue;
      const icon = settings.typeLooks[t.id]?.icon, col = typeColor(world, t.id);
      if (icon || (st.stops.colorBy === 'type' && col)) keyData.types.push({ kind: 'type', label: t.name, color: colour(col ?? st.lines.color), ...(icon ? { icon } : {}) });
    }
    return { step: drawnAt, dashed, laid, lay, heads, column, headFont, labels, info, inactive, names, f, m, spans, secFont, sub, keyData, parts: new Map<string, TakesPart>([...partList.map((p): [string, TakesPart] => [p.line, p.one]), ...cShown.map((x): [string, TakesPart] => [partLine({ entity: x.entity }), { entity: x.entity }]), ...chShown.map((c): [string, TakesPart] => [partLine({ entity: c }), { entity: c }])]), named: byChars ? moves : named, places };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const { labels, info, inactive, names, f, spans, secFont, step } = built;
  useEffect(() => { if (fixed && !exporting && store.story.step !== step) store.set({ story: { ...store.story, step } }); }, [fixed, step, exporting]);
  // (D691) A chart with nothing on it stands at the date viewed: the first event, a note placed on it, take that date.
  const bare = !built.laid.lines.length, seenAt = bare ? toApproxYear(s.time) : 0;
  const laid = useMemo<SLLaid>(() => (bare ? { ...built.laid, tOf: () => seenAt } : built.laid), [built, bare, seenAt]);
  // (D627) What a title and a key say, from this story line as drawn.
  facts.name = world.get('story', storyIdOf(world) ?? '')?.name ?? 'Story line'; facts.sub = built.sub; facts.key = built.keyData;
  laidNow.current = laid; rowsNow.current = rows ? built : null;
  // (D568, storyline-20) Things pinned to an event drawn beside its stop, wherever the layout has put it.
  const anchorOf = (event: string) => pinAnchor(laid.stops, laid.grounds, event);
  const placed: StoryItem[] = settings.items.map((it) => (it.kind === 'link' ? it : pinnedPlace(it, anchorOf, itemScale(it, step), laid.tOf)));
  placedNow.current = placed; anchorNow.current = anchorOf;

  // Kept in view: sideways within the line's length, up and down in the middle when it all fits.
  // (With a line for each group: room at the left for their names; D636: down the page, at the top.)
  const lead = rows ? TOOLS / z + built.column : settings.lines !== 'one' && st.layout.lineNames ? (down ? 40 : 130) : 0;
  /** (D636) A thing placed, its box where it lies on the layout (turned with the story line). */
  const boxOf = (it: StoryItem, withStep = true) => itemBox(it, laid.xOf, f.stack, withStep ? step : undefined, down);
  // (D636) Wrapped: the rows, each cut where nothing straddles; a row as long as the view has room for (on a page saved,
  // as near the page's shape as can be).
  // (D642) LEAD: how far a line reaches before its first stop and after its last (the layout's 34 px), and a little.
  const ROW_GAP = 36, LEAD = 34 + 8, pitch = laid.height + ROW_GAP;
  const leadF = wrapOn && !down ? lead + 50 : lead;
  let turn = makeTurn(down, null, pitch), rowW = 0;
  if (wrapOn) {
    const spans: Span[] = [];
    // (A stop with its name, a meeting or a bridge cut worst; a box less; a side line, which only goes on, least.)
    for (const x of laid.stops) spans.push({ x0: Math.min(x.x0, x.labelX - x.w / 2) - 4, x1: Math.max(x.x1, x.labelX + x.w / 2) + 4, w: 4 });
    for (const g of laid.grounds) spans.push({ x0: g.x0 - 2, x1: g.x1 + 2, w: 2 });
    for (const p of laid.paths) if (p.strand) spans.push({ x0: p.pts[0][0], x1: p.pts[p.pts.length - 1][0], w: 1 });
    for (const mt of laid.meets) spans.push({ x0: mt.x0 - 14, x1: mt.x1 + 14, w: 4 });
    for (const b of laid.bridges) spans.push({ x0: b.x - 12, x1: b.x + 12, w: 4 });
    const start = Math.min(0, ...spans.map((b) => b.x0)), end = Math.max(laid.width, ...spans.map((b) => b.x1));
    // (D642) Each row as tall as what is drawn in it: what is cut at its ends (lines, boxes, side lines, meetings,
    // bridges) where it reaches into it, the stops with their names and the things placed in the row they start in.
    const mm = built.m, drawn: Drawn[] = [];
    const thick = Math.max(mm.stop ?? 13, mm.form === 'bars' ? mm.bar ?? 0 : 0);
    for (const x of laid.stops) { const r = labelRect(x); drawn.push({ x0: x.x0, x1: x.x1, y0: Math.min(r.y0, x.y - thick / 2 - 6), y1: Math.max(r.y1, x.y + thick / 2 + 6), at: x.x0 }); }
    // (A line's lead before its first stop and after its last does not count: cut off a row, it is not missed.)
    const ends = new Map(laid.lines.map((l) => [l.id, l]));
    for (const p of laid.paths) {
      const ys = p.pts.map((q) => q[1]), xs = p.pts.map((q) => q[0]), w = Math.max(st.lines.width, thick) / 2 + 4, l = p.strand ? null : ends.get(p.line);
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      drawn.push({ x0: l ? Math.max(x0, l.x0 + LEAD) : x0, x1: l ? Math.min(x1, l.x1 - LEAD) : x1, y0: Math.min(...ys) - w, y1: Math.max(...ys) + w });
    }
    for (const g of laid.grounds) drawn.push({ x0: g.x0, x1: g.x1, y0: g.y0 - 2, y1: g.y1 + 2 });
    for (const mt of laid.meets) drawn.push({ x0: mt.x0 - 14, x1: mt.x1 + 14, y0: mt.y0 - thick, y1: mt.y1 + thick });
    for (const b of laid.bridges) drawn.push({ x0: b.x - 10, x1: b.x + 10, y0: b.y0 - 10, y1: b.y1 + 10 });
    for (const l of laid.lines) for (const r of info.get(l.id)?.renames ?? []) { const x = laid.xOf(r.t); drawn.push({ x0: x, x1: x + 120, y0: l.y - 22, y1: l.y + 8 }); }
    for (const it of placed) { if (it.kind === 'link') continue; const b = boxOf(it); if (b) drawn.push({ ...b, y1: b.y1 + (it.kind === 'picture' && it.caption ? 22 : 0), at: laid.xOf(it.t) }); }
    const bandsOf = (br: number[]) => rowBands(br, drawn, laid.top > 0 ? 0 : null, { y0: 0, y1: laid.height });
    const ask = exporting ? exportAsk.current : null;
    let br: number[];
    if (ask?.page && ask.part !== 'view') {
      // (On a page: the row length for the page's shape, tried with rows as tall as the whole, then with the rows' own heights.)
      const sh = pageShape(pageOf(settings.page.size), settings.page.portrait), aspect = down ? sh.h / sh.w : sh.w / sh.h;
      rowW = pageRowWidth(end - start, pitch, leadF, aspect);
      br = rowBreaks(start, end, rowW, spans);
      const t1 = makeTurn(down, br, pitch, bandsOf(br), ROW_GAP), avg = (t1.end - t1.top[0] + ROW_GAP) / t1.rows;
      rowW = pageRowWidth(end - start, avg, leadF, aspect);
      br = rowBreaks(start, end, rowW, spans);
    } else { rowW = fixed ? sheetRowWidth(end - start, pitch, leadF, down) : vw - leadF - 24; br = rowBreaks(start, end, rowW, spans); }
    turn = makeTurn(down, br, pitch, bandsOf(br), ROW_GAP);
  }
  const breaks = turn.breaks;
  const rowsLong = breaks ? Math.max(...breaks.slice(1).map((b, i) => b - breaks[i])) : 0;
  // (D10001) Fixed, its rows are as long as they are: moved along too; and seen whole, a line stands in the middle of the view.
  const before = breaks ? leadF : lead, long = breaks ? leadF + rowsLong + 24 : laid.width + lead, aside = fixed && !rows ? Math.max(0, (vw - long) / 2) : 0;
  const maxX = breaks && !fixed ? 0 : Math.max(0, long - vw), ox = Math.max(0, Math.min(maxX, pan.x)) - before - aside;
  // (D519, storyline-70) Up and down as far as the things placed reach too: one dragged past the edge can be reached.
  // (D636: down the page, room at the left for the tools.)
  let top = down ? -50 : 0, bottom = breaks ? turn.end : laid.height;
  for (const it of placed) { const b = it.kind === 'link' ? null : boxOf(it); if (b) { const a = turn.toFlat(b.x0, b.y0), c = turn.toFlat(b.x1, b.y1); top = Math.min(top, a[1] - 20); bottom = Math.max(bottom, c[1] + 20); } }
  // (D636: down the page, the view starts clear of the tools: its across offset is the pan's less that room.)
  const PY = down ? 50 : 0;
  // (D691) A timeline stands from the top, as the Timeline does.
  const oy = bottom - top <= vh ? top - (rows ? 0 : (vh - (bottom - top)) / 2) : Math.max(top, Math.min(bottom - vh, pan.y - PY));
  {
    const [cx, cy] = turn.toScene(ox + vw / 2, oy + vh / 2);
    viewNow.current = { ox: cx - vw / 2, oy: cy - vh / 2, w: vw, h: vh };
  }
  const sheet = fixed ? sheetIn(long - (rows ? TOOLS / z : 0), bottom - top + 8, (down ? size.h : size.w) - (rows ? TOOLS + 8 : down ? 16 : 2 * TOOLS), (down ? size.w - 2 * TOOLS : size.h) - 16) : undefined;
  holdMiddle.current = () => { hold.current = { t: laid.tOf(viewNow.current.ox + vw / 2), sx: 0, sy: 0, fy: 0, mid: true, at: { u: ox + vw / 2, v: oy + vh / 2, px: (vw / 2) * z, py: (vh / 2) * z } }; };
  /** (D636) The length of story line the view shows when fitted: its length, or as many rows as it holds. */
  const fitLen = breaks ? rowW * 0.92 * Math.max(1, Math.floor((vh - 20 + ROW_GAP) / ((turn.end - turn.top[0] + ROW_GAP) / turn.rows))) : vw - 40 - lead;
  useLayoutEffect(() => {
    if (fitting > 0) {
      fitting--;
      // (D649) Across too: seen smaller where the lines are taller than the view (Fit: only as far as names stay
      // readable; Fit all: as far as it takes). Not wrapped (the rows do that).
      const across = (down ? size.w : size.h) - 24;
      let nz = breaks || laid.height <= across ? 1 : across / laid.height;
      if (!fitAll && nz < READABLE) nz = 1;
      nz = Math.max(0.05, Math.min(1, nz));
      const want = breaks ? fitLen : (down ? size.h : size.w) / nz - 40 - lead;
      const k = laid.width > 0 && Math.abs(laid.width - want) / want > 0.05 && (laid.width > want || step < 420) ? Math.max(0.25, Math.min(4, want / laid.width)) : 1;
      if (k !== 1 || Math.abs(nz - z) > 0.01) setStoryStep(step * k, nz);
      else fitting = 0;
      setPan({ x: 0, y: 0 });
      return;
    }
    // (After a zoom: the date that was under the pointer is under it still; wrapped, its row.)
    const h = hold.current;
    const seenBefore = wayWas.current; wayWas.current = fixed;
    if (h && (h.at || h.mid)) {
      hold.current = null;
      // (Turned from one way of seeing it to the other: by its date. Else the place on the sheet, where it was on the screen.)
      if (seenBefore !== fixed || !h.at) { const [u] = turn.toFlat(laid.xOf(h.t), 0), v = breaks ? turn.shift[turn.rowOf(laid.xOf(h.t))] + laid.height / 2 : (top + bottom) / 2; setPan({ x: u - vw / 2 + before, y: rows ? 0 : v - vh / 2 + PY }); }
      else setPan({ x: h.at.u - h.at.px / z + before, y: h.at.v - h.at.py / z + PY });
      return;
    }
    if (h) { hold.current = null; if (breaks) setPan((p) => ({ ...p, y: turn.shift[turn.rowOf(laid.xOf(h.t))] + h.fy - h.sy + PY })); else { const l = h.row ? laid.lines.find((x) => x.id === h.row!.id) : null; setPan((p) => ({ x: laid.xOf(h.t) - h.sx + lead, y: l ? l.top + h.row!.at * (l.bottom - l.top) - h.sy : p.y })); } }
  }, [laid, z, fixed]);
  showItem.current = (given) => {
    const it = placed.find((i) => i.id === given.id) ?? given;
    const a = it.kind === 'link' ? null : boxOf(it);
    if (a) { const [u, v] = turn.toFlat((a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2); setPan({ x: u - vw / 2 + before, y: v - vh / 2 + PY }); }
  };
  /** (D691) A timeline's row at a height, and how far down it that is (0 to 1). */
  const rowUnder = (y: number) => { const l = rows ? laid.lines.find((x) => y >= x.top && y < x.bottom) : null; return l ? { id: l.id, at: (y - l.top) / (l.bottom - l.top) } : null; };
  /** (D636) A place of the layout where it is on the screen (turned, wrapped), and a point of the screen on the layout. */
  // (D649) Seen smaller: where it is on the screen as drawn smaller.
  const screenOf = (x: number, y: number) => { const [u, v] = turn.toFlat(x, y); return down ? { x: (v - oy) * z, y: (u - ox) * z } : { x: (u - ox) * z, y: (v - oy) * z }; };
  const sceneAt = (sx: number, sy: number) => { const [x, y] = turn.toScene((down ? sy : sx) + ox, (down ? sx : sy) + oy); return { x, y }; };
  /** The drawing's size as saved (whole). */
  const drawnW = breaks ? leadF + rowsLong + 24 : laid.width + built.column, drawnH = breaks ? turn.end : laid.height;
  store.storyLaid = {
    stops: laid.stops, grounds: laid.grounds, lines: laid.lines, sections: laid.sections, top: laid.top, paths: laid.paths.length, strands: laid.paths.filter((p) => p.strand).length, gaps: laid.gaps.length,
    bridges: laid.bridges.length, meets: laid.meets.length, order: laid.lines.map((l) => l.id), tangles: () => lineCrossings(laid), ox, oy, width: laid.width, height: laid.height, moments: laid.moments, view: size, scale: z, sheet,
    // (storyline-39, for the tests) Stems and bends running through names.
    crossings: () => storyCrossings(laid, st.stops.size),
    // (D623, for the tests) Where a date lies along the story line.
    xOf: laid.xOf, tOf: laid.tOf,
    // (D636) Fitted, the length shown; the drawing's size (turned); the rows; a point of the view on the story line.
    fit: fitLen, drawn: down ? { w: drawnH, h: drawnW } : { w: drawnW, h: drawnH }, rows: turn.rows, rowTops: turn.top, rowEnd: turn.end, down,
    place: (sx: number, sy: number) => { const p = sceneAt(sx / z, sy / z); return { t: laid.tOf(p.x), y: p.y }; },
    screenOf,
    // (D691) A timeline: how the whole of it is fitted (at once; the story line in a few passes).
    whole: rows ? (all: boolean) => fitRows(built.lay, size, (at) => TOOLS / at + built.column, all) : undefined,
  };

  // Saved as a picture: once drawn whole (off screen), measured, its pictures put inside it, and written to a file.
  useEffect(() => {
    if (!exporting || !exportSvg.current) return;
    const kind = exporting, svg = exportSvg.current;
    const name = (world.get('story', storyIdOf(world) ?? '')?.name ?? 'Story line').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Story line';
    // (D577, storyline-48) Only the part in view: the visible rectangle of the scene.
    // (D636) Down the page the view's rectangle turned; wrapped, the whole measured row by row (what is cut off a row not counted).
    const ask = exportAsk.current, area = ask?.part === 'view' ? (down ? { x: oy, y: ox, w: size.w / z, h: size.h / z } : rows ? { x: ox + TOOLS / z, y: oy, w: (size.w - TOOLS) / z, h: size.h / z } : { x: ox, y: oy, w: size.w / z, h: size.h / z }) : null;
    const bbox = !area && breaks ? rowsBox(svg, down) : null;
    void saveStoryPicture(svg, kind, area ? `${name} (part)` : name, colour(st.canvas.background, '#10161d'), st.canvas, { area, bbox, width: ask?.width ?? null, shapes: !!ask?.shapes, page: ask?.page && !area ? settings.page : null }).catch((e) => store.toast((e as Error).message, 'error')).finally(() => { setExporting(null); setNamesAll(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exporting]);

  useEffect(() => {
    const el = wrap.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const [dx0, dy0] = wheelPixels(e), way = wheelOf(e), dx = dx0 / z, dy = dy0 / z;
      const r = el.getBoundingClientRect(), qx = (e.clientX - r.left) / z, qy = (e.clientY - r.top) / z;
      // (D636) The date under the pointer, and where it is along the view and across (down the page: turned; wrapped: in its row).
      const at = sceneAt(qx, qy), sx = down ? qy : qx, sy = down ? qx : qy;
      const keep = () => ({ ...(fixed ? { at: { u: sx + ox, v: sy + oy, px: sx * z, py: sy * z } } : {}), t: laid.tOf(at.x), sx, sy, fy: sy + oy - turn.shift[turn.rowOf(at.x)], row: rowUnder(at.y) });
      /** A move on the screen, as a move of the view along and across. */
      const by = (mx: number, my: number) => setPan((p) => { const [fx, fy] = down ? [my, mx] : [mx, my]; return { x: Math.max(0, Math.min(maxX, p.x)) + fx, y: p.y + fy }; });
      // (D504, input-1) A pinch zooms the years, by how far the fingers move.
      if (way === 'pinch') { hold.current = keep(); storyZoom(1 / zoomFactor(dy0, 100), true); return; }
      // (D691) Over the rows' names: down the rows, as on the Timeline.
      if (rows && built.column && qx < lead && way !== 'shift') { by(0, dy); return; }
      if (way === 'ctrl' || way === 'alt') { by(0, dy); return; }
      if (way === 'shift') { by(dx || dy, 0); return; }
      // (D504, input-7) A swipe moves it, sideways and up and down.
      if (way === 'move') { by(dx, Math.abs(dy) > Math.abs(dx) || !dx ? dy : 0); return; }
      hold.current = keep();
      storyZoom(Math.exp(-(fixed ? dy0 : dy) / 400), true);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  // (Saved as a picture: everything drawn, nothing chosen, no reference pictures, no date viewed.)
  const exp = exporting !== null;
  const chosen = new Set(exp ? [] : s.chosen('event'));
  // (D518, storyline-49) A word left in Find an event fades nothing in the saved picture.
  const find = exp ? '' : s.timelineFind.trim();
  const tool = s.storyTool;
  /** The pointer on the screen. */
  // (D649) On the view as drawn (seen smaller: divided by how much smaller).
  const screenPt = (e: { clientX: number; clientY: number }) => { const r = wrap.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };
  /** (D636) The pointer on the layout, less the view's place (so that adding `ox`, `oy` gives the place on the layout): turned and unwrapped. */
  const local = (e: { clientX: number; clientY: number }) => { const q = screenPt(e), p = sceneAt(q.x, q.y); return { x: p.x - ox, y: p.y - oy }; };
  /** (D636) The pointer as the view moves: along and across the view (turned, not unwrapped). */
  const flatLocal = (e: { clientX: number; clientY: number }) => { const q = screenPt(e); return down ? { x: q.y, y: q.x } : q; };
  const toggleFold = (id: string) => changeStory((x) => ({ ...x, folded: x.folded.includes(id) ? x.folded.filter((y) => y !== id) : [...x.folded, id] }), settings.folded.includes(id) ? 'Open it on the story line' : 'Fold to one stop');
  /** Zoomed in until what lies between two dates fills most of the view. */
  function zoomInto(t0: number, t1: number) {
    const span = Math.max(6, laid.xOf(t1) - laid.xOf(t0));
    hold.current = { t: (t0 + t1) / 2, sx: vw / 2, sy: vh / 2, fy: laid.height / 2, row: rowUnder(oy + vh / 2) };
    // (D10001) Fixed: the place comes to the middle, seen nearer.
    if (fixed) { const [u, v] = turn.toFlat(laid.xOf((t0 + t1) / 2), laid.height / 2); hold.current = { ...hold.current!, at: { u, v, px: (vw / 2) * z, py: (vh / 2) * z } }; storyZoom(Math.max(1.2, (vw * 0.6) / span), true); return; }
    storyZoom(Math.max(1.6, Math.min(64, ((breaks ? rowW : vw) * 0.6) / span)));
  }
  const chooseItem = (id: string | null) => store.set({ storyItem: id, ...(id ? { selection: null, multi: null } : {}) });
  /** (D518, storyline-7) A double-click on a note, words or a line: its words typed right there; a picture: its settings. */
  function openWords(it: StoryItem) {
    chooseItem(it.id);
    if (it.kind === 'picture' || it.kind === 'title' || it.kind === 'key') { store.set({ storyTab: 'chosen' }); store.openPanel('story-design'); return; }
    setEditing({ id: it.id, select: false });
  }
  /** An event clicked: chosen, at its start (Ctrl: added to those chosen, or taken out). */
  function pick(e: React.MouseEvent | React.PointerEvent, id: string) {
    e.stopPropagation();
    if (e.button !== 0) return;
    store.set({ storyItem: null });
    if (e.ctrlKey || e.metaKey) { store.pick('event', id, { ctrlKey: true }, []); return; }
    const ev = world.get('event', id);
    if (ev) store.set({ selection: { kind: 'event', id }, multi: null, time: fromStore(ev.start_day, ev.start_ms) });
  }
  const look = (id: string) => settings.looks[id] ?? {};
  const setLook = (id: string, patch: Record<string, unknown>, label: string) => changeStory((x) => {
    const next = { ...(x.looks[id] ?? {}), ...patch } as Record<string, unknown>;
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    return { ...x, looks: { ...x.looks, [id]: next } };
  }, label);
  /** Whether an event's stop is drawn within the box of a longer event. */
  const insideBox = (id: string) => { const x = laid.stops.find((y) => y.id === id); return !!x && laid.grounds.some((g) => g.id !== id && x.x0 >= g.x0 && x.x0 <= g.x1 && x.y >= g.y0 && x.y <= g.y1); };
  function stopMenu(e: React.MouseEvent, id: string) {
    e.preventDefault(); e.stopPropagation();
    const ids = chosen.has(id) && chosen.size > 1 ? [...chosen] : [id];
    const holds = laid.grounds.some((g) => g.id === id) || laid.stops.some((x) => x.id === id && x.kind === 'folded');
    const l = look(id);
    // (D519, storyline-23) With several chosen, what the menu does is done to all of them.
    const holders = ids.filter((x) => laid.grounds.some((g) => g.id === x) || laid.stops.some((st2) => st2.id === x && st2.kind === 'folded'));
    const many = ids.length > 1;
    const setLooks = (patch: Record<string, unknown>, label: string) => changeStory((x) => {
      const looks = { ...x.looks };
      for (const one of ids) { const next = { ...(looks[one] ?? {}), ...patch } as Record<string, unknown>; for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]; looks[one] = next; }
      return { ...x, looks };
    }, label);
    const fold = settings.folded.includes(id);
    const own: MenuItem[] = [
      ...(holds || holders.length ? [{ label: fold ? 'Open it on the line' : 'Fold to one stop', run: () => (many ? changeStory((x) => ({ ...x, folded: fold ? x.folded.filter((y) => !holders.includes(y)) : [...new Set([...x.folded, ...holders])] }), fold ? 'Open on the story line' : 'Fold to one stop') : toggleFold(id)) }] : []),
      { label: 'Its look on this story line…', run: () => { store.set({ selection: { kind: 'event', id }, multi: null, storyTab: 'chosen' }); store.openPanel('story-design'); } },
      { label: l.card === 'on' ? 'No card' : 'Show as a card', run: () => setLooks({ card: l.card === 'on' ? 'off' : 'on' }, many ? 'Change how events are shown' : 'Change how an event is shown') },
      // (D519, storyline-24) The line starts from it at once and follows the pointer; a click ends it.
      ...(many ? [] : [{ label: 'Draw a line from it', run: () => startLink({ event: id }, e) }]),
      // (D623) A section across all the lines that follows the event's dates, drawn instead of it.
      ...(many ? [] : [{ label: 'Make it a section', testId: 'sl-make-section', run: () => addSection({ name: '', event: id }, 'Make an event a section') }]),
      ...(insideBox(id) && !l.apart ? [{ label: 'Not inside the longer event on this story line', run: () => setLooks({ apart: true }, 'Take out of a longer event on the story line') }] : []),
      ...(l.apart ? [{ label: 'Inside longer events again', run: () => setLooks({ apart: undefined }, 'Inside longer events again') }] : []),
      // (D626, story line step 4) A group of their own, on a line of their own.
      { label: many ? `Pull out these ${ids.length} as a side story…` : 'Pull out as a side story…', testId: 'sl-pull-out', run: () => void pullOutSide(ids) },
      { label: many ? 'Hide them on this story line' : 'Hide on this story line', run: () => setLooks({ hidden: true }, many ? 'Hide events on the story line' : 'Hide an event on the story line') },
      'divider',
    ];
    openMenu(e, [...own, ...eventMenu(world, ids)], ids.length > 1 ? `${ids.length} events` : world.get('event', id)?.name);
  }
  /**
   * (D626) Events pulled out as a side story: a chapter of their own (named now), out of those they were in, so on a
   * line of their own; a story line showing one story shows a line for each chapter from then on. One undo step.
   */
  async function pullOutSide(ids: string[]) {
    const name = (await store.askText('A side story', 'Its name (the events go into a chapter of their own, on a line of their own)', '', 'Pull out'))?.trim();
    if (!name) return;
    const one = settings.lines !== 'groups';
    store.beginGesture();
    const g = pullOut(ids, name, (fn) => store.execute(fn));
    if (g && one) changeStory((x) => ({ ...x, lines: 'groups' }), 'A line per chapter');
    store.endGesture(false, `Pull out "${name}" as a side story`);
    if (!g) return;
    if (store.eventFilter) store.set({ eventFilter: [...store.eventFilter, g] });
    if (one) store.toast(`The story line now has a line for each chapter${settings.lines === 'takesPart' ? ' (not for each who takes part)' : settings.lines === 'countries' ? ' (not for each country)' : settings.lines === 'characters' ? ' (not for each character)' : ''} (Design: "A line for")`, 'info');
  }
  /** (D568, storyline-20) A thing placed pinned to an event where it lies now (null: unpinned, left where it is). */
  function pinItem(id: string, event: string | null) {
    const it = placed.find((i) => i.id === id);
    if (!it || it.kind === 'link') return;
    if (!event) { changeStory(setItem(id, { pin: undefined, t: it.t, y: it.y } as Partial<StoryItem>), 'Unpin from its event'); return; }
    const a = anchorOf(event);
    if (!a) return;
    changeStory(setItem(id, { pin: pinAt(event, a, laid.xOf(it.t), it.y, itemScale(it, step)), t: it.t, y: it.y } as Partial<StoryItem>), `Pin to "${names.get(event) ?? 'an event'}"`);
  }
  /** The event nearest a thing placed (its stop nearest the thing's middle). */
  // (D649) Not to where characters meet (no event).
  const nearestTo = (it: StoryItem) => { const b = it.kind === 'link' ? null : boxOf(it); return b ? nearestEvent(laid.stops.filter((x) => !isPlaceStop(x.id)), b) : null; };
  unpinNow.current = (id) => pinItem(id, null);
  pinNow.current = (id) => { const it = placed.find((i) => i.id === id), ev = it ? nearestTo(it) : null; if (ev) pinItem(id, ev); else if (it) store.toast('No event on the story line to pin it to', 'info'); };
  /** (D623) A section's menu: renamed, seen whole, its settings, removed (an event's shown again). */
  function sectionMenu(e: React.MouseEvent, id: string) {
    e.preventDefault(); e.stopPropagation();
    const sp = spans.get(id), sec = settings.sections.find((x) => x.id === (sp?.of ?? id));
    if (!sp || !sec) return;
    // (D691) A period of the timeline: named, dated and coloured there.
    if (sp.period) {
      const row = rowName(periodRows(world).find((r) => r.id === sec.row));
      openMenu(e, [
        { label: 'Its page', testId: 'sl-section-page', run: () => { choosePeriod(sp.period!); store.openPanel('properties'); } },
        { label: 'All of it in view', run: () => zoomInto(sp.t0, sp.t1 ?? laid.tOf(laid.width)) },
        { label: 'Sections…', run: () => { store.set({ storyTab: 'look' }); store.openPanel('story-design'); window.dispatchEvent(new Event('mapmaker:story-sections')); } },
        'divider',
        { label: `Take “${row}” off the story line`, note: 'the periods stay on the timeline', testId: 'sl-section-remove', run: () => changeStory((x) => ({ ...x, sections: x.sections.filter((y) => y.id !== sec.id) }), 'Take a row of periods off the story line') },
      ], sp.name);
      return;
    }
    openMenu(e, [
      { label: 'Rename…', testId: 'sl-section-rename', run: () => renameSection(id) },
      { label: 'All of it in view', run: () => zoomInto(sp.t0, sp.t1 ?? laid.tOf(laid.width)) },
      { label: 'Sections…', run: () => { store.set({ storyTab: 'look' }); store.openPanel('story-design'); window.dispatchEvent(new Event('mapmaker:story-sections')); } },
      'divider',
      { label: sec.event ? 'Remove the section (its event shown again)' : 'Remove the section', testId: 'sl-section-remove', run: () => changeStory((x) => ({ ...x, sections: x.sections.filter((y) => y.id !== id) }), 'Remove a section') },
    ], sp.name);
  }
  async function renameSection(id: string) {
    const sp = spans.get(id), sec = settings.sections.find((x) => x.id === id);
    if (!sp || !sec) return;
    const n = await store.askText('Rename the section', sec.event ? 'Its name (left empty: the event\'s)' : 'Its name', sp.name, 'Rename');
    if (n === null) return;
    changeStory((x) => ({ ...x, sections: x.sections.map((y) => (y.id === id ? { ...y, name: n.trim() } : y)) }), 'Rename a section');
  }
  function itemMenu(e: React.MouseEvent, given: StoryItem) {
    e.preventDefault(); e.stopPropagation();
    const it = placed.find((i) => i.id === given.id) ?? given;
    // (storyline-16) One of several chosen: locking and deleting are done to all of them.
    const group = chosenItems();
    const many = group.length > 1 && group.includes(it.id) ? group.map((id) => placed.find((i) => i.id === id)).filter((i): i is StoryItem => !!i) : null;
    if (many) store.set({ storyItem: it.id }); else chooseItem(it.id);
    const locked = 'locked' in it && it.locked;
    if (many) {
      const allLocked = many.filter((i) => i.kind !== 'link').every((i) => 'locked' in i && i.locked);
      openMenu(e, [
        ...(many.some((i) => i.kind !== 'link') ? [{ label: allLocked ? `Unlock these ${many.length}` : `Lock these ${many.length} in place`, run: () => lockItems(many) }] : []),
        'divider',
        { label: `Delete these ${many.length}`, run: () => removeItems(many.map((i) => i.id)) },
      ], `${many.length} things chosen`);
      return;
    }
    const near = it.kind !== 'link' && !it.pin ? nearestTo(it) : null;
    openMenu(e, [
      { label: 'Change it…', run: () => { store.set({ storyTab: 'chosen' }); store.openPanel('story-design'); } },
      // (D568, storyline-20) Pinned, it moves with its event's stop; unpinned, it stays where it is drawn now.
      ...(it.kind !== 'link' && it.pin ? [{ label: `Unpin from "${fitText(names.get(it.pin.event) ?? 'its event', f.name, 220)}"`, run: () => pinItem(it.id, null) }] : []),
      ...(near ? [{ label: `Pin to "${fitText(names.get(near) ?? 'the nearest event', f.name, 220)}"`, run: () => pinItem(it.id, near) }] : []),
      ...(it.kind !== 'link' ? [{ label: 'Draw a line from it', run: () => startLink({ item: it.id }, e) }, { label: locked ? 'Unlock' : 'Lock in place', run: () => lockItem(it) }] : []),
      { label: 'Bring to the front', run: () => orderItem(it, true) }, { label: 'Send to the back', run: () => orderItem(it, false) },
      ...(it.kind !== 'link' ? [{ label: 'Duplicate', run: () => duplicateItem(it) }] : []),
      'divider',
      { label: 'Delete', run: () => removeItems([it.id]) },
    ], it.kind === 'picture' ? (it.reference ? 'Reference picture' : 'Picture') : it.kind === 'note' ? 'Note' : it.kind === 'text' ? 'Words' : it.kind === 'title' ? 'Title' : it.kind === 'key' ? 'Key' : 'Line');
  }

  // Where things are: stops by event (the first, and those gathered), things placed.
  const stopOf = new Map<string, SLStop>();
  for (const x of laid.stops) {
    if (!stopOf.has(x.id)) stopOf.set(x.id, x);
    for (const g of x.gathered ?? []) if (!stopOf.has(g)) stopOf.set(g, x);
  }
  const stack = f.stack;
  const spot = (end: StoryEnd, items: StoryItem[]): Spot | null => {
    if ('event' in end) {
      const x = stopOf.get(end.event);
      // (D577, storyline-32) A line from an event leaves from beside its name: the stop and its name (or an open
      // event's box with its title) taken as one box, so the line no longer runs through the words.
      if (!x) { const g = laid.grounds.find((gg) => gg.id === end.event); return g ? { x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2, r: 0, box: { x0: g.x0, y0: g.y0, x1: g.x1, y1: g.y1 } } : null; }
      const r = st.stops.size / 2 + 2, ly0 = x.side < 0 ? x.y - x.off - x.h : x.y + x.off, ly1 = ly0 + x.h;
      const sx = x.lasting ? x.labelX : x.x0;
      const box = { x0: Math.min(x.labelX - x.w / 2, sx - r), x1: Math.max(x.labelX + x.w / 2, sx + r), y0: Math.min(ly0, x.y - r), y1: Math.max(ly1, x.y + r) };
      return { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2, r: 0, box };
    }
    if ('item' in end) {
      const it = items.find((i) => i.id === end.item);
      const b = it ? boxOf(it) : null;
      return b ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, r: 0, box: b } : null;
    }
    return { x: laid.xOf(end.t), y: end.y, r: 0, box: null };
  };
  /** The point where a line from `a` towards `b` leaves `a`'s stop or box. */
  const edge = (a: Spot, b: { x: number; y: number }): [number, number] => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    if (a.box) {
      const hw = (a.box.x1 - a.box.x0) / 2 + 4, hh = (a.box.y1 - a.box.y0) / 2 + 4;
      const k = Math.min(1, Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity));
      return [a.x + dx * k, a.y + dy * k];
    }
    return [a.x + (dx / len) * a.r, a.y + (dy / len) * a.r];
  };
  /** What is under the pointer: an event's stop or a thing placed (not a drawn line's handles). */
  function targetAt(cx: number, cy: number, not?: string): StoryEnd | null {
    for (const el of document.elementsFromPoint(cx, cy)) {
      const h = el.closest('[data-sl-event],[data-sl-item]') as HTMLElement | null;
      if (!h) continue;
      if (h.dataset.slEvent) return { event: h.dataset.slEvent };
      if (h.dataset.slItem && h.dataset.slItem !== not) return { item: h.dataset.slItem };
    }
    return null;
  }
  const pointAt = (p: { x: number; y: number }) => ({ t: laid.tOf(p.x + ox), y: p.y + oy });
  /** The thing placed under the pointer (a note, words, a picture, a line), if any. */
  const itemUnder = (e: React.MouseEvent): StoryItem | null => {
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      const id = (el.closest('[data-sl-item]') as HTMLElement | SVGElement | null)?.dataset.slItem;
      if (id) return placed.find((i) => i.id === id) ?? null;
      if (el === wrap.current) break;
    }
    return null;
  };

  /** (D519, storyline-24) A line from a stop or a thing placed, following the pointer until a click ends it. */
  function startLink(from: StoryEnd, e: React.MouseEvent) {
    const p = local(e);
    drag.current = { kind: 'link', from };
    setLinking({ from, x: p.x, y: p.y });
  }
  function onDown(e: React.PointerEvent<HTMLDivElement>) {
    const p = local(e);
    if (drag.current?.kind === 'link') return; // (a line started from a menu: this click ends it, on letting go)
    e.currentTarget.setPointerCapture(e.pointerId);
    // (D504, input-4) Space held: the hand, whatever tool is in hand.
    if (e.button === 1 || e.button === 2 || (e.shiftKey && tool === 'select') || (e.button === 0 && spaceHeld())) { if (e.button === 0) spaceUsed(); const q = flatLocal(e); drag.current = { kind: 'pan', x: q.x, y: q.y, px: ox + before + aside, py: oy + PY }; return; }
    if (e.button !== 0) return;
    if (tool === 'note' || tool === 'text') {
      const it = newItem(tool, pointAt(p), tool === 'note' ? { z: step, size: Math.round(st.cards.textSize + 1.5) } : { z: step, font: st.names.font === 'oldstyle' ? 'oldstyle' : 'serif' });
      changeStory((x) => ({ ...x, items: [...x.items, it] }), tool === 'note' ? 'Add a note' : 'Add words');
      store.set({ storyTool: e.shiftKey ? tool : 'select', storyItem: it.id, storyTab: 'chosen', selection: null, multi: null });
      store.openPanel('story-design');
      // (D518, storyline-8) The cursor in its words at once, 'A note' or 'A title' chosen, so typing replaces it.
      setEditing({ id: it.id, select: true });
      return;
    }
    if (tool === 'link') { const from = pointAt(p); drag.current = { kind: 'link', from }; setLinking({ from, x: p.x, y: p.y }); return; }
    const keepItems = e.ctrlKey || e.metaKey ? chosenItems() : [];
    chooseItem(null);
    drag.current = { kind: 'box', x0: p.x, y0: p.y, base: e.ctrlKey || e.metaKey ? [...chosen] : [], items: keepItems };
    setBox({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  }
  /** Pressed on a stop or a thing placed: with the line tool, a line drawn from it; else chosen, and moved. */
  function downOn(e: React.PointerEvent, end: StoryEnd, item?: StoryItem) {
    if (e.button !== 0 || spaceHeld() || drag.current?.kind === 'link') return;
    e.stopPropagation();
    const p = local(e);
    wrap.current!.setPointerCapture(e.pointerId);
    if (tool === 'link') { drag.current = { kind: 'link', from: end }; setLinking({ from: end, x: p.x, y: p.y }); return; }
    if (!item) return;
    // (storyline-16) Ctrl+click: added to the things chosen, or taken out of them.
    if (e.ctrlKey || e.metaKey) { toggleChosen(item.id); return; }
    // (One of several chosen: they are moved together, those locked staying where they are.)
    const group = chosenItems();
    if (group.length > 1 && group.includes(item.id)) store.set({ storyItem: item.id, selection: null, multi: null });
    else chooseItem(item.id);
    const others = group.length > 1 && group.includes(item.id)
      ? group.filter((id) => id !== item.id).map((id) => placed.find((i) => i.id === id)).filter((i): i is Exclude<StoryItem, { kind: 'link' }> => !!i && i.kind !== 'link' && !i.locked).map((i) => ({ id: i.id, ix: laid.xOf(i.t), iy: i.y }))
      : [];
    if (item.kind !== 'link' && !item.locked) drag.current = { kind: 'move', id: item.id, x: p.x, y: p.y, ix: laid.xOf(item.t), iy: item.y, moved: false, ...(others.length ? { others } : {}) };
  }
  /**
   * (D626, story line step 4) Pressed on an event's stop with the chooser: held, ready to be dragged to another date, onto
   * another group's line or into a longer event's box (a press let go of where it was is a click, as before). One of
   * several chosen: they go with it.
   */
  function stopDown(e: React.PointerEvent, x: SLStop) {
    if (tool !== 'select' || e.button !== 0 || spaceHeld() || e.ctrlKey || e.metaKey || e.shiftKey || exp || x.kind !== 'stop' || !world.get('event', x.id)) return;
    const p = local(e);
    const others = chosen.has(x.id) && chosen.size > 1 ? [...chosen].filter((id) => id !== x.id && world.get('event', id)) : [];
    const ids = new Set([x.id, ...others]), snaps: Snap[] = [], seen = new Set<string>();
    // (Drawn to the dates other events start and end at, within a few pixels; Alt: as it is.)
    for (const id of [...laid.stops.filter((y) => y.kind !== 'gathered').map((y) => y.id), ...laid.grounds.map((g) => g.id)]) {
      const ev = ids.has(id) || seen.has(id) ? null : world.get('event', id);
      if (!ev) continue;
      seen.add(id);
      for (const t of [fromStore(ev.start_day, ev.start_ms), ...(ev.end_day !== null ? [fromStore(ev.end_day, ev.end_ms ?? 0)] : [])]) snaps.push({ y: toApproxYear(t), t });
    }
    drag.current = { kind: 'stop', id: x.id, line: x.line, x: p.x, y: p.y, sx: x.x0, sy: x.y, moved: false, others, snaps };
  }
  /** (D626) Where a stop dragged to a place would go, and what that would do (or why it cannot go there). */
  function stopDrop(d: Extract<Drag, { kind: 'stop' }>, p: { x: number; y: number }, alt: boolean): { plan: DropPlan | null; refused: string | null; at: Instant; box: string | null; line: string | null } {
    const ev = world.get('event', d.id)!;
    const sx = d.sx + (p.x - d.x), y = laid.tOf(sx), tol = Math.abs(laid.tOf(sx + 7) - y);
    const snap = alt || !store.timelineSnap ? null : snapNear(y, d.snaps, tol);
    // (Moved straight up or down, onto a line or into a box: its date as it was, until moved along.)
    const start = Math.abs(p.x - d.x) < 6 ? fromStore(ev.start_day, ev.start_ms) : snap?.t ?? dateAt(y, ev.precision, ev.start_ms !== 0, calendarNow());
    const ids = [d.id, ...d.others];
    const target = dropAt(laid.grounds, laid.lines, p.x + ox, p.y + oy, ids);
    // (Into a box only one at a time, and not into its own; several chosen go to the date and line.)
    const box = target.box && !d.others.length ? target.box.id : null;
    try {
      const plan = planStopDrop(world, { id: d.id, from: d.line, start, line: target.line, box, others: d.others, byGroups: settings.lines === 'groups', byParts: settings.lines === 'takesPart' || settings.lines === 'countries' || settings.lines === 'characters', partOf: (line) => built.parts.get(line) ?? null, ...(settings.lines === 'countries' || settings.lines === 'characters' ? { named: (id: string) => built.named.get(id) ?? [] } : {}) }, (t) => calendarNow().format(t, ev.precision === 'year' ? 'year' : 'day'));
      return { plan, refused: null, at: plan.retime[0]?.start ?? fromStore(ev.start_day, ev.start_ms), box, line: target.line };
    } catch (err) {
      return { plan: null, refused: (err as Error).message, at: start, box, line: target.line };
    }
  }
  /** (D626) A drop carried out: its groups, dates and settings changed through the commands, one undo step. */
  function doDrop(plan: DropPlan, box: string | null) {
    store.beginGesture();
    applyDrop(plan, (fn) => store.execute(fn));
    if (box && settings.looks[plan.id]?.apart) setLook(plan.id, { apart: undefined }, 'Inside longer events again');
    store.endGesture(false, plan.label);
  }
  /** (storyline-16) The things moved by a drag, each by as much as the one held. */
  const movedAll = (d: { id: string; x: number; y: number; ix: number; iy: number; others?: Array<{ id: string; ix: number; iy: number }> }, p: { x: number; y: number }) => (st0: StorySettings): StorySettings => {
    let out = setItem(d.id, movedBy(d, p))(st0);
    for (const o of d.others ?? []) out = setItem(o.id, movedBy({ id: o.id, x: d.x, y: d.y, ix: o.ix, iy: o.iy }, p))(out);
    return out;
  };
  /** (D568) Where a thing dragged goes: its date and height, and, pinned, its distance from its event. */
  const movedBy = (d: { id: string; x: number; y: number; ix: number; iy: number }, p: { x: number; y: number }): Partial<StoryItem> => {
    const it = placed.find((i) => i.id === d.id);
    if (!it || it.kind === 'link') return {};
    return moveTo(it, d.ix + p.x - d.x, d.iy + p.y - d.y, anchorOf, itemScale(it, step), laid.tOf) as Partial<StoryItem>;
  };
  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const p = local(e);
    if (d.kind === 'pan') { const q = flatLocal(e); setPan({ x: d.px - (q.x - d.x), y: d.py - (q.y - d.y) }); }
    else if (d.kind === 'stop') {
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 4) return;
      if (!d.moved) { d.moved = true; wrap.current!.setPointerCapture(e.pointerId); }
      const r = stopDrop(d, p, e.altKey), cal = calendarNow(), ev = world.get('event', d.id)!;
      const when = cal.format(r.at, ev.precision === 'year' || ev.precision === 'decade' || ev.precision === 'century' ? 'year' : ev.precision === 'month' ? 'month' : 'day');
      const g = r.box ? laid.grounds.find((x) => x.id === r.box) : null, ln = laid.lines.find((l) => l.id === r.line);
      const across = !r.box && settings.lines !== 'one' && r.line !== null && r.line !== d.line;
      // (D628) Onto Other events from one's line, with a line for each who takes part: that one no longer takes part.
      const leaves = across && (settings.lines === 'takesPart' || settings.lines === 'countries' || settings.lines === 'characters') && r.line === cmd.UNGROUPED;
      const where = r.box ? ` · inside "${names.get(r.box) ?? 'it'}"` : leaves ? ` · ${info.get(d.line)?.name ?? 'it'} no longer takes part` : across ? ` · onto ${r.line === cmd.UNGROUPED ? 'Other events' : `"${info.get(r.line!)?.name ?? 'the line'}"`}` : '';
      const gy = g ? Math.max(g.y0 + 10, Math.min(g.y1 - 10, p.y + oy)) : across && ln ? ln.y : d.sy;
      const q = screenPt(e);
      setMoving({ ids: [d.id, ...d.others], x: laid.xOf(toApproxYear(r.at)), y: gy, px: q.x, py: q.y, box: r.box, line: across ? r.line : null, tip: r.refused ?? `${d.others.length ? `${d.others.length + 1} events: ` : ''}${when}${where}`, refused: !!r.refused });
    }
    else if (d.kind === 'place') {
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 4) return;
      if (!d.moved) { d.moved = true; wrap.current!.setPointerCapture(e.pointerId); }
      const q = screenPt(e);
      setMoving({ ids: [], x: d.sx + p.x - d.x, y: d.sy + p.y - d.y, px: q.x, py: q.y, box: null, line: null, tip: PLACE_FIXED, refused: true });
    }
    else if (d.kind === 'box') setBox({ x0: d.x0, y0: d.y0, x1: p.x, y1: p.y });
    else if (d.kind === 'move') {
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 3) return;
      d.moved = true;
      const patch = movedBy(d, p);
      previewStory(movedAll(d, p));
      // (D577, storyline-68) Lined up with another thing or an event: a guide line shows it.
      const it = placed.find((i) => i.id === d.id);
      const nb = it && it.kind !== 'link' ? boxOf({ ...it, ...patch } as StoryItem) : null;
      if (nb) {
        const xs = new Set<number>(), ys = new Set<number>(), near = (a: number, b: number) => Math.abs(a - b) <= 3;
        const mine = { x: [nb.x0, (nb.x0 + nb.x1) / 2, nb.x1], y: [nb.y0, (nb.y0 + nb.y1) / 2, nb.y1] };
        for (const o of placed) {
          if (o.id === d.id || o.kind === 'link') continue;
          const ob = boxOf(o);
          if (!ob) continue;
          for (const v of [ob.x0, (ob.x0 + ob.x1) / 2, ob.x1]) if (mine.x.some((m) => near(m, v))) xs.add(v);
          for (const v of [ob.y0, (ob.y0 + ob.y1) / 2, ob.y1]) if (mine.y.some((m) => near(m, v))) ys.add(v);
        }
        for (const st0 of laid.stops) if (mine.x.some((m) => near(m, st0.x0))) xs.add(st0.x0);
        setGuides({ xs: [...xs].slice(0, 4), ys: [...ys].slice(0, 4) });
      }
    } else if (d.kind === 'resize') {
      const it0 = placed.find((i) => i.id === d.id), k = it0 ? itemScale(it0, step) : 1;
      // (D636) Down the page a thing placed is upright: its width runs across the layout.
      const mw = down ? p.y - d.y : p.x - d.x, mh = down ? p.x - d.x : p.y - d.y;
      // (D577, storyline-29) A note's left side: wider to the left, its place moved along with the edge.
      if (d.left && it0?.kind === 'note') {
        const w = Math.max(40, Math.round(d.w - mw / k)), dx = (d.w - w) * k;
        previewStory(setItem(d.id, (i) => (i.kind === 'note' ? { ...i, ...(moveTo(i, d.left!.ix + (down ? 0 : dx), d.left!.iy + (down ? dx : 0), anchorOf, k, laid.tOf) as Partial<typeof i>), w } : i)));
        return;
      }
      const w = Math.max(40, Math.round(d.w + mw / k));
      previewStory(setItem(d.id, (i) => (i.kind === 'text' ? { ...i, size: Math.max(6, Math.min(200, Math.round(d.h * (d.w + mw / k) / d.w))) } : i.kind === 'picture' ? { ...i, w, h: e.shiftKey ? Math.max(30, Math.round(d.h + mh / k)) : Math.round((w * d.h) / d.w) } : i.kind === 'note' ? { ...i, w } : i)));
    } else if (d.kind === 'link') setLinking((l) => (l ? { ...l, x: p.x, y: p.y } : l));
    else if (d.kind === 'end') previewStory(setItem(d.id, (i) => (i.kind === 'link' ? { ...i, [d.which]: pointAt(p) } : i)));
    else if (d.kind === 'bend') {
      const it = placed.find((i) => i.id === d.id);
      if (it?.kind !== 'link') return;
      const a = spot(it.from, placed), b = spot(it.to, placed);
      if (!a || !b) return;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, q = pointAt(p);
      const along = ((q.y - (a.y + b.y) / 2) * dx - (laid.xOf(q.t) - (a.x + b.x) / 2) * dy) / len;
      previewStory(setItem(d.id, { curve: Math.max(-2, Math.min(2, along / (len * 0.25))) }));
    }
  }
  function onUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    const p = local(e);
    if (guides.xs.length || guides.ys.length) setGuides({ xs: [], ys: [] });
    if (d?.kind === 'place') { setMoving(null); if (d.moved) { dropped.current = performance.now(); store.toast(PLACE_FIXED, 'refusal'); } return; }
    if (d?.kind === 'stop') {
      setMoving(null);
      if (!d.moved) return;
      dropped.current = performance.now();
      const r = stopDrop(d, p, e.altKey);
      if (r.refused || !r.plan) { if (r.refused) store.toast(r.refused, 'refusal'); return; }
      if (!r.plan.retime.length && !r.plan.groups.length && !r.plan.parts.length && !r.plan.unApart) return;
      doDrop(r.plan, r.box);
      if (!d.others.length) store.set({ selection: { kind: 'event', id: d.id }, multi: null });
      return;
    }
    if (d?.kind === 'move') { if (d.moved) changeStory(movedAll(d, p), d.others?.length ? `Move ${d.others.length + 1} things on the story line` : 'Move on the story line'); return; }
    if (d?.kind === 'resize' || d?.kind === 'bend') { const draft = store.storyDraft; if (draft) changeStory(() => draft, d.kind === 'resize' ? 'Resize on the story line' : 'Bend a line'); return; }
    if (d?.kind === 'end') {
      const to = targetAt(e.clientX, e.clientY, d.id) ?? pointAt(p);
      changeStory(setItem(d.id, (i) => (i.kind === 'link' ? { ...i, [d.which]: to } : i)), 'Move the end of a line');
      return;
    }
    if (d?.kind === 'link') {
      setLinking(null);
      const to = targetAt(e.clientX, e.clientY) ?? pointAt(p);
      const a = spot(d.from, placed), b = spot(to, placed);
      if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 12 || JSON.stringify(d.from) === JSON.stringify(to)) return;
      const it = newItem('link', { t: 0, y: 0 }, { from: d.from, to, color: '' }); // (D519, storyline-11: no colour of its own: the theme's text colour, as notes)
      changeStory((x) => ({ ...x, items: [...x.items, it] }), 'Draw a line');
      store.set({ storyItem: it.id, storyTool: e.shiftKey ? 'link' : 'select', selection: null, multi: null });
      return;
    }
    if (d?.kind !== 'box') return;
    setBox(null);
    // (D523, storyline-21) A click on empty space moves the date and lets go of a chosen event too (Ctrl keeps it).
    if (Math.abs(p.x - d.x0) < 3 && Math.abs(p.y - d.y0) < 3) { store.setTime(dayOf(laid.tOf(p.x + ox))); if (!d.base.length && (store.selection?.kind === 'event' || store.multi)) store.set({ selection: null, multi: null }); return; }
    const xa = Math.min(d.x0, p.x) + ox, xb = Math.max(d.x0, p.x) + ox, ya = Math.min(d.y0, p.y) + oy, yb = Math.max(d.y0, p.y) + oy;
    // (storyline-16) Things placed inside the box are chosen (Ctrl: with those chosen before); lines with both ends in
    // it. Only where it holds none are events chosen, as before.
    const inBox = (b: { x0: number; y0: number; x1: number; y1: number } | null) => !!b && b.x0 >= xa && b.x1 <= xb && b.y0 >= ya && b.y1 <= yb;
    const caught = placed.filter((it) => !(it.kind === 'picture' && it.reference) && (it.kind === 'link' ? [spot(it.from, placed), spot(it.to, placed)].every((q) => !!q && q.x >= xa && q.x <= xb && q.y >= ya && q.y <= yb) : inBox(boxOf(it)))).map((it) => it.id);
    if (caught.length) {
      const list = [...new Set([...(d.items ?? []), ...caught])];
      store.set({ storyMany: list, storyItem: list[list.length - 1], storyTab: 'chosen', selection: null, multi: null });
      return;
    }
    const ids = new Set(d.base);
    for (const x of laid.stops) if (x.x1 + 8 >= xa && x.x0 - 8 <= xb && x.y + 10 >= ya && x.y - 10 <= yb) for (const id of x.gathered ?? [x.id]) if (!isPlaceStop(id)) ids.add(id);
    const list = [...ids];
    if (list.length) store.set({ multi: { kind: 'event', ids: list }, selection: { kind: 'event', id: list[list.length - 1] } });
  }

  // (An event on several lines: named once, on the highest.)
  const named = new Map<string, number>();
  for (const x of laid.stops) if (!named.has(x.id) || x.y < named.get(x.id)!) named.set(x.id, x.y);
  const px = laid.xOf(toApproxYear(s.time));
  const dim = (id: string) => (find && !nameMatches(world.get('event', id)?.name ?? '', find) ? 0.25 : 1) * (inactive.has(id) ? 0.45 : 1);
  // (D636) The part of the layout being drawn: the view, or, wrapped, one row (`stick`: things kept in view at its edges).
  // (`layer`, wrapped: 'cut', what is cut at the row's ends, the lines, boxes and bands; 'whole', the stops with their names
  // and the things placed, each drawn whole in the row its place is in.)
  let win: { x0: number; x1: number; y0: number; y1: number; stick: boolean; layer?: 'cut' | 'whole'; last?: boolean } = { x0: ox, x1: ox + vw, y0: oy, y1: oy + vh, stick: !exp && !breaks };
  const own = (x: number) => win.layer !== 'whole' || (x >= win.x0 && (x < win.x1 || !!win.last));
  const visible = (x0: number, x1: number) => (exp && !breaks) || (x1 >= win.x0 - 400 && x0 <= win.x1 + 400);
  /**
   * (D636) Down the page: words and pictures drawn upright where they would lie across (`up`: the transform that turns
   * what is drawn about a place back upright), and words that run along the line (a longer event's title, a section's
   * heading, a folded event's name) turned to run down it (`along`: its baseline mirrored about the middle of its strip).
   */
  const up = (ax: number, ay: number) => (down ? `translate(${ax},${ay}) matrix(0 1 1 0 0 0) translate(${-ax},${-ay})` : undefined);
  const along = (x: number, base: number, mid: number) => (down ? { x: 0, y: 0, transform: `translate(${x},${2 * mid - base}) scale(1,-1)` } : { x, y: base });
  /** A box on the layout, as drawn upright: the box to draw in, and the transform. */
  const upright = (r: { x0: number; y0: number; x1: number; y1: number }) => (down ? { r: { x0: r.x0, y0: r.y0, x1: r.x0 + (r.y1 - r.y0), y1: r.y0 + (r.x1 - r.x0) }, tf: up(r.x0, r.y0) } : { r, tf: undefined });
  const bg = colour(st.canvas.background, '#10161d');
  // (D520, storyline-10) What is chosen marked in a colour that reads on the theme: pale yellow on dark, deep amber on light.
  const selC = lightness(bg) > 0.55 ? '#b35c00' : '#ffd166';
  const lineColour = (line: string) => colour(settings.lineLooks[line]?.color ?? (st.lines.colorBy === 'group' && line !== ONE ? info.get(line)?.color ?? st.lines.color : st.lines.color), '#6b9bd1');
  const stopColour = (id: string, line: string) => {
    if (s.recordEventId === id) return '#d1495b';
    const own = settings.looks[id]?.color;
    if (own) return colour(own);
    const ev = world.get('event', id);
    if (st.stops.colorBy === 'type') return (ev && typeColor(world, ev.type_id)) ?? lineColour(line);
    return st.stops.colorBy === 'line' ? lineColour(line) : colour(st.stops.color);
  };
  const fillOf = (c: string) => (st.stops.fill === 'solid' ? c : st.stops.fill === 'own' ? colour(st.stops.fillColor) : bg);
  const dashOf = (dash: string, w: number) => (dash === 'dashed' ? `${w * 3} ${w * 2}` : dash === 'dotted' ? `0.1 ${w * 2}` : undefined);
  const items = placed;
  const showRefs = s.storyRefs && !exp;
  const chosenItem = exp ? null : s.storyItem;
  // (storyline-16) Every thing chosen marked; the handles (size, ends, bend) only on one chosen alone.
  const chosenSet = new Set(exp ? [] : chosenOf(s.storyItem, s.storyMany));
  const alone = chosenSet.size <= 1;

  /** A stop's mark: its shape, or a bar for one that lasts. */
  const mark = (x: SLStop, c: string, shapeOwn?: string, sizeOwn?: number) => {
    const shape = shapeOwn ?? st.stops.shape, z = sizeOwn ?? st.stops.size, r = z / 2;
    const common = { className: 'sl-mark', fill: shape === 'none' ? 'transparent' : fillOf(c), stroke: shape === 'none' || !st.stops.outline ? 'none' : c, strokeWidth: st.stops.outline };
    if (x.lasting) {
      const h = shape === 'bar' ? z * 0.6 : z;
      return <rect {...common} x={x.x0 - (shape === 'circle' ? r : 0)} y={x.y - h / 2} width={x.x1 - x.x0 + (shape === 'circle' ? z : 0)} height={h} rx={shape === 'circle' ? h / 2 : shape === 'none' ? 0 : 2} />;
    }
    if (shape === 'diamond') return <path {...common} d={`M${x.x0},${x.y - r * 1.2} L${x.x0 + r * 1.2},${x.y} L${x.x0},${x.y + r * 1.2} L${x.x0 - r * 1.2},${x.y} Z`} />;
    if (shape === 'square') return <rect {...common} x={x.x0 - r} y={x.y - r} width={z} height={z} rx={1.5} />;
    if (shape === 'bar') { const t = Math.max(3, z / 3); return <rect {...common} x={x.x0 - t / 2} y={x.y - z * 0.7} width={t} height={z * 1.4} rx={1} />; }
    return <circle {...common} cx={x.x0} cy={x.y} r={r} />;
  };
  const columns = st.layout.form === 'columns';
  /** A name's words (or card) in its box. */
  const label = (x: SLStop, l: Label, sel: boolean, nameColour?: string) => {
    // (D636) Down the page: drawn upright beside the line, towards it (right-aligned on its left, left-aligned on its right).
    const { r, tf } = upright(labelRect(x)), nameFill = sel ? selC : colour(nameColour ?? st.names.color), dateFill = colour(st.names.dateColor);
    const wrapUp = (n: React.ReactNode) => (tf ? <g transform={tf}>{n}</g> : n);
    // (D629) Where lines meet, their bends can pass behind a name: a rim of the background keeps it readable.
    const rim = laid.meets.length ? { paintOrder: 'stroke', stroke: colour(st.canvas.background, '#10161d'), strokeWidth: 4, strokeLinejoin: 'round' as const } : {};
    const nameText = (top: number, cx: number, anchor: 'middle' | 'start' | 'end') => l.lines.map((t, i) => <text key={`n${i}`} x={cx} y={top + f.nameLine * (i + 0.78)} textAnchor={anchor} style={{ font: f.name, fill: nameFill, ...rim }}>{t}</text>);
    const dateText = (top: number, cx: number, anchor: 'middle' | 'start' | 'end') => st.names.dates ? <text x={cx} y={top + f.dateLine * 0.76} textAnchor={anchor} style={{ font: f.date, fill: dateFill, ...rim }}>{l.date}</text> : null;
    // (D691) On a timeline: beside its mark, its date after it.
    if (!l.card && rows) return <text x={x.before ? r.x1 : r.x0} textAnchor={x.before ? 'end' : undefined} y={x.y + st.names.size * 0.36} style={{ font: f.name, fill: nameFill }}>{l.lines[0]}{l.date && <tspan dx={8} style={{ font: f.date, fill: dateFill }}>{l.date}</tspan>}</text>;
    if (!l.card) {
      // (D642) Columns across: the text reads on from its stop (left-aligned in its box).
      const nh = l.lines.length * f.nameLine, an = down ? (x.side < 0 ? 'end' : 'start') : columns ? 'start' : 'middle', ax = down ? (x.side < 0 ? r.x1 : r.x0) : columns ? r.x0 : x.labelX;
      return wrapUp(st.names.dateFirst ? <>{dateText(r.y0, ax, an)}{nameText(r.y0 + (st.names.dates ? f.dateLine : 0), ax, an)}</> : <>{nameText(r.y0, ax, an)}{dateText(r.y0 + nh, ax, an)}</>);
    }
    const cx = r.x0 + 8, inner = st.cards.width - 16;
    let y = r.y0 + 8;
    // (D642) Columns: a card is bare text beside its line (its box shown only when it is chosen).
    const out: React.ReactNode[] = [columns ? <rect key="c" x={r.x0} y={r.y0} width={r.x1 - r.x0} height={r.y1 - r.y0} rx={st.cards.radius} fill="transparent" stroke={sel ? selC : 'none'} strokeDasharray="4 3" />
      : <rect key="c" x={r.x0} y={r.y0} width={r.x1 - r.x0} height={r.y1 - r.y0} rx={st.cards.radius} fill={colour(st.cards.fill)} stroke={sel ? selC : colour(st.cards.border)} />];
    if (l.pic) { out.push(<image key="p" href={assetUrl(l.pic)} x={cx} y={y} width={inner} height={l.picH} preserveAspectRatio="xMidYMid slice" />); y += l.picH + 6; }
    if (st.names.dateFirst && st.names.dates) { out.push(<g key="d">{dateText(y, cx, 'start')}</g>); y += f.dateLine; }
    out.push(<g key="n">{nameText(y, cx, 'start')}</g>); y += l.lines.length * f.nameLine;
    if (!st.names.dateFirst && st.names.dates) { out.push(<g key="d">{dateText(y, cx, 'start')}</g>); y += f.dateLine; }
    if (l.desc.length) { y += 4; l.desc.forEach((t, i) => out.push(<text key={`x${i}`} x={cx} y={y + f.textLine * (i + 0.78)} style={{ font: f.text, fill: colour(st.cards.text) }}>{t}</text>)); y += l.desc.length * f.textLine; }
    // (D627) The quote: a thin rule, then its words in italics.
    if (l.quote.length) { y += 6; out.push(<rect key="qr" x={cx} y={y} width={2.5} height={l.quote.length * f.textLine} rx={1} fill={colour(st.cards.border)} />); l.quote.forEach((t, i) => out.push(<text key={`q${i}`} x={cx + 10} y={y + f.textLine * (i + 0.78)} style={{ font: `italic ${f.text}`, fill: colour(st.cards.text) }}>{t}</text>)); }
    return wrapUp(<>{out}</>);
  };

  /** A thing placed, drawn. */
  const drawItem = (it: StoryItem) => {
    const marked = chosenSet.has(it.id), sel = marked && alone;
    if (it.kind === 'link') {
      const a = spot(it.from, items), b = spot(it.to, items);
      if (!a || !b) return null;
      const pa = edge(a, b), pb = edge(b, a);
      if (!own(pa[0])) return null;
      const dx = pb[0] - pa[0], dy = pb[1] - pa[1], len = Math.hypot(dx, dy) || 1;
      const mx = (pa[0] + pb[0]) / 2 - (dy / len) * it.curve * len * 0.25, my = (pa[1] + pb[1]) / 2 + (dx / len) * it.curve * len * 0.25;
      const c = colour(it.color, colour(st.names.color, selC)), mid = `sla-${it.id}`;
      return (
        <g key={it.id} className="sl-item sl-link" data-sl-item={it.id} onPointerDown={(e) => downOn(e, { item: it.id }, it)} onContextMenu={(e) => itemMenu(e, it)} onDoubleClick={(e) => { e.stopPropagation(); openWords(it); }}>
          <defs><marker id={mid} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={c} /></marker></defs>
          <path d={linkPath(pa, pb, it.curve)} fill="none" stroke="transparent" strokeWidth={Math.max(12, it.width + 8)} />
          <path d={linkPath(pa, pb, it.curve)} fill="none" stroke={c} strokeWidth={it.width} strokeDasharray={dashOf(it.dash, it.width)} strokeLinecap="round"
            markerEnd={it.arrow !== 'none' ? `url(#${mid})` : undefined} markerStart={it.arrow === 'both' ? `url(#${mid})` : undefined} />
          {it.label && <text transform={up(mx, my)} x={mx} y={my - 6} textAnchor="middle" style={{ font: `600 12px ${stack}`, fill: c, paintOrder: 'stroke', stroke: bg, strokeWidth: 4 }}>{it.label}</text>}
          {sel && <>
            <circle className="sl-handle end" cx={pa[0]} cy={pa[1]} r={7} onPointerDown={(e) => { e.stopPropagation(); wrap.current!.setPointerCapture(e.pointerId); drag.current = { kind: 'end', id: it.id, which: 'from' }; }} />
            <circle className="sl-handle end" cx={pb[0]} cy={pb[1]} r={7} onPointerDown={(e) => { e.stopPropagation(); wrap.current!.setPointerCapture(e.pointerId); drag.current = { kind: 'end', id: it.id, which: 'to' }; }} />
            <circle className="sl-handle mid" cx={mx} cy={my} r={5} onPointerDown={(e) => { e.stopPropagation(); wrap.current!.setPointerCapture(e.pointerId); drag.current = { kind: 'bend', id: it.id }; }}><title>Drag to bend the line</title></circle>
          </>}
        </g>
      );
    }
    const b = itemBox(it, laid.xOf, stack)!, shown = boxOf(it)!, k = itemScale(it, step);
    if (!visible(shown.x0, shown.x1) || !own(laid.xOf(it.t))) return null;
    const ax = laid.xOf(it.t);
    // (D636) Down the page: drawn upright from its place (its box turned about it).
    const common = { transform: down ? `translate(${ax},${it.y}) matrix(0 1 1 0 0 0)${k < 1 ? ` scale(${k})` : ''} translate(${-ax},${-it.y})` : k < 1 ? `translate(${ax},${it.y}) scale(${k}) translate(${-ax},${-it.y})` : undefined, className: `sl-item ${it.locked ? 'locked' : ''} ${marked ? 'chosen' : ''}`, 'data-sl-item': it.id, onPointerDown: (e: React.PointerEvent) => downOn(e, { item: it.id }, it), onContextMenu: (e: React.MouseEvent) => itemMenu(e, it),
      onDoubleClick: (e: React.MouseEvent) => { e.stopPropagation(); openWords(it); } };
    // (D523, storyline-72) Chosen words have a corner handle too: dragged, their size follows.
    const handle = sel && !it.locked && it.kind === 'text' ? <rect className="sl-handle" x={b.x1 - 6} y={b.y1 - 6} width={12} height={12} rx={2}
      onPointerDown={(e) => { e.stopPropagation(); wrap.current!.setPointerCapture(e.pointerId); const p = local(e); drag.current = { kind: 'resize', id: it.id, x: p.x, y: p.y, w: Math.max(10, b.x1 - b.x0), h: it.size }; }}><title>Drag to size the words</title></rect>
      // (D577, storyline-29) A note: a handle on each side (its height follows its words).
      : sel && !it.locked && it.kind === 'note' ? <>
        {([[b.x0, true], [b.x1, false]] as const).map(([hx, left]) => <rect key={String(left)} className="sl-handle side" x={hx - 4} y={(b.y0 + b.y1) / 2 - 9} width={8} height={18} rx={2} style={{ cursor: 'ew-resize' }} data-testid={`sl-note-${left ? 'left' : 'right'}`}
          onPointerDown={(e) => { e.stopPropagation(); wrap.current!.setPointerCapture(e.pointerId); const p = local(e); drag.current = { kind: 'resize', id: it.id, x: p.x, y: p.y, w: it.w, h: 0, ...(left ? { left: { ix: laid.xOf(it.t), iy: it.y } } : {}) }; }}><title>Drag to make the note wider or narrower</title></rect>)}
      </>
      : sel && !it.locked && it.kind === 'picture' ? <rect className="sl-handle" x={b.x0 + it.w - 6} y={(it.kind === 'picture' ? b.y0 + it.h : b.y1) - 6} width={12} height={12} rx={2}
      onPointerDown={(e) => { e.stopPropagation(); wrap.current!.setPointerCapture(e.pointerId); const p = local(e); drag.current = { kind: 'resize', id: it.id, x: p.x, y: p.y, w: it.w, h: it.kind === 'picture' ? it.h : 0 }; }}><title>Drag to resize · Shift: free shape</title></rect> : null;
    const outline = marked ? <rect className="sl-chosen" x={b.x0 - 4} y={b.y0 - 4} width={b.x1 - b.x0 + 8} height={b.y1 - b.y0 + 8} rx={4} /> : null;
    if (it.kind === 'picture') {
      const clip = `slc-${it.id}`;
      return (
        <g key={it.id} {...common} opacity={it.opacity}>
          <defs><clipPath id={clip}><rect x={b.x0} y={b.y0} width={it.w} height={it.h} rx={it.radius} /></clipPath></defs>
          {it.file ? <image href={assetUrl(it.file)} x={b.x0} y={b.y0} width={it.w} height={it.h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
            : <rect x={b.x0} y={b.y0} width={it.w} height={it.h} rx={it.radius} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.3)" strokeDasharray="4 3" />}
          <rect x={b.x0} y={b.y0} width={it.w} height={it.h} rx={it.radius} fill="none" stroke={colour(it.border, '#00000000')} strokeWidth={2} />
          {it.caption && <text x={b.x0 + it.w / 2} y={b.y0 + it.h + 16} textAnchor="middle" style={{ font: `italic 400 ${Math.max(10, st.names.size - 1)}px ${stack}`, fill: colour(st.names.color) }}>{fitText(it.caption, `italic 400 ${Math.max(10, st.names.size - 1)}px ${stack}`, it.w + 60)}</text>}
          {it.reference && sel && <text x={b.x0 + 6} y={b.y0 + 16} style={{ font: `600 11px ${stack}`, fill: '#fff', paintOrder: 'stroke', stroke: '#000', strokeWidth: 3 }}>Reference: not exported</text>}
          {outline}{handle}
        </g>
      );
    }
    // (D627) A title and a key: drawn from the story line itself, so they follow it.
    if (it.kind === 'title') return <g key={it.id} {...common}><rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} fill="transparent" />{drawTitle(it, ax, st)}{outline}</g>;
    if (it.kind === 'key') return <g key={it.id} {...common}>{drawKey(it, ax, st, stack)}{outline}</g>;
    if (it.kind === 'note') {
      const n = noteLayout(it, stack);
      let y = b.y0 + 10;
      const parts: React.ReactNode[] = [];
      n.title.forEach((t, i) => parts.push(<text key={`t${i}`} x={b.x0 + 10} y={y + it.size * 1.35 * (i + 0.78)} style={{ font: n.tf, fill: colour(it.color || st.names.color) }}>{t}</text>));
      y += n.title.length * it.size * 1.35;
      if (n.picH) { parts.push(<image key="p" href={assetUrl(it.file)} x={b.x0 + 10} y={y + 4} width={it.w - 20} height={n.picH} preserveAspectRatio="xMidYMid slice" />); y += n.picH + 8; }
      n.text.forEach((t, i) => parts.push(<text key={`x${i}`} x={b.x0 + 10} y={y + it.size * 1.4 * (i + 0.78)} style={{ font: n.bf, fill: colour(it.color || st.names.color) }}>{t}</text>));
      return <g key={it.id} {...common}><rect x={b.x0} y={b.y0} width={it.w} height={b.y1 - b.y0} rx={it.radius} fill={colour(it.fill || st.cards.fill)} stroke={colour(it.border || st.cards.border)} />{parts}{outline}{handle}</g>;
    }
    const lines = it.text.split('\n'), x = laid.xOf(it.t);
    return (
      <g key={it.id} {...common}>
        <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} fill="transparent" />
        {lines.map((t, i) => <text key={i} x={x} y={it.y + it.size * (i * 1.2 + 0.95)} textAnchor={it.align} style={{ font: textFont(it), fill: colour(it.color || st.names.color) }}>{t}</text>)}
        {outline}{handle}
      </g>
    );
  };

  // (D629) Lines meeting: one stop drawn across them all (as a metro map's interchange).
  const meetOf = new Map(laid.meets.map((mt) => [`${mt.id}|${mt.host}`, mt]));
  const meetMark = (x: SLStop, c: string, z: number) => {
    const mt = meetOf.get(`${x.id}|${x.line}`);
    if (!mt) return null;
    const r = z / 2 + 2;
    // (Each line that comes to it drawn on, thin, so that it is seen to run through.)
    return <>
      <rect className="sl-meet" data-testid="sl-meet" x={mt.x0 - r} y={mt.y0 - r} width={mt.x1 - mt.x0 + 2 * r} height={mt.y1 - mt.y0 + 2 * r} rx={r} fill={fillOf(c)} stroke={c} strokeWidth={Math.max(1.5, st.stops.outline)} />
      {mt.lines.slice(1).map((ln, i) => {
        const y = mt.y0 + ((mt.y1 - mt.y0) * (i + 1)) / (mt.lines.length - 1), w = Math.max(1.5, (settings.lineLooks[ln]?.width ?? st.lines.width) * 0.6);
        return <line key={ln} x1={mt.x0 - r + 2} x2={mt.x1 + r - 2} y1={y} y2={y} stroke={lineColour(ln)} strokeWidth={w} strokeLinecap="round" pointerEvents="none" />;
      })}
    </>;
  };
  /**
   * (D649) Characters at one place at one time: a faint band around their lines where they run together, the place
   * named over it. Not an event: a click goes to its date; it cannot be dragged (it follows where they are on the map).
   */
  const placeEl = (x: SLStop, l: Label, key: string) => {
    const p = built.places.get(x.id), mt = meetOf.get(`${x.id}|${x.line}`), r = st.stops.size / 2 + 3, ink = colour(st.names.color);
    const y0 = mt ? mt.y0 : x.y, y1 = mt ? mt.y1 : x.y, first = named.get(x.id) === x.y, rr = labelRect(x);
    const tip = p ? `${p.who.join(', ')} at ${p.place}${p.date ? `, ${p.date}` : ''}\nWhere they are on the map: move them there to change it` : '';
    return (
      <g key={key} className="sl-stop sl-place" data-testid="sl-place" data-sl-place={x.id}
        onPointerDown={(e) => { e.stopPropagation(); if (tool === 'select' && e.button === 0 && !exp) { const q = local(e); drag.current = { kind: 'place', x: q.x, y: q.y, sx: x.x0, sy: x.y, moved: false }; } }}
        onClick={(e) => { e.stopPropagation(); if (performance.now() - dropped.current < 400) return; if (p) store.setTime(dayOf(p.t0)); }}
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (p) openMenu(e, [{ label: `Go to ${p.date || 'its date'}`, run: () => store.setTime(dayOf(p.t0)) }, { label: 'Show them on the map there', run: () => { store.setTime(dayOf(p.t0)); store.setPage('map'); } }], `${p.who.join(', ')} at ${p.place}`); }}>
        <title>{tip}</title>
        <rect x={x.x0 - r} y={y0 - r} width={x.x1 - x.x0 + 2 * r} height={y1 - y0 + 2 * r} rx={r} fill={ink} fillOpacity={0.08} stroke={ink} strokeOpacity={0.45} strokeWidth={1.2} />
        {/* (D651) A name below starts its stem at the band's edge, not across the lines that came in under it. */}
        {first && st.names.stemShow && <line x1={x.at ?? x.labelX} y1={x.side < 0 ? y0 - r : y1 + r} x2={Math.max(rr.x0 + 4, Math.min(rr.x1 - 4, x.at ?? x.labelX))} y2={x.side < 0 ? rr.y1 : rr.y0} stroke={colour(st.names.stemColor)} />}
        {first && label(x, l, false)}
      </g>
    );
  };
  // (D691) A timeline can be many times as high as the view: what is above and below it is not drawn.
  const inHeight = (x: SLStop) => { if (!rows || !win.stick) return true; const r = labelRect(x); return Math.max(r.y1, x.y + 20) >= win.y0 && Math.min(r.y0, x.y - 20) <= win.y1; };
  const stopElsFor = () => laid.stops.filter((x) => own(x.x0) && visible(Math.min(x.x0, x.labelX - x.w / 2), Math.max(x.x1, x.labelX + x.w / 2)) && inHeight(x)).map((x) => {
    const own = settings.looks[x.id] ?? {};
    const c = x.kind === 'gathered' ? lineColour(x.line) : stopColour(x.id, x.line);
    const sel = x.kind === 'gathered' ? x.gathered!.some((g) => chosen.has(g)) : chosen.has(x.id);
    const key = `s${x.id}${x.line}`;
    // (D519, storyline-36) A gathered stop named by its first event and how many more ('Battle of the Indus + 3'):
    // the count is in its pill already.
    const gatheredName = (g: SLStop) => { const more = ` + ${g.within - 1}`, w0 = Math.max(60, Math.min(st.names.maxWidth, 150) - textWidth(more, f.name)); return `${fitText(names.get(g.gathered![0]) ?? '', f.name, w0)}${more}`; };
    if (x.kind === 'gathered') {
      const r = labelRect(x), h = st.stops.size + 6, list = x.gathered!.slice(0, 14).map((g) => names.get(g) ?? '').join('\n');
      const gu = upright(r), gan = down ? (x.side < 0 ? 'end' : 'start') : 'middle', gax = down ? (x.side < 0 ? gu.r.x1 : gu.r.x0) : x.labelX;
      return (
        <g key={key} className="sl-stop" data-sl-event={x.gathered![0]} data-testid="sl-gathered" onPointerDown={(e) => { if (tool === 'link') downOn(e, { event: x.gathered![0] }); else e.stopPropagation(); }}
          onClick={(e) => { e.stopPropagation(); if (e.ctrlKey || e.metaKey) store.set({ multi: { kind: 'event', ids: x.gathered! }, selection: { kind: 'event', id: x.gathered![0] } }); else zoomInto(x.t0, x.t1); }}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); openMenu(e, [{ label: `Closer in on these ${x.within} events`, run: () => zoomInto(x.t0, x.t1) }, { label: `Choose these ${x.within} events`, run: () => store.set({ multi: { kind: 'event', ids: x.gathered! }, selection: { kind: 'event', id: x.gathered![0] } }) },
            // (D523, storyline-44, -45) Each gathered event a click away; going in has one name, as on the Tracks.
            'divider', { heading: 'Choose one' }, ...x.gathered!.slice(0, 20).map((g) => ({ label: names.get(g) ?? 'Event', run: () => store.set({ selection: { kind: 'event', id: g }, multi: null }) })),
            ...(x.within > 20 ? [{ label: `… and ${x.within - 20} more: go closer in`, run: () => zoomInto(x.t0, x.t1) }] : [])], `${x.within} events`); }}>
          <title>{`${x.within} events gathered: click to go closer in on them\n${list}${x.within > 14 ? '\n…' : ''}`}</title>
          <rect className="sl-mark" x={x.x0 - h / 2 + GAP} y={x.y - h / 2} width={Math.max(h - 2 * GAP, x.x1 - x.x0 + h - 2 * GAP)} height={h} rx={h / 2} fill={colour(st.collapse.fill)} stroke={sel ? selC : c} strokeWidth={Math.max(1.5, st.stops.outline * 0.7)} />
          {x.x1 - x.x0 + h > 28 && <text transform={up((x.x0 + x.x1) / 2, x.y)} x={(x.x0 + x.x1) / 2} y={x.y + 4} textAnchor="middle" style={{ font: `700 ${Math.min(11, h - 4)}px ${stack}`, fill: colour(st.collapse.text) }}>{x.within}</text>}
          {st.names.stemShow && <line x1={x.at ?? x.labelX} y1={x.y + x.side * (h / 2)} x2={Math.max(r.x0 + 4, Math.min(r.x1 - 4, x.at ?? x.labelX))} y2={x.side < 0 ? r.y1 : r.y0} stroke={colour(st.names.stemColor)} />}
          <g transform={gu.tf}>
            <text x={gax} y={r.y0 + f.nameLine * 0.78} textAnchor={gan} style={{ font: f.name, fill: sel ? selC : colour(st.names.color) }}>{gatheredName(x)}</text>
            {st.names.dates && <text x={gax} y={r.y0 + f.nameLine + f.dateLine * 0.76} textAnchor={gan} style={{ font: f.date, fill: colour(st.names.dateColor) }}>{yearText(x.t0) === yearText(x.t1) ? yearText(x.t0) : `${yearText(x.t0)} – ${yearText(x.t1)}`}</text>}
          </g>
        </g>
      );
    }
    const l = labels.get(x.id)!;
    if (isPlaceStop(x.id)) return placeEl(x, l, key);
    const common = {
      'data-sl-event': x.id, onPointerDown: (e: React.PointerEvent) => { if (tool === 'link') downOn(e, { event: x.id }); else { e.stopPropagation(); stopDown(e, x); } },
      onClick: (e: React.MouseEvent) => { if (performance.now() - dropped.current < 400) { e.stopPropagation(); return; } if (x.kind === 'folded' && x.auto && !(e.ctrlKey || e.metaKey) && chosen.has(x.id)) { e.stopPropagation(); zoomInto(x.t0, x.t1); return; } pick(e, x.id); },
      onContextMenu: (e: React.MouseEvent) => stopMenu(e, x.id),
      // (D502, input-25) An event's stop double-clicked: its name ready for typing in Properties.
      onDoubleClick: (e: React.MouseEvent) => { e.stopPropagation(); if (x.kind === 'folded') { if (x.auto) zoomInto(x.t0, x.t1); else toggleFold(x.id); return; } store.set({ selection: { kind: 'event', id: x.id } }); store.openPanel('properties'); store.set({ focusName: store.focusName + 1 }); },
    };
    const name = world.get('event', x.id)?.name;
    if (x.kind === 'folded' && !x.auto) {
      const ph = Math.max(22, st.names.size + 12);
      return (
        <g key={key} className="sl-stop" opacity={dim(x.id)} {...common} data-testid={`sl-stop-${name}`}>
          {meetMark(x, c, ph)}
          <rect className="sl-mark" x={x.x0 + GAP} y={x.y - ph / 2} width={Math.max(4, x.x1 - x.x0 - 2 * GAP)} height={ph} rx={ph / 2} fill={colour(st.collapse.fill)} stroke={c} strokeWidth={2} />
          {sel && <rect className="sl-halo" style={{ stroke: selC }} x={x.x0 - 4} y={x.y - ph / 2 - 4} width={x.x1 - x.x0 + 8} height={ph + 8} rx={ph / 2 + 4} />}
          {!exp && <text className="sl-twisty" transform={up(x.x0 + 12, x.y)} x={down ? x.x0 + 12 : x.x0 + 10} y={x.y + 4.5} textAnchor={down ? 'middle' : undefined} style={{ fill: colour(st.collapse.text) }} onClick={(e) => { e.stopPropagation(); toggleFold(x.id); }}><title>Open it on the line</title>{down ? '▾' : '▸'}</text>}
          <text {...along(x.x0 + 24, x.y + st.names.size * 0.35, x.y)} style={{ font: f.name, fill: sel ? selC : colour(st.collapse.text) }}>{l.pill}</text>
          <text {...(down ? { transform: up(x.x0 + 4, x.y + ph / 2 + 6), x: x.x0 + 4, y: x.y + ph / 2 + 6 + f.dateLine * 0.8 } : { x: (x.x0 + x.x1) / 2, y: x.y + ph / 2 + f.dateLine * 0.85, textAnchor: 'middle' as const })} style={{ font: f.date, fill: colour(st.names.dateColor) }}>{`${st.names.dates ? `${l.date} · ` : ''}${x.within} ${x.within === 1 ? 'event' : 'events'}`}</text>
        </g>
      );
    }
    const typeId = world.get('event', x.id)?.type_id ?? '', iconD = iconPath(settings.typeLooks[typeId]?.icon);
    const stopSize = own.size ?? (iconD ? Math.max(st.stops.size, ICON_STOP) : st.stops.size);
    // (D691) On a timeline each row names what is in it.
    const r = labelRect(x), mr = stopSize / 2, first = rows || named.get(x.id) === x.y, stem = first && st.names.stemShow && !rows;
    // (D642) A bar: as thick as a name, filled with its colour; its name (and dates, where they fit) inside, along it.
    if (x.bar) {
      const bh = built.m.bar ?? 22, len = x.x1 - x.x0, ink = lightness(c) > 0.6 ? '#10161d' : '#ffffff';
      const pad = 8 + (iconD ? bh * 0.8 : 0), room = Math.min(len, x.room ?? len) - pad - 8, nm = names.get(x.id) ?? '', dt = st.names.dates ? l.date : '';
      const both = dt && textWidth(nm, f.name) + 10 + textWidth(dt, f.date) <= room;
      // (D691) On a timeline a long bar's name goes with the view, as far as the bar reaches.
      const nw = textWidth(nm, f.name) + (both ? 10 + textWidth(dt, f.date) : 0);
      const tx = rows && win.stick ? Math.max(x.x0 + pad, Math.min(win.x0 + lead + 8, x.x1 - 8 - nw)) : x.x0 + pad, base = x.y + st.names.size * 0.36;
      return (
        <g key={key} className="sl-stop sl-bar" opacity={dim(x.id) * (moving?.ids.includes(x.id) ? 0.35 : 1)} {...common} data-testid={`sl-stop-${name}`}>
          <title>{`${nm}${l.date ? `, ${l.date}` : ''}`}</title>
          {meetMark(x, c, bh)}
          <rect className="sl-mark" x={x.x0} y={x.y - bh / 2} width={len} height={bh} rx={Math.min(5, bh / 2)} fill={c} fillOpacity={0.92} stroke={c} strokeWidth={1} />
          {iconD && <path d={iconD} transform={`${up(x.x0 + bh / 2 + 2, x.y) ?? ''} ${iconTransform(x.x0 + bh / 2 + 2, x.y, bh * 0.62)}`.trim()} fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />}
          {x.bar === 'in' && room > 12 && <text {...along(tx, base, x.y)} style={{ font: f.name, fill: ink }} pointerEvents="none">
            {fitText(nm, f.name, both ? room - 10 - textWidth(dt, f.date) : room)}{both && <tspan dx={10} style={{ font: f.date, fill: ink, fillOpacity: 0.8 }}>{dt}</tspan>}
          </text>}
          {sel && <rect className="sl-halo" style={{ stroke: selC }} x={x.x0 - 4} y={x.y - bh / 2 - 4} width={len + 8} height={bh + 8} rx={Math.min(5, bh / 2) + 4} />}
          {x.bar === 'out' && stem && <line x1={x.at ?? x.labelX} y1={x.y + x.side * (bh / 2)} x2={x.at ?? x.labelX} y2={x.side < 0 ? r.y1 : r.y0} stroke={colour(st.names.stemColor)} />}
          {x.bar === 'out' && first && label(x, l, sel, own.nameColor)}
        </g>
      );
    }
    return (
      <g key={key} className="sl-stop" opacity={dim(x.id) * (moving?.ids.includes(x.id) ? 0.35 : 1)} {...common} data-testid={`sl-stop-${name}`}>
        {x.kind === 'folded' && <title>{`${x.within} events inside: zoom in to open it (double-click)`}</title>}
        {/* (D642) A name slid along further than its own width (columns): its tick leads to the name's near corner. */}
        {stem && <line x1={x.at ?? x.labelX} y1={x.y + x.side * mr} x2={Math.max(r.x0 + 4, Math.min(r.x1 - 4, x.at ?? x.labelX))} y2={x.side < 0 ? r.y1 : r.y0} stroke={colour(st.names.stemColor)} />}
        {meetMark(x, c, stopSize)}
        {x.kind === 'folded' && <rect x={x.x0 + 3} y={x.y - mr - 3} width={x.x1 - x.x0} height={mr * 2} rx={Math.min(mr, 4)} fill={fillOf(c)} stroke={c} strokeWidth={1.5} opacity={0.6} />}
        {mark(x, c, own.shape, stopSize)}
        {/* (D627) The type's icon, in the stop's colour (white on a filled stop, if that is paler). */}
        {iconD && <path d={iconD} transform={`${up(x.x0, x.y) ?? ''} ${iconTransform(x.x0, x.y, stopSize * 0.62)}`.trim()} fill="none" stroke={st.stops.fill === 'solid' ? (lightness(c) > 0.6 ? '#10161d' : '#ffffff') : c} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />}
        {sel && (x.lasting ? <rect className="sl-halo" style={{ stroke: selC }} x={x.x0 - mr - 4} y={x.y - mr - 4} width={x.x1 - x.x0 + mr * 2 + 8} height={mr * 2 + 8} rx={mr + 4} /> : <circle className="sl-halo" style={{ stroke: selC }} cx={x.x0} cy={x.y} r={mr + 5} />)}
        {first && label(x, l, sel, own.nameColor)}
      </g>
    );
  });

  // Quiet gaps: not within a gathered stop, and not so close that their words meet.
  const gaps: typeof laid.gaps = [];
  for (const g of laid.gaps) {
    if (laid.stops.some((x) => x.kind === 'gathered' && g.x > x.x0 - 4 && g.x < x.x1 + 4)) continue;
    if (gaps.length && g.x - gaps[gaps.length - 1].x < 130) continue;
    gaps.push(g);
  }
  /** (D623) Sections: a band behind all the lines (every other one paler), a line at each edge where the story goes on. (D642: wrapped, within its row.) */
  const sectionBands = (y0: number, y1: number) => laid.sections.filter((sc) => visible(sc.x0, sc.x1)).map((sc) => {
    const sp = spans.get(sc.id), i = laid.sections.indexOf(sc);
    // (D691) A period keeps its colour, seen (the look's bands are of one colour, every other paler).
    const deep = sp?.period ? Math.max(0.1, st.sections.opacity) : st.sections.opacity * (i % 2 ? 0.45 : 1);
    return (
      <g key={`sec${sc.id}`} className="sl-section-band" pointerEvents="none">
        {st.sections.bands && <rect x={sc.x0} y={y0} width={sc.x1 - sc.x0} height={y1 - y0} fill={colour(sp?.color ?? st.sections.fill)} fillOpacity={deep} />}
        {st.sections.edges && !sc.cut0 && <line x1={sc.x0} x2={sc.x0} y1={y0} y2={y1} stroke={colour(st.sections.edgeColor)} />}
        {st.sections.edges && !sc.cut1 && <line x1={sc.x1} x2={sc.x1} y1={y0} y2={y1} stroke={colour(st.sections.edgeColor)} />}
      </g>
    );
  });
  const gapEls = () => gaps.filter((g) => visible(g.x, g.x)).map((g) => {
    // (D636) Down the page its words stand upright, left, over its line.
    const gy = (!win.stick ? (breaks ? win.y0 : 0) + 14 : Math.max(14, win.y0 + 14 + (down ? 50 : 0))) + laid.top, gx = down ? g.x - 5 : g.x;
    return (
      <g key={`gap${g.x}`} className="sl-gap">
        <line x1={g.x} y1={!win.stick ? (breaks ? win.y0 : 0) : Math.min(0, win.y0)} x2={g.x} y2={!win.stick ? (breaks ? win.y1 : laid.height) : Math.max(laid.height, win.y1)} stroke={colour(st.names.dateColor)} strokeOpacity={0.4} strokeDasharray="3 5" />
        <text transform={up(gx, gy)} x={gx} y={gy} textAnchor={down ? 'start' : 'middle'} style={{ fill: colour(st.names.dateColor), font: `italic 400 11px ${stack}` }}>{`${Math.round(g.years).toLocaleString('en')} quiet years`}</text>
      </g>
    );
  });
  /**
   * (D623) Each section's heading over the lines: on screen it stays in view at the top, and at the left while its band
   * is in view; cut short (its dates first) where the band is narrow. (D636) Down the page it runs down its strip at the
   * left, kept in view at the top and left.
   */
  const headings = () => laid.sections.filter((sc) => visible(sc.from ?? sc.x0, sc.x1)).map((sc) => {
    const sp = spans.get(sc.id), at = sc.from ?? sc.x0;
    if (!sp) return null;
    const avail = Math.max(sc.x1 - at, sc.room ?? 0) - 20, ls = st.sections.upper ? 0.08 : 0;
    const nameW = (t: string) => textWidth(t, secFont) * (1 + ls);
    let head = sp.head, date = sp.date;
    if (nameW(head) + (date ? 12 + textWidth(date, f.date) : 0) > avail) date = '';
    if (nameW(head) > avail) head = avail > 30 ? fitText(head, secFont, avail / (1 + ls)) : '';
    const w = nameW(head) + (date ? 12 + textWidth(date, f.date) : 0);
    const sh = built.m.sectionHead ?? 26, rowY = 4 + sc.row * sh, shift = !win.stick ? 0 : Math.max(0, win.y0 + (down ? 50 : 0)), hy = rowY + shift + st.sections.titleSize * 0.95 + 4;
    const hx = Math.max(at + 10, Math.min(!win.stick ? Math.max(at + 10, breaks ? win.x0 + 10 : at + 10) : Math.max(at + 10, win.x0 + (rows ? lead + 10 : down ? 10 : 54)), sc.x1 - 10 - w));
    const halo = rows ? {} : { paintOrder: 'stroke' as const, stroke: bg, strokeWidth: 4, strokeLinejoin: 'round' as const };
    // (D691) A period: a line in its colour under its name, as at the top of the timeline; a click chooses it.
    return (<g key={`sh${sc.id}`}>
      {sp.period && <rect x={sc.x0} y={rowY + shift + sh - 8} width={sc.x1 - sc.x0} height={3} fill={colour(sp.color!)} pointerEvents="none" />}
      <text className="sl-section-head" {...along(hx, hy, rowY + shift - 4 + sh / 2)} data-testid={`sl-section-${sp.name}`} style={{ font: secFont, fill: colour(st.sections.titleColor), letterSpacing: ls ? `${ls}em` : undefined, ...halo }}
        onPointerDown={(e) => e.stopPropagation()} onClick={sp.period ? () => choosePeriod(sp.period!) : undefined} onDoubleClick={(e) => { e.stopPropagation(); if (sp.period) store.openPanel('properties'); else void renameSection(sc.id); }} onContextMenu={(e) => sectionMenu(e, sc.id)}>
        <title>{`${sp.name}${sp.date ? `, ${sp.date}` : ''}: ${sp.period ? 'a period of the timeline; double-click for its page' : 'double-click to rename'}, right-click for more`}</title>
        {head}{date && <tspan dx={12} style={{ font: f.date, fill: colour(st.names.dateColor), letterSpacing: 'normal' }}>{date}</tspan>}
      </text>
    </g>);
  });
  /** (D691) What a timeline has besides its events: its rows, the years over them, their names. */
  const rowsLook = (): RowsLook => {
    const cal = calendarNow(), ink = colour(st.names.color), yearFont = `600 11px ${f.stack}`, [a, b] = win.stick ? [win.x0 + lead, win.x1] : [0, laid.width];
    // (Scrolled past where a row takes another name: that name.)
    const heads = new Map(built.heads);
    if (win.stick) for (const l of laid.lines) { const now = (info.get(l.id)?.renames ?? []).filter((r) => laid.xOf(r.t) <= a).pop(); if (now && heads.has(l.id)) heads.set(l.id, wrapText(now.name, built.headFont, HEAD_WIDE, 3)); }
    return {
      laid, heads, column: built.column, tools: TOOLS / z, bg, ink, dateInk: colour(st.names.dateColor), font: built.headFont, yearFont, colourOf: lineColour,
      years: rowYears(laid, a, b, { marks: (t0, t1, k) => ticks(t0, t1, chooseUnit(1 / k), cal), yearOf: yearText, room: (w) => textWidth(w, yearFont) + 14, quiet: st.canvas.gaps ? (n) => [`${n.toLocaleString('en')} quiet years`, `${n.toLocaleString('en')} years`, '\u2026'] : null }),
    };
  };
  /** (D636) The story line drawn: the part `w` of the layout (the view, or one row of it). */
  const sceneFor = (w: typeof win) => {
    win = w;
    const cut = w.layer !== 'whole', whole = w.layer !== 'cut', look = rows ? rowsLook() : null;
    // (D691) On a timeline what is placed over its years or its rows' names stays over them; the rest goes beneath them.
    const placedHere = items.filter((i) => !(i.kind === 'picture' && i.reference)), onTop = look ? placedHere.filter((i) => { const b = i.kind === 'link' ? null : boxOf(i); return !!b && (b.y0 < laid.top || b.x0 < 0); }) : [];
    return (
    <>
      {whole && showRefs && items.filter((i) => i.kind === 'picture' && i.reference).map(drawItem)}
      {look && <RowsGround look={look} win={win} />}
      {cut && sectionBands(!win.stick ? (breaks ? win.y0 : 0) : rows ? 0 : Math.min(0, win.y0), !win.stick ? (breaks ? win.y1 : laid.height) : rows ? laid.height : Math.max(laid.height, win.y1))}
      {look && <YearLines look={look} win={win} />}
      {cut && !look && st.canvas.gaps && gapEls()}
      {/* (D523, storyline-34) The date line behind names, notes and words; its mark at the top stays in front. */}
      {cut && st.canvas.playhead && !exp && <line className="sl-playhead" x1={px} y1={look ? yearsTop(win) : win.y0} x2={px} y2={look ? Math.min(win.y1, laid.height) : win.y1} />}
      {cut && laid.grounds.filter((g) => visible(g.x0, g.x1)).map((g) => {
        const sel = chosen.has(g.id), name = names.get(g.id) ?? '', l = labels.get(g.id);
        // (D636) Down the page its title runs down its strip at the left, the fold mark upright at the top.
        const tBase = g.y0 + st.grounds.titleSize + 4, tMid = g.y0 + (st.grounds.titleSize + 12) / 2;
        return (
          <g key={`g${g.id}${g.y0}`} opacity={dim(g.id)} data-testid={`sl-ground-${world.get('event', g.id)?.name}`} data-sl-event={g.id}>
            {st.grounds.show && <rect x={g.x0} y={g.y0} width={g.x1 - g.x0} height={g.y1 - g.y0} rx={st.grounds.radius} fill={colour(st.grounds.fill)} fillOpacity={st.grounds.opacity}
              stroke={sel ? selC : colour(st.grounds.border)} strokeWidth={sel ? Math.max(1.5, st.grounds.borderWidth) : st.grounds.borderWidth} />}
            {!exp && <text className="sl-twisty" transform={up(g.x0 + 12, tMid)} x={down ? g.x0 + 12 : g.x0 + 10} y={down ? tMid + 4.5 : tBase} textAnchor={down ? 'middle' : undefined} style={{ fill: colour(st.grounds.titleColor) }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); toggleFold(g.id); }}><title>Fold to one stop</title>▾</text>}
            <text className="sl-ground-title" {...along(g.x0 + 26, tBase, tMid)} onPointerDown={(e) => { if (tool === 'link') downOn(e, { event: g.id }); else e.stopPropagation(); }} onClick={(e) => pick(e, g.id)} onDoubleClick={(e) => { e.stopPropagation(); toggleFold(g.id); }} onContextMenu={(e) => stopMenu(e, g.id)}
              style={{ font: f.title, fill: sel ? selC : colour(settings.looks[g.id]?.nameColor ?? st.grounds.titleColor) }}>
              {name}{st.names.dates && l && <tspan dx={10} style={{ font: f.date, fill: colour(st.names.dateColor) }}>{l.date}</tspan>}
            </text>
          </g>
        );
      })}
      {cut && laid.paths.map((p, i) => {
        const ll = settings.lineLooks[p.line] ?? {}, c = lineColour(p.line), w = p.strand ? (ll.width ?? st.lines.strandWidth) : (ll.width ?? st.lines.width);
        const dash = dashOf(ll.dash ?? (built.dashed.has(p.line) ? 'dashed' : st.lines.dash), w), d = linePath(p.pts, st.lines);
        return (
          <g key={i} onPointerDown={(e) => { if (tool === 'select' && e.button === 0) { e.stopPropagation(); chooseItem(`line:${p.line}`); } }}>
            <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(12, w + 6)} className="sl-hit" />
            <path className="sl-path" d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap={(ll.dash ?? st.lines.dash) === 'dotted' ? 'round' : st.lines.cap} strokeDasharray={dash} opacity={st.lines.opacity}
              style={st.lines.glow ? { filter: `drop-shadow(0 0 ${st.lines.glow}px ${c})` } : undefined} />
            {chosenItem === `line:${p.line}` && <path d={d} fill="none" stroke="#4f9bd9" strokeWidth={1.5} strokeDasharray="4 3" pointerEvents="none" />}
          </g>
        );
      })}
      {/* (D648) Where a country holds no land for a while, its line dashed and faint. */}
      {cut && laid.lines.filter((l) => l.gaps?.length).map((l) => {
        const w = settings.lineLooks[l.id]?.width ?? st.lines.width, c = lineColour(l.id);
        return <g key={`gap${l.id}`} pointerEvents="none" data-testid="sl-line-gap">{l.gaps!.map(([a, b]) => (
          <g key={a}><line x1={a} x2={b} y1={l.at ?? l.y} y2={l.at ?? l.y} stroke={bg} strokeWidth={w + 2} /><line x1={a} x2={b} y1={l.at ?? l.y} y2={l.at ?? l.y} stroke={c} strokeWidth={Math.max(1.5, w / 2)} strokeDasharray={`${Math.max(4, w * 1.5)} ${Math.max(4, w * 1.5)}`} opacity={0.7} /></g>))}</g>;
      })}
      {cut && st.lines.ends !== 'none' && laid.lines.map((l) => {
        const c = lineColour(l.id), w = settings.lineLooks[l.id]?.width ?? st.lines.width;
        // (D629) Where a line starts or ends in a meeting, its end is there.
        const pts = laid.paths.find((p) => !p.strand && p.line === l.id)?.pts, [ax, ay] = pts?.[0] ?? [l.x0, l.y], [bx, by] = pts?.[pts.length - 1] ?? [l.x1, l.y];
        // (D648) No end where a line bends off another or into one: it goes on there.
        return st.lines.ends === 'arrow'
          ? (l.into ? null : <path key={`e${l.id}`} d={`M${bx - w * 1.5},${by - w * 2.2} L${bx + w * 2.5},${by} L${bx - w * 1.5},${by + w * 2.2} Z`} fill={c} />)
          : <g key={`e${l.id}`}>{!l.from && <circle cx={ax} cy={ay} r={w * 1.4} fill={c} />}{!l.into && <circle cx={bx} cy={by} r={w * 1.4} fill={c} />}</g>;
      })}
      {/* (D505, storyline-5) On screen a line's name stays in view at the left; in the saved picture, at the line's start. */}
      {cut && laid.bridges.filter((b) => visible(b.x, b.x)).map((b) => <rect key={`b${b.id}`} className="sl-bridge" x={b.x - 9} y={b.y0 - 9} width={18} height={b.y1 - b.y0 + 18} rx={9} fill={colour(st.names.color)} fillOpacity={0.06} stroke={colour(st.names.color)} strokeOpacity={0.35} />)}
      {whole && stopElsFor()}
      {cut && !look && headings()}
      {/* (D577, storyline-40) A line's name before its start; scrolled past it, pinned just above its line right of the
          tool strip (with a halo, so the line does not strike it through), and only while that line is in view.
          (D636) Down the page: over its start, upright; scrolled past, pinned at the top beside its line. Wrapped:
          before each row (drawn with the row), the marks of renames here. */}
      {cut && !look && st.layout.lineNames && laid.lines.map((l) => {
        const li = info.get(l.id);
        let name = li?.name;
        if (!name) return null;
        const font = `700 12px ${stack}`, left = win.x0 + (down ? 4 : 48), nameW = down ? 14 : name.length * 7.2;
        const halo = { paintOrder: 'stroke' as const, stroke: colour(st.canvas.background, '#10161d'), strokeWidth: 4, strokeLinejoin: 'round' as const };
        // (D629) Renamed along its line: the new name where it changes (a mark across the line, the name over it).
        const renames = (li?.renames ?? []).map((r) => ({ ...r, x: laid.xOf(r.t) })).filter((r) => r.x > l.x0 && r.x < l.x1);
        const marks = renames.filter((r) => exp || visible(r.x, r.x + 120)).map((r) => {
          const tx = down ? r.x + 15 : r.x + 4, ty = down ? l.y + 9 : l.y - 8;
          return (
            <g key={`rn${l.id}${r.t}`} className="sl-rename" pointerEvents="none" data-testid="sl-rename">
              <line x1={r.x} x2={r.x} y1={l.y - 7} y2={l.y + 7} stroke={lineColour(l.id)} strokeWidth={2} />
              <text transform={up(tx, ty)} x={tx} y={ty} style={{ font: `italic 600 11px ${stack}`, fill: lineColour(l.id), ...halo }}>{r.name}</text>
            </g>);
        });
        if (breaks) return <g key={`n${l.id}`}>{marks}</g>;
        // (D648) A line that bends off another is named before the bend, on its own level.
        // (D649) Or where its path starts, before a bend into a meeting.
        const p0 = laid.paths.find((q) => !q.strand && q.line === l.id)?.pts[0]?.[0] ?? l.x0;
        const lx0 = Math.min(l.from ? Math.min(l.x0, l.from.x) : l.x0, p0);
        const sx = down ? lx0 - 10 : lx0 - 8, sy = down ? l.y : l.y + 4;
        if (!win.stick || sx - nameW >= left) return <g key={`n${l.id}`}><text transform={up(sx, l.y)} x={sx} y={sy} textAnchor={down ? 'middle' : 'end'} style={{ font, fill: lineColour(l.id), ...(down ? halo : {}) }}>{name}</text>{marks}</g>;
        if (l.x1 < left + 40 || l.x0 > win.x1) return null;
        // (Pinned at the left: the name it has there.)
        for (const r of renames) if (r.x <= left + 6) name = r.name;
        const px0 = down ? win.x0 + 18 : left + 6, py0 = down ? l.y + 8 : l.y - 8;
        return <g key={`n${l.id}`}>{marks}<text key={`n${l.id}`} transform={up(px0, py0)} x={px0} y={py0} textAnchor="start" className="sl-line-pinned" style={{ font, fill: lineColour(l.id), ...halo }} data-testid={`sl-line-name-${name}`}>{name}</text></g>;
      })}
      {/* (D691) A timeline's rows named anew along their lines (a country renamed). */}
      {look && laid.lines.map((l) => (info.get(l.id)?.renames ?? []).map((r) => ({ ...r, x: laid.xOf(r.t) })).filter((r) => r.x > l.x0 && r.x < l.x1 && visible(r.x, r.x + 120)).map((r) => (
        <g key={`rn${l.id}${r.t}`} className="sl-rename" pointerEvents="none" data-testid="sl-rename">
          <line x1={r.x} x2={r.x} y1={l.at! - 4} y2={l.at! + 12} stroke={lineColour(l.id)} strokeWidth={2} />
          <text x={r.x + 5} y={l.at! + 14} style={{ font: `italic 600 11px ${stack}`, fill: look.ink }}>{r.name}</text>
        </g>)))}
      {whole && placedHere.filter((i) => !onTop.includes(i)).map(drawItem)}
      {look && <>
        <YearsOver look={look} win={win} bands={sectionBands(yearsTop(win), yearsTop(win) + laid.top)} />
        {headings()}
        {st.canvas.playhead && !exp && px >= win.x0 + lead - 6 && <><line className="sl-playhead" x1={px} y1={yearsTop(win) + laid.years!.y} x2={px} y2={yearsTop(win) + laid.top} /><path className="sl-playhead-top" d={`M${px - 6},${yearsTop(win) + laid.years!.y} h12 l-6,8 Z`} /></>}
        <RowNames look={look} win={win} chosen={chosenItem?.startsWith('line:') ? chosenItem.slice(5) : null} chosenInk={selC} onPress={exp ? undefined : (line, e) => { if (tool === 'select' && e.button === 0) { e.stopPropagation(); chooseItem(`line:${line}`); } }} />
        {onTop.map(drawItem)}
      </>}
      {cut && !exp && (() => {
        // (D568) A thing pinned, chosen: a faint line to the stop of its event.
        const it = items.find((i) => i.id === chosenItem);
        if (!it || it.kind === 'link' || !it.pin) return null;
        const a = anchorOf(it.pin.event), b = boxOf(it);
        if (!a || !b) return null;
        const qx = Math.max(b.x0, Math.min(b.x1, a.x)), qy = Math.max(b.y0, Math.min(b.y1, a.y));
        return <g className="sl-pin" pointerEvents="none" data-testid="sl-pin"><line x1={a.x} y1={a.y} x2={qx} y2={qy} stroke={selC} strokeWidth={1.5} strokeDasharray="2 4" /><circle cx={a.x} cy={a.y} r={st.stops.size / 2 + 6} fill="none" stroke={selC} strokeWidth={1.5} strokeDasharray="3 3" /></g>;
      })()}
      {cut && linking && !exp && (() => { const a = spot(linking.from, items); return a ? <path d={linkPath(edge(a, { x: linking.x + ox, y: linking.y + oy }), [linking.x + ox, linking.y + oy], 0)} stroke="#ffd166" strokeWidth={2} strokeDasharray="6 4" fill="none" pointerEvents="none" /> : null; })()}
      {/* (D626) A stop being dragged: where it would go, the box or line it would join marked. */}
      {cut && moving && !exp && (() => {
        const g = moving.box ? laid.grounds.find((x) => x.id === moving.box) : null, ln = moving.line ? laid.lines.find((l) => l.id === moving.line) : null;
        const c = moving.refused ? '#e07a5f' : selC, r = st.stops.size / 2 + 3;
        return (
          <g className="sl-drop" pointerEvents="none" data-testid="sl-drop">
            {g && <rect x={g.x0 - 3} y={g.y0 - 3} width={g.x1 - g.x0 + 6} height={g.y1 - g.y0 + 6} rx={st.grounds.radius + 3} fill="none" stroke={c} strokeWidth={2} strokeDasharray="6 4" />}
            {ln && rows && <rect x={win.x0} y={ln.top + 1} width={win.x1 - win.x0} height={ln.bottom - ln.top - 2} fill={c} fillOpacity={0.12} stroke={c} strokeOpacity={0.7} />}
            {ln && !rows && <line x1={ln.x0} x2={ln.x1} y1={ln.y} y2={ln.y} stroke={c} strokeWidth={st.lines.width + 8} strokeOpacity={0.25} strokeLinecap="round" />}
            <line x1={moving.x} x2={moving.x} y1={rows ? yearsTop(win) + laid.top : win.y0} y2={rows ? Math.min(win.y1, laid.height) : win.y1} stroke={c} strokeWidth={1} strokeDasharray="3 4" strokeOpacity={0.8} />
            <circle cx={moving.x} cy={moving.y} r={r} fill={c} fillOpacity={0.35} stroke={c} strokeWidth={2} />
          </g>
        );
      })()}
      {/* (D577, storyline-68) Guide lines while a thing placed is dragged; (D636) drawn on the layout, so they turn with it. */}
      {cut && (guides.xs.length > 0 || guides.ys.length > 0) && <g className="sl-guides" data-testid="sl-guides">
        {guides.xs.map((x) => <line key={`gx${x}`} x1={x} x2={x} y1={win.y0} y2={win.y1} />)}
        {guides.ys.map((y) => <line key={`gy${y}`} x1={win.x0} x2={win.x1} y1={y} y2={y} />)}
      </g>}
      {cut && box && <rect className="sl-box" x={Math.min(box.x0, box.x1) + ox} y={Math.min(box.y0, box.y1) + oy} width={Math.abs(box.x1 - box.x0)} height={Math.abs(box.y1 - box.y0)} />}
      {cut && !look && st.canvas.playhead && !exp && <path className="sl-playhead-top" d={`M${px - 6},${win.y0} L${px + 6},${win.y0} L${px},${win.y0 + 8} Z`} />}
    </>
  ); };
  /** (D636) Wrapped: each line's name before each row, as it is named there. */
  const rowNames = (k: number) => {
    if (!breaks || !st.layout.lineNames) return null;
    const a = breaks[k], b = breaks[k + 1], font = `700 12px ${stack}`;
    return laid.lines.map((l) => {
      const li = info.get(l.id);
      // (D642) Not before a row that only its lead reaches into.
      if (!li?.name || l.x1 - LEAD < a || l.x0 + LEAD > b) return null;
      const at = Math.max(l.x0, a);
      let name = li.name;
      for (const r of li.renames ?? []) if (laid.xOf(r.t) <= at + 6) name = r.name;
      const sx = down ? at - 10 : at - 8, sy = down ? l.y : l.y + 4;
      return <text key={`rn${l.id}`} transform={up(sx, l.y)} x={sx} y={sy} textAnchor={down ? 'middle' : 'end'} style={{ font, fill: lineColour(l.id) }} data-testid={`sl-row-name-${name}`}>{name}</text>;
    });
  };
  /** (D636) Everything drawn: the view's part of the story line, or, wrapped, each row (in view) under the last, cut at its ends. */
  const drawing = (pre: string) => {
    if (!breaks) return sceneFor({ x0: ox, x1: ox + vw, y0: oy, y1: oy + vh, stick: !exp || (rows && exportAsk.current?.part === 'view') });
    const out: React.ReactNode[] = [];
    for (let k = 0; k < turn.rows; k++) {
      const a = breaks[k], b = breaks[k + 1];
      // (D642) Each row as tall as what is in it: what is cut at its ends cut at its top and bottom too.
      const y0 = turn.top[k] - turn.shift[k], y1 = (k + 1 < turn.rows ? turn.top[k + 1] - ROW_GAP : turn.end) - turn.shift[k];
      if (!exp && (turn.top[k] > oy + vh + 100 || turn.top[k] + y1 - y0 < oy - 100)) continue;
      out.push(
        <g key={`row${k}`} data-row={k} data-a={a} data-b={b} data-dy={turn.shift[k]} data-y0={y0} data-y1={y1} transform={`translate(${-a},${turn.shift[k]})`}>
          <defs><clipPath id={`${pre}${k}`}><rect x={a} y={y0 - 4} width={b - a} height={y1 - y0 + 8} /></clipPath></defs>
          <g clipPath={`url(#${pre}${k})`}>{sceneFor({ x0: a, x1: b, y0, y1, stick: false, layer: 'cut' })}</g>
          <g>{sceneFor({ x0: a, x1: b, y0, y1, stick: false, layer: 'whole', last: k === turn.rows - 1 })}</g>
          <g>{rowNames(k)}</g>
        </g>);
    }
    return <>{out}</>;
  };

  const main = drawing('slr-');
  /**
   * (D577, storyline-67) A thin bar at an edge where the story line goes on out of view (dragged, it moves it): along
   * time or across the lines; (D636) down the page, each at the other edge.
   */
  const scrollBar = (alongTime: boolean, total: number, at0: number, set: (p: { x: number; y: number }, d: number) => { x: number; y: number }) => {
    // (D649) Seen smaller: placed on the screen as drawn smaller.
    const vert = alongTime === down, view = alongTime ? vw : vh, k = view / total, len = Math.max(24, view * k * z), at = at0 * k * z;
    const tip = alongTime ? 'The story line goes on along its time: drag (or Shift and the wheel) to see the rest' : 'The story line goes on beside: drag (or the wheel with Ctrl) to see the rest';
    return <div className={`sl-scroll ${vert ? 'v' : 'h'}`} style={vert ? { top: at, height: len } : { left: at, width: len }} title={tip} data-testid={`sl-scroll-${vert ? 'v' : 'h'}`}
      onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); const c0 = vert ? e.clientY : e.clientX; const el = e.currentTarget; const mv = (ev: PointerEvent) => setPan((p) => set(p, ((vert ? ev.clientY : ev.clientX) - c0) / k / z)); const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); }} />;
  };
  const tools: Array<[typeof tool, string, string]> = [['select', ICONS.select, 'Choose and move (V, or Esc)'], ['note', ICONS.note, 'A note (N): click where it goes'], ['text', ICONS.text, 'Words (T): click where they go'], ['link', ICONS.link, 'A line (L): drag from an event, a picture or a note to another (or anywhere)']];
  const hasRefs = items.some((i) => i.kind === 'picture' && i.reference);
  // (D520, storyline-9) A new picture goes in free room above the line (not on it, nor on the picture before).
  const centre = () => {
    // (D636) The view's middle on the layout (turned, in its row).
    const v = viewNow.current;
    const top = laid.stops.length ? Math.min(...laid.stops.map((x) => x.y)) : v.h / 2;
    // (D691) On a timeline: under its rows, or in the middle of the view when they go on past it.
    const y = rows ? (laid.height + 120 < v.oy + v.h ? laid.height + 16 : v.oy + Math.max(laid.top + 10, v.h / 2 - 100)) : Math.max(v.oy + 10, top - 120 - 200);
    let x = v.ox + v.w / 2 - 130;
    const boxes = placed.map((it) => (it.kind === 'link' ? null : boxOf(it))).filter((b): b is NonNullable<typeof b> => !!b);
    for (let i = 0; i < 12 && boxes.some((b) => b.x0 < x + 270 && b.x1 > x - 10 && b.y0 < y + 210 && b.y1 > y - 10); i++) x += 280;
    return { t: laid.tOf(x), y };
  };

  return (
    <div className={`tl-body story-line tool-${tool}`} ref={wrap} style={{ background: bg }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
      // (D519, storyline-14) Pictures dragged from the computer's folders land where they are dropped.
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
      onDrop={(e) => { const fl = [...e.dataTransfer.files].filter((x) => x.type.startsWith('image/')); if (!fl.length) return; e.preventDefault(); e.stopPropagation(); void addStoryPictures(fl, pointAt(local(e)), false); }}
      onPointerCancel={() => { drag.current = null; setBox(null); setLinking(null); setMoving(null); store.set({ storyDraft: null }); }}
      onDoubleClick={(e) => {
        // (D505, storyline-1) A press on a placed thing holds the pointer here, so its double-click arrives here: it
        // opens the thing to change it, never New event.
        const under = itemUnder(e);
        if (under) { e.stopPropagation(); openWords(under); return; }
        if (tool !== 'select') return; const p = local(e); store.setTime(dayOf(laid.tOf(p.x + ox)));
        // (D520, storyline-71) Beside a group's line: that group already ticked in New event.
        const near = rows ? rowUnder(p.y + oy) : settings.lines !== 'one' ? laid.lines.reduce<{ id: string; d: number } | null>((m, l) => { const d = Math.abs(l.y - (p.y + oy)); return d < 40 && (!m || d < m.d) ? { id: l.id, d } : m; }, null) : null;
        if (near && near.id !== cmd.UNGROUPED && settings.lines === 'groups' && world.get('event_group', near.id)) store.newEventGroup = near.id;
        // (D629) Beside one who takes part's line: they are already ticked in New event.
        if (near && (settings.lines === 'takesPart' || settings.lines === 'countries' || settings.lines === 'characters')) store.newEventTakesPart = built.parts.get(near.id) ?? null;
        store.set({ dialog: 'new-event' });
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        // (D505, storyline-2) Likewise a right-click on a placed thing: its own menu (front, back, Duplicate…).
        const under = itemUnder(e);
        if (under) { itemMenu(e, under); return; }
        const p = local(e), t = dayOf(laid.tOf(p.x + ox)), at = pointAt(p);
        openMenu(e, [
          { label: `New event on ${calendarNow().format(t, 'day')}…`, run: () => { store.setTime(t); store.set({ dialog: 'new-event' }); } },
          { label: 'Go to the date clicked', run: () => store.setTime(t) },
          // (D623) A section from here on, until the next one begins (its end can be set in the design panel).
          { label: 'Start a section here…', testId: 'sl-start-section', run: async () => { const n = await store.askText('A section from here', 'Its name (an age, a book…)', '', 'Add'); if (n?.trim()) addSection({ name: n.trim(), start: t.day }, 'Add a section'); } }, 'divider',
          { label: 'Add a note here', run: () => { const it = newItem('note', at, { z: step }); changeStory((x) => ({ ...x, items: [...x.items, it] }), 'Add a note'); store.set({ storyItem: it.id, storyTab: 'chosen' }); store.openPanel('story-design'); setEditing({ id: it.id, select: true }); } },
          // (D518, storyline-33) Words added here follow the theme's text colour, as those placed with the tool.
          { label: 'Add words here', run: () => { const it = newItem('text', at, { z: step }); changeStory((x) => ({ ...x, items: [...x.items, it] }), 'Add words'); store.set({ storyItem: it.id, storyTab: 'chosen' }); store.openPanel('story-design'); setEditing({ id: it.id, select: true }); } },
          { label: 'Add a picture here…', run: () => { setPictureRef(false); placeAt.current = at; files.current?.click(); } },
          { label: 'Add a reference picture here…', run: () => { setPictureRef(true); placeAt.current = at; files.current?.click(); } },
        ]);
      }}
      data-testid="story-line">
      <svg width={size.w} height={size.h} style={{ display: 'block' }}>
        {st.canvas.picture && <>
          {st.canvas.pictureFit === 'tile' && <defs><pattern id="sl-bg" patternUnits="userSpaceOnUse" width={256} height={256}><image href={assetUrl(st.canvas.picture)} width={256} height={256} preserveAspectRatio="xMidYMid slice" /></pattern></defs>}
          {st.canvas.pictureFit === 'tile' ? <rect width={size.w} height={size.h} fill="url(#sl-bg)" opacity={st.canvas.pictureOpacity} />
            : <image href={assetUrl(st.canvas.picture)} width={size.w} height={size.h} preserveAspectRatio={st.canvas.pictureFit === 'stretch' ? 'none' : 'xMidYMid slice'} opacity={st.canvas.pictureOpacity} />}
        </>}
        {/* (D636) Down the page: the layout turned (along time downwards, across to the right). */}
        <g transform={`${z !== 1 ? `scale(${z}) ` : ''}${down ? 'matrix(0 1 1 0 0 0) ' : ''}translate(${-ox},${-oy})`}>{main}</g>
      </svg>
      {/* (D577, storyline-67) Thin bars at the right and bottom edges where the story line goes on out of view
          (dragged, they move it). */}
      {/* (D636) Across the lines on the right (down the page: at the bottom), along time at the bottom (down: on the right). */}
      {!exp && bottom - top > vh + 1 && scrollBar(false, bottom - top, oy - top, (p, d) => ({ ...p, y: oy + PY + d }))}
      {!exp && maxX > 1 && scrollBar(true, long, ox + before, (p, d) => ({ ...p, x: ox + before + d }))}
      <div className="sl-tools" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        {tools.map(([id, d, tip]) => <button key={id} className={`small ${tool === id ? 'on' : ''}`} title={tip} aria-label={tip} aria-pressed={tool === id} onClick={() => store.set({ storyTool: id })} data-testid={`sl-tool-${id}`}><StoryIcon d={d} /></button>)}
        {/* (D523, storyline-62) The tools that stay in hand, then the two that open a file window at once. */}
        <hr />
        <button className="small" title="Add a picture (with a caption)" aria-label="Add a picture" onClick={() => { setPictureRef(false); placeAt.current = null; files.current?.click(); }} data-testid="sl-add-picture"><StoryIcon d={ICONS.picture} /></button>
        <button className="small" title="Add a reference picture: faint, behind everything, only for working (never exported)" aria-label="Add a reference picture" onClick={() => { setPictureRef(true); placeAt.current = null; files.current?.click(); }} data-testid="sl-add-reference"><StoryIcon d={ICONS.reference} /></button>
        {/* (D523, storyline-61) An on/off switch apart from the tools; (timeline-117) the Design button above opens the design. */}
        {hasRefs && <><hr /><button className={`small sl-switch ${showRefs ? 'is-on' : ''}`} role="switch" aria-checked={showRefs} title={showRefs ? 'Reference pictures shown: click to hide them' : 'Reference pictures hidden: click to show them'} onClick={() => store.set({ storyRefs: !showRefs })} data-testid="sl-refs"><StoryIcon d={showRefs ? ICONS.eye : ICONS.eyeOff} /></button></>}
      </div>
      {moving && <div className={`sl-drop-tip ${moving.refused ? 'refused' : ''}`} style={{ left: Math.max(4, Math.min(size.w - 360, moving.px * z + 16)), top: Math.max(4, moving.py * z - 34) }} data-testid="sl-drop-tip">{moving.tip}</div>}
      {tool !== 'select' && <div className="sl-tip">{tool === 'note' ? 'Click where the note goes' : tool === 'text' ? 'Click where the words go' : 'Drag between items · Shift: keep drawing'} · Esc to stop</div>}
      <input ref={files} type="file" accept="image/*" multiple hidden onChange={(e) => { const fl = e.target.files; if (fl?.length) void addStoryPictures(fl, placeAt.current ?? centre(), pictureRef); e.target.value = ''; }} data-testid="sl-picture-file" />
      {exp && <svg ref={exportSvg} style={{ position: 'absolute', left: -200000, top: 0, visibility: 'hidden' }} width={10} height={10}><g data-export="1">{down ? <g transform="matrix(0 1 1 0 0 0)">{breaks ? drawing('slre-') : main}</g> : breaks ? drawing('slre-') : main}</g></svg>}
      {!laid.stops.length && !laid.grounds.length && <div className="sl-empty">No events yet. A double-click here makes one.</div>}
      {editing && (() => {
        const it = items.find((i) => i.id === editing.id);
        if (!it || it.kind === 'picture' || it.kind === 'title' || it.kind === 'key') return null;
        let at: { x: number; y: number; w: number };
        if (it.kind === 'link') {
          const a = spot(it.from, items), b = spot(it.to, items);
          if (!a || !b) return null;
          const q = screenOf((a.x + b.x) / 2, (a.y + b.y) / 2);
          at = { x: q.x - 90, y: q.y - 14, w: 180 };
        } else {
          const b = boxOf(it);
          if (!b) return null;
          // (D636) Where its box is on the screen (turned, in its row).
          const q0 = screenOf(b.x0, b.y0), q1 = screenOf(b.x1, b.y1);
          at = { x: Math.min(q0.x, q1.x), y: Math.min(q0.y, q1.y), w: Math.max(160, Math.abs(q1.x - q0.x)) };
        }
        return <StoryWords key={it.id} it={it} at={at} select={editing.select} onDone={() => setEditing(null)} />;
      })()}
    </div>
  );
}
const placeAt = { current: null as null | { t: number; y: number } };

/** The story line saved, as a picture or a drawing (every picture inside it, so that it opens anywhere). */
/**
 * (D577, storyline-47, -48, -51) What is saved: the whole story line or only the part in view, a picture's width in
 * pixels (null: as it is drawn on screen), and in a drawing (SVG) the words as shapes, so that no font is needed.
 */
export interface StoryExportAsk { kind: 'png' | 'svg'; names: boolean; part?: 'whole' | 'view'; width?: number | null; shapes?: boolean; /** (D627) Made for the page set in the story line's settings. */ page?: boolean }
export function storyExport(kind: 'png' | 'svg', names = false, more: Omit<StoryExportAsk, 'kind' | 'names'> = {}): void {
  window.dispatchEvent(new CustomEvent('mapmaker:story-export', { detail: { kind, names, ...more } }));
}
/**
 * (D636) A wrapped story line's size as saved: each row's lines and boxes within its ends (what a row's ends cut off
 * is not counted, as a box measured whole would count it), its stops and names whole, its lines' names before it, put
 * where the row is; turned down the page if it is.
 */
function rowsBox(svg: SVGSVGElement, down: boolean): { x: number; y: number; width: number; height: number } | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const row of Array.from(svg.querySelectorAll('g[data-export] g[data-row]')) as SVGGElement[]) {
    const a = Number(row.dataset.a), b = Number(row.dataset.b), dy = Number(row.dataset.dy);
    // (D642) What is cut at a row's ends is cut at its top and bottom too.
    const top = row.dataset.y0 !== undefined ? Number(row.dataset.y0) - 4 : -Infinity, foot = row.dataset.y1 !== undefined ? Number(row.dataset.y1) + 4 : Infinity;
    const [cut, ...whole] = Array.from(row.children).filter((c) => c.tagName === 'g') as SVGGElement[];
    const add = (bb: DOMRect, lo: number, hi: number, ya = -Infinity, yb = Infinity) => {
      const u0 = Math.max(bb.x, lo), u1 = Math.min(bb.x + bb.width, hi), v0 = Math.max(bb.y, ya), v1 = Math.min(bb.y + bb.height, yb);
      if (!(bb.width || bb.height) || u1 <= u0 || v1 < v0) return;
      x0 = Math.min(x0, u0 - a); x1 = Math.max(x1, u1 - a); y0 = Math.min(y0, v0 + dy); y1 = Math.max(y1, v1 + dy);
    };
    try { if (cut) add(cut.getBBox(), a, b, top, foot); for (const g of whole) add(g.getBBox(), -Infinity, Infinity); } catch { /* not drawn */ }
  }
  if (!Number.isFinite(x0)) return null;
  return down ? { x: y0, y: x0, width: y1 - y0, height: x1 - x0 } : { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

async function saveStoryPicture(svg: SVGSVGElement, kind: 'png' | 'svg', name: string, bg: string, canvas: StoryStyle['canvas'], o: { area: { x: number; y: number; w: number; h: number } | null; bbox?: { x: number; y: number; width: number; height: number } | null; width: number | null; shapes: boolean; page?: StoryPage | null }): Promise<void> {
  const g = svg.querySelector('g[data-export]') as SVGGElement;
  const b = o.area ? { x: o.area.x + 28, y: o.area.y + 28, width: o.area.w - 56, height: o.area.h - 56 } : o.bbox ?? g.getBBox(), m = 28;
  let x0 = Math.floor(b.x - m), y0 = Math.floor(b.y - m), w = Math.ceil(b.width + m * 2), h = Math.ceil(b.height + m * 2);
  // (D627) On a page: the smallest page of that shape that holds it with the margin, the story line in its middle.
  const pg = o.page ? pageOf(o.page.size) : null;
  if (pg && o.page) {
    const fit = pageFit(b.width, b.height, pageShape(pg, o.page.portrait), o.page.margin);
    w = Math.ceil(fit.w); h = Math.ceil(fit.h); x0 = Math.floor(b.x + b.width / 2 - w / 2); y0 = Math.floor(b.y + b.height / 2 - h / 2);
  }
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.removeAttribute('style');
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  // (On a page for print, the drawing says its size in millimetres, so it opens at the page's size.)
  const sh = pg && o.page ? pageShape(pg, o.page.portrait) : null;
  copy.setAttribute('width', sh && pg!.unit === 'mm' ? `${sh.w}mm` : String(w)); copy.setAttribute('height', sh && pg!.unit === 'mm' ? `${sh.h}mm` : String(h)); copy.setAttribute('viewBox', `${x0} ${y0} ${w} ${h}`);
  const NS = 'http://www.w3.org/2000/svg', under = document.createElementNS(NS, 'g');
  const rect = document.createElementNS(NS, 'rect');
  rect.setAttribute('x', String(x0)); rect.setAttribute('y', String(y0)); rect.setAttribute('width', String(w)); rect.setAttribute('height', String(h)); rect.setAttribute('fill', bg);
  under.appendChild(rect);
  if (canvas.picture) {
    const im = document.createElementNS(NS, 'image');
    im.setAttribute('href', assetUrl(canvas.picture)); im.setAttribute('x', String(x0)); im.setAttribute('y', String(y0)); im.setAttribute('width', String(w)); im.setAttribute('height', String(h));
    im.setAttribute('preserveAspectRatio', canvas.pictureFit === 'stretch' ? 'none' : 'xMidYMid slice'); im.setAttribute('opacity', String(canvas.pictureOpacity));
    under.appendChild(im);
  }
  copy.insertBefore(under, copy.firstChild);
  for (const t of Array.from(copy.querySelectorAll('title'))) t.remove();
  // (The pictures inside the file itself.)
  const seen = new Map<string, string>();
  for (const im of Array.from(copy.querySelectorAll('image'))) {
    const href = im.getAttribute('href') ?? '';
    if (!href || href.startsWith('data:')) continue;
    if (!seen.has(href)) {
      const blob = await (await fetch(href)).blob();
      seen.set(href, await new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => fail(new Error('A picture could not be read.')); r.readAsDataURL(blob); }));
    }
    im.setAttribute('href', seen.get(href)!);
  }
  // (D577, storyline-51) Words as shapes: each text drawn into a picture of its own inside the drawing, so it looks
  // the same on any computer or printer, whatever fonts it has (the words are then no longer text to edit).
  if (o.shapes && kind === 'svg') await wordsAsShapes(svg, copy);
  const text = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(copy)}`;
  // (D577, feedback-27) Into the project's exports, "Saved" said once it is written, with Show in folder.
  if (kind === 'svg') { await saveToExports('Charts', `${name}.svg`, new Blob([text], { type: 'image/svg+xml' })); return; }
  // (D577, storyline-47) The width asked for, within what a picture can hold.
  const fits = Math.min(16000 / w, 16000 / h, Math.sqrt(200e6 / (w * h)));
  const pixels = pg && o.page ? pagePixels(pg, o.page.portrait) : null;
  const scale = pixels ? Math.max(0.05, Math.min(pixels.w / w, fits)) : o.width ? Math.max(0.05, Math.min(o.width / w, fits)) : Math.max(0.25, Math.min(2, fits));
  const img = new Image();
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  await new Promise<void>((done, fail) => { img.onload = () => done(); img.onerror = () => fail(new Error('The picture could not be drawn.')); img.src = url; });
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/png'));
  if (!blob) throw new Error('The picture is too large to save.');
  await saveToExports('Charts', `${name}.png`, blob, `"${name}.png" (${c.width.toLocaleString('en')} × ${c.height.toLocaleString('en')} pixels)`);
}

/**
 * (D577, storyline-51) Every word of a drawing turned into a picture of itself (drawn by this computer's fonts at
 * three times the size, so it stays sharp when printed): not text to edit any more, but the same on every computer: the drawing then looks the same anywhere.
 */
async function wordsAsShapes(live: SVGSVGElement, copy: SVGSVGElement): Promise<void> {
  const NS = 'http://www.w3.org/2000/svg';
  const liveTexts = Array.from(live.querySelectorAll('g[data-export] text')) as SVGTextElement[];
  const copyTexts = Array.from(copy.querySelectorAll('g[data-export] text')) as SVGTextElement[];
  const k = 3, pad = 2;
  for (let i = 0; i < liveTexts.length; i++) {
    const t = liveTexts[i], c = copyTexts[i];
    if (!c || !t.textContent?.trim()) continue;
    let bb: DOMRect;
    try { bb = t.getBBox(); } catch { continue; }
    if (!bb.width || !bb.height) continue;
    const cs = getComputedStyle(t);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((bb.width + pad * 2) * k); cv.height = Math.ceil((bb.height + pad * 2) * k);
    const ctx = cv.getContext('2d');
    if (!ctx) continue;
    // (Drawn by the browser itself with this computer's fonts: the one text alone, its box at the picture's corner.)
    const one = `<svg xmlns="${NS}" width="${cv.width}" height="${cv.height}" viewBox="${bb.x - pad} ${bb.y - pad} ${bb.width + pad * 2} ${bb.height + pad * 2}" style="font-family:${cs.fontFamily.replace(/"/g, "'")};font-size:${cs.fontSize};font-weight:${cs.fontWeight};font-style:${cs.fontStyle};fill:${cs.fill}">${new XMLSerializer().serializeToString(t)}</svg>`;
    const img = new Image();
    const ok = await new Promise<boolean>((done) => { img.onload = () => done(true); img.onerror = () => done(false); img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(one)))}`; });
    if (!ok) continue;
    ctx.drawImage(img, 0, 0);
    const im = document.createElementNS(NS, 'image');
    im.setAttribute('x', String(bb.x - pad)); im.setAttribute('y', String(bb.y - pad));
    im.setAttribute('width', String(bb.width + pad * 2)); im.setAttribute('height', String(bb.height + pad * 2));
    im.setAttribute('href', cv.toDataURL('image/png'));
    const tr = c.getAttribute('transform');
    if (tr) im.setAttribute('transform', tr);
    c.replaceWith(im);
  }
}

/** The story line viewed and its settings, for the design panel. */
export const storyHere = () => ({ id: store.world ? storyIdOf(store.world) : null, settings: store.world ? storyNow(store.world) : null as StorySettings | null });

/**
 * (D518, storyline-7, -8) The words of a note (its first line its title), of words placed or of a line, typed right on
 * the story line: Enter keeps them (Shift+Enter: a new line), Escape leaves them as they were, a click away keeps them.
 */
function StoryWords({ it, at, select, onDone }: { it: Exclude<StoryItem, { kind: 'picture' | 'title' | 'key' }>; at: { x: number; y: number; w: number }; select: boolean; onDone: () => void }) {
  const first = it.kind === 'note' ? [it.title, it.text].filter(Boolean).join('\n') : it.kind === 'text' ? it.text : it.label;
  const [value, setValue] = useState(first);
  const box = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);
  // (Given the keyboard once the press that placed it is over: the press's own focus would take it away.)
  useEffect(() => { const t = setTimeout(() => { const el = box.current; if (!el) return; el.focus(); if (select) el.select(); else el.setSelectionRange(el.value.length, el.value.length); }, 60); return () => clearTimeout(t); }, []);
  const keep = () => {
    if (done.current) return;
    done.current = true;
    if (value !== first) {
      const [head, ...rest] = value.split('\n');
      const patch: Partial<StoryItem> = it.kind === 'note' ? { title: head.trim(), text: rest.join('\n').trim() } : it.kind === 'text' ? { text: value.trim() || 'A title' } : { label: value.trim() };
      changeStory(setItem(it.id, patch), it.kind === 'note' ? 'Write a note' : it.kind === 'text' ? 'Write words' : 'Name a line');
    }
    onDone();
  };
  return (
    <textarea ref={box} className="sl-words" style={{ left: at.x, top: at.y, width: at.w }} value={value} rows={Math.min(8, Math.max(1, value.split('\n').length))}
      onChange={(e) => setValue(e.target.value)} onBlur={keep} onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); keep(); } else if (e.key === 'Escape') { e.preventDefault(); done.current = true; onDone(); } }}
      aria-label="Its words" data-testid="sl-words" />
  );
}
