// The names beside the Timeline page's rows (D659, D685): each chapter once, as its row's head: folded and opened, shown
// or not, gone into, put in another place, with the menu it has in the Story list. Under them the way to a new one.
import { memo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { fromApproxYear } from '../../core-time/index.ts';
import { UNSORTED } from '../../domain/chapters.ts';
import { sayYears } from '../../domain/plan-time.ts';
import { progressSays, statusOf, type Progress } from '../../domain/status.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterNow, enterChapter } from '../chapter.ts';
import { chapterMenu, placeByChapter, putByChapter } from '../chapter-acts.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { Fold, Icon } from '../components/Icon.tsx';
import { showAlone, showChapter } from '../panels/Story.tsx';
import { planning } from '../plan/turn.ts';
import { asRow } from '../rows.ts';
import { StatusMark } from '../status.tsx';
import { store, type MenuItem } from '../store.ts';
import { chooseChapter } from './acts.ts';
import type { Row, Rows } from './rows.ts';
import { keyOf, type Chapter } from './story.ts';

const without = (...keys: string[]): string[] => store.collapsed.filter((k) => !keys.includes(k));
/** A row folded to its line, or opened; of a chapter that holds others: those as rows of their own, or all in its one row. */
export function foldRow(ch: Chapter, open = ch.shut && ch.open === null || ch.open === false || store.collapsed.includes(keyOf.line(ch.id))): void {
  const line = keyOf.line(ch.id), rows = keyOf.rows(ch.id), one = keyOf.one(ch.id);
  if (ch.open === null || (open && store.collapsed.includes(line))) { store.set({ collapsed: open ? without(line) : [...without(line), line] }); return; }
  store.set({ collapsed: [...without(rows, one), open ? rows : one] });
}

/** The menu of a chapter's row: its own acts, and those of the row. */
function rowMenu(ch: Chapter, all: readonly Chapter[]): MenuItem[] {
  const line = keyOf.line(ch.id), folded = store.collapsed.includes(line), others = all.filter((c) => c.id !== ch.id).map((c) => keyOf.line(c.id));
  const own: MenuItem[] = [
    { label: folded ? 'Open its row' : 'Fold its row to a line', testId: 'track-fold', run: () => store.set({ collapsed: folded ? without(line) : [...store.collapsed, line] }) },
    ...(ch.open === null ? [] : [{ label: 'Its chapters as rows of their own', checked: ch.open, testId: 'track-parts', run: () => foldRow(ch, !ch.open) } satisfies MenuItem]),
    { label: 'Fold the other rows', disabled: !others.length, testId: 'track-fold-others', run: () => store.set({ collapsed: [...without(line, ...others), ...others] }) },
    { label: 'Show only this chapter', testId: 'track-alone', run: () => showAlone(ch.id) },
    { label: 'Show every chapter', disabled: !store.eventFilter, testId: 'track-all', run: () => store.set({ eventFilter: null }) },
  ];
  if (ch.id !== UNSORTED) return chapterMenu(ch.id, own);
  return [store.chapter === ch.id ? { label: 'Back to the whole story', testId: 'chapter-whole', run: () => enterChapter(null) } : { label: 'Go into it', testId: 'chapter-enter', run: () => enterChapter(ch.id) }, ...own];
}

/** (D689) How many more have no date yet. */
const none = (ch: Chapter): string => (ch.waits ? `${ch.waits.toLocaleString('en')} with no date yet` : '');
const events = (n: number): string => `${n.toLocaleString('en')} ${n === 1 ? 'event' : 'events'}`;
/** What stands under a chapter's name: how much of it there is, or how much of it is in the years in view. */
function under(ch: Chapter, r: Row): string {
  if (!ch.total) return none(ch) || 'No events yet';
  const parts = ch.open === false ? ` in ${ch.parts} ${ch.parts === 1 ? 'chapter' : 'chapters'}` : '';
  if (ch.events.length && r.inView < ch.events.length) return `${r.inView ? r.inView : 'none'} of its ${events(ch.events.length)}${parts} in view`;
  return `${events(ch.total)}${parts} · ${sayYears(fromApproxYear(ch.from + 1e-6), fromApproxYear(ch.to), calendarNow())}${ch.theme ? ' · a theme' : ''}`;
}

interface Carry { id: string; y0: number; far: boolean; over: { id: string; where: 'on' | 'above' | 'below' } | null; dy: number }

/** `sig` changes with whatever they show besides what is given: the chapter chosen, entered, how far each is. */
export const ChapterNames = memo(function ChapterNames({ laid, chapters, scroll, h, low, far }: { laid: Rows; chapters: readonly Chapter[]; scroll: number; h: number; low: boolean; far: ReadonlyMap<string, Progress>; sig: string }) {
  const s = store, w = s.world!, now = chapterNow(), chosen = s.selection?.kind === 'chapter' ? s.selection.id : null, box = useRef<HTMLDivElement>(null), [carry, setCarry] = useState<Carry | null>(null), carried = useRef(false);
  const by = new Map(chapters.map((c) => [c.id, c])), open = (id: string) => by.get(id)?.open === true;
  const overAt = (e: PointerEvent, id: string): Carry['over'] => {
    const y = e.clientY - box.current!.getBoundingClientRect().top + scroll, r = laid.rows.find((q) => y >= q.y && y < q.y + q.h) ?? (y >= laid.height ? laid.rows.filter((q) => q.id !== UNSORTED).at(-1) : undefined);
    if (!r || r.id === id) return null;
    const where = placeByChapter(id, r.id, y >= laid.height ? 1 : (y - r.y) / Math.min(r.h, 60));
    return where && { id: r.id, where };
  };
  return (
    <div className="tl-names" ref={box} data-testid="timeline-tracks">
      {laid.rows.map((r) => {
        const ch = by.get(r.id), top = r.y - scroll;
        if (!ch || (top + r.h <= 0 || top >= h) && carry?.id !== r.id) return null;
        const line = r.h < 40 || low, folded = ch.open === null ? !!ch.shut : !ch.open, parked = r.look === 'away', done = far.get(ch.id), says = done ? progressSays(done) : [], own = carry?.id === ch.id && carry.far;
        const press = (e: MouseEvent) => { if (carried.current) { carried.current = false; return; } if (e.detail > 1) return; if (ch.id === UNSORTED) { if (folded) foldRow(ch); return; } if (chosen !== ch.id) chooseChapter(ch.id); else if (r.look === 'shut') foldRow(ch); };
        const key = (e: KeyboardEvent<HTMLElement>) => { if (e.target !== e.currentTarget || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) { asRow.onKeyDown(e); return; } e.preventDefault(); e.stopPropagation(); if ((e.key === 'ArrowRight') === folded) foldRow(ch); };
        return (
          <div key={r.id} {...asRow} onKeyDown={key} className={`tl-name${line ? ' line' : ''}${chosen === ch.id ? ' sel' : ''}${now === ch.id ? ' in' : ''}${ch.theme ? ' theme' : ''}${own ? ' held' : ''}${carry?.far && carry.over?.id === ch.id ? ` drop-${carry.over.where}` : ''}`}
            style={{ top, height: r.h, paddingLeft: 8 + 16 * ch.depth, paddingTop: line ? undefined : Math.max(0, r.line - 11), ...(own ? { transform: `translateY(${carry!.dy}px)` } : {}) }} aria-expanded={!folded} aria-selected={chosen === ch.id} data-chapter={ch.id} data-testid={`track-${ch.name}`} data-looks=""
            title={`${ch.name}: ${events(ch.total)}${ch.waits ? `, and ${none(ch)}` : ''}${says.length ? `; ${says.join(', ')}` : ''}. A click: its page; a double-click goes into it${ch.id === UNSORTED ? '' : '; drag it to put it in another place'}`}
            onClick={press} onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('.twisty, button')) enterChapter(ch.id); }} onContextMenu={(e) => openMenu(e, rowMenu(ch, chapters), ch.name)}
            onPointerDown={(e) => { carried.current = false; if (e.button !== 0 || planning() || ch.id === UNSORTED || (e.target as HTMLElement).closest('.twisty, button')) return; e.currentTarget.setPointerCapture(e.pointerId); setCarry({ id: ch.id, y0: e.clientY, far: false, over: null, dy: 0 }); }}
            onPointerMove={(e) => { if (carry?.id !== ch.id) return; const dy = e.clientY - carry.y0, far_ = carry.far || Math.abs(dy) > 4; if (far_) setCarry({ ...carry, dy, far: true, over: overAt(e, ch.id) }); }}
            onPointerUp={() => { const c = carry; setCarry(null); if (!c?.far) return; carried.current = true; if (c.over) putByChapter(c.id, c.over.id, c.over.where, open(c.over.id)); }}
            onPointerCancel={() => setCarry(null)}>
            <div className="tl-name-line">
              <span className="twisty" onClick={(e) => { e.stopPropagation(); foldRow(ch); }} onDoubleClick={(e) => e.stopPropagation()} title={ch.open === null ? (folded ? 'Open its row' : 'Fold its row to a line') : folded ? 'Its chapters as rows of their own' : 'All its chapters in one row'} data-testid={`track-fold-${ch.name}`}><Fold open={!folded} /></span>
              <span className="swatch round" style={{ background: ch.colour }} />
              <span className="tl-name-word">{ch.name}</span>
              {ch.id !== UNSORTED && <StatusMark at={statusOf(w, 'chapter', ch.id)} />}
              {parked && !low ? <span className="tl-name-none muted">nothing in these years</span> : line && !parked ? <span className="tl-name-none muted">{low ? ch.total : under(ch, r)}</span> : null}
            </div>
            {!line && <div className="tl-name-under muted">{under(ch, r)}</div>}
            <span className="row-tools" onDoubleClick={(e) => e.stopPropagation()}>
              <button className="icon-only" onClick={(e) => { e.stopPropagation(); if (e.altKey) showAlone(ch.id); else showChapter(ch.id, false); }} title="Hide it on the timeline and in the lists (the map shows every chapter always). Alt+click: this one alone" aria-label={`Hide ${ch.name}`} data-testid={`track-hide-${ch.name}`}><Icon name="eye" size={14} /></button>
              <button className="icon-only" onClick={(e) => { e.stopPropagation(); enterChapter(now === ch.id ? null : ch.id); }} title={now === ch.id ? 'Back to the whole story' : 'Go into it: the timeline and the lists show only it'} aria-label={`Go into ${ch.name}`} data-testid={`track-enter-${ch.name}`}><Icon name={now === ch.id ? 'close' : 'arrow-right'} size={14} /></button>
              <button className="icon-only" onClick={(e) => { e.stopPropagation(); openMenu(e, rowMenu(ch, chapters), ch.name); }} title="More" aria-label={`Menu of ${ch.name}`} data-testid={`track-more-${ch.name}`}><Icon name="more" size={14} /></button>
            </span>
          </div>
        );
      })}
    </div>
  );
});
