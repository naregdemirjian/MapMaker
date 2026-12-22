// Event types in the interface (Stage 3, D75): the "Event types" dialog and the Timeline studio's Types panel (make,
// copy, rename, colour, default spreading and length, delete: EventTypesBody, D241), the type chooser used for events,
// and the type's colour dot.
import { useState } from 'react';
import { useStore } from '../store.ts';
import * as types from '../../domain/event-types.ts';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { HelpNote } from './Help.tsx';
import { Icon } from './Icon.tsx';

/** The colour of a type as a small square (nothing when the type has no colour of its own). */
export function TypeDot({ typeId }: { typeId: string }) {
  const s = useStore();
  const c = s.world ? types.typeColor(s.world, typeId) : undefined;
  return c ? <span className="swatch" style={{ background: c }} title={s.world!.get('event_type', typeId)?.name} /> : null;
}

/** Choosing an event's type. */
export function TypeSelect({ value, onChange, testId }: { value: string; onChange: (id: string) => void; testId?: string }) {
  const s = useStore();
  const list = types.eventTypes(s.world!);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId}>
      {list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      {!list.some((t) => t.id === value) && <option value={value}>Event</option>}
    </select>
  );
}

function LengthField({ value, onChange, testId }: { value: types.EventLength | null | undefined; onChange: (v: types.EventLength | null) => void; testId: string }) {
  const [n, setN] = useState(value ? String(value.n) : '');
  const unit = value?.unit ?? 'year';
  const commit = (text: string, u: types.LengthUnit) => {
    const k = Number(text);
    onChange(text.trim() && k > 0 ? { n: Math.round(k), unit: u } : null);
  };
  return (
    <span className="type-length">
      <input type="number" min={1} placeholder="at once" title="How long its new events last; empty: a moment" value={n} onChange={(e) => { setN(e.target.value); if (!(e.nativeEvent as Event & { inputType?: string }).inputType) commit(e.target.value, unit); }} onBlur={() => commit(n, unit)} onKeyDown={(e) => e.key === 'Enter' && commit(n, unit)} data-testid={`${testId}-n`} />
      <select value={unit} disabled={!String(n).trim()} onChange={(e) => commit(n, e.target.value as types.LengthUnit)} data-testid={`${testId}-unit`}>
        <option value="day">days</option><option value="month">months</option><option value="year">years</option>
      </select>
    </span>
  );
}

/** The event types, made, copied, renamed, coloured, set and deleted: the dialog's and the Types panel's (`compact`). */
export function EventTypesBody({ compact }: { compact?: boolean }) {
  const s = useStore();
  const w = s.world!;
  const [newName, setNewName] = useState('');
  const [openIds, setOpenIds] = useState<string[]>([]);
  const counts = types.eventsByType(w);
  const create = () => {
    if (!newName.trim()) return;
    if (s.execute((wd) => types.createEventType(wd, newName))) setNewName('');
  };
  return (
    <>
      <HelpNote id={compact ? 'types-panel' : 'types'} times={compact ? 1 : 3}><p className="muted">A type is a template for its events: their colour on the timeline and in the lists, how land
        drawn into them changes hands over the event's time (all at once, from the border, from where you started, in patches, or
        fading in), and how long a new one lasts. You can still change each event.</p></HelpNote>
      <div className={`type-table ${compact ? 'compact' : ''}`}>
        {!compact && <div className="type-row head"><span>Colour</span><span>Name</span><span title="How land drawn into its events changes hands over the event's time">How drawn land changes hands</span><span>A new one lasts</span><span>Events</span><span /></div>}
        {types.eventTypes(w).map((t) => {
          const st = types.typeSettings(t);
          const fixed = types.FIXED_TYPES.has(t.id);
          const n = counts.get(t.id) ?? 0;
          // (D576, timeline-78) In the Types tab each type is one line, its colour and name; a click opens its settings.
          if (compact && !openIds.includes(t.id)) return (
            <button key={t.id} className="type-line" onClick={() => setOpenIds([...openIds, t.id])} title="Its settings: colour, name, spreading, length" aria-expanded="false" data-testid={`type-row-${t.name}`}>
              <span className={`swatch${types.typeColor(w, t.id) ? '' : ' unset'}`} style={{ background: types.typeColor(w, t.id) ?? 'transparent' }} /><span className="type-line-name">{t.name}</span><span className="muted">{n}</span><span className="muted" aria-hidden="true"><Icon name="right" size={12} /></span>
            </button>
          );
          return (
            <div key={t.id} className={`type-row ${compact ? 'open' : ''}`} data-testid={`type-row-${t.name}`}>
              {compact && <button className="type-line" onClick={() => setOpenIds(openIds.filter((x) => x !== t.id))} aria-expanded="true" title="Fold its settings" data-testid={`type-fold-${t.name}`}>
                <span className={`swatch${types.typeColor(w, t.id) ? '' : ' unset'}`} style={{ background: types.typeColor(w, t.id) ?? 'transparent' }} /><span className="type-line-name">{t.name}</span><span className="muted">{n}</span><span className="muted" aria-hidden="true"><Icon name="down" size={12} /></span>
              </button>}
              <span className="type-color">
                <input type="color" className={types.typeColor(w, t.id) ? '' : 'unset'} value={types.typeColor(w, t.id) ?? '#4f7ca8'} title={types.typeColor(w, t.id) ? 'Colour on the timeline and in the lists' : 'No colour of its own yet (drawn in the usual blue): click to choose one'} onChange={(e) => s.execute((wd) => types.updateEventType(wd, t.id, { color: e.target.value }))} data-testid={`type-color-${t.name}`} />
                {st.color && <button className="small link icon-only" title={types.BUILTIN_TYPE_COLORS[t.id] ? 'Back to its ready-made colour' : 'No colour of its own (the usual blue)'} onClick={() => s.execute((wd) => types.updateEventType(wd, t.id, { color: null }))}><Icon name="close" size={12} /></button>}
              </span>
              <input key={t.name} defaultValue={t.name} onBlur={(e) => { const v = e.target.value; if (v.trim() && v.trim() !== t.name) { if (s.execute((wd) => types.updateEventType(wd, t.id, { name: v })) === undefined) e.target.value = t.name; } else e.target.value = t.name; }}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} data-testid={`type-name-${t.name}`} />
              <label className="type-spread">{compact && <span className="muted small-note">Drawn land changes hands</span>}<select value={st.spread ?? ''} onChange={(e) => s.execute((wd) => types.updateEventType(wd, t.id, { spread: (e.target.value || null) as types.Spread | null }))} title="How land drawn into its events changes hands over the event's time" data-testid={`type-spread-${t.name}`}>
                <option value="">You choose for each event</option>
                {types.SPREADS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select></label>
              <label className="type-lasts">{compact && <span className="muted small-note">A new one lasts</span>}<LengthField key={`${t.id}:${st.length?.n ?? ''}:${st.length?.unit ?? ''}`} value={st.length} onChange={(v) => { const cur = st.length ?? null; if (JSON.stringify(cur) !== JSON.stringify(v)) s.execute((wd) => types.updateEventType(wd, t.id, { length: v })); }} testId={`type-length-${t.name}`} /></label>
              <span className="muted" title="Its events">{compact ? `${n} event${n === 1 ? '' : 's'}` : n}</span>
              <span className="type-actions">
                {!fixed && <button className="small danger" onClick={() => {
                  if (s.execute((wd) => types.deleteEventTypes(wd, [t.id])) === undefined) return;
                  if (n) s.result(`Deleted the type "${t.name}": its ${n === 1 ? 'event is now a plain event' : `${n} events are now plain events`}.`, { label: 'Undo', run: () => s.undo() });
                }} data-testid={`type-delete-${t.name}`}>Delete</button>}
                {fixed && <span className="muted small-note" title="Every event without a type of its own is a plain event, so this type cannot be deleted" data-testid={`type-kept-${t.name}`}>kept</span>}
                {/* (D576, timeline-78) Copy last on every row, so Delete always stands in one place. */}
                <button className="small" title="A copy of this type to change" onClick={() => s.execute((wd) => types.copyEventType(wd, t.id))} data-testid={`type-copy-${t.name}`}>Copy</button>
              </span>
            </div>
          );
        })}
      </div>
      <div className="group-new">
        <input placeholder="New type, e.g. Siege" title="Name a new type, e.g. Siege, Coronation, Plague" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} data-testid="new-type-name" />
        <button className="small" onClick={create} disabled={!newName.trim()} data-testid="new-type-create">+ Type</button>
      </div>
    </>
  );
}

export function EventTypesDialog() {
  const s = useStore();
  const close = () => s.set({ dialog: null });
  useEscapeCloses(close);
  return (
    <div className="modal-back" onPointerDown={(ev) => ev.target === ev.currentTarget && close()}>
      <div className="modal wide types" role="dialog" aria-label="Event types" data-testid="event-types-dialog">
        <div className="modal-head"><h2>Event types</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        <EventTypesBody />
        <div className="modal-actions"><button onClick={close}>Close</button></div>
      </div>
    </div>
  );
}
