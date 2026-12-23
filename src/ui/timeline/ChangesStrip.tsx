// The strip of every change at the foot of a timeline (D376, D685): folded to a line of ticks, or open. A tick is chosen by
// a click (Ctrl adds; a box over several chooses them), and the date goes to it; Delete removes what is chosen.
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { calendarNow } from '../calendar-now.ts';
import { fitYears } from '../chapter.ts';
import { Fold } from '../components/Icon.tsx';
import { spaceHeld, spaceUsed } from '../gestures.ts';
import { asksMenu } from '../plan/map-hand.ts';
import { planning } from '../plan/turn.ts';
import { store } from '../store.ts';
import { dateAt } from '../time/axis.ts';
import { changeNear, changeSays, changesNow, changesWith, chooseChange, goToChange, paintChanges, splitsNow, STRIP } from './changes.ts';

type Hold = { is: 'date' } | { is: 'slide'; x: number; start: number; end: number; far: boolean; menu: boolean } | { is: 'box'; x0: number; base: string[] };

/** `names`: how wide the names beside it are; `short`: too little height for it to open; `sig` changes with what it shows besides. */
export const ChangesStrip = memo(function ChangesStrip({ w, h, names, start, end, open, short, toggle, years, still, menu, sig }: {
  w: number; h: number; names: number; start: number; end: number; open: boolean; short: boolean; toggle: () => void;
  years: (a: number, b: number) => void; still: () => void; menu: (e: React.MouseEvent | React.PointerEvent, year: number) => void; sig: string;
}) {
  const s = store, world = s.world!, canvas = useRef<HTMLCanvasElement>(null), hold = useRef<Hold | null>(null), [box, setBox] = useState<[number, number] | null>(null), px = w / (end - start);
  const branches = world.rows('branch').length > 0 && s.timelineBranchRow, chosen = s.chosen('change');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(changesNow, [sig]), splits = useMemo(splitsNow, [sig]);
  useLayoutEffect(() => {
    const c = canvas.current!, dpr = window.devicePixelRatio || 1, cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr)), g = c.getContext('2d')!;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintChanges(g, { w, h, start, end, open, names: branches, list, chosen: new Set(chosen), splits });
    if (box) { const a = Math.min(...box), b = Math.max(...box); g.fillStyle = 'rgba(76,138,220,0.2)'; g.fillRect(a, 0, b - a, h); }
  });
  const at = (e: { clientX: number }) => e.clientX - canvas.current!.getBoundingClientRect().left, yearAt = (x: number) => start + Math.max(0, Math.min(w, x)) / px, dateOf = (x: number) => dateAt(yearAt(x), 1 / px);
  const near = (x: number) => changeNear(list, start + x / px, (open ? 5 : 6) / px, store.selection?.kind === 'change' ? store.selection.id : null);
  const down = (e: React.PointerEvent) => {
    const x = at(e), asks = asksMenu(e), hand = e.button === 0 && spaceHeld();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (hand) spaceUsed();
    if (e.button !== 0 || asks || hand || planning() || (e.shiftKey && !near(x))) { hold.current = { is: 'slide', x, start, end, far: false, menu: asks }; return; }
    const c = near(x), add = e.ctrlKey || e.metaKey || e.shiftKey;
    if (c) { if (open || add) chooseChange(c.id, add); else goToChange(c); return; }
    if (!open) { hold.current = { is: 'date' }; store.setTime(dateOf(x)); return; }
    hold.current = { is: 'box', x0: x, base: add ? chosen : [] };
  };
  const move = (e: React.PointerEvent) => {
    const x = at(e), d = hold.current, el = e.currentTarget as HTMLElement;
    if (!d) { const c = near(x), n = c ? changesWith(list, c) : 0, tip = c ? `${changeSays(c.id)}${n > 1 ? ` (and ${n - 1} more at this date)` : ''}` : ''; if (el.title !== tip) el.title = tip; el.style.cursor = c ? 'pointer' : 'default'; return; }
    if (d.is === 'date') store.setTime(dateOf(x), true);
    else if (d.is === 'slide') { if (!d.far && Math.abs(x - d.x) < 4) return; d.far = true; const by = (x - d.x) / px; years(d.start - by, d.end - by); }
    else if (Math.abs(x - d.x0) >= 3 || box) setBox([d.x0, x]);
  };
  const up = (e: React.PointerEvent) => {
    const x = at(e), d = hold.current;
    hold.current = null;
    if (d?.is === 'slide') { if (d.far) still(); else if (d.menu && !planning()) menu(e, yearAt(x)); }
    if (d?.is !== 'box') return;
    setBox(null);
    if (Math.abs(x - d.x0) < 3) { store.setTime(dateOf(d.x0)); return; }
    const a = start + Math.min(x, d.x0) / px, b = start + Math.max(x, d.x0) / px, ids = [...new Set([...d.base, ...list.filter((c) => c.y >= a && c.y <= b).map((c) => c.id)])];
    if (ids.length) store.set({ multi: { kind: 'change', ids }, selection: { kind: 'change', id: ids[ids.length - 1] } });
  };
  return (
    <>
      <button className="tl-other-head" style={{ width: names, height: h }} aria-expanded={open} onClick={() => { if (short && !open) store.toast('Drag the timeline taller, or open the Timeline page.'); else toggle(); }} title="Every change and where other timelines split off; click one to choose it, Delete removes it" data-testid="track-other" data-looks="">
        <span className="twisty" aria-hidden="true"><Fold open={open} /></span>{open ? <span className="tl-other-names"><span>All changes{list.length ? ` (${list.length.toLocaleString('en')})` : ''}</span>{branches && <span style={{ marginTop: STRIP.ticks - 20 }}>Other timelines</span>}</span> : <span>{branches ? 'All changes, other timelines' : 'All changes'}</span>}
      </button>
      <div className="tl-changes" style={{ height: h }} data-testid="timeline-changes" data-looks="all" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { hold.current = null; setBox(null); }} onDoubleClick={() => { if (!planning()) fitYears(); }} onContextMenu={(e) => e.preventDefault()}
        aria-label={`Every change, by date: ${calendarNow().format(dateOf(0), 'year')} to ${calendarNow().format(dateOf(w), 'year')}`}>
        <canvas ref={canvas} style={{ width: w, height: h }} />
      </div>
    </>
  );
});
