// A map's calendar (Stage 13, D149): the Gregorian, or one of its own, started from a template and changed in every
// part: its months, its leap years, the day its year 1 began, the hours of its day, its week and its eras. Only
// how dates are written, typed and chosen changes; the moments stored stay as they are.
import { DialogFrame, InlineDialog } from '../shell/DialogFrame.tsx';
import { useContext, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { keptKind } from '../drafts.ts';
import { useDraft, LeftOff } from './Kept.tsx';
import * as cmd from '../../domain/commands.ts';
import { calendarDefOf } from '../../world-model/world-settings.ts';
import { gregorian, instant, calendarOf, calendarProblems, CALENDAR_TEMPLATES, type CalendarDef } from '../../core-time/index.ts';
import { DateField, NumberField } from '../inputs.tsx';
import { Help } from './Help.tsx';

const copy = (d: CalendarDef): CalendarDef => JSON.parse(JSON.stringify(d)) as CalendarDef;

/**
 * The map's calendar, worked on as a draft and then used (D149): in its dialog (`onDone` closes it), or in the
 * Timeline studio's Calendar panel (D246), where it stays open.
 */
function CalendarBody({ onDone, onClose = { current: null } }: { onDone?: () => void; onClose?: { current: (() => void) | null } }) {
  // (D506, mapstudio-64) Opened in place in Properties: the narrow column's layout (a × for Remove).
  const narrow = useContext(InlineDialog) || !onDone;
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  const own = calendarDefOf(space);
  // (D496) The calendar being worked on is kept as it is changed, one for each map: closing the window, folding its
  // group in Properties or going to another tab loses nothing; it is there again when this is opened.
  const kept = useDraft<{ cal: CalendarDef | null }>('calendar', space.id, { cal: own ? copy(own) : null });
  const draft = kept.work.cal, changed = kept.changed;
  const setDraft = (cal: CalendarDef | null) => kept.set({ cal });
  const inline = useContext(InlineDialog);
  const problems = draft ? calendarProblems(draft) : [];
  const cal = draft && !problems.length ? calendarOf(draft) : null;
  const set = (patch: Partial<CalendarDef>) => setDraft(draft ? { ...draft, ...patch } : null);
  const month = (i: number, patch: Partial<CalendarDef['months'][number]>) => draft && set({ months: draft.months.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const era = (i: number, patch: Partial<CalendarDef['eras'][number]>) => draft && set({ eras: draft.eras.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
  const leap = draft?.leap;
  const start = (id: string) => {
    setFrom(id);
    if (id === 'gregorian') { setDraft(null); return; }
    const t = CALENDAR_TEMPLATES.find((x) => x.id === id);
    if (t) setDraft({ ...copy(t.def), id: `cal_${Date.now().toString(36)}` });
  };
  // (dialogs-42, D553) What it started from stays in view; a choice over typed work asks first (a note with its button).
  const [from, setFrom] = useState('');
  const pickStart = (id: string) => {
    if (!changed) { start(id); return; }
    const name = id === 'gregorian' ? 'the Gregorian calendar' : CALENDAR_TEMPLATES.find((x) => x.id === id)?.def.name ?? id;
    s.toast(`Start again from ${name}? The months, leap rules and eras typed here so far are replaced.`, 'info', { label: 'Start again', run: () => start(id) });
  };
  const num = (v: number | undefined) => (v === undefined ? '' : String(v));
  const optInt = (text: string) => (text.trim() === '' ? undefined : Math.round(Number(text)));
  /** The window closed (Close, ×, Escape, a click beside it): work not used stays kept, and a note says so. */
  const close = () => s.closeKept('calendar', space.id, changed);
  const use = (cal: CalendarDef | null) => { if (s.did((wd) => cmd.setMapCalendar(wd, space.id, cal))) { kept.set({ cal }); kept.done(); if (onDone) s.set({ dialog: null }); } };
  onClose.current = close;
  return (
    <>
        <LeftOff draft={kept} text="Where you left off: your changes to the calendar from before, not used on the map yet." again="Discard them" testId="calendar-left-off" />
        {/* (D530, mapstudio-35, -110) The explanation behind a ?; "Start from a known calendar" says what the choice gives. */}
        <label>Start from a known calendar<Help label="About the calendar">Dates on this map are written, typed and chosen in its calendar: on the timeline, in every date field, in shots and exports. Nothing stored changes, only how the moments are written. A known calendar chosen here gives the map a calendar of its own made from it, to change as you like.</Help>
          <select value={from} onChange={(e) => e.target.value && pickStart(e.target.value)} data-testid="calendar-template">
            <option value="">{draft ? 'Choose another…' : 'Choose…'}</option>
            <option value="gregorian">The Gregorian calendar (the usual)</option>
            {CALENDAR_TEMPLATES.map((t) => <option key={t.id} value={t.id} title={t.note}>{t.def.name}</option>)}
          </select>
        </label>
        {!draft ? <p data-testid="calendar-gregorian">This map uses the Gregorian calendar. Choose a calendar above to give it one of its own.</p> : (
          <div className="calendar-editor">
            <label>Name<input value={draft.name} onChange={(e) => set({ name: e.target.value })} data-testid="calendar-name" /></label>
            <h4>Months</h4>
            <table className="calendar-months">
              <thead><tr><th>Name</th><th>Short</th><th>Days</th><th title="Days more in a leap year">{narrow ? 'Extra in a leap year' : 'Extra days in a leap year'}</th><th /></tr></thead>
              <tbody>
                {draft.months.map((m, i) => (
                  <tr key={i}>
                    <td><input value={m.name} onChange={(e) => month(i, { name: e.target.value })} data-testid={`calendar-month-${i}`} /></td>
                    <td><input value={m.short ?? ''} placeholder={m.name.slice(0, 3)} onChange={(e) => month(i, { short: e.target.value || undefined })} className="short" /></td>
                    <td><NumberField value={m.days} min={0} max={1000} step={1} onCommit={(n) => month(i, { days: Math.round(n) })} testId={`calendar-days-${i}`} /></td>
                    <td><NumberField value={m.leapDays ?? 0} min={0} max={100} step={1} onCommit={(n) => month(i, { leapDays: Math.round(n) || undefined })} testId={`calendar-leap-${i}`} /></td>
                    <td><button className="small cal-remove" disabled={draft.months.length < 2} onClick={() => set({ months: draft.months.filter((_, j) => j !== i) })} title={`Remove ${m.name}`} aria-label={`Remove ${m.name}`}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="small" onClick={() => set({ months: [...draft.months, { name: `Month ${draft.months.length + 1}`, days: 30 }] })} data-testid="calendar-add-month">Add a month</button>
            <h4>Leap years</h4>
            <label className="check"><input type="checkbox" checked={!!leap} onChange={(e) => set({ leap: e.target.checked ? { every: 4 } : null })} data-testid="calendar-leap-on" /> Leap years, with the extra days above</label>
            {leap && (
              // (D530, dialogs-118) Each box its own short label, the sentence kept together line by line.
              <div className="calendar-leap" data-testid="calendar-leap-rule">
                <label className="inline">Every<input className="short" value={num(leap.every)} onChange={(e) => set({ leap: { ...leap, every: Math.max(1, Math.round(Number(e.target.value)) || 1) } })} data-testid="calendar-leap-every" />years</label>
                <label className="inline">except every<input className="short" value={num(leap.except)} placeholder="–" onChange={(e) => set({ leap: { ...leap, except: optInt(e.target.value) } })} />years</label>
                <label className="inline">but every<input className="short" value={num(leap.but)} placeholder="–" onChange={(e) => set({ leap: { ...leap, but: optInt(e.target.value) } })} />years</label>
                <label className="inline">counted from year<input className="short" value={num(leap.offset ?? 0)} onChange={(e) => set({ leap: { ...leap, offset: optInt(e.target.value) } })} /></label>
              </div>
            )}
            <h4>Days and weeks</h4>
            <div className="two">
              <label title="The day of the Gregorian calendar whose midnight begins year 1">Year 1 began on
                <DateField cal={gregorian} value={instant(draft.epochDay)} onChange={(t) => t && Number.isFinite(t.day) && set({ epochDay: t.day })} testId="calendar-epoch" />
                {/* (D520, dialogs-166) What the date is asked for, and in which calendar. */}
                <span className="muted small-text">A date in our usual calendar: the day this calendar's year 1 begins, which ties its dates to the history's.</span>
              </label>
              <label title="Hours in its day: a world turning faster or slower than the Earth">Hours in a day
                <NumberField value={draft.dayHours ?? 24} min={1} max={1000} step={1} onCommit={(n) => set({ dayHours: n === 24 ? undefined : n })} testId="calendar-hours" />
              </label>
            </div>
            <label title="The names of the days of its week, in order, separated by commas (none: no weeks)">Days of the week
              <input value={(draft.weekdays ?? []).join(', ')} onChange={(e) => { const w = e.target.value.split(',').map((x) => x.trim()).filter(Boolean); set({ weekdays: w.length ? w : undefined }); }} data-testid="calendar-weekdays" />
            </label>
            {!!draft.weekdays?.length && (
              <div className="calendar-week">
                <label className="check"><input type="checkbox" checked={!!draft.weeksByMonth} onChange={(e) => set({ weeksByMonth: e.target.checked || undefined })} /> The week begins again with each month</label>
                <label className="inline">Year 1 begins on a
                  <select value={draft.firstWeekday ?? 0} onChange={(e) => set({ firstWeekday: Number(e.target.value) })}>{draft.weekdays.map((d, i) => <option key={i} value={i}>{d}</option>)}</select>
                </label>
              </div>
            )}
            <h4>Eras</h4>
            {draft.eras.map((e, i) => (
              <div key={i} className="row-inline calendar-era">
                <input value={e.name} placeholder="Name" onChange={(ev) => era(i, { name: ev.target.value })} data-testid={`calendar-era-name-${i}`} />
                <input className="short" value={e.abbr} placeholder="Abbr." onChange={(ev) => era(i, { abbr: ev.target.value })} data-testid={`calendar-era-abbr-${i}`} />
                <span>from year</span><input className="short" value={String(e.start)} onChange={(ev) => era(i, { start: Math.round(Number(ev.target.value)) || 0 })} data-testid={`calendar-era-start-${i}`} />
                <label className="check" title="Its years written without the abbreviation (as 1203 for 1203 CE)"><input type="checkbox" checked={!!e.quiet} onChange={(ev) => era(i, { quiet: ev.target.checked || undefined })} /> Leave out {e.abbr.trim() || 'its short name'} after the year</label>
                <button className="small cal-remove" onClick={() => set({ eras: draft.eras.filter((_, j) => j !== i) })} title={`Remove ${e.name}`} aria-label={`Remove ${e.name}`}>×</button>
              </div>
            ))}
            <button className="small" onClick={() => set({ eras: [...draft.eras, { name: 'A new era', abbr: 'NE', start: (draft.eras[draft.eras.length - 1]?.start ?? 0) + 100 }] })} data-testid="calendar-add-era">Add an era</button>
            {draft.eras.length > 0
              ? <label>Years before the first era are written with<input value={draft.before} onChange={(e) => set({ before: e.target.value })} data-testid="calendar-before" /></label>
              : <label className="check"><input type="checkbox" checked={!!draft.yearZero} onChange={(e) => set({ yearZero: e.target.checked || undefined })} /> Count through a year zero (…, −1, 0, 1, …)</label>}
            {problems.length > 0 && <ul className="calendar-problems" data-testid="calendar-problems">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}
            {cal && (
              <p className="muted" data-testid="calendar-preview">
                The date viewed: <b>{cal.format(s.time, 'day')}</b> (Gregorian: {gregorian.format(s.time, 'day')}{cal.weekdays ? `; a ${cal.weekdays[cal.weekdayOf(s.time)!]}` : ''}). Its year 1 began on {gregorian.format(cal.fromCivil({ year: 1 }), 'day')}.
              </p>
            )}
          </div>
        )}
        {changed && <p className="muted small-note" data-testid="calendar-not-used">Changed, not used yet: the map keeps its calendar until you press {draft ? '“Use this calendar”' : '“Use the Gregorian calendar”'}. Your changes stay here meanwhile.</p>}
        {/* (D530, mapstudio-109) Kept in sight at the foot of the window or panel: nothing changes until it is pressed. */}
        <div className="modal-actions calendar-actions">
          {onDone && !inline && <button onClick={close} data-testid="calendar-close">Close</button>}
          {changed && <button onClick={kept.startAgain} data-testid="calendar-discard">Discard changes</button>}
          {own && <button onClick={() => use(null)} data-testid="calendar-use-gregorian">Use the Gregorian calendar</button>}
          {draft && <button className="primary" disabled={problems.length > 0 || !changed} onClick={() => use(draft)} data-testid="calendar-use">Use this calendar</button>}
        </div>
    </>
  );
}

// (D496) A calendar changed and not used: kept for its map; the note after closing opens the window again.
keptKind('calendar', {
  text: () => 'Your calendar changes are kept, not used yet',
  back: { label: 'Back to them', run: (target) => { store.openMap(target); store.set({ dialog: 'calendar', keptNote: null }); } },
  drop: 'Throw them away',
  brief: true,
});

export function CalendarDialog() {
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  // (×, Escape and a click beside close as the body's Close does: with the work kept.)
  const close = useRef<(() => void) | null>(null);
  return (
    <DialogFrame label="Calendar" title={<>Calendar of “{space.name}”</>} testId="calendar-dialog" wide className="calendar-dialog" onClose={() => (close.current ?? (() => s.set({ dialog: null })))()}>
      <CalendarBody onDone={() => s.set({ dialog: null })} onClose={close} />
    </DialogFrame>
  );
}

/** The Timeline studio's Calendar panel (D246): the map's calendar, changed in place and used without closing. */
export function CalendarPanel() {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  if (!space) return <div className="panel muted">No map.</div>;
  const own = calendarDefOf(space);
  // (Started afresh for another map. When the calendar used changes (used here, elsewhere, or undone), what is shown
  // follows it unless it is being changed: work not used is kept, D496.)
  return (
    <div className="panel calendar-panel" data-testid="calendar-panel">
      <div className="calendar-panel-title">Calendar of “{space.name}”: <b>{own?.name ?? 'Gregorian'}</b></div>
      <CalendarBody key={space.id} />
    </div>
  );
}
