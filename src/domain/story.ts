// Story lines (D379): views of the events as lines, kept with the project. Each has what its lines are, how time
// is laid out, its look (a theme with its own changes), looks of its own for single events and lines, and things
// placed by hand: pictures (also reference pictures, only for working), notes, words and drawn lines.
import { run, type CommandResult } from './commands.ts';
import { newId, type World } from '../world-model/world.ts';
import { parseJSON } from '../temporal-engine/engine.ts';

/** Where a drawn line ends: at an event's stop, at something placed, or at a place (a date and a height). */
export type StoryEnd = { event: string } | { item: string } | { t: number; y: number };

/** Where it is: a date (in years) along the line, and a height from the top; locked: not moved by a drag. */
interface ItemBase {
  id: string; t: number; y: number; locked?: boolean;
  /** (D505) The story line's zoom when it was placed: zoomed out further, it shrinks with the line (none: the first zoom). */
  z?: number;
  /**
   * (D568, storyline-20) Pinned to an event: drawn this far from its stop (in points at the zoom it was placed at),
   * wherever the stop goes; `t` and `y` are where it lies when the event is not drawn.
   */
  pin?: { event: string; dx: number; dy: number };
}
export type StoryItem =
  | ItemBase & { kind: 'picture'; file: string; w: number; h: number; caption: string; reference: boolean; opacity: number; border: string; radius: number; /** (D522) The file's name, for lists. */ name?: string }
  | ItemBase & { kind: 'note'; w: number; title: string; text: string; file: string; fill: string; border: string; color: string; size: number; radius: number }
  | ItemBase & { kind: 'text'; text: string; size: number; color: string; font: string; bold: boolean; italic: boolean; align: 'start' | 'middle' | 'end' }
  /** (D627) A heading that follows the story line: its name when `text` is empty; a line under it says the years and how many events (`sub`). */
  | ItemBase & { kind: 'title'; text: string; sub: boolean; size: number; color: string; font: string; bold: boolean; italic: boolean; align: 'start' | 'middle' | 'end' }
  /** (D627) A key that follows the story line: its lines (each group) and the types of events with their colour and icon. `rows`: most in a column. */
  | ItemBase & { kind: 'key'; heading: string; lines: boolean; types: boolean; size: number; rows: number; color: string; fill: string; border: string; radius: number }
  | { id: string; kind: 'link'; from: StoryEnd; to: StoryEnd; curve: number; color: string; width: number; dash: 'solid' | 'dashed' | 'dotted'; arrow: 'none' | 'end' | 'both'; label: string };
export type StoryItemKind = StoryItem['kind'];

/** One event's look of its own in a story line. Anything left out follows the story line's look. */
export interface EventLook { color?: string; shape?: string; size?: number; hidden?: boolean; name?: string; card?: 'on' | 'off'; side?: 'above' | 'below'; nameColor?: string; apart?: boolean; /** (D627) Words quoted on its card, in italics. */ quote?: string }
/** One line's look of its own (a group's, or the single line). */
export interface LineLook { color?: string; width?: number; dash?: 'solid' | 'dashed' | 'dotted'; hidden?: boolean }

/**
 * (D623) A section: a named stretch across all the lines (an age, a book). From an event (it follows the event's dates;
 * its name, the event's unless given) or from dates of its own (days since 1970; no end: it runs until the next
 * section begins, or to the end of the story). On the story line it is drawn instead of its event. (D691) Or a whole row
 * of periods (`row`, its id; '' the first): one entry, a section for each period in it, with its name, dates and colour,
 * as they are now and as they change.
 */
export interface StorySection { id: string; name: string; event?: string; row?: string; start?: number; end?: number; color?: string }

/** (D627) The page a saved picture is made for: a size (see ui/story-pages.ts), turned upright or not, and the margin (a share of the page's shorter side). */
export interface StoryPage { size: string; portrait: boolean; margin: number }
export const DEFAULT_PAGE: StoryPage = { size: 'a4', portrait: false, margin: 0.06 };

export interface StorySettings {
  /** (D691) The kind of chart: a timeline (a row for each line, bars and marks in it, the years over them). Missing: a story line. */
  kind?: 'timeline';
  /** (D691) What the other kind had for its lines and spacing, for when it is turned back. */
  other?: { lines: StorySettings['lines']; ruler: StorySettings['ruler'] };
  /**
   * One line, a line for each group, (D628) a line for each who takes part (its events' `takesPart`), or (D648) a line
   * for each country, from its first land on the map to its last (story-countries.ts), or (D649) a line for each
   * character, from where it is placed on the maps (story-journeys.ts): lines coming together where they are at one place.
   */
  lines: 'one' | 'groups' | 'takesPart' | 'countries' | 'characters' | 'branches';
  /** (D650) With `lines: 'branches'`: a line for the main timeline and one for each branch (alternative timeline), each branch forking off dashed at its date. */
  /** (D648) With a line for each country: every country of the time shown, not only those with events. Missing: only those. */
  allCountries?: boolean;
  /**
   * (D629) Where lines share a stop: true, they meet (come together into one stop and part after it); false, they stay
   * apart, bridged. Missing in story lines kept before: bridged, as then (a line for each who takes part chosen anew
   * starts meeting).
   */
  meet?: boolean;
  /** Even, true to time, or (D623) true to time with long quiet gaps squeezed. */
  ruler: 'even' | 'time' | 'squeezed';
  /** (D636) Time running down the page (names left and right) instead of across. Missing in kept story lines: across. */
  direction?: 'down';
  /** (D636) A long story line continued on the next row (down: the next column), like text. Missing: one long line. */
  wrap?: boolean;
  /** Longer events folded to one stop by hand. */
  folded: string[];
  /** Other versions of events (alternative timelines): left out, or shown faint. */
  variants: 'hide' | 'faint';
  /** The theme it starts from, and the changes made over it (any part of the look; see ui/story-style.ts). */
  theme: string;
  style: Record<string, Record<string, unknown>>;
  looks: Record<string, EventLook>;
  lineLooks: Record<string, LineLook>;
  items: StoryItem[];
  /** (D623) Its sections (none in story lines kept before). */
  sections: StorySection[];
  /** (D627) An icon for each type of event (by the type's id), drawn on its stops. None in story lines kept before. */
  typeLooks: Record<string, { icon?: string }>;
  /** (D627) The page "Save on the page" makes the picture for. */
  page: StoryPage;
}

export const DEFAULT_STORY: StorySettings = { lines: 'one', ruler: 'even', folded: [], variants: 'hide', theme: 'night', style: {}, looks: {}, lineLooks: {}, items: [], sections: [], typeLooks: {}, page: DEFAULT_PAGE };

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/** (D623) Sections as kept: anything malformed left out. */
function readSections(got: unknown): StorySection[] {
  if (!Array.isArray(got)) return [];
  const out: StorySection[] = [];
  for (const x of got) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string') continue;
    const event = typeof x.event === 'string' ? x.event : undefined, row = !event && typeof x.row === 'string' ? x.row : undefined;
    if (!event && row === undefined && !isNum(x.start)) continue;
    out.push({ id: x.id, name: typeof x.name === 'string' ? x.name : '', ...(event ? { event } : row !== undefined ? { row } : { start: x.start, ...(isNum(x.end) ? { end: x.end } : {}) }), ...(typeof x.color === 'string' && x.color ? { color: x.color } : {}) });
  }
  return out;
}

/** (D627) Icons of types as kept: anything malformed left out. */
function readTypeLooks(got: unknown): Record<string, { icon?: string }> {
  const out: Record<string, { icon?: string }> = {};
  if (!got || typeof got !== 'object') return out;
  for (const [k, v] of Object.entries(got as Record<string, unknown>)) {
    const icon = v && typeof v === 'object' ? (v as { icon?: unknown }).icon : undefined;
    if (typeof icon === 'string' && icon) out[k] = { icon };
  }
  return out;
}
function readPage(got: unknown): StoryPage {
  const g = (got && typeof got === 'object' ? got : {}) as Partial<StoryPage>;
  return { size: typeof g.size === 'string' ? g.size : DEFAULT_PAGE.size, portrait: g.portrait === true, margin: isNum(g.margin) ? Math.max(0, Math.min(0.25, g.margin)) : DEFAULT_PAGE.margin };
}

/** (D623) A section where it lies, in years (t1 null: to the end of the story), named. */
export interface SectionSpan { id: string; name: string; t0: number; t1: number | null; color?: string; event?: string; /** (D691) The period it is, and the entry it comes from (its row). */ period?: string; of?: string; /** Its end is where the next begins. */ untilNext?: boolean }
/** (D691) A period as a section of a chart, its dates in years. */
export interface PeriodSpan { id: string; name: string; t0: number; t1: number; color: string }

/**
 * (D623) Where each section lies: an event's from its dates (gone: left out), others from their own; one with no end
 * (or from an event that is a moment) runs until the next section begins. In order of their starts.
 */
export function sectionSpans(sections: StorySection[], eventOf: (id: string) => { t0: number; t1: number | null; name: string } | null, yearOfDay: (day: number) => number, periodsOf: (row: string) => readonly PeriodSpan[] = () => []): SectionSpan[] {
  const out: SectionSpan[] = [];
  for (const s of sections) {
    if (s.row !== undefined) { for (const p of periodsOf(s.row)) out.push({ id: `${s.id}:${p.id}`, name: p.name, t0: p.t0, t1: p.t1 > p.t0 ? p.t1 : null, color: s.color ?? p.color, period: p.id, of: s.id }); continue; }
    let t0: number, t1: number | null, name = s.name.trim();
    if (s.event) {
      const e = eventOf(s.event);
      if (!e) continue;
      t0 = e.t0; t1 = e.t1 !== null && e.t1 > e.t0 ? e.t1 : null; name = name || e.name;
    } else if (isNum(s.start)) {
      t0 = yearOfDay(s.start); t1 = isNum(s.end) ? yearOfDay(s.end) : null;
      if (t1 !== null && t1 <= t0) t1 = null;
    } else continue;
    out.push({ id: s.id, name: name || 'Section', t0, t1, ...(s.color ? { color: s.color } : {}), ...(s.event ? { event: s.event } : {}) });
  }
  out.sort((a, b) => a.t0 - b.t0 || (a.id < b.id ? -1 : 1));
  for (const s of out) if (s.t1 === null) { const next = out.find((o) => o.t0 > s.t0); if (next) { s.t1 = next.t0; s.untilNext = true; } }
  return out;
}

/** (D623) Sections from a calendar's eras (each until the next), but those there already (by name and start). */
export function sectionsFromEras(have: StorySection[], eras: Array<{ name: string; startDay: number }>): StorySection[] {
  return eras.filter((e) => !have.some((s) => !s.event && s.start === e.startDay && s.name === e.name)).map((e) => ({ id: newId('sec'), name: e.name, start: e.startDay }));
}

const LINES = ['groups', 'takesPart', 'countries', 'characters', 'branches'] as const;
const readLines = (x: unknown): StorySettings['lines'] => LINES.find((l) => l === x) ?? 'one';
const readRuler = (x: unknown): StorySettings['ruler'] => (x === 'time' || x === 'squeezed' ? x : 'even');

/** A story line's settings as kept, anything missing as at first. */
export function storySettings(world: World, id: string | null): StorySettings {
  const row = id ? world.get('story', id) : undefined;
  const got = parseJSON<Partial<StorySettings>>(row?.settings ?? '{}', {});
  return {
    ...(got.kind === 'timeline' ? { kind: 'timeline' as const } : {}),
    ...(got.other && typeof got.other === 'object' ? { other: { lines: readLines(got.other.lines), ruler: readRuler(got.other.ruler) } } : {}),
    lines: readLines(got.lines),
    ...(got.allCountries === true ? { allCountries: true } : {}),
    ...(typeof got.meet === 'boolean' ? { meet: got.meet } : {}),
    ruler: readRuler(got.ruler),
    ...(got.direction === 'down' ? { direction: 'down' as const } : {}),
    ...(got.wrap === true ? { wrap: true } : {}),
    folded: Array.isArray(got.folded) ? got.folded.filter((x): x is string => typeof x === 'string') : [],
    variants: got.variants === 'faint' ? 'faint' : 'hide',
    theme: typeof got.theme === 'string' ? got.theme : 'night',
    style: got.style && typeof got.style === 'object' ? got.style : {},
    looks: got.looks && typeof got.looks === 'object' ? got.looks : {},
    lineLooks: got.lineLooks && typeof got.lineLooks === 'object' ? got.lineLooks : {},
    items: Array.isArray(got.items) ? got.items.filter((x) => x && typeof x === 'object' && typeof x.id === 'string') : [],
    sections: readSections(got.sections),
    typeLooks: readTypeLooks(got.typeLooks),
    page: readPage(got.page),
  };
}

/**
 * (D691) The other kind of chart: a timeline, or a story line. Its lines and spacing are as they were when it was last of
 * that kind; the first time, a timeline has a row for each chapter and is true to time, a story line even.
 */
export function withKind(s: StorySettings, timeline: boolean): StorySettings {
  if (timeline === (s.kind === 'timeline')) return s;
  const { kind: _k, other, ...rest } = s, now = { lines: s.lines, ruler: s.ruler };
  return timeline ? { ...rest, lines: s.lines === 'one' ? 'groups' : s.lines, ruler: 'time', ...other, other: now, kind: 'timeline' } : { ...rest, ruler: 'even', ...other, other: now };
}

/** (D636) Time down the page or across; across leaves the setting out (as story lines kept before have it). */
export function withDirection(s: StorySettings, down: boolean): StorySettings {
  const { direction: _d, ...rest } = s;
  return down ? { ...rest, direction: 'down' } : rest;
}
/** (D636) Wrapped onto rows (down: columns) or one long line; one long line leaves the setting out. */
export function withWrap(s: StorySettings, wrap: boolean): StorySettings {
  const { wrap: _w, ...rest } = s;
  return wrap ? { ...rest, wrap: true } : rest;
}

/** The story lines of the project, in the order they were made. */
export const storiesOf = (world: World) => world.all('story').sort((a, b) => a.created_seq - b.created_seq);

/**
 * A story line's settings changed (one undo step). With no story line yet (null), the first is made, named
 * "Story line"; its id is returned.
 */
export function saveStory(world: World, id: string | null, change: (s: StorySettings) => StorySettings, label: string): CommandResult<string> {
  return run(world, label, (tx) => {
    const row = id ? tx.world.get('story', id) : undefined;
    const next = JSON.stringify(change(storySettings(world, row ? id : null)));
    if (row) { tx.update('story', { ...row, settings: next }); return row.id; }
    const sid = newId('story');
    tx.insert('story', { id: sid, name: 'Story line', created_seq: tx.world.nextSeq('story'), settings: next });
    return sid;
  });
}

/** (D627) A new story line that starts from settings given (a ready-made chart's): one undo step. */
export function createStoryWith(world: World, name: string, settings: StorySettings): CommandResult<string> {
  const n = name.trim();
  if (!n) throw new Error('Give the chart a name.');
  return run(world, `New chart "${n}"`, (tx) => {
    const id = newId('story');
    tx.insert('story', { id, name: n, created_seq: tx.world.nextSeq('story'), settings: JSON.stringify(settings) });
    return id;
  });
}

/** A new story line, empty or a copy of another (its look, pictures, notes and lines). */
export function createStory(world: World, name: string, copyOf: string | null = null): CommandResult<string> {
  const n = name.trim();
  if (!n) throw new Error('Give the chart a name.');
  const settings = copyOf ? JSON.stringify(storySettings(world, copyOf)) : JSON.stringify(DEFAULT_STORY);
  return run(world, copyOf ? `Copy the chart as "${n}"` : `New chart "${n}"`, (tx) => {
    const id = newId('story');
    tx.insert('story', { id, name: n, created_seq: tx.world.nextSeq('story'), settings });
    return id;
  });
}

export function renameStory(world: World, id: string, name: string): CommandResult {
  const row = world.get('story', id), n = name.trim();
  if (!row) throw new Error('That chart no longer exists.');
  if (!n) throw new Error('Give the chart a name.');
  return run(world, `Rename the chart "${n}"`, (tx) => tx.update('story', { ...row, name: n }));
}

export function deleteStory(world: World, id: string): CommandResult {
  const row = world.get('story', id);
  if (!row) throw new Error('That chart no longer exists.');
  return run(world, `Delete the chart "${row.name}"`, (tx) => tx.remove('story', id));
}

/** Something new to place, with its first look. */
export function newItem(kind: StoryItemKind, at: { t: number; y: number }, extra: Record<string, unknown> = {}): StoryItem {
  const id = newId('si');
  const base = { id, t: at.t, y: at.y };
  const made: StoryItem = kind === 'picture' ? { ...base, kind, file: '', w: 260, h: 180, caption: '', reference: false, opacity: 1, border: '#00000000', radius: 4 }
    : kind === 'note' ? { ...base, kind, w: 220, title: 'A note', text: '', file: '', fill: '', border: '', color: '', size: 13, radius: 8 }
    : kind === 'text' ? { ...base, kind, text: 'A title', size: 28, color: '', font: 'serif', bold: true, italic: false, align: 'start' }
    : kind === 'title' ? { ...base, kind, text: '', sub: true, size: 34, color: '', font: 'serif', bold: true, italic: false, align: 'start' }
    : kind === 'key' ? { ...base, kind, heading: 'Key', lines: true, types: true, size: 12, rows: 8, color: '', fill: '', border: '', radius: 8 }
    : { id, kind: 'link', from: at, to: { t: at.t, y: at.y + 60 }, curve: 0.2, color: '', width: 2, dash: 'dashed', arrow: 'end', label: '' };
  return { ...made, ...extra } as StoryItem;
}

/** What links to something placed (removed with it). */
export const linksTo = (items: StoryItem[], id: string) => items.filter((i) => i.kind === 'link' && ((('item' in i.from) && i.from.item === id) || (('item' in i.to) && i.to.item === id)));
