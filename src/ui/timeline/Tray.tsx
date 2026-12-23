// The strip of events with no date yet (D659, D689), under the rows of the story: each a small chip in its chapter's colour.
// A click opens its page; dragged onto the years it begins there, and over another chapter's row it goes into that too.
// They keep their places in the List, which the strip's name opens. There only while such events are.
import { memo, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { Instant } from '../../core-time/index.ts';
import { eventMenu, openMenu } from '../components/ContextMenu.tsx';
import { nameWidth } from '../label-width.ts';
import { planning } from '../plan/turn.ts';
import { store } from '../store.ts';
import { askDate } from './acts.ts';
import type { Item } from './story.ts';

/** (Pixels.) */
export const TRAY = 36;
const FAR = 4;
/** A chip: at most so wide, so much of it beside its name; the room between two, and at the ends. */
const MOST = 240, BESIDE = 34, GAP = 4, PAD = 8;

/** Where one would come to lie: its beginning, the chapter it goes into (null: it stays in its own), the row it comes into, and what is said by the hand. */
export interface Landing { start: Instant; into: string | null; row: string; says: string }
export interface TrayActs {
  /** The place on the years under the hand; null: none there. */
  at: (e: { clientX: number; clientY: number; altKey: boolean }, id: string) => Landing | null;
  /** What is shown on the years while one is held over them (null: nothing). */
  hold: (to: Landing | null) => void;
  give: (id: string, to: Landing) => void;
}
interface Carry { id: string; x0: number; y0: number; x: number; y: number; far: boolean; to: Landing | null }

/** `sig` changes with whatever is told of them besides what is given. */
export const Tray = memo(function Tray({ waits, w, names, colour, chosen, lit, found, acts, sig }: { waits: readonly Item[]; /** How wide the years are, and the names beside them. */ w: number; names: number; colour: (e: Item) => string; chosen: ReadonlySet<string>; /** Those just added. */ lit: string; found: ReadonlySet<string> | null; acts: TrayActs; sig: string }) {
  const [carry, setCarry] = useState<Carry | null>(null), [left, setLeft] = useState(0), row = useRef<HTMLDivElement>(null), now = useRef<Carry | null>(null), done = useRef(false), one = lit ? lit.split(',')[0] : chosen.size === 1 ? [...chosen][0] : null, made = new Set(lit ? lit.split(',') : []);
  const set = (c: Carry | null) => { now.current = c; setCarry(c); acts.hold(c?.far ? c.to : null); };
  // (Escape lets it go where it was.)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key !== 'Escape' || !now.current?.far) return; e.preventDefault(); e.stopPropagation(); done.current = true; set(null); };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  });
  // (Where each lies: of many, only those in sight are drawn.)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const laid = useMemo(() => { let x = PAD; const at = waits.map((q) => { const own = { q, x, w: Math.min(MOST, BESIDE + Math.ceil(nameWidth(q.name, 12, 400))) }; x += own.w + GAP; return own; }); return { at, all: x - GAP + PAD }; }, [waits, sig]);
  // (Chosen elsewhere, it is brought into sight.)
  useEffect(() => { const el = row.current!, c = one ? laid.at.find((a) => a.q.id === one) : undefined; if (c) el.scrollLeft = Math.min(c.x - PAD, Math.max(el.scrollLeft, c.x + c.w + PAD - el.clientWidth)); }, [one, laid]);
  // (The wheel goes along them; where all of them are in sight it is the years'.)
  useEffect(() => {
    const el = row.current!, wheel = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey || el.scrollWidth <= el.clientWidth) return; e.preventDefault(); e.stopPropagation(); el.scrollLeft += e.deltaX || e.deltaY; };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const down = (e: PointerEvent, id: string) => { done.current = false; if (e.button !== 0 || planning()) return; e.currentTarget.setPointerCapture(e.pointerId); set({ id, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, far: false, to: null }); };
  const move = (e: PointerEvent) => {
    const c = now.current;
    if (!c) return;
    const far = c.far || Math.hypot(e.clientX - c.x0, e.clientY - c.y0) >= FAR;
    if (far) set({ ...c, far, x: e.clientX, y: e.clientY, to: acts.at(e, c.id) });
  };
  const up = () => { const c = now.current; if (!c) return; set(null); if (!c.far) return; done.current = true; if (c.to) acts.give(c.id, c.to); };
  return (
    <div className="tl-tray" data-testid="timeline-tray" data-looks="">
      <button className="tl-tray-head" style={{ width: names }} onClick={() => store.set({ timelineAs: 'list' })} title="Events written down with no date yet. Drag one onto its date. Click: see them in the List, where each has its place" data-testid="timeline-tray-list">
        <span>No date yet</span><span className="muted">{waits.length.toLocaleString('en')}</span>
      </button>
      <div className="tl-tray-row" ref={row} onScroll={(e) => setLeft(e.currentTarget.scrollLeft)}>
        <div style={{ width: laid.all }}>{laid.at.filter((a) => (a.x + a.w > left - 100 && a.x < left + w + 100) || a.q.id === carry?.id).map(({ q: x, x: x0, w: wide }) => (
          <button key={x.id} style={{ left: x0, width: wide }} className={`tl-chip${chosen.has(x.id) || made.has(x.id) ? ' sel' : ''}${found && !found.has(x.id) ? ' faded' : ''}${carry?.far && carry.id === x.id ? ' held' : ''}`} title={`${x.name}\nDrag it onto its date; a double-click writes the date`} data-testid={`tl-chip-${x.name}`}
            onPointerDown={(e) => down(e, x.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => set(null)}
            onClick={(e) => { if (done.current) { done.current = false; return; } if (e.detail < 2 && !planning()) store.pick('event', x.id, e, waits.map((q) => q.id)); }} onDoubleClick={() => { if (!planning()) askDate(x.id); }}
            onContextMenu={(e) => { const many = chosen.size > 1 && chosen.has(x.id), ids = many ? [...chosen] : [x.id]; openMenu(e, eventMenu(store.world!, ids), many ? `${ids.length} events` : x.name); }}>
            <span className="tl-dot dashed" style={{ color: colour(x) }} /><span className="tl-chip-word">{x.name}</span>
          </button>
        ))}</div>
      </div>
      {carry?.far && <div className="tl-carried" style={{ left: carry.x + 12, top: carry.y + 12 }}><b>{waits.find((x) => x.id === carry.id)?.name}</b><span className="muted">{carry.to ? carry.to.says : 'onto its date'}</span></div>}
    </div>
  );
});
