// The Looks studio's stage (S7, D249), as drawn: over the map, the thing designed, drawn alone or on the map, and
// framed far, middle or near (at the date viewed, from its outline then). Alone, the other countries are muted: their
// colours, looks, fills and names left out (stage.ts), so that what is designed stands out as it will look.
// (D533) The bar names whatever is chosen, holds the date viewed with a slider and steps, and shows Alone and the
// framings only when something is chosen they work on; every kind of thing can be framed (looks-stage.ts).
import { useEffect, useRef } from 'react';
import { useStore, store } from '../store.ts';
import { keyWords } from '../keys.ts';
import { DateField } from '../inputs.tsx';
import { stepChange } from './Timeline.tsx';
import { fromApproxYear, toApproxYear } from '../../core-time/index.ts';
import { frameThing as frameAny, frameProject, framable, noteDesigned } from '../looks-stage.ts';
import type { Framing } from '../stage.ts';
import { Icon } from './Icon.tsx';

/** The thing designed framed in the map (D249): its outline at the date viewed, taking `FILL[which]` of the view. */
export function frameThing(which: Framing): boolean { return frameAny(which); }

/** Whether the last press was on the map itself (a thing chosen there is in view already: it is not framed again). */
let pressedOnMap = 0;
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => { pressedOnMap = (e.target as Element | null)?.closest?.('[data-testid="map-canvas"]') ? performance.now() : 0; }, true);

/** The name of what is chosen, of any kind (looks-21). */
function chosenName(s: ReturnType<typeof useStore>): string | null {
  const w = s.world!, sel = s.selection;
  if (s.multi?.kind === 'entity' && s.multi.ids.length > 1) return `${s.multi.ids.length} chosen`;
  if (sel?.kind === 'entity') return w.get('entity', sel.id)?.name ?? null;
  if (sel?.kind === 'group') return w.get('entity_group', sel.id)?.name ?? null;
  if (sel?.kind === 'layer') { const l = w.get('layer', sel.id); return l ? `Layer: ${l.name}` : null; }
  if (sel?.kind === 'feature') { const f = w.get('feature', sel.id); return f ? f.name || 'Unnamed' : null; }
  if (sel?.kind === 'event') { const e = w.get('event', sel.id); return e ? `Event: ${e.name}` : null; }
  return null;
}

/** (looks-1) The date viewed on the Looks page: the steps to the changes before and after, the date, and a slider. */
function StageDate() {
  const s = useStore();
  const span = s.historyYears() ?? s.timeline;
  const pad = Math.max(1, (span.end - span.start) * 0.05);
  const lo = Math.floor(span.start - pad), hi = Math.ceil(span.end + pad);
  const year = Number.isFinite(s.time.day) ? toApproxYear(s.time) : lo;
  return (
    <span className="stage-date" data-testid="stage-date">
      <button className="small icon-only" onClick={() => stepChange(-1)} title="To the change before" data-testid="stage-date-back"><Icon name="back" /></button>
      <DateField value={s.time} onChange={(t) => t && s.setTime(t)} testId="stage-date-field" />
      <button className="small icon-only" onClick={() => stepChange(1)} title="To the next change" data-testid="stage-date-on"><Icon name="play" /></button>
      <input type="range" min={lo} max={hi} step={Math.max(0.01, (hi - lo) / 600)} value={Math.min(hi, Math.max(lo, year))}
        onChange={(e) => s.setTime(fromApproxYear(Number(e.target.value)), true)} onPointerUp={() => s.notify()}
        title="Drag through the history" aria-label="The date viewed" data-testid="stage-date-slider" />
    </span>
  );
}

export function StageBar() {
  const s = useStore();
  const w = s.world;
  const sel = s.selection;
  const selKey = sel && 'id' in sel ? `${sel.kind}:${String(sel.id)}` : '';
  // (looks-3) Chosen in the lists or in Parts, it is framed as Middle frames it; chosen on the map, it is in view.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      // (Opened on the project's own land, not on the whole world small, when the map is as it was first shown.)
      if (!sel && s.cameraAtHome()) frameProject();
      return;
    }
    if (!selKey) return;
    noteDesigned(store.selection);
    if (store.designAll) store.set({ designAll: null });
    if (performance.now() - pressedOnMap < 1500) return;
    frameAny('middle', true);
  }, [selKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return null;
  const name = chosenName(s);
  const can = framable(w, sel);
  return (
    <div className="stage-bar" data-testid="stage-bar">
      <span className="stage-name" data-testid="stage-name">{name ?? ''}</span>
      <StageDate />
      {can && <>
        <span className="seg" role="group" aria-label="How it is shown">
          <button className={`small ${s.stageAlone ? 'on' : ''}`} onClick={() => s.set({ stageAlone: true })} aria-pressed={s.stageAlone} title={keyWords('It alone: everything else pale and faint, other countries\' looks and names left out (A)')} data-testid="stage-alone">Alone</button>
          <button className={`small ${!s.stageAlone ? 'on' : ''}`} onClick={() => s.set({ stageAlone: false })} aria-pressed={!s.stageAlone} title={keyWords('On the map, with everything else as it is (A)')} data-testid="stage-on-map">On the map</button>
        </span>
        {/* (looks-113) One-time zooms: plain buttons, not a lasting choice. */}
        <span className="stage-frames" role="group" aria-label="Frame it">
          {(['far', 'middle', 'near'] as const).map((f) => (
            <button key={f} className="small" onClick={() => frameAny(f)} title={f === 'far' ? 'Frame it seen from afar, small among the rest' : f === 'middle' ? keyWords('Frame all of it, filling the view (F)') : 'Frame it closer than all of it: its borders and fill up close'} data-testid={`stage-${f}`}>{f === 'far' ? 'Far' : f === 'middle' ? 'Middle' : 'Near'}</button>
          ))}
        </span>
      </>}
    </div>
  );
}
