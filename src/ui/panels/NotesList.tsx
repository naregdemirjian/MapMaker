// The Notes list (D656, D674), the last of the five: what is written in Plan (D667), found from any room; a click turns to
// the note, at its place and its date. Nothing is changed here, and nothing counted or marked as done.
import { useStore, store } from '../store.ts';
import { instant } from '../../core-time/index.ts';
import { calendarOfSpace } from '../../world-model/world-settings.ts';
import { isBlank, mapTouched, noteAnswers, noteGlimpse, writtenAt, type PlanNote } from '../../domain/plan.ts';
import { nextNote, openNote, usePlan } from '../plan/plan.ts';
import { turn } from '../plan/turn.ts';
import { Icon } from '../components/Icon.tsx';
import { keyWords } from '../keys.ts';
import { asRow } from '../rows.ts';

/** The date (and, where the project has several, the map) of the story a note was written at. */
function placeOf(n: PlanNote): { short: string; long: string } {
  const w = store.world, sp = n.place && w?.get('map_space', n.place.space);
  if (!w || !sp) return { short: '', long: '' };
  const t = instant(n.place!.day, n.place!.ms), cal = calendarOfSpace(sp), many = w.all('map_space').length > 1;
  return { short: cal.format(t, 'year'), long: `${many ? `${sp.name}, ` : ''}${cal.format(t, 'day')}` };
}

export function NotesList() {
  const s = useStore(), p = usePlan(), filter = s.listFilters.notes ?? '', find = filter.trim(), now = Date.now();
  const notes = p.key === s.projectId ? p.book.notes.filter((n) => !isBlank(n)).reverse() : [], shown = find ? notes.filter((n) => noteAnswers(n, find)) : notes;
  const setFilter = (v: string) => s.set({ listFilters: { ...s.listFilters, notes: v } });
  return (
    <div className="list-panel" data-list="notes" data-testid="notes-list">
      <div className="list-filter" data-looks=""><input type="search" placeholder="Filter the notes" value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setFilter(''); }} data-testid="list-filter-notes" aria-label="Filter the notes" /></div>
      <div className="story-head"><span className="muted cut">{notes.length ? 'The newest first' : ''}</span><button className="small" data-looks="" onClick={() => { turn(true); nextNote(); }} title={keyWords('Turns to Plan, at an empty line (\\)')} data-testid="notes-list-new">+ Note</button></div>
      <div className="lists">
        {shown.map((n) => {
          const at = placeOf(n), words = noteGlimpse(n, find, 200);
          return (
            <div {...asRow} data-looks="" key={n.id} className="row one-line" onClick={() => openNote(n.id)} title={`${words || 'Drawn, with no words'}\n${[at.long, `written ${writtenAt(n.made, now)}`].filter(Boolean).join(' · ')}`} data-testid="note-row">
              <Icon name={mapTouched(n.map) ? 'map' : n.events?.length ? 'clock' : 'text'} size={14} className="muted" />
              <span className="row-name">{words || <span className="muted">Drawn on the map</span>}</span>
              <span className="row-count muted">{at.short}</span>
            </div>
          );
        })}
        {!shown.length && <div className="muted pad" data-testid="notes-none">{find ? `No note has “${find}”.` : keyWords('Nothing written yet. Plan (\\) is for ideas: words, borders, dates, all loose until you want them.')}</div>}
      </div>
    </div>
  );
}
