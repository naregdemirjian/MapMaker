// What is set of a period (D658, D687): from when to when (its own dates, or those of two events it follows), its colour, how it
// looks, where it is shown. The same rows in the box it is made in and on its page.
import { useState, type ReactNode } from 'react';
import { addMs, compare, diffMs, fromStore, type Instant } from '../../core-time/index.ts';
import { chapterTree, isTheme } from '../../domain/chapters.ts';
import { periodDates, periodRows, PERIOD_COLORS, rowName, type Period } from '../../domain/periods.ts';
import { calendarNow } from '../calendar-now.ts';
import { eventsHere } from '../events-here.ts';
import { DateField } from '../inputs.tsx';
import { findByAnyWord } from '../name-match.ts';
import { ColourSquare } from '../panels/PropParts.tsx';
import { store } from '../store.ts';

type Change = (how: Partial<Period>) => void;
/** A row: what it is at the left, what is chosen at the right. */
const Field = ({ name, children }: { name: string; children: ReactNode }) => <div className="period-field"><span className="muted">{name}</span><div>{children}</div></div>;
/** Joined buttons, one of them on. */
function Choice<T extends string>({ of, value, pick, name, testId }: { of: ReadonlyArray<readonly [T, string]>; value: T; pick: (v: T) => void; name: string; testId: string }) {
  return <span className="seg" role="group" aria-label={name}>{of.map(([v, says]) => <button key={v} type="button" className={`small${v === value ? ' on' : ''}`} aria-pressed={v === value} onClick={() => { if (v !== value) pick(v); }} data-testid={`${testId}-${v}`}>{says}</button>)}</span>;
}

/** An end's other date: never before it, by keeping how long the period is. */
function moved(p: Period, side: 'start' | 'end', t: Instant): Partial<Period> {
  const long = diffMs(p.start, p.end), other = side === 'start' ? p.end : p.start, wrong = side === 'start' ? compare(t, other) >= 0 : compare(t, other) <= 0;
  return { [side]: t, ...(wrong ? { [side === 'start' ? 'end' : 'start']: addMs(t, side === 'start' ? long : -long) } : {}) };
}
/** The event an end follows, chosen from all of them; those around that end first. */
function EventChooser({ id, at, take, name, testId }: { id: string | undefined; at: Instant; take: (id: string | null) => void; name: string; testId: string }) {
  const cal = calendarNow(), all = eventsHere(), near = all.length > 12 ? all.map((x) => ({ x, d: Math.abs(x.start_day - at.day) })).sort((a, b) => a.d - b.d).slice(0, 8).map((o) => o.x).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms) : [];
  const opt = (e: (typeof all)[number]) => <option key={e.id} value={e.id}>{e.name} · {cal.format(fromStore(e.start_day, e.start_ms), 'year')}</option>;
  return (
    <select value={id ?? ''} onChange={(e) => take(e.target.value || null)} onKeyDown={(e) => findByAnyWord(e, (v) => take(v || null))} aria-label={name} title={`${name} (type any word of its name)`} data-testid={testId}>
      <option value="">A date of its own</option>
      {near.length ? <><optgroup label="Around this date">{near.map(opt)}</optgroup><optgroup label="All, in order">{all.map(opt)}</optgroup></> : all.map(opt)}
    </select>
  );
}

export function PeriodFields({ p, change, box = false }: { p: Period; change: Change; /** In the box it is made in: a row only where there are several. */ box?: boolean }) {
  const w = store.world!, cal = calendarNow(), events = eventsHere(), follows = !!(p.from || p.to), [some, setSome] = useState(false), only = p.on.length > 0 || some, rows = periodRows(w), tree = chapterTree(w);
  const follow = (how: Partial<Period>) => change({ ...how, ...periodDates(w, { ...p, ...how }) });
  /** Following, from the events nearest to where it begins and ends now. */
  const start = () => {
    const nearest = (t: Instant, end: boolean, but?: string) => events.reduce<{ id: string; far: number } | null>((m, e) => { if (e.id === but) return m; const far = Math.abs((end ? e.end_day ?? e.start_day : e.start_day) - t.day); return !m || far < m.far ? { id: e.id, far } : m; }, null)?.id;
    const a = nearest(p.start, false);
    follow({ from: a, to: nearest(p.end, true, a) ?? a });
  };
  const end = (side: 'start' | 'end') => {
    const key = side === 'start' ? 'from' : 'to', says = side === 'start' ? 'From' : 'To';
    return follows
      ? <span className="period-end"><EventChooser id={p[key]} at={p[side]} take={(id) => follow({ [key]: id ?? undefined })} name={side === 'start' ? 'The event it begins with' : 'The event it ends with'} testId={`period-${key}-event`} />{p[key] ? <span className="muted">{cal.format(p[side], 'day')}</span> : <DateField value={p[side]} onChange={(t) => { if (t) change(moved(p, side, t)); }} testId={`period-${key}`} />}</span>
      : <DateField value={p[side]} onChange={(t) => { if (t && compare(t, p[side]) !== 0) change(moved(p, side, t)); }} testId={`period-${says.toLowerCase()}`} />;
  };
  return (
    <div className="period-fields">
      <Field name={follows ? 'Begins with' : 'From – to'}>{follows ? end('start') : <span className="period-dates">{end('start')}<span className="muted">–</span>{end('end')}</span>}</Field>
      {follows && <Field name="Ends with">{end('end')}</Field>}
      {events.length > 0 && <Field name="Its dates"><Choice of={[['own', 'Its own'], ['events', 'Follow two events']]} value={follows ? 'events' : 'own'} pick={(v) => { if (v === 'events') start(); else change({ from: undefined, to: undefined }); }} name="Its dates" testId="period-dates" /></Field>}
      <Field name="Colour"><span className="period-colours" role="group" aria-label="Colour">
        {PERIOD_COLORS.map((c) => <button key={c} type="button" style={{ background: c }} aria-pressed={c === p.color.toLowerCase()} aria-label={c} title="This colour" onClick={() => change({ color: c })} data-testid={`period-colour-${c.slice(1)}`} />)}
        {!PERIOD_COLORS.includes(p.color.toLowerCase()) && <button type="button" style={{ background: p.color }} aria-pressed="true" aria-label={p.color} title="Its colour" />}
        <ColourSquare color={p.color} onPick={(color) => change({ color })} testId="period-colour" other /></span></Field>
      <hr />
      <Field name="At the top"><span className="period-top"><label className="check"><input type="checkbox" checked={p.named} onChange={(e) => change({ named: e.target.checked })} data-testid="period-named" /> Its name</label>
        <Choice of={[['thin', 'Thin line'], ['thick', 'Thick']]} value={p.line} pick={(line) => change({ line })} name="Its line" testId="period-line" /></span></Field>
      <Field name="At its ends"><Choice of={[['none', 'No lines'], ['solid', 'Solid'], ['dashed', 'Dashed']]} value={p.ends} pick={(ends) => change({ ends })} name="Lines down the timeline at its ends" testId="period-ends" /></Field>
      <Field name="Behind events"><Choice of={[['none', 'Nothing'], ['light', 'Light colour'], ['strong', 'Strong']]} value={p.behind} pick={(behind) => change({ behind })} name="Its colour behind the events" testId="period-behind" /></Field>
      {tree.length > 0 && <Field name="On">
        <Choice of={[['every', 'Every chapter'], ['some', 'Only some…']]} value={only ? 'some' : 'every'} pick={(v) => { setSome(v === 'some'); if (v === 'every' && p.on.length) change({ on: [] }); }} name="The chapters it is on" testId="period-on" />
        {only && <div className="group-checks period-chapters" data-testid="period-chapters">{tree.map(({ row: g, depth }) => (
          <label key={g.id} className="check" style={depth ? { paddingLeft: depth * 16 } : undefined}>
            <input type="checkbox" checked={p.on.includes(g.id)} data-testid={`period-on-${g.name}`} onChange={(e) => { setSome(true); change({ on: e.target.checked ? [...p.on.filter(Boolean), g.id] : p.on.filter((x) => x && x !== g.id) }); }} />
            <span className="swatch" style={{ background: g.color }} />{g.name}{isTheme(g) && <span className="muted"> · theme</span>}
          </label>))}</div>}
      </Field>}
      {(rows.length > 1 || (!box && rows[0].name)) && <Field name="In the row"><select value={p.row} onChange={(e) => change({ row: e.target.value })} aria-label="The row it stands in" data-testid="period-row">{rows.map((r) => <option key={r.id} value={r.id}>{rowName(r)}</option>)}</select></Field>}
      <hr />
      <label className="check"><input type="checkbox" checked={p.history} onChange={(e) => change({ history: e.target.checked })} data-testid="period-history" /> Also on History’s timeline</label>
      <label className="check"><input type="checkbox" checked={p.beside} onChange={(e) => change({ beside: e.target.checked })} data-testid="period-beside" /> Its name beside the date, while the date is in it</label>
    </div>
  );
}
