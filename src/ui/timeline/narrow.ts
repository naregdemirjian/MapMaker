// What the List shows only some events of (D690): of a type or of several, in a chapter, with someone in them, in a stretch of
// time, by how far they are, or lately changed. It is asked and answered as in the Find window, so that it can be kept as
// one of the user's lists, and any of those be asked here. While the project is open only: opened again, it shows all.
import { useCallback, useMemo, useRef, useState } from 'react';
import { asks, askSays, plainAsk, savedLists, typesAsked, type Ask, type SavedList } from '../../domain/find.ts';
import { UNSORTED } from '../../domain/chapters.ts';
import type { Status } from '../../domain/status.ts';
import type { World } from '../../world-model/world.ts';
import { workLog } from '../diary.ts';
import { findNow, sameAsk } from '../find/find.ts';
import { useLand } from '../land.ts';
import type { Part } from '../find/Filters.tsx';
import { store, useLive } from '../store.ts';
import type { Typed } from './adding.ts';
import type { ColumnId } from './columns.ts';

/** What can be asked here, in the order it is offered. */
export type AskPart = Exclude<Part, 'kind' | 'sort' | 'where'>;
export const ASK_PARTS: readonly AskPart[] = ['type', 'chapter', 'who', 'when', 'status', 'changed'];
/** What a column's heading asks. */
export const PART_OF: Partial<Record<ColumnId, AskPart>> = { when: 'when', start: 'when', end: 'when', period: 'when', drawn: 'status', status: 'status', type: 'type', chapters: 'chapter', who: 'who', changed: 'changed' };

/** (Of events, in the List's own order: neither is asked here.) */
const bare = (a: Ask): Ask => plainAsk({ ...a, kind: undefined, sort: undefined });
/** What is asked, as Find asks it: of events. */
export const ofEvents = (a: Ask): Ask => (typesAsked(a).length ? bare(a) : { ...bare(a), kind: 'event' });
/** What is asked now (null: nothing, or this is not the List). */
export const askNow = (): Ask | null => (store.timelineAs === 'list' && store.pageNow() === 'timeline' ? store.timelineAsk : null);
export function askFor(a: Ask | null): void { const next = a && bare(a); store.set({ timelineAsk: next && asks(next) ? next : null }); }

/** The user's lists that say which events (not what is in view on the map: there is none here). */
export const listsHere = (w: World): SavedList[] => savedLists(w).filter((l) => (!l.ask.kind || l.ask.kind === 'event') && l.ask.where !== 'view');
export const isAsked = (l: SavedList, a: Ask | null): boolean => !!a && sameAsk(bare(l.ask), a);
/** What it is called before the user calls it something else. */
export const saysOf = (a: Ask, w: World): string => askSays(a, w, (t) => w.get('event_type', t)?.name ?? '?');

/** What a new event is by what the List is narrowed to: what that says plainly, so that it is one of them. */
export function madeAsked(): Pick<Typed, 'type' | 'status'> {
  const a = askNow(), types = a ? typesAsked(a) : [], at = a?.status;
  return { ...(types.length === 1 && store.world!.get('event_type', types[0]) ? { type: types[0] } : {}), ...(at && at !== 'undrawn' && at !== 'unsaid' ? { status: at as Status } : {}) };
}
/** And the chapter it goes into, where nothing nearer says (undefined: nothing does). */
export function chapterAsked(): string | null | undefined {
  const c = askNow()?.chapter, g = c && c !== UNSORTED ? store.world!.get('event_group', c) : undefined;
  return c === UNSORTED ? null : g && g.kind !== 'theme' ? g.id : undefined;
}

export interface Narrowed {
  /** Those shown: what answers, and what did when it was asked, or was written since; so that no line goes from under the hand. */
  ids: ReadonlySet<string>;
  /** Those that answer now. */
  now: ReadonlySet<string>;
}
/** The events the List is narrowed to (null: all of them). `again`: only those that answer now; `wrote`: these stay in sight. */
export function useNarrowed(on: boolean): { of: Narrowed | null; again: () => void; wrote: (ids: readonly string[]) => void } {
  const s = useLive(), a = on ? s.timelineAsk : null, land = useLand(!!a?.who?.length), w = s.world!, [n, turn] = useState(0);
  const key = a ? [w.serial, w.revision, s.branch, s.spaceId, s.engine?.revision, land?.changes.length, a.changed ? workLog().version : ''].join('|') : '';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => (a ? new Set(findNow(ofEvents(a), land, null).map((f) => f.id)) : null), [a, key]);
  const shown = useRef<{ ask: Ask; ids: ReadonlySet<string> } | null>(null);
  const of = useMemo((): Narrowed | null => {
    if (!a || !now) { shown.current = null; return null; }
    const had = shown.current?.ask === a ? shown.current.ids : null, ids = had ? new Set([...had, ...now]) : now;
    shown.current = { ask: a, ids };
    return { ids, now };
  }, [a, now, n]);
  const again = useCallback(() => { shown.current = null; turn((k) => k + 1); }, []);
  const wrote = useCallback((ids: readonly string[]) => { const at = shown.current; if (!at || ids.every((id) => at.ids.has(id))) return; shown.current = { ask: at.ask, ids: new Set([...at.ids, ...ids]) }; turn((k) => k + 1); }, []);
  return { of, again, wrote };
}
