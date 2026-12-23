// What an event is part of (D689), on its page: by its dates, or by choice whatever its dates; and, of one with no date yet,
// between which others it lies by its place.
import { useMemo, useState } from 'react';
import { fromStore, type Instant } from '../../core-time/index.ts';
import { chapterTitle, chapterTree, homeChapter, UNSORTED } from '../../domain/chapters.ts';
import { mustLie, putInList, standing, takeOut } from '../../domain/event-place.ts';
import { placeOf } from '../../domain/event-outline.ts';
import { whenSays } from '../../domain/event-when.ts';
import { undated, type EventRow } from '../../world-model/schema.ts';
import { calendarNow } from '../calendar-now.ts';
import { Icon } from '../components/Icon.tsx';
import { TypeDot } from '../components/EventTypes.tsx';
import { allHere } from '../events-here.ts';
import { PickList } from '../find/Filters.tsx';
import { store } from '../store.ts';

const startOf = (e: EventRow): Instant => fromStore(e.start_day, e.start_ms), endOf = (e: EventRow): Instant | null => (e.end_day === null ? null : fromStore(e.end_day, e.end_ms ?? 0));
const says = (e: EventRow, short = false): string => whenSays(startOf(e), endOf(e), calendarNow(), e.precision, short);

/** The other events some could be part of: those of their own chapter as its list has them, then the other chapters'. */
export function offered(ids: readonly string[]): Array<{ key: string; label: string; end?: string; on?: boolean; inside?: number; heading?: boolean }> {
  const w = store.world!, home = homeChapter(w, ids[0]), these = new Set(ids), here = new Map(allHere().map((e) => [e.id, e])), of = new Map<string | null, EventRow[]>();
  for (const e of here.values()) { const c = homeChapter(w, e.id), l = of.get(c); if (l) l.push(e); else of.set(c, [e]); }
  const tree = chapterTree(w).filter((n) => !n.theme).map((n) => n.id as string | null), order = [home, ...[...tree, null].filter((c) => c !== home)];
  return order.flatMap((c) => {
    if (!of.has(c)) return [];
    const { inside, levels } = standing(w, c), now = new Set(ids.map((id) => inside.get(id))), out: ReturnType<typeof offered> = [];
    // (Not they themselves, nor what is in them.)
    const walk = (up: string | null, depth: number) => { for (const x of levels.get(up) ?? []) { const e = here.get(x); if (these.has(x) || !e) continue; out.push({ key: x, label: e.name, end: undated(e) ? '' : says(e, true), on: now.size === 1 && now.has(x), inside: depth }); walk(x, depth + 1); } };
    walk(null, 0);
    return out.length ? [{ key: `in ${c ?? UNSORTED}`, label: c ? chapterTitle(w, c) : 'In no chapter', heading: true }, ...out] : [];
  });
}

/** What each of some events is in (undefined: in none). */
function holdersOf(ids: readonly string[]): Array<string | undefined> {
  const w = store.world!, at = new Map<string | null, ReadonlyMap<string, string>>();
  return ids.map((id) => { const c = homeChapter(w, id); let inside = at.get(c); if (!inside) at.set(c, (inside = standing(w, c).inside)); return inside.get(id); });
}

/** `ids`: one event, or (D690) several, changed together in one step. */
export function PartOf({ ids }: { ids: readonly string[] }) {
  const w = store.world!, [open, setOpen] = useState(false), key = ids.join(), all = useMemo(() => new Set(holdersOf(ids)), [key, w, w.tableRevision('event'), w.tableRevision('event_group'), w.tableRevision('event_group_member'), w.tableRevision('meta')]);
  const up = all.size === 1 ? [...all][0] : undefined, over = up ? w.get('event', up) : undefined, chosen = ids.some((id) => !!placeOf(w.get('event', id)?.presentation).partOf), one = ids.length === 1, others = all.size > 1;
  const list = useMemo(() => (open ? offered(ids) : []), [open, key, w, w.tableRevision('event'), w.tableRevision('event_group_member')]);
  return (
    <div className="event-groups-here" data-testid="event-part-of">
      <span className="field-label">Part of</span>
      <span className="group-tags">
        {over && <span className="group-tag" title={chosen ? 'By your choice, whatever its dates' : 'By its dates: it lies within this longer one'}><TypeDot typeId={over.type_id} />
          <button className="link" onClick={() => store.follow({ kind: 'event', id: over.id }, undated(over) ? null : startOf(over))} data-testid="event-part-name">{over.name}</button>{!chosen && <span className="muted">by its dates</span>}
          <button className="remove-x icon-only" title={`Not part of ${over.name}`} aria-label={`Not part of ${over.name}`} onClick={() => store.execute((wd) => takeOut(wd, ids))} data-testid="event-part-out"><Icon name="close" size={12} /></button></span>}
        {others && <span className="group-tag muted">Different ones<button className="remove-x icon-only" title="Not part of any other event" aria-label="Not part of any other event" onClick={() => store.execute((wd) => takeOut(wd, ids))} data-testid="event-part-out"><Icon name="close" size={12} /></button></span>}
        <button className="small" onClick={() => setOpen(!open)} aria-expanded={open} title={`Another event ${one ? 'it is' : 'they are'} part of, whatever ${one ? 'their' : 'the'} dates`} data-testid="event-part-choose">{over || others ? 'Another…' : 'Choose…'}</button>
      </span>
      {open && <PickList items={list} find="An event’s name" close={() => setOpen(false)} testId="event-part-list" pick={(key) => { setOpen(false); store.execute((wd) => putInList(wd, ids, { under: key })); }} />}
    </div>
  );
}

/** Where one with no date yet lies, as far as its place says it; and a date to begin from. */
export function lies(id: string): { says: string; near: Instant } | null {
  const at = mustLie(store.world!, id);
  if (!at) return null;
  const one = (e: EventRow) => `“${e.name}” (${says(e, true)})`, words = [at.from && `after ${one(at.from)}`, at.to && `before ${one(at.to)}`, at.within && `within ${one(at.within)}`].filter(Boolean);
  return { says: `By its place it lies ${words.join(', ')}.`, near: at.from ? endOf(at.from) ?? startOf(at.from) : at.within ? startOf(at.within) : startOf(at.to!) };
}
