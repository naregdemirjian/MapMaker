// Where one is in the story, over the Timeline page's rows (D659, D685): "All events · 116 events · 1206–1405"; closer in,
// the way back stands before it: "‹ All events › The western campaigns › 1236 – 1244". The arrow, or Escape, goes back one
// step; each name goes to its own years; the years at the end are typed over.
import { fromApproxYear } from '../../core-time/index.ts';
import { sayYears } from '../../domain/plan-time.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterName, chapterNow, enterChapter, fitted, fitYears } from '../chapter.ts';
import { chapterItems } from '../components/ChapterCrumb.tsx';
import { Icon } from '../components/Icon.tsx';
import { fitPlans } from '../plan/time-hand.ts';
import { planning } from '../plan/turn.ts';
import { store } from '../store.ts';
import { SpanBox } from '../time/SpanBox.tsx';

/** One step out: from some years to all of the chapter's or the story's; then out of the chapter. Nothing further: false. */
export function stepOut(): boolean {
  if (!fitted()) { fitYears(); return true; }
  if (!chapterNow()) return false;
  enterChapter(null);
  return true;
}

export function Path({ events, span }: { events: number; span: { from: number; to: number } | null }) {
  const at = chapterNow(), whole = fitted(), row = at ? store.world!.get('event_group', at) : undefined, cal = calendarNow(), name = chapterName(at);
  const facts = !events ? 'none yet' : `${events.toLocaleString('en')} ${events === 1 ? 'event' : 'events'}${span ? ` · ${sayYears(fromApproxYear(span.from + 1e-6), fromApproxYear(span.to), cal)}` : ''}`;
  const into = (e: React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); store.set({ menu: { x: r.left, y: r.bottom + 2, items: chapterItems(), title: undefined } }); };
  return (
    <div className={`tl-path${at || !whole ? ' deep' : ''}`} data-testid="timeline-path" data-looks="">
      {(at || !whole) && <button className="icon-only small" onClick={() => stepOut()} title={whole ? 'Back to the whole story (Esc)' : `Back to all of ${at ? 'the chapter' : 'the story'} (Esc)`} aria-label="Back" data-testid="timeline-back"><Icon name="arrow-left" size={14} /></button>}
      <button className={`tl-crumb${at || !whole ? '' : ' here'}`} onClick={() => { if (at) enterChapter(null); if (planning()) fitPlans(); else store.fitTimeline(); store.notify(); }} title={at || !whole ? 'The whole story in view (Home)' : 'The whole story is in view'} data-testid="timeline-fit">All events</button>
      {at && <><i>›</i><button className={`tl-crumb${whole ? ' here' : ''}`} onClick={() => { if (!whole) fitYears(); }} title={whole ? 'All of the chapter is in view' : 'All of the chapter in view (Home)'} data-testid="timeline-chapter"><span className="swatch round" style={{ background: row?.color ?? '#8b929c' }} /><span className="tl-crumb-word">{name}</span></button><button className="icon-only small" onClick={into} aria-haspopup="menu" title="Go into another chapter" aria-label="Go into another chapter" data-testid="timeline-chapters"><Icon name="down" size={12} /></button></>}
      {whole ? <span className="tl-path-facts muted" data-testid="timeline-facts">{facts}</span> : <><i>›</i><SpanBox /></>}
    </div>
  );
}
