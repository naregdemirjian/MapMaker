// The events chosen moved together by so many days, months or years, each as long as it was (D242, D688): from their menu
// and the timeline's ☰.
import { useState } from 'react';
import * as cmd from '../../domain/commands.ts';
import { calendarNow } from '../calendar-now.ts';
import { useStore } from '../store.ts';
import { Modal } from './Dialogs.tsx';

type Unit = 'day' | 'month' | 'year';
let last: { n: string; unit: Unit; later: boolean } = { n: '1', unit: 'year', later: true };

export function MoveEventsDialog() {
  // (A minus typed counts too: the other way.)
  const s = useStore(), ids = s.chosen('event'), [by, setBy] = useState(last), n = Math.round(Number(by.n)), good = ids.length > 0 && Number.isFinite(n) && n !== 0;
  const set = (patch: Partial<typeof by>) => setBy((was) => (last = { ...was, ...patch })), close = () => s.set({ dialog: null });
  const move = () => { if (good && s.did((w) => cmd.shiftEvents(w, ids, by.unit, by.later ? n : -n, calendarNow()))) close(); };
  return (
    <Modal title={ids.length === 1 ? `Move “${s.world?.get('event', ids[0])?.name}”` : `Move ${ids.length} events`} onClose={close} testId="move-events">
      <div className="move-by" onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); move(); } }}>
        <input type="number" autoFocus min={1} step={1} value={by.n} onChange={(e) => set({ n: e.target.value })} aria-label="By how many" data-testid="move-n" />
        <select value={by.unit} onChange={(e) => set({ unit: e.target.value as Unit })} aria-label="Days, months or years" data-testid="move-unit"><option value="day">days</option><option value="month">months</option><option value="year">years</option></select>
        <span className="seg"><button className={by.later ? 'on' : ''} aria-pressed={by.later} onClick={() => set({ later: true })} data-testid="move-later">Later</button><button className={by.later ? '' : 'on'} aria-pressed={!by.later} onClick={() => set({ later: false })} data-testid="move-earlier">Earlier</button></span>
      </div>
      <p className="muted">Each stays as long as it is, and what is drawn in it goes with it.</p>
      <div className="modal-actions"><button onClick={close}>Cancel</button><button className="primary" disabled={!good} onClick={move} data-testid="move-apply">Move</button></div>
    </Modal>
  );
}
