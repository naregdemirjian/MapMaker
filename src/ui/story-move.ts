// (D626, story line step 4) Changing things on the story line: a stop dragged to another date, onto another group's
// line or into a longer event's box; chosen events pulled out as a side story. Pure: what a drop means (the dates, the
// groups) worked out here; the view carries it out through the existing commands, as one undo step.
import { type Instant, type Calendar, compare, diff, add, fromApproxYear, instant, fromStore, MS_PER_DAY } from '../core-time/index.ts';
import * as cmd from '../domain/commands.ts';
import type { World } from '../world-model/world.ts';
import { takesPartOf, setTakesPart, partOfLine, sameOne, type TakesPart } from '../domain/takes-part.ts';

/** A date other events start or end at, where a stop dragged near it is drawn to. */
export interface Snap { y: number; t: Instant }

/** The nearest of `snaps` within `tol` years of `y` (null: none so near). */
export function snapNear(y: number, snaps: readonly Snap[], tol: number): Snap | null {
  let best: Snap | null = null;
  for (const s of snaps) if (Math.abs(s.y - y) <= tol && (!best || Math.abs(s.y - y) < Math.abs(best.y - y))) best = s;
  return best;
}

/**
 * A date at a place along the ruler (in years), rounded as finely as the event was entered: whole years for an event
 * dated by its year (or vaguer), months for one by its month, days otherwise; to the minute for one with a time of day.
 */
export function dateAt(y: number, precision: string, timed: boolean, cal: Calendar): Instant {
  const t = fromApproxYear(y);
  const nearer = (a: Instant, b: Instant) => (Math.abs(t.day + t.ms / MS_PER_DAY - (a.day + a.ms / MS_PER_DAY)) <= Math.abs(b.day + b.ms / MS_PER_DAY - (t.day + t.ms / MS_PER_DAY)) ? a : b);
  if (['year', 'decade', 'century', 'millennium', 'circa'].includes(precision)) {
    const c = cal.toCivil(t);
    return nearer(cal.fromCivil({ year: c.year }), cal.fromCivil({ year: c.year + 1 }));
  }
  if (precision === 'month') {
    const c = cal.toCivil(t), months = cal.monthsIn(c.year);
    const next = c.month >= months ? { year: c.year + 1, month: 1 } : { year: c.year, month: c.month + 1 };
    return nearer(cal.fromCivil({ year: c.year, month: c.month }), cal.fromCivil(next));
  }
  if (timed) return instant(t.day, Math.round(t.ms / 60_000) * 60_000);
  return instant(Math.round(t.day + t.ms / MS_PER_DAY));
}

/** An open longer event's box and a line, as the layout lays them (the parts a drop needs). */
export interface DropBox { id: string; line: string; x0: number; x1: number; y0: number; y1: number }
export interface DropLine { id: string; y: number; top: number; bottom: number }

/**
 * Where a stop dropped at (x, y) goes: the innermost open longer event's box under the point (not one of those
 * dragged), and the line under it (else the nearest).
 */
export function dropAt(grounds: readonly DropBox[], lines: readonly DropLine[], x: number, y: number, dragged: readonly string[]): { box: DropBox | null; line: string | null } {
  let box: DropBox | null = null;
  for (const g of grounds) {
    if (dragged.includes(g.id) || x < g.x0 || x > g.x1 || y < g.y0 || y > g.y1) continue;
    if (!box || (g.x1 - g.x0) * (g.y1 - g.y0) < (box.x1 - box.x0) * (box.y1 - box.y0)) box = g;
  }
  if (box) return { box, line: box.line };
  let line: DropLine | null = null;
  for (const l of lines) {
    const inside = y >= l.top && y <= l.bottom, d = Math.abs(l.y - y);
    if (inside) { line = l; break; }
    if (!line || d < Math.abs(line.y - y)) line = l;
  }
  return { box: null, line: line?.id ?? null };
}

export interface StopDrop {
  /** The event whose stop is dragged, and the line it was taken from. */
  id: string; from: string;
  /** Its start where it is dropped. */
  start: Instant;
  /** The line it is dropped on (null: the same), and the open longer event whose box it is dropped in. */
  line: string | null; box: string | null;
  /** Others chosen with it: moved by as much, and onto the same line. */
  others: readonly string[];
  /** Whether the story line has a line for each group (else a line moved onto changes no group). */
  byGroups: boolean;
  /**
   * (D628) Whether it has a line for each who takes part: onto another one's line, the one of the line it left no longer
   * takes part and that one does (onto Other events: only the one left). `partOf`: who a line is for (as written).
   */
  byParts?: boolean;
  partOf?: (line: string) => TakesPart | null;
  /**
   * (D648) With a line for each country: the countries an event's map changes name (it is on their lines through them,
   * whoever is ticked). Onto a country's line: that country now takes part; the line it left is left only if it was on
   * it by who takes part (named by its changes, it stays on both); onto Other events from a line its changes name: refused.
   */
  named?: (eventId: string) => readonly string[];
}
export interface DropPlan {
  /** The event dragged. */
  id: string;
  /** New dates (their map changes carried along), or none. */
  retime: cmd.Retimed[];
  /** Groups changed, each as moveEventToGroup takes it (null: no group). */
  groups: Array<{ id: string; from: string | null; to: string | null }>;
  /** (D628) Who takes part, set anew for these events (lines for each who takes part). */
  parts: Array<{ id: string; list: TakesPart[] }>;
  /** The event drawn on its own until now (its Properties' setting), put back with the others to go inside. */
  unApart: boolean;
  /** The undo step's name. */
  label: string;
}

const grp = (line: string | null) => (line === null || line === cmd.UNGROUPED ? null : line);

/**
 * What dropping a stop does (D626): its dates moved (with those chosen beside it, by as much; their map changes
 * recorded at dates of their own along with them, as on the tracks); onto another group's line, out of the group of the
 * line it left and into that one; into a longer event's box, its dates put inside that event's (its length kept) and
 * into a group they share. Throws, saying why, where it cannot go.
 */
export function planStopDrop(world: World, d: StopDrop, fmt: (t: Instant) => string): DropPlan {
  const ev = world.get('event', d.id);
  if (!ev) throw new Error('That event no longer exists.');
  const start0 = fromStore(ev.start_day, ev.start_ms), end0 = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : null;
  let start = d.start;
  const groups: DropPlan['groups'] = [];
  let unApart = false;
  let label: string;
  const toLine = d.line !== null && d.line !== d.from && (d.byGroups || d.byParts) ? d.line : null;
  // (D628) Onto another one's line: who takes part changed, not the groups.
  const parts: DropPlan['parts'] = [];
  const partOf = (line: string) => (line === cmd.UNGROUPED ? null : d.partOf?.(line) ?? partOfLine(line));
  const partName = (one: TakesPart) => ('entity' in one ? world.get('entity', one.entity)?.name ?? 'it' : one.name);
  if (toLine !== null && d.byParts) {
    const from = partOf(d.from), to = partOf(toLine);
    for (const id of [d.id, ...d.others]) {
      const e = world.get('event', id);
      if (!e) continue;
      const had = takesPartOf(e.presentation, world), byChanges = d.named?.(id) ?? [];
      const namedOne = (one: TakesPart | null) => !!one && 'entity' in one && byChanges.includes(one.entity);
      if (to && namedOne(to) && id === d.id) throw new Error(`"${e.name}" is on ${partName(to)}'s line already: its changes on the map name it.`);
      if (!to && namedOne(from) && id === d.id) throw new Error(`"${e.name}" stays on ${partName(from!)}'s line: its changes on the map name it (change them on the map, or hide the event here).`);
      if (to && had.some((o) => sameOne(o, to))) {
        if (id === d.id) throw new Error(`${partName(to)} already takes part in "${e.name}".`);
        if (!from) continue;
      }
      const list = had.filter((o) => !from || !sameOne(o, from));
      if (to && !list.some((o) => sameOne(o, to))) list.push(to);
      if (list.length !== had.length || list.some((o, i) => !sameOne(o, had[i]))) parts.push({ id, list });
    }
  } else if (toLine !== null) {
    groups.push({ id: d.id, from: grp(d.from), to: grp(toLine) });
    for (const o of d.others) groups.push({ id: o, from: grp(d.from) !== null && cmd.groupsOfEvent(world, o).includes(d.from) ? d.from : null, to: grp(toLine) });
  }
  if (d.box) {
    const h = world.get('event', d.box);
    if (!h || h.end_day === null) throw new Error('That longer event no longer exists.');
    const hs = fromStore(h.start_day, h.start_ms), he = fromStore(h.end_day, h.end_ms ?? 0);
    const len = end0 ? diff(start0, end0) : { days: 0, ms: 0 }, hlen = diff(hs, he);
    if (len.days * MS_PER_DAY + len.ms >= hlen.days * MS_PER_DAY + hlen.ms) throw new Error(`"${ev.name}" lasts as long as "${h.name}" or longer: it cannot go inside it.`);
    if (compare(start, hs) < 0) start = hs;
    if (compare(add(start, len.days, len.ms), he) > 0) start = add(he, -len.days, -len.ms);
    // (Inside only what shares a group with it, or what is in none: in one story, a group of the longer one given it.)
    const mine = new Set(cmd.groupsOfEvent(world, d.id));
    for (const g of groups) if (g.id === d.id) { if (g.from) mine.delete(g.from); if (g.to) mine.add(g.to); }
    const theirs = cmd.groupsOfEvent(world, h.id);
    if (mine.size && theirs.length && !theirs.some((g) => mine.has(g))) {
      groups.push({ id: d.id, from: null, to: theirs[0] });
      mine.add(theirs[0]);
    }
    const flat = cmd.groupsApart(world), apartGroup = [...mine].find((g) => flat.has(g));
    if (apartGroup) throw new Error(`The events of "${world.get('event_group', apartGroup)?.name ?? 'its chapter'}" never go inside longer ones (the chapter's setting).`);
    unApart = cmd.eventApart(ev.presentation);
    label = `Put "${ev.name}" inside "${h.name}"`;
  } else if (toLine !== null && d.byParts) {
    const to = partOf(toLine), from = partOf(d.from), what = d.others.length ? `${d.others.length + 1} events` : `"${ev.name}"`;
    label = to ? `${what} to ${partName(to)}` : `${from ? `${partName(from)} out of ` : ''}${what}`;
  } else if (toLine !== null) {
    const name = grp(toLine) ? world.get('event_group', toLine)?.name ?? 'the chapter' : 'no chapter';
    label = `${d.others.length ? `${d.others.length + 1} events` : `"${ev.name}"`} to ${grp(toLine) ? `"${name}"` : name}`;
  } else label = d.others.length ? `Move ${d.others.length + 1} events` : `Move "${ev.name}" to ${fmt(start)}`;
  const retime: cmd.Retimed[] = [];
  if (compare(start, start0) !== 0) {
    const by = cmd.shiftBy(start0, start);
    for (const id of [d.id, ...d.others]) {
      const e = world.get('event', id);
      if (!e) continue;
      retime.push({ id, start: by(fromStore(e.start_day, e.start_ms)), end: e.end_day !== null ? by(fromStore(e.end_day, e.end_ms ?? 0)) : null, carry: by });
    }
  }
  return { id: d.id, retime, groups, parts, unApart, label };
}

/**
 * Carries out a drop's plan on a world through the existing commands (each a step; the view wraps them in one
 * gesture, so they undo together). `run` executes one command.
 */
export function applyDrop(plan: DropPlan, run: (fn: (w: World) => cmd.CommandResult) => unknown): void {
  for (const g of plan.groups) run((w) => cmd.moveEventToGroup(w, g.id, g.from, g.to));
  for (const p of plan.parts) run((w) => setTakesPart(w, p.id, p.list, plan.label));
  if (plan.retime.length) run((w) => cmd.retimeEvents(w, plan.retime, plan.label));
  if (plan.unApart) run((w) => cmd.setEventApart(w, plan.id, false));
}

/**
 * (D626) Chosen events pulled out as a side story: a group of their own, made now, and each taken out of the groups it
 * was in (so it leaves their lines). `run` executes one command and gives back its result.
 */
export function pullOut(ids: readonly string[], name: string, run: <T>(fn: (w: World) => cmd.CommandResult<T>) => T | undefined): string | null {
  const g = run((w) => cmd.createEventGroup(w, name));
  if (!g) return null;
  for (const id of ids) run((w) => cmd.setEventGroups(w, id, [g]));
  return g;
}
