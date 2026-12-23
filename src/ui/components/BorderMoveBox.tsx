// The box at a border clicked in History, and the strip "Moving on this date" (docs/research/borders/PLAN.md,
// section 6; D9005). The user's own wish: "just click on the border that takes a bit longer, and then tell it how
// much longer it takes".
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { compare, diffMs, addMs, toStore, type Instant } from '../../core-time/index.ts';
import { spanWords } from '../../domain/border-arrival.ts';
import { moveInfo, movesNow, gainers, closeMoveBox, openMoveBox, openMapMoves, playMove, setArrival } from '../border-move-ui.ts';
import { ArrivalRows, MoveNotes } from './ArrivalChoice.tsx';
import { describeEffect, changeOwners, aboutKm2 } from './ChangePanel.tsx';
import { fmt } from '../inputs.tsx';

/** The box at the pointer for the change whose border was clicked: when it arrives, the keeping, play, and the way to the rest. */
export function BorderMoveBox() {
  const s = useStore();
  const box = s.borderMove.box;
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const ids = box ? box.ids.filter((id) => !!s.world?.get('effect', id)) : [];
  const shown = !!box && ids.length > 0 && s.pageNow() === 'history';
  // Kept on screen: beside the pointer, turned to the other side at the window's edge.
  useLayoutEffect(() => {
    if (!shown || !box || !ref.current) { setAt(null); return; }
    const r = ref.current.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    let left = box.x + 14, top = box.y - 24;
    if (left + r.width > W - 8) left = Math.max(8, box.x - 14 - r.width);
    if (top + r.height > H - 8) top = Math.max(8, H - 8 - r.height);
    setAt({ left, top: Math.max(8, top) });
  }, [shown, box?.x, box?.y, ids.join(',')]);
  useEffect(() => {
    if (!shown) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); closeMoveBox(); } };
    // (A press on the map is the map's own: a border there opens its box, anything else closes this one.)
    // (A press on the map is the map's own: a border there opens its box; anything else there closes this one when let go.)
    let pressed: unknown = null;
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      pressed = null;
      if (!t || ref.current?.contains(t) || t.closest('.date-popup, .date-picker, .moving-strip')) return;
      if (t.closest('[data-testid=map-canvas], .globe-box')) { pressed = store.borderMove.box; return; }
      closeMoveBox();
    };
    const up = () => { const was = pressed; pressed = null; if (was) setTimeout(() => { if (store.borderMove.box === was) closeMoveBox(); }, 0); };
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointerup', up, true); };
  }, [shown]);
  useEffect(() => { if (box && !shown) closeMoveBox(); }, [box, shown]);
  if (!shown || !box) return null;
  const info = moveInfo(s, ids[0]);
  if (!info) return null;
  const one = ids.length === 1, lasts = compare(info.end, info.t) > 0, never = !!s.engine?.neverMoves(ids[0]);
  return (
    <div ref={ref} className="context-menu border-move-box" role="menu" style={{ left: at?.left ?? box.x + 14, top: at?.top ?? box.y - 24, visibility: at ? 'visible' : 'hidden' }} data-testid="border-move-box">
      <div className="menu-title" title={one ? describeEffect(s, info.f) : undefined} data-testid="move-title">{one ? describeEffect(s, info.f) : `${ids.length} changes`}</div>
      <div className="menu-heading" data-testid="move-heading">{one ? `Sets off ${fmt(info.t)} · arrives` : 'Arrive'}</div>
      <ArrivalRows ids={ids} />
      <hr />
      {one && <button disabled={!lasts && never} onClick={() => { playMove(ids[0]); }} data-testid="move-play">Play this move{!lasts && never && <span className="menu-why">It is set to happen at once: it never moves.</span>}</button>}
      {one && <button onClick={() => { store.set({ selection: { kind: 'change', id: ids[0] }, multi: null }); closeMoveBox(); }} data-testid="move-more" title="Its panel: how it moves (a front, an expansion, a dissolve, a fade), where it starts, its border shifts">How it moves, where it starts…</button>}
      {box.at && <button onClick={() => { const at = box.at!; closeMoveBox(); store.set({ selection: { kind: 'point', lon: at[0], lat: at[1] }, multi: null }); }} data-testid="move-place" title="What a click here did before: who holds this place, in Properties">Choose the place clicked instead</button>}
      <button onClick={openMapMoves} data-testid="move-map" title="How borders move while History plays, what waits for what, and lengths you set: the switches of the whole map">For the whole map…</button>
      {one && <MoveNotes id={ids[0]} face={box.face} row />}
    </div>
  );
}

/** How a change's arrival came about, for the strip ("automatic", "2 months later, set by you"). */
function howSet(i: NonNullable<ReturnType<typeof moveInfo>>): string {
  const a = i.arrival;
  if (a.kind === 'later') return `${spanWords(a.n, a.unit)} later, set by you`;
  if (a.kind === 'for' || a.kind === 'until') return 'set by you';
  return 'automatic';
}

/**
 * The strip "Moving on this date": every border under way on the date shown, as a bar from the day it sets off to
 * the day it arrives. Two that set off together stand under each other; the end of one is dragged to say when it
 * arrives. Only there when something is under way.
 */
export function MovingStrip() {
  const s = useStore();
  const [drag, setDrag] = useState<{ id: string; t: Instant; from: Instant; to: Instant } | null>(null);
  const axis = useRef<HTMLDivElement>(null);
  if (s.pageNow() !== 'history' || s.mode !== 'world' || s.timePlaying || s.historyPlay.on || !s.engine) return null;
  const all = movesNow(s).filter((m) => m.under || m.id === drag?.id);
  if (!all.length) return null;
  const rows = all.slice(0, 8);
  // The dates the bars are drawn between: from the first setting off to the last arrival, with room to drag an end later.
  let from = rows[0].t, last = rows[0].end;
  for (const r of rows) { if (compare(r.t, from) < 0) from = r.t; if (compare(r.end, last) > 0) last = r.end; }
  const to = drag ? drag.to : addMs(last, Math.round(diffMs(from, last) * 0.25));
  if (drag) from = drag.from;
  const span = Math.max(1, diffMs(from, to));
  const pc = (t: Instant) => `${Math.max(0, Math.min(100, (diffMs(from, t) / span) * 100)).toFixed(2)}%`;
  const dateAt = (clientX: number): Instant | null => {
    const r = axis.current?.getBoundingClientRect();
    if (!r || !(r.width > 0)) return null;
    const t = addMs(from, Math.round(Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * span));
    return { day: t.day + (t.ms >= 43200000 ? 1 : 0), ms: 0 };
  };
  return (
    <div className="moving-strip" data-testid="moving-strip" onPointerDown={(e) => e.stopPropagation()}>
      <div className="moving-head"><b>Moving on {fmt(s.time)}</b> <span className="muted">each border under way, from the day it sets off to the day it arrives; drag an end to change it</span><button className="link moving-map" onClick={openMapMoves} data-testid="moving-map" title="The switches of the whole map: how borders move while History plays, what waits for what, lengths you set">For the whole map…</button></div>
      <div className="moving-rows">
        <div className="moving-name muted" />
        <div className="moving-axis" ref={axis}>
          <span className="moving-tick" style={{ left: 0 }}>{fmt(from)}</span>
          <span className="moving-tick end" style={{ left: pc(last) }}>{fmt(last)}</span>
        </div>
        <div className="moving-says" />
        {rows.map((m) => {
          const info = moveInfo(s, m.id);
          if (!info) return null;
          const end = drag?.id === m.id ? drag.t : m.end;
          const lit = s.borderMove.hover === m.id || s.borderMove.box?.ids.includes(m.id);
          return (
            <div className="moving-row" key={m.id} style={{ display: 'contents' }} data-testid="moving-row">
              <button className={`link moving-name${lit ? ' on' : ''}`} title={describeEffect(s, info.f)} onClick={(e) => openMoveBox([m.id], e.clientX, e.clientY - 150)} onPointerEnter={() => store.set({ borderMove: { ...store.borderMove, hover: m.id } })} onPointerLeave={() => { if (store.borderMove.hover === m.id && !store.borderMove.box) store.set({ borderMove: { ...store.borderMove, hover: null } }); }} data-testid="moving-name">{gainers(s, info.f)}{(() => { try { const km2 = changeOwners(s, info.f).reduce((n, o) => n + o.km2, 0); return km2 > 0 ? ` · ${aboutKm2(km2)}` : ''; } catch { return ''; } })()}</button>
              <div className="moving-track">
                <div className={`moving-bar${lit ? ' on' : ''}`} style={{ left: pc(m.t), right: `calc(100% - ${pc(end)})` }} data-testid="moving-bar" />
                <div className="moving-now" style={{ left: pc(s.time) }} />
                <div className="moving-end" style={{ left: pc(end) }} title="Drag: the day it arrives" data-testid="moving-end"
                  onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setDrag({ id: m.id, t: m.end, from, to }); }}
                  onPointerMove={(e) => { if (drag?.id !== m.id) return; const t = dateAt(e.clientX); if (t) setDrag({ ...drag, t: compare(t, m.t) > 0 ? t : { day: m.t.day + 1, ms: 0 } }); }}
                  onPointerUp={() => { const d = drag; setDrag(null); if (d && d.id === m.id && compare(d.t, m.end) !== 0) setArrival([m.id], { kind: 'until', until: toStore(d.t) }); }}
                  onPointerCancel={() => setDrag(null)} />
              </div>
              <div className="moving-says muted" data-testid="moving-says">arrives {fmt(end)} · {drag?.id === m.id ? 'set by you' : howSet(info)}</div>
            </div>
          );
        })}
      </div>
      {all.length > rows.length && <div className="muted">and {all.length - rows.length} more</div>}
    </div>
  );
}
