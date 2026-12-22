// How long changes take (fifth feedback round, D86). While recording into an event: what each change
// recorded does (at once, spreads until the next one recorded, until the event ends, or over a set
// time) and how it spreads; kept on this computer. In the event's panel: how long each of its changes
// takes (until the event ends, until a date, or for a time from its own date).
import { Help } from './Help.tsx';
import { useStore } from '../store.ts';
import { saveRecordLength, type RecordLength, type RecordWhen, type LengthUnit } from '../record-length.ts';
import * as cmd from '../../domain/commands.ts';
import { parseJSON, effectTime, eventEnd, transitionEnd, type TransitionSpec } from '../../temporal-engine/engine.ts';
import { inTurn } from '../../domain/border-moves.ts';
import { compare, stepDate, type Instant } from '../../core-time/index.ts';
import type { EffectRow, EventRow } from '../../world-model/schema.ts';
import { fmt } from '../inputs.tsx';
import { ArrivalSelect, CountField, UNITS } from './ArrivalChoice.tsx';


/** In the recording bar: what each change recorded does. */
export function RecordLengthControls() {
  const s = useStore();
  const r = s.recordLength;
  const rec = s.recordEventId ? s.world?.get('event', s.recordEventId) : null;
  const set = (patch: Partial<RecordLength>) => { const next = { ...r, ...patch }; saveRecordLength(next); s.set({ recordLength: next }); };
  const noEnd = !!rec && rec.end_day === null;
  return (
    <span className="record-length" data-testid="record-length">
      <label className="inline">Each change
        <select value={r.when} onChange={(e) => set({ when: e.target.value as RecordWhen })} data-testid="record-when"
          title="How long each recorded change takes to spread.">
          <option value="instant" title="Automatic: it happens on its date; in a film it moves by itself and has arrived when the next change sets off.">arrives by itself (Automatic)</option>
          <option value="later" title="It moves, and arrives so much later than it would by itself.">arrives later by…</option>
          <option value="for" title="It moves, and arrives so long after its date.">arrives after…</option>
          <option value="next">spreads until the next one I record</option>
          <option value="event">spreads until the event ends</option>
          <option value="never" title="On its date, and it never moves, in a film either.">happens at once (it never moves)</option>
        </select>
      </label>
      {(r.when === 'for' || r.when === 'later') && <>
        <CountField value={r.n} onCommit={(n) => set({ n })} testId="record-for-n" />
        <select value={r.unit} onChange={(e) => set({ unit: e.target.value as LengthUnit })} data-testid="record-for-unit">
          {UNITS.map(([u, name]) => <option key={u} value={u}>{name}</option>)}
        </select>
      </>}
      {r.when !== 'instant' && r.when !== 'never' && (
        <label className="inline">as
          <select value={r.style} onChange={(e) => set({ style: e.target.value as RecordLength['style'] })} data-testid="record-style">
            <option value="border" title="Through the land from the country's border, as a front advancing">an advancing front</option>
            <option value="advance" title="Spreading through the land from where you start drawing">an expansion</option>
            <option value="dissolve" title="No front: the land changes hands in patches">a dissolve</option>
            <option value="fade">a fade</option>
          </select>
        </label>
      )}
      {noEnd && (r.when === 'event' || r.when === 'next') && <span className="muted-red"><Help text={r.when === 'event' ? 'Changes happen at once; give the event an end date in its panel.' : 'The last change happens at once; give the event an end date in its panel.'} /></span>}
    </span>
  );
}

/** When a change spreads, written out ("1 January 1964 to 1 January 1966"); null for one that happens at once. */
export function changeSpanText(f: EffectRow, ev: EventRow): string | null {
  const spec = parseJSON<TransitionSpec | null>(f.transition, null);
  if (!spec || spec.style === 'instant') return null;
  const start = effectTime(f, ev), end = transitionEnd(spec, start, ev);
  // (D9002) Timed in turn, with no length of its own: it arrives when the change that follows on from it sets off.
  if (!spec.until && !spec.for && inTurn(spec.inTurn) && end && compare(end, start) > 0) return `from ${fmt(start)}, until the change that follows on from it (at the latest ${fmt(end)})`;
  return `${end && compare(end, start) > 0 ? `${fmt(start)} to ${fmt(end)}` : `at once on ${fmt(start)}`}${spec.next ? ' (until the next change recorded)' : ''}`;
}

/** In a change's Properties: when it arrives (D86; D9005: the same choices as the box at its border, Automatic first). */
export function ChangeLength({ f }: { f: EffectRow; ev: EventRow }) {
  return <ArrivalSelect ids={[f.id]} />;
}
