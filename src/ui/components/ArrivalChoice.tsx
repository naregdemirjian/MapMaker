// When a change's border move arrives, chosen (docs/research/borders/PLAN.md, section 6; D9005): the same choices in
// the box at a border clicked (rows), in the change's panel (a list), and their notes. Automatic first.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { compare, stepDate, fromStore, toStore, type Instant } from '../../core-time/index.ts';
import { byHand, type Arrival, type ArrivalUnit } from '../../domain/border-arrival.ts';
import { moveInfo, setArrival, setAlone, setKeep, setRoutine, notesOf, waitsBehind, useSeenNotes, heldNotes, changeName, type MoveInfo } from '../border-move-ui.ts';
import { DateField, fmt } from '../inputs.tsx';
import { Icon } from './Icon.tsx';

export const UNITS: Array<[ArrivalUnit, string]> = [['day', 'days'], ['month', 'months'], ['year', 'years']];

/**
 * A whole number field saved when left or on Enter. `chosen`: what it shows is in force. Where it is not (a number
 * offered: "Later by 2 months"), Enter on the number as it stands, or typing the same one, chooses it (D9014).
 */
export function CountField({ value, onCommit, testId, chosen = true }: { value: number; onCommit: (n: number) => void; testId: string; chosen?: boolean }) {
  const [text, setText] = useState(String(value)), typed = useRef(false);
  useEffect(() => setText(String(value)), [value]);
  const commit = (t: string, meant: boolean) => { const n = Math.round(Number(t)); typed.current = false; if (n >= 1 && (n !== value || (meant && !chosen))) onCommit(n); else setText(String(value)); };
  // (A step of the arrows or a drag, D228, takes effect at once; typing on Enter or on leaving.)
  return <input className="count" type="number" min={1} step={1} value={text} onClick={(e) => e.stopPropagation()} onChange={(e) => { typed.current = true; setText(e.target.value); if (!(e.nativeEvent as Event & { inputType?: string }).inputType) commit(e.target.value, true); }} onBlur={() => commit(text, typed.current)} onKeyDown={(e) => { if (e.key === 'Enter') commit(text, true); }} data-testid={testId} />;
}

/** The lengths last asked for, offered again (for this visit). */
const last: { later: { n: number; unit: ArrivalUnit }; for: { n: number; unit: ArrivalUnit } } = { later: { n: 2, unit: 'month' }, for: { n: 1, unit: 'year' } };

/** What these choices are about: the changes, the first one's reading, and how to set them all. */
function useArrival(ids: string[]) {
  const s = useStore();
  const info = ids.length ? moveInfo(s, ids[0]) : null;
  const a: Arrival = info?.arrival ?? { kind: 'auto' };
  const later = a.kind === 'later' ? { n: a.n, unit: a.unit } : last.later;
  const after = a.kind === 'for' ? { n: a.n, unit: a.unit } : last.for;
  const set = (next: Arrival) => {
    if (next.kind === 'later') last.later = { n: next.n, unit: next.unit };
    if (next.kind === 'for') last.for = { n: next.n, unit: next.unit };
    setArrival(ids, next);
  };
  const untilOf = (i: MoveInfo): Instant => (compare(i.end, i.t) > 0 ? i.end : stepDate(i.t, 'year', 1));
  // (Several changes: whether they all say the same.)
  const said = JSON.stringify(a);
  const mixed = ids.some((id) => { const i = moveInfo(s, id); return !!i && JSON.stringify(i.arrival) !== said; });
  return { s, info, a, later, after, set, untilOf, mixed };
}

/** In words: when a change arrives, and why. */
export function arrivalWords(i: MoveInfo): string {
  const a = i.arrival, lasts = compare(i.end, i.t) > 0;
  if (a.kind === 'never') return `at once on ${fmt(i.t)}; it never moves, in a film either`;
  if (a.kind === 'auto' && !i.moving) return `on its date, ${fmt(i.t)}; in a film it moves by itself and has arrived when the next change sets off`;
  if (!lasts) return `at once on ${fmt(i.t)}${a.kind === 'auto' ? ' (its event has no end: give it one, or say how long it takes)' : ''}`;
  if (a.kind === 'auto') return i.turn ? `from ${fmt(i.t)}, until the change that follows on from it (at the latest ${fmt(i.end)})` : `${fmt(i.t)} to ${fmt(i.end)}`;
  if (a.kind === 'later') return `${fmt(i.t)} to ${fmt(i.end)}${compare(i.automatic, i.t) > 0 ? ` (by itself: ${fmt(i.automatic)})` : ''}`;
  return `${fmt(i.t)} to ${fmt(i.end)}`;
}

/** The tick "a later change may not cut it short": for a length set by hand. */
function KeepTick({ ids, info, row }: { ids: string[]; info: MoveInfo; row?: boolean }) {
  const hand = byHand(info.arrival);
  const why = !hand ? 'For a length you set (later by, after, on a date).' : !info.turn ? 'This change was made before the new routine: tick "Moves the new way" in its panel first.' : 'Off: it is sped up to have arrived when the change that follows on from it sets off.';
  const able = hand && info.turn;
  const tick = <input type="checkbox" checked={able && info.keeps} disabled={!able} onChange={(e) => setKeep(ids, e.target.checked)} data-testid={row ? 'move-keep' : 'change-keep'} />;
  return <label className={row ? 'move-row tick' : 'inline'} title={why} style={able ? undefined : { opacity: 0.5 }}>{tick} A later change may not cut it short</label>;
}

/** In the box at the border: the choices as rows, with the day each one gives. */
export function ArrivalRows({ ids }: { ids: string[] }) {
  const { info, a, later, after, set, untilOf, mixed } = useArrival(ids);
  if (!info) return null;
  const one = ids.length === 1;
  const row = (kind: Arrival['kind'], pick: () => void, body: React.ReactNode, day: string | null, testId: string) => (
    <div className={`move-row${a.kind === kind ? ' on' : ''}`} role="menuitemradio" aria-checked={a.kind === kind} tabIndex={0} onClick={pick} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) pick(); }} data-testid={testId}>
      <span className="menu-check">{a.kind === kind && <Icon name="check" size={12} />}</span>
      <span className="move-what">{body}</span>
      {one && day && <span className="menu-key">{day}</span>}
    </div>
  );
  const units = (value: ArrivalUnit, on: (u: ArrivalUnit) => void, testId: string) => (
    <select value={value} onClick={(e) => e.stopPropagation()} onChange={(e) => on(e.target.value as ArrivalUnit)} data-testid={testId}>{UNITS.map(([u, name]) => <option key={u} value={u}>{name}</option>)}</select>
  );
  const autoDay = compare(info.automatic, info.t) > 0 ? fmt(info.automatic) : 'on its date';
  return (
    <>
      {row('auto', () => set({ kind: 'auto' }), 'Automatic', autoDay, 'move-auto')}
      {row('later', () => set({ kind: 'later', ...later }), <>Later by <CountField value={later.n} onCommit={(n) => set({ kind: 'later', n, unit: later.unit })} chosen={a.kind === 'later' && !mixed} testId="move-later-n" /> {units(later.unit, (unit) => set({ kind: 'later', n: later.n, unit }), 'move-later-unit')}</>, fmt(stepDate(info.automatic, later.unit, later.n)), 'move-later')}
      {row('for', () => set({ kind: 'for', ...after }), <>After <CountField value={after.n} onCommit={(n) => set({ kind: 'for', n, unit: after.unit })} chosen={a.kind === 'for' && !mixed} testId="move-for-n" /> {units(after.unit, (unit) => set({ kind: 'for', n: after.n, unit }), 'move-for-unit')}</>, fmt(stepDate(info.t, after.unit, after.n)), 'move-for')}
      {row('until', () => { if (a.kind !== 'until') set({ kind: 'until', until: toStore(untilOf(info)) }); }, a.kind === 'until'
        ? <span onClick={(e) => e.stopPropagation()}>On <DateField value={fromStore(a.until[0], a.until[1])} onChange={(t: Instant | null) => t && set({ kind: 'until', until: toStore(t) })} testId="move-until-date" /></span>
        : 'On a date…', null, 'move-until')}
      {row('never', () => set({ kind: 'never' }), 'At once (it never moves)', null, 'move-never')}
      <hr />
      <KeepTick ids={ids} info={info} row />
    </>
  );
}

/** In the change's panel: the same choices as a list, the tick, and when it arrives in words. `ids`: all the changes chosen together. */
export function ArrivalSelect({ ids }: { ids: string[] }) {
  const { info, a: first, later, after, set, untilOf, mixed } = useArrival(ids);
  if (!info) return null;
  const many = ids.length > 1;
  // (The list's values are those the panel had before the overhaul, D86, with the new ones beside them.)
  const value = mixed ? 'mixed' : first.kind === 'auto' ? 'event' : first.kind;
  const a: Arrival = mixed ? { kind: 'auto' } : first;
  const choose = (k: string) => {
    if (k === value) return;
    if (k === 'event') set({ kind: 'auto' });
    else if (k === 'later') set({ kind: 'later', ...later });
    else if (k === 'for') set({ kind: 'for', ...after });
    else if (k === 'until') set({ kind: 'until', until: toStore(untilOf(info)) });
    else if (k === 'never') set({ kind: 'never' });
  };
  return (
    <span className="change-length">
      <label className="inline">{many ? 'Arrive' : 'Arrives'}
        <select value={value} onChange={(e) => choose(e.target.value)} data-testid={many ? 'changes-length' : 'change-length'} title="When the change has arrived. Automatic: by itself, before the change that follows on from it sets off.">
          {mixed && <option value="mixed">(they differ)</option>}
          <option value="event">Automatic</option>
          <option value="later">Later by…</option>
          <option value="for">After…</option>
          <option value="until">On a date…</option>
          <option value="never">At once (it never moves)</option>
        </select>
      </label>
      {a.kind === 'later' && <>
        <CountField value={a.n} onCommit={(n) => set({ kind: 'later', n, unit: a.unit })} testId="change-later-n" />
        <select value={a.unit} onChange={(e) => set({ kind: 'later', n: a.n, unit: e.target.value as ArrivalUnit })} data-testid="change-later-unit">{UNITS.map(([u, name]) => <option key={u} value={u}>{name}</option>)}</select>
        <span className="muted">than by itself</span>
      </>}
      {a.kind === 'for' && <>
        <CountField value={a.n} onCommit={(n) => set({ kind: 'for', n, unit: a.unit })} testId="change-for-n" />
        <select value={a.unit} onChange={(e) => set({ kind: 'for', n: a.n, unit: e.target.value as ArrivalUnit })} data-testid="change-for-unit">{UNITS.map(([u, name]) => <option key={u} value={u}>{name}</option>)}</select>
      </>}
      {a.kind === 'until' && <DateField value={fromStore(a.until[0], a.until[1])} onChange={(t: Instant | null) => t && set({ kind: 'until', until: toStore(t) })} testId="change-until" />}
      {!many && <span className="muted" data-testid="change-span">{arrivalWords(info)}</span>}
      {byHand(a) && <KeepTick ids={ids} info={info} />}
      {many && <span className="muted" data-testid="change-many">One arrival for all {ids.length} changes chosen.</span>}
    </span>
  );
}

/** In the change's panel: a change recorded as moving, switched to the new routine by hand, and back. */
export function RoutineTick({ id }: { id: string }) {
  const s = useStore();
  const info = moveInfo(s, id);
  if (!info || !info.moving) return null;
  return (
    <span className="change-length">
      <label className="inline" title="On: it arrives before the change that follows on from it sets off, starts from the border its owner holds, and overlapping moves are drawn in layers. Off: drawn as it was before these were built.">
        <input type="checkbox" checked={info.turn} onChange={(e) => setRoutine(id, e.target.checked)} data-testid="change-routine" /> Moves the new way
      </label>
      {!info.turn && <span className="muted" data-testid="change-routine-note">Made before border moves were rebuilt: it is drawn exactly as it was. Tick to have it timed and started by the new routine; untick to go back.</span>}
    </span>
  );
}

/** The notes on a change, in place of glitches (`face`: the parcel of its land clicked). Nothing when there are none. */
export function MoveNotes({ id, row, face }: { id: string; row?: boolean; face?: number }) {
  const s = useStore();
  const picture = useSeenNotes();
  const notes = notesOf(s, id, picture, face), waits = waitsBehind(s, id, picture);
  if (!notes.length && !waits) return null;
  return (
    <>
      {notes.length > 0 && <div className={row ? 'move-notes row' : 'move-notes'} data-testid="move-notes">{notes.map((n, i) => <div key={i} className="move-note">{n}</div>)}</div>}
      {waits && <label className={row ? 'move-row tick' : 'inline'} title="On: it does not wait behind the longer move beside it; it goes by itself and arrives on its own date. Off: it waits at that border, so land falls there only when the land before it has."><input type="checkbox" checked={!!s.engine?.goesAlone(id)} onChange={(e) => setAlone([id], e.target.checked)} data-testid={row ? 'move-alone' : 'change-alone'} /> On its own date instead, without waiting</label>}
    </>
  );
}

/** In the list of the history's problems: the notes of border moves that hold whatever date is shown. Not problems: said, so nothing surprises. */
export function HeldNotesList() {
  const s = useStore();
  const notes = heldNotes(s);
  if (!notes.length) return null;
  return (
    <div data-testid="border-move-notes">
      <div className="muted" style={{ margin: '10px 0 4px' }}>Border moves: notes (nothing to mend)</div>
      {notes.map((n) => (
        <div key={n.effectId} className="conflict meant" data-testid="border-move-note">
          <div><b>A length you set</b> · {changeName(s, n.effectId)}</div>
          <div className="muted">{n.text}</div>
          <div className="buttons"><button onClick={() => s.set({ selection: { kind: 'change', id: n.effectId }, time: n.at })}>Show the change</button></div>
        </div>
      ))}
    </div>
  );
}
