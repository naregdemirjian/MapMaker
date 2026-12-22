// What a sign or an event on History's timeline changed of the land (D656, D677): said on a small card beside the pointer, and
// lit on the map while it is there.
import { useLayoutEffect, useRef } from 'react';
import { compare, type Instant } from '../../core-time/index.ts';
import { eventFacts } from '../../domain/event-table.ts';
import type { LandChange, LandLedger, LandMove } from '../../domain/land-ledger.ts';
import { sayWhen } from '../../domain/plan-time.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { calendarNow } from '../calendar-now.ts';
import { landWords } from '../land.ts';
import { movesOf, nameOf, type LitChange } from '../lit-change.ts';
import { store } from '../store.ts';
import type { LandSign } from './bands.ts';
import { datesOf } from './moves.ts';

export interface CardSays { title: string; when: string; lines: string[]; foot: string; lit: LitChange | null }
/** (Lines of land that changed hands, before "and N more".) */
const LINES = 4;

const byEvent = new WeakMap<LandLedger, Map<string, LandChange[]>>();
/** What an event changed of the land, moment by moment. */
export function changesOfEvent(land: LandLedger | null, id: string): LandChange[] {
  if (!land) return [];
  let all = byEvent.get(land);
  if (!all) { byEvent.set(land, (all = new Map())); for (const c of land.changes) { const l = all.get(c.eventId); if (l) l.push(c); else all.set(c.eventId, [c]); } }
  return all.get(id) ?? [];
}
/** The change a sign stands for first: the one with the most land. */
export const mainOf = (s: LandSign) => s.marks.reduce((a, b) => (b.gained + b.lost > a.gained + a.lost ? b : a));

const some = (lines: string[]): string[] => (lines.length > LINES + 1 ? [...lines.slice(0, LINES), `and ${lines.length - LINES} more`] : lines);
function light(moves: LandMove[], when: string): LitChange | null {
  if (!moves.length) return null;
  const m = moves[0], more = moves.length - 1;
  return { faces: moves.flatMap((x) => x.faces), says: `${landWords(m.area)} · ${m.from ? nameOf(m.from) : 'nobody’s'} → ${nameOf(m.to)}${more ? ` and ${more} more` : ''} · ${when}` };
}
/** `parcel`: whether one of the ground is on the map in view (null: not known). */
const foot = (moves: LandMove[], parcel: ((f: number) => boolean) | null, one: boolean): string => {
  const seen = !moves.length || !parcel || moves.some((m) => m.faces.some(parcel)), drag = one ? 'drag to move it in time' : 'closer in to see them apart';
  return !moves.length ? drag[0].toUpperCase() + drag.slice(1) : seen ? `Shown on the map · ${drag}` : 'Outside the part of the map shown · double-click: go there';
};

/** A sign of a country's gain or loss. */
export function signSays(id: string, sign: LandSign, parcel: ((f: number) => boolean) | null): CardSays {
  const cal = calendarNow(), changes = sign.marks.map((m) => m.change), main = mainOf(sign), moves = movesOf(changes), n = sign.marks.length;
  const last = sign.marks.reduce<Instant>((a, m) => (compare(m.end, a) > 0 ? m.end : a), main.end), first = sign.marks[0].t, when = sayWhen(first, compare(last, first) > 0 ? last : null, cal);
  const ev = isBaseEvent(main.change.eventId) ? null : store.world!.get('event', main.change.eventId), others = new Set(changes.map((c) => c.eventId)).size - 1;
  const lines = moves.flatMap((m) => (m.to === id ? [`+${landWords(m.area)} ${m.from ? `from ${nameOf(m.from)}` : 'that was nobody’s'}`] : m.from === id ? [`−${landWords(m.area)} ${m.to ? `to ${nameOf(m.to)}` : 'left to nobody'}`] : []));
  const own = moves.filter((m) => m.to === id || m.from === id);
  return { title: `${ev?.name ?? 'A change without an event'}${others > 0 ? ` and ${others} more` : ''}`, when, lines: some(lines), foot: foot(own, parcel, n === 1), lit: light(own, when) };
}

export function eventSays(id: string, land: LandLedger | null, parcel: ((f: number) => boolean) | null): CardSays | null {
  const ev = store.world!.get('event', id), at = datesOf(id);
  if (!ev || !at) return null;
  const when = sayWhen(at.start, at.end, calendarNow()), moves = movesOf(changesOfEvent(land, id)), drawn = eventFacts(store.world!).has(id);
  const lines = moves.map((m) => (m.to ? `${nameOf(m.to)}: +${landWords(m.area)} ${m.from ? `from ${nameOf(m.from)}` : 'that was nobody’s'}` : `${nameOf(m.from)}: −${landWords(m.area)} left to nobody`));
  return { title: ev.name, when, lines: drawn ? some(lines) : ['Nothing drawn into it yet'], foot: foot(moves, parcel, true), lit: light(moves, when) };
}

/** The card, `x`, `y` where the pointer is in the window. */
export function ChangeCard({ x, y, says }: { x: number; y: number; says: CardSays }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // (Under the pointer; over it where there is no room.)
    const e = el.current!, under = y + 18;
    e.style.left = `${Math.max(8, Math.min(window.innerWidth - e.offsetWidth - 8, x + 12))}px`;
    e.style.top = `${under + e.offsetHeight + 8 <= window.innerHeight ? under : Math.max(8, y - e.offsetHeight - 12)}px`;
  });
  return (
    <div className="ht-card" ref={el} data-testid="ht-card">
      <div className="ht-card-head"><b>{says.title}</b>{says.when && <span className="muted">{says.when}</span>}</div>
      {says.lines.map((l, i) => <div key={i}>{l}</div>)}
      <div className="muted">{says.foot}</div>
    </div>
  );
}
