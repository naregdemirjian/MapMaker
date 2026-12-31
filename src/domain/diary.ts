// The diary of a project (D656, D680): what each step of the work touched, so that every thing knows when it was made and last
// changed, and the work can be read by day. The steps are the ones the project file has always kept (what Undo goes back
// through), so it reaches back to the project's first day; nothing is asked of the user and nothing in the project changes.
import type { World } from '../world-model/world.ts';
import { isBaseEvent, type AnyRow, type EffectRow, type EventRow, type FeatureRow, type LayerRow, type RelationRow, type RowDiff, type TableName } from '../world-model/schema.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { chapterWithin } from './chapters.ts';
import { onlyFollows } from './event-outline.ts';

/** What has a page of its own, and so a time it was made and changed. */
export type WorkKind = 'event' | 'entity' | 'chapter' | 'feature' | 'shot' | 'map' | 'period';
/** Made, changed, removed; or only something said of it (its status), which is no change. */
export type How = '+' | '~' | '-' | '.';
export interface Touch { kind: WorkKind; id: string; how: How }
export interface Thing { kind: WorkKind; id: string }
/** What sort of work: drawing, events and chapters, countries, cities and people, looks, shots, maps. */
export type Work = 'd' | 'e' | 'p' | 'l' | 's' | 'm';
export const WORK_NAMES: Record<Work, string> = { d: 'Drawing', e: 'Events', p: 'Countries and people', l: 'Looks', s: 'Shots', m: 'Maps' };
export interface StepWork { works: string; touches: Touch[] }

type Get = (table: TableName, id: string) => AnyRow | undefined | null;
const LOOKS = /look|style|theme|palette|preset/;
/** Were only these columns changed? */
const only = (d: RowDiff, ...columns: string[]): boolean => {
  if (!d.before || !d.after) return false;
  const a = d.before as unknown as Record<string, unknown>, b = d.after as unknown as Record<string, unknown>;
  return Object.keys(b).every((k) => a[k] === b[k] || columns.includes(k));
};

/** What one step touched (`get`: a row as it is now, for whose layer or relationship a change is). */
export function touchedBy(diffs: readonly RowDiff[], get: Get): StepWork {
  const works = new Set<Work>(), found = new Map<string, Touch>();
  // (Rows of the step itself come first: what it made or removed may not be there any more, or not yet.)
  const mine = new Map<string, AnyRow>();
  for (const d of diffs) if (d.table === 'layer' || d.table === 'feature' || d.table === 'relation') { const r = (d.after ?? d.before) as { id: string }; mine.set(`${d.table}:${r.id}`, r as AnyRow); }
  const row = <T,>(table: TableName, id: string): T | undefined => {
    const key = `${table}:${id}`, was = mine.get(key);
    if (was) return was as T;
    const now = get(table, id);
    if (now) mine.set(key, now);
    return (now ?? undefined) as T | undefined;
  };
  const touch = (kind: WorkKind, id: unknown, how: How) => {
    if (typeof id !== 'string' || !id || id.includes(';')) return;
    const key = `${kind}:${id}`, was = found.get(key);
    if (!was) found.set(key, { kind, id, how }); else if (was.how === '.' || (was.how === '~' && how !== '.')) was.how = how;
  };
  const onMap = (id: unknown) => touch('map', id, '~');
  for (const d of diffs) {
    const r = (d.after ?? d.before) as unknown as Record<string, unknown>, id = r.id as string, how: How = !d.before ? '+' : !d.after ? '-' : '~';
    switch (d.table) {
      case 'event':
        works.add('e');
        // (D689: one with no date yet that only follows another now, because something beside it went or moved, was not worked on.)
        if (!isBaseEvent(id) && !(d.before && d.after && onlyFollows(d.before as unknown as EventRow, d.after as unknown as EventRow))) touch('event', id, how);
        break;
      case 'event_group': touch('chapter', id, how); works.add('e'); break;
      case 'event_group_member': touch('chapter', r.group_id, '~'); touch('event', r.event_id, '~'); works.add('e'); break;
      case 'event_type': case 'story': case 'branch': works.add('e'); break;
      case 'effect': {
        const e = r as unknown as EffectRow;
        works.add('d');
        if (!isBaseEvent(e.event_id)) touch('event', e.event_id, '~');
        onMap(e.space_id);
        for (const pair of parseJSON<{ set?: unknown[] } | null>(e.resolution, null)?.set ?? []) if (Array.isArray(pair)) touch('entity', pair[1], '~');
        const it = parseJSON<Record<string, unknown> | null>(e.intent, null);
        if (it?.op === 'set' || it?.op === 'paint') touch('entity', it.value, '~');
        else if (it?.op === 'annex') { touch('entity', it.from, '~'); touch('entity', it.to, '~'); }
        else if (it?.op === 'shape') { touch('feature', it.feature, '~'); }
        else if (it?.op === 'relate') { const x = row<RelationRow>('relation', String(it.relation)); touch('entity', x?.a, '~'); touch('entity', x?.b, '~'); }
        else for (const id of [it?.entity, it?.owner, it?.rival, it?.sphere]) touch('entity', id, '~');
        break;
      }
      case 'entity': touch('entity', id, how); works.add(only(d, 'style', 'color') ? 'l' : 'p'); break;
      case 'entity_group': works.add(only(d, 'style', 'color') ? 'l' : 'p'); break;
      case 'relation': touch('entity', r.a, '~'); touch('entity', r.b, '~'); works.add('p'); break;
      case 'entity_type': works.add('p'); break;
      case 'feature': {
        touch('feature', id, how); onMap(row<LayerRow>('layer', (r as unknown as FeatureRow).layer_id)?.space_id);
        works.add(only(d, 'style') ? 'l' : 'd');
        break;
      }
      case 'layer': onMap(r.space_id); works.add(only(d, 'style', 'visible') ? 'l' : 'm'); break;
      case 'map_space': touch('map', id, how); works.add('m'); break;
      case 'sequence': touch('shot', id, how); works.add('s'); break;
      // (Settings of the project by name.)
      case 'meta': {
        const [k, kind, of] = String(r.key).split(':');
        if ((k === 'status' || k === 'key') && of) touch(kind as WorkKind, of, '.'); else if (k === 'view') works.add('m'); else if (k === 'period') { touch('period', kind, how); works.add('e'); } else if (k === 'period-rows') works.add('e'); else if (LOOKS.test(k)) works.add('l');
        break;
      }
      // (What a map is drawn of: its land, its stars, its streets.)
      default: if (typeof r.space_id === 'string') onMap(r.space_id); works.add('d');
    }
  }
  return { works: [...works].join(''), touches: [...found.values()] };
}

const LETTER: Record<WorkKind, string> = { event: 'e', entity: 'n', chapter: 'c', feature: 'f', shot: 's', map: 'm', period: 't' };
const KIND = Object.fromEntries(Object.entries(LETTER).map(([k, l]) => [l, k])) as Record<string, WorkKind>;
/** The rule these were worked out by: another number, and they are worked out again. */
export const WORK_RULE = '3';
export const packWork = (s: StepWork): string => [WORK_RULE + s.works, ...s.touches.map((t) => t.how + LETTER[t.kind] + t.id)].join(';');
export function unpackWork(text: string): StepWork {
  const [head, ...rest] = text.split(';');
  return { works: head.slice(WORK_RULE.length), touches: rest.map((t) => ({ how: t[0] as How, kind: KIND[t[1]], id: t.slice(2) })) };
}

/** One step of the work, as the project keeps it. `undone`: taken back with Undo (it counts for nothing until Redo). */
export interface Step extends StepWork { seq: number; /** Milliseconds since 1970. */ at: number; label: string; undone: boolean; /** A step the project began with, or settled since: no Undo reaches it. */ fixed: boolean }
export interface Times { /** Null: it was there before the steps began. */ made: Step | null; changed: Step }

/** All the steps of a project, and by thing. They come in from the newest back; new ones are added at the end. */
export class WorkLog {
  steps: Step[] = [];
  /** Every step has come in. */
  complete = false;
  /** Bumped with every change. */
  version = 0;
  private by: Map<string, Step[]> | null = null;

  /** Older steps, in any order. */
  older(steps: readonly Step[]): void { this.steps = [...[...steps].sort((a, b) => a.seq - b.seq), ...this.steps]; this.by = null; this.version++; }
  add(step: Step): void {
    // (A new step: what was undone before it can never come back.)
    if (this.steps.some((x) => x.undone)) { this.steps = this.steps.filter((x) => !x.undone); this.by = null; }
    this.steps.push(step);
    if (this.by) this.index(step);
    this.version++;
  }
  /** Undo and Redo: the step counts no more, or again. */
  mark(seq: number | null | undefined, undone: boolean): void {
    for (let i = this.steps.length - 1; i >= 0; i--) if (this.steps[i].seq === seq) { this.steps[i].undone = undone; this.version++; return; }
  }
  private index(s: Step): void { for (const t of s.touches) { const k = `${t.kind}:${t.id}`, l = this.by!.get(k); if (l) l.push(s); else this.by!.set(k, [s]); } }
  private list(kind: WorkKind, id: string): readonly Step[] {
    if (!this.by) { this.by = new Map(); for (const s of this.steps) this.index(s); }
    return this.by.get(`${kind}:${id}`) ?? [];
  }
  /** The steps that touched any of these things and count, the oldest first. */
  of(things: readonly Thing[]): readonly Step[] {
    if (things.length === 1) return this.list(things[0].kind, things[0].id).filter((s) => !s.undone);
    const all = new Set<Step>();
    for (const t of things) for (const s of this.list(t.kind, t.id)) if (!s.undone) all.add(s);
    return [...all].sort((a, b) => a.seq - b.seq);
  }
  /** When a thing was made and last changed; null where no step tells. */
  times(kind: WorkKind, id: string): Times | null {
    const l = this.list(kind, id);
    const how = (s: Step): How | undefined => (s.undone ? undefined : s.touches.find((t) => t.kind === kind && t.id === id)?.how);
    let i = l.length - 1;
    while (i >= 0 && (how(l[i]) ?? '.') === '.') i--;
    if (i < 0) return null;
    return { made: l.find((s) => how(s) === '+') ?? null, changed: l[i] };
  }
}

const chapters = new WeakMap<WorkLog, { key: string; map: Map<string, Times> }>();
/** When each chapter was made and last changed: itself, the chapters inside it and all their events. */
export function chapterTimes(w: World, log: WorkLog): ReadonlyMap<string, Times> {
  const key = `${log.version}|${w.tableRevision('event_group')}|${w.tableRevision('event_group_member')}`, was = chapters.get(log);
  if (was?.key === key) return was.map;
  const map = new Map<string, Times>(), last = new Map<string, Step>(), newer = (id: string, s: Step | undefined) => { const l = last.get(id); if (s && (!l || s.seq > l.seq)) last.set(id, s); };
  for (const g of w.rows('event_group')) newer(g.id, log.times('chapter', g.id)?.changed);
  for (const m of w.rows('event_group_member')) newer(m.group_id, log.times('event', m.event_id)?.changed);
  for (const g of w.rows('event_group')) {
    let changed: Step | undefined;
    for (const id of chapterWithin(w, g.id)) { const s = last.get(id); if (s && (!changed || s.seq > changed.seq)) changed = s; }
    if (changed) map.set(g.id, { made: log.times('chapter', g.id)?.made ?? null, changed });
  }
  chapters.set(log, { key, map });
  return map;
}

// ---- by day

export interface DiaryLine {
  key: string;
  /** What it is about; null where the steps are about no one thing. */
  about: Thing | null;
  /** Several things of one kind made one after the other. */
  made: Thing[] | null;
  /** The one chapter the things made were put into. */
  into: string | null;
  /** The steps the project began with. */
  began: boolean;
  /** The oldest first. */
  steps: Step[];
}
export interface DiaryDay { key: string; /** The day's newest step. */ at: number; steps: number; /** The newest first. */ lines: DiaryLine[] }

/** The one thing a step is about: a map it made, the event it is in, a shot, a chapter, an area, a country or person, a map; else none. */
export function aboutOf(s: Step): Touch | null {
  const of = (kind: WorkKind): Touch[] => s.touches.filter((t) => t.kind === kind), map = of('map').filter((t) => t.how === '+');
  if (map.length === 1) return map[0];
  for (const kind of ['event', 'shot', 'chapter', 'feature', 'entity', 'map'] as const) {
    const l = of(kind);
    if (l.length === 1) return l[0];
    if (!l.length) continue;
    // (Several events put into a chapter: the chapter.)
    if (kind === 'event') { const c = of('chapter'); return c.length === 1 ? c[0] : null; }
    const made = l.filter((t) => t.how === '+' || t.how === '-');
    return made.length === 1 ? made[0] : null;
  }
  return null;
}

const SITTING_MS = 30 * 60000;
const dayKey = (at: number): string => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/**
 * The work by day, the newest first. In one sitting (no half hour between two steps) the steps about one thing are one line;
 * things of one kind made one after the other are one line too. `work`: only work of this sort; `of`: only the steps that
 * touched one of these things.
 */
export function diaryDays(log: WorkLog, { work, of }: { work?: Work | ''; of?: readonly Thing[] | null } = {}): DiaryDay[] {
  const all = of ? log.of(of) : log.steps, first = log.complete ? log.steps[0] : undefined, days: DiaryDay[] = [];
  // (The steps it began with: those of its first sitting that no Undo reaches, where it is not simply an empty project.)
  let began = 0;
  if (first?.fixed && !of) { let last = first.at; for (const s of log.steps) { if (!s.fixed || s.at - last > SITTING_MS) break; last = s.at; began = s.seq; } }
  let day = { key: '', steps: [] as Step[] };
  const close = () => {
    if (!day.steps.length) return;
    const lines: DiaryLine[] = [], begun = day.steps.filter((s) => s.seq <= began), rest = begun.length > 1 ? day.steps.filter((s) => s.seq > began) : day.steps;
    if (begun.length > 1) lines.push({ key: `${day.key}:began`, about: null, made: null, into: null, began: true, steps: begun });
    let sitting: DiaryLine[] = [], last = -Infinity, open = new Map<string, DiaryLine>();
    const seal = () => { sitting.sort((a, b) => a.steps[a.steps.length - 1].seq - b.steps[b.steps.length - 1].seq); lines.push(...joinMade(sitting)); sitting = []; open = new Map(); };
    for (const s of rest) {
      if (s.at - last > SITTING_MS) seal();
      last = s.at;
      const a = aboutOf(s), k = a ? `${a.kind}:${a.id}` : s.label, l = open.get(k);
      if (l) l.steps.push(s); else { const line: DiaryLine = { key: `${day.key}:${s.seq}`, about: a && { kind: a.kind, id: a.id }, made: null, into: null, began: false, steps: [s] }; open.set(k, line); sitting.push(line); }
    }
    seal();
    days.push({ key: day.key, at: day.steps[day.steps.length - 1].at, steps: day.steps.length, lines: lines.reverse() });
  };
  for (const s of all) {
    if (s.undone || (work && !s.works.includes(work))) continue;
    const k = dayKey(s.at);
    if (day.key !== k) { close(); day = { key: k, steps: [] }; }
    day.steps.push(s);
  }
  close();
  return days.reverse();
}
/** Lines of things made one after the other, of one kind, in one chapter and with nothing drawn into them, as one line. */
function joinMade(lines: DiaryLine[]): DiaryLine[] {
  const out: DiaryLine[] = [];
  const makes = (l: DiaryLine): boolean => !!l.about && l.steps[0].touches.some((t) => t.kind === l.about!.kind && t.id === l.about!.id && t.how === '+') && l.steps.every((s) => !s.works.includes('d'));
  const intoOf = (l: DiaryLine): string | null => { const c = new Set(l.about?.kind === 'event' ? l.steps.flatMap((s) => s.touches.filter((t) => t.kind === 'chapter').map((t) => t.id)) : []); return c.size === 1 ? [...c][0] : null; };
  for (const l of lines) {
    const was = out[out.length - 1];
    if (!makes(l)) { out.push(l); continue; }
    const into = intoOf(l);
    if (was?.made && was.made[0].kind === l.about!.kind && was.into === into) { was.made.push(l.about!); was.steps = [...was.steps, ...l.steps]; } else out.push({ ...l, made: [l.about!], into });
  }
  // (One alone is a line like the others.)
  return out.map((l) => (l.made?.length === 1 ? { ...l, made: null, into: null } : l.made ? { ...l, about: null } : l));
}

// ---- in words

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const startOfDay = (at: number): number => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const daysBetween = (at: number, now: number): number => Math.round((startOfDay(now) - startOfDay(at)) / 864e5);
export const clock = (at: number): string => { const d = new Date(at); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
/** A day of the user's own calendar: "Today", "Yesterday", "18 December", "3 March 2025". */
export function sayDay(at: number, now: number): string {
  const n = daysBetween(at, now), d = new Date(at);
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`}`;
}
/** How long ago: "today 14:20", "yesterday", "5 days ago", "3 weeks ago", then the day. */
export function sayAgo(at: number, now: number): string {
  const n = daysBetween(at, now);
  return n <= 0 ? `today ${clock(at)}` : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : n < 63 ? `${Math.round(n / 7)} weeks ago` : sayDay(at, now);
}
/** When a thing was made and changed, in few words ("Made 3 March, changed yesterday"); `since`: the project's first step. */
export function sayTimes(t: Times, now: number, since?: Step): string {
  const changed = sayAgo(t.changed.at, now);
  if (!t.made) return `Changed ${changed}${since ? `, made before ${sayDay(since.at, now).replace(/^(Today|Yesterday)$/, (x) => x.toLowerCase())}` : ''}`;
  const made = sayAgo(t.made.at, now);
  return made === changed || t.made.seq === t.changed.seq || daysBetween(t.made.at, t.changed.at) === 0 ? `Made ${made}` : `Made ${made}, changed ${changed}`;
}
/** A step's name beside the name of the thing it is about: "Change the colour of "Hungary"" → "Change the colour". */
function without(label: string, name: string): string {
  if (!name) return label;
  if (label.startsWith(`“${name}”: `)) { const rest = label.slice(name.length + 4); return rest[0].toUpperCase() + rest.slice(1); }
  const quoted = [` "${name}"`, ` “${name}”`].map((q) => [label.indexOf(q), q.length]).find(([i]) => i > 0);
  const [i, n] = quoted ?? (label.endsWith(` ${name}`) ? [label.length - name.length - 1, name.length + 1] : [-1, 0]);
  if (i < 0) return label;
  const before = label.slice(0, i), after = label.slice(i + n);
  if (/ of$/.test(before) && !after) return before.slice(0, -3);
  return `${before}${!quoted || / (to|from|in|into|with|for|on|at|by|of|between)$/.test(before) ? ' it' : ''}${after}`;
}
/** The names of some steps ("Create event, Add Guam to Papua New Guinea ×2"), each once, without the name said beside them. */
export function sayLabels(steps: readonly Step[], name = ''): string {
  const n = new Map<string, number>();
  for (const s of steps) { const l = without(s.label, name); n.set(l, (n.get(l) ?? 0) + 1); }
  return [...n].map(([l, k]) => (k > 1 ? `${l} ×${k}` : l)).join(', ');
}
