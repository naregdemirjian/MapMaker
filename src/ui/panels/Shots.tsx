// The Shots list (D212, D527), one of the five that stand in every room (D674): in Presentation the shots of the film, in the
// other rooms a click goes to where and when one begins. (D676) Each with a small picture of itself, its years and how long it
// lasts, under the chapter it tells; in a chapter gone into, that chapter's first. (Moved here from Presentation.tsx.)
import { Fragment, useEffect, useState } from 'react';
import { useStore, store, type MenuItem } from '../store.ts';
import { fmt } from '../inputs.tsx';
import { fromStore } from '../../core-time/index.ts';
import { sayYears } from '../../domain/plan-time.ts';
import { dateAt, type ShotSettings } from '../../presentation/sequence.ts';
import { calendarOfSpace } from '../../world-model/world-settings.ts';
import { InlineName, NEW_SHOT_HINT } from '../components/Presentation.tsx';
import { openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { chapterName, chapterNow, enterChapter } from '../chapter.ts';
import { chapterMenu } from '../chapter-acts.ts';
import { eventsHere } from '../events-here.ts';
import { ChartList } from '../charts/ChartList.tsx';
import { ShotPicture } from '../map-pictures.tsx';
import { StatusMark } from '../status.tsx';
import { statusOf } from '../../domain/status.ts';
import { asRow } from '../rows.ts';
import { askMp4, chooseShot, createShot, exportedAt, goToShot, moveShotTo, openShot, renameShot, settingsOf, shotChapter, shotIn, shotMenu, shotsInOrder, wholeHistoryShot } from '../shot-actions.ts';
import { Section } from './Lists.tsx';

/** (present-80) "Exported 16 Dec, 12.43", or not yet. */
function exportedWords(at: number | null): string {
  if (!at) return 'Not exported yet';
  const d = new Date(at);
  return `Exported ${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

/** (words-35) What a new shot can be made of: the date viewed, or an event by name (those near the date first). */
function shotFromMenu(): MenuItem[] {
  const near = eventsHere().map((x) => ({ x, d: Math.abs(x.start_day - store.time.day) })).sort((a, b) => a.d - b.d).slice(0, 20).map((o) => o.x).sort((a, b) => a.start_day - b.start_day);
  return [
    { label: `From the date viewed (${fmt(store.time)})`, testId: 'new-shot-date', run: () => { createShot('date'); } },
    ...(near.length ? ['divider' as const, { heading: 'An event' }] : []),
    ...near.map((x) => ({ label: x.name, testId: `new-shot-event-${x.id}`, run: () => { createShot(x.id); } })),
  ] as MenuItem[];
}

/** How long something lasts: "40 s", "1 min 15 s". */
const lasts = (secs: number): string => { const n = Math.max(1, Math.round(secs)), m = Math.floor(n / 60); return !m ? `${n} s` : `${m} min${n % 60 ? ` ${n % 60} s` : ''}`; };
interface Shot { id: string; name: string; no: number; st: ShotSettings | null; chapter: string | null }
const secondsOf = (x: Shot): number => (x.st ? x.st.frames / x.st.fps : 0);

export function ShotsPanel() {
  const s = useStore();
  const w = s.world!;
  const shots = shotsInOrder(w).map((r, i): Shot => { const st = settingsOf(r); return { id: r.id, name: r.name, no: i + 1, st, chapter: shotChapter(w, st) }; });
  const exportPage = s.pageNow() === 'export';
  // (D674) In the other rooms the same list: a click goes to where and when the shot begins, a double-click opens it in Presentation.
  const here = s.mode === 'present';
  // (There a new shot is of what is in view: the event chosen, else the date viewed; it is said, with the way to it.)
  const make = (whole: boolean) => {
    const id = whole ? wholeHistoryShot() : createShot(here || s.selection?.kind === 'event' ? undefined : 'date');
    if (id && !here) s.result(`The shot “${s.world!.get('sequence', id)?.name ?? ''}” is ready.`, { label: 'Open in Presentation', run: () => openShot(id) });
  };
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => askMp4(), []);
  // (D499, session-18) With no dated change "+ Whole history" is grey, its reason on hover, so "+ Shot" is the clear choice.
  const hasHistory = s.changeTimes().some((t) => Number.isFinite(t.day));
  // (present-21) Which map each shot is on, where the shots are on more than one.
  const many = new Set(shots.map((x) => x.st?.spaceId ?? '')).size > 1;
  // (D676) In a chapter: the shots that tell it, and those of no chapter in its years; the others folded under them.
  const now = chapterNow(), mine = now ? shots.filter((x) => shotIn(w, x.st, now)) : shots, rest = now ? shots.filter((x) => !mine.includes(x)) : [];

  const line = (x: Shot) => {
    const cal = calendarOfSpace(w.get('map_space', x.st?.spaceId ?? '')), said = x.name.startsWith(`${x.no} `);
    return (
      <div {...asRow} data-looks="" className={`row shot-row ${s.shotId === x.id ? 'sel' : ''} ${over === x.id ? 'drop-before' : ''}`} data-testid="shot-row" data-shot={x.id}
        draggable={renaming !== x.id}
        onDragStart={(e) => { setDragged(x.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.name); }}
        onDragOver={(e) => { if (!dragged || dragged === x.id) return; e.preventDefault(); e.stopPropagation(); setOver(x.id); }}
        onDragLeave={() => setOver((o) => (o === x.id ? null : o))}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragged) moveShotTo(dragged, x.id); setDragged(null); setOver(null); }}
        onDragEnd={() => { setDragged(null); setOver(null); }}
        onClick={() => (here ? chooseShot(x.id) : goToShot(x.id))}
        onDoubleClick={() => (here ? setRenaming(x.id) : openShot(x.id))}
        onContextMenu={(e) => { if (here) chooseShot(x.id); openMenu(e, [...(here ? [] : [{ label: 'Open in Presentation ↗', testId: 'shot-open', run: () => openShot(x.id) } satisfies MenuItem]), ...shotMenu(x.id)], x.name); }}
        title={`${x.name}\n${here ? 'Click to choose; double-click to rename; drag to put it elsewhere in the order; right-click for more' : 'Click: the map where and when it begins; double-click: open it in Presentation; right-click for more'}`}>
        <ShotPicture id={x.id} className="row-pic" />
        <span className="row-words">
          {/* (D522, scale-27) Numbered by their place, apart from their names (where a name does not begin with it already). */}
          {renaming === x.id
            ? <InlineName value={x.name} onDone={(n) => { setRenaming(null); if (n !== null) renameShot(x.id, n); }} />
            : <span className="row-title shot-row-name">{!said && <span className="shot-no">{x.no}</span>}{x.name} <StatusMark at={statusOf(w, 'shot', x.id)} /></span>}
          <span className="muted row-more-of" data-testid="shot-row-when">{x.st ? `${sayYears(dateAt(x.st, 0), dateAt(x.st, x.st.frames - 1), cal)} · ${lasts(secondsOf(x))}` : ''}</span>
          {many && <span className="muted row-more-of" data-testid="shot-row-map">{w.get('map_space', x.st?.spaceId ?? '')?.name ?? ''}</span>}
          {/* (present-80) On the Export page, what each was exported. */}
          {exportPage && <span className="muted row-more-of" data-testid="shot-row-exported">{exportedWords(exportedAt(x.id))}</span>}
        </span>
      </div>
    );
  };
  /** The shots in their order; the chapter they tell stands over the first of them, and where it changes. */
  const listed = (list: Shot[]) => {
    const heads = list.some((x) => x.chapter !== list[0].chapter || (x.chapter && x.chapter !== now));
    return list.map((x, i) => {
      if (!heads || (i ? list[i - 1].chapter === x.chapter : !x.chapter)) return <Fragment key={x.id}>{line(x)}</Fragment>;
      const next = list.findIndex((y, k) => k > i && y.chapter !== x.chapter), run = list.slice(i, next < 0 ? undefined : next), g = x.chapter ? w.get('event_group', x.chapter) : null;
      return (
        <Fragment key={x.id}>
          <div className="row shots-chapter" data-looks="" data-testid="shots-chapter" title={g ? `The chapter these shots tell. A double-click goes into it` : 'These shots tell no chapter'} onDoubleClick={() => { if (g) enterChapter(g.id); }} onContextMenu={(e) => { if (g) openMenu(e, chapterMenu(g.id), g.name); }}>
            {g && <span className="swatch round" style={{ background: g.color }} />}<span className="cut">{g?.name ?? 'No chapter'}</span><span className="muted row-count">{run.length} · {lasts(run.reduce((n, y) => n + secondsOf(y), 0))}</span>
          </div>
          {line(x)}
        </Fragment>
      );
    });
  };
  return (
    <div className="shots-panel" data-testid="shots-panel">
      <section className="section">
        {/* (present-65) The tab says "Shots": only the two buttons here; on the Export page, none. */}
        {!exportPage && <div className="section-head shots-head plan-hide"><span /><span>
          <button className="small" onClick={() => make(true)} disabled={!hasHistory} title={!hasHistory ? 'No history yet: draw or import some.' : now ? 'One shot of the whole chapter, its first event to its last, every change animated.' : 'One shot of the whole history, first change to last, every change animated.'} data-testid="list-new-shot-history">+ {now ? 'Whole chapter' : 'Whole history'}</button>{' '}
          <button className="small" onClick={() => make(false)} title={here ? NEW_SHOT_HINT : 'A shot of the event chosen; with none, a year from the date viewed, framed as the map is now'} data-testid="list-new-shot">+ Shot</button>
          {/* (words-35) A shot of the date viewed or of an event chosen by name, without choosing it elsewhere first. */}
          <button className="small list-more icon-only" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu({ clientX: r.left, clientY: r.bottom + 2, preventDefault: () => {} }, shotFromMenu(), 'A new shot of'); }} aria-haspopup="menu" title="A new shot of the date viewed, or of an event by name" data-testid="new-shot-from"><Icon name="down" size={12} /></button>
        </span></div>}
        <div className="section-body" onDragOver={(e) => { if (dragged) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (dragged && !over) moveShotTo(dragged, null); setDragged(null); setOver(null); }}>
          {listed(mine)}
          {!shots.length && <div className="muted pad">A shot shows a stretch of history as a film. + Shot makes one.</div>}
          {!!shots.length && !mine.length && <div className="muted pad" data-testid="shots-none-here">No shot tells “{chapterName(now)}” yet.</div>}
        </div>
      </section>
      {rest.length > 0 && <Section title="Other shots" fold="shots:others" folds count={rest.length}>{listed(rest)}</Section>}
      <ChartList />
    </div>
  );
}
