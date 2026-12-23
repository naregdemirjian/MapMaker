// The years a timeline shows (D656, D677): said, typed over ("1236 – 1244"), or one of the usual stretches from a ▾.
import { useState } from 'react';
import { calendarNow } from '../calendar-now.ts';
import { chapterNow, fitChapter } from '../chapter.ts';
import { Icon } from '../components/Icon.tsx';
import { openMenu } from '../components/ContextMenu.tsx';
import { store, useLive } from '../store.ts';
import { toApproxYear } from '../../core-time/index.ts';
import { spanRead, spanSays, spansFor } from './span.ts';

export function SpanBox() {
  const s = useLive(), cal = calendarNow(), says = spanSays(s.timeline.start, s.timeline.end, cal), [text, setText] = useState<string | null>(null), [bad, setBad] = useState(false);
  const take = () => {
    const r = text === null || text.trim() === says ? null : spanRead(text, cal);
    if (r) store.set({ timeline: r });
    if (r || text === null || !text.trim() || text.trim() === says) { setText(null); setBad(false); } else setBad(true);
  };
  const round = (years: number) => { const at = toApproxYear(store.time); store.set({ timeline: { start: at - years / 2, end: at + years / 2 } }); };
  const all = s.historyYears(), chapter = chapterNow();
  return (
    <span className="ht-span" data-looks="">
      <input type="text" className={bad ? 'bad' : ''} value={text ?? says} spellCheck={false} aria-label="The years shown" title="The years shown: type others (1236 – 1244), or one year alone" data-testid="ht-span"
        onFocus={(e) => { setText(says); const el = e.currentTarget; requestAnimationFrame(() => { if (document.activeElement === el) el.select(); }); /* (D693) Left meanwhile: choosing its words would take the keyboard back. */ }} onChange={(e) => { setText(e.target.value); setBad(false); }} onBlur={take}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); take(); if (text !== null && (text.trim() === says || spanRead(text, cal))) e.currentTarget.blur(); }
          else if (e.key === 'Escape' && text !== null) { e.preventDefault(); e.stopPropagation(); setText(says); setBad(false); }
        }} />
      <button className="small icon-only" aria-haspopup="menu" title="Other stretches of time" aria-label="Other stretches of time" data-testid="ht-span-more" onClick={(e) => openMenu(e, [
        ...(chapter ? [{ label: 'The chapter’s years', testId: 'ht-span-chapter', run: () => fitChapter(chapter) }] : []),
        { label: 'The whole history', testId: 'ht-span-all', run: () => { store.fitTimeline(); store.notify(); } },
        { heading: 'Round the date viewed' },
        ...spansFor(all ? all.end - all.start : 0).map((x) => ({ label: x.label, testId: `ht-span-${x.label.replace(/[ ,]/g, '-')}`, run: () => round(x.years) })),
      ])}><Icon name="down" size={12} /></button>
    </span>
  );
}
