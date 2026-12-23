// A period's page in Properties (D658, D687): its name and colour, when it is and for how long, how it looks and where it is
// shown, what happens in it by chapter, the land that changed hands in it, notes, deleting.
import { useEffect, useState } from 'react';
import { changePeriods, period, periodName, periodWhen, type Period } from '../../domain/periods.ts';
import { calendarNow } from '../calendar-now.ts';
import { Icon } from '../components/Icon.tsx';
import { PeriodFields } from '../components/PeriodFields.tsx';
import { useFocusRequest } from '../keys.ts';
import { useLand } from '../land.ts';
import { useMaking } from '../period-draft.ts';
import { deletePeriodsNow, eventsOf, playPeriod, shotOfPeriod, zoomToPeriod } from '../period-acts.ts';
import { PropGroup } from '../shell/Group.tsx';
import { useStore } from '../store.ts';
import { longSays } from '../time/period-dates.ts';
import { landChangedIn } from '../../domain/thing-history.ts';
import { ItsDiary } from './Diary.tsx';
import { NamedIn, OwnText } from './NamedParts.tsx';
import { EventsByChapter, LandChanged } from './PageParts.tsx';
import { ColourSquare, NameInPlace } from './PropParts.tsx';

export function PeriodPage({ id }: { id: string }) {
  // (In the hand, or with its box open: as it is there.)
  const s = useStore(), w = s.world!, own = period(w, id), p = useMaking().held.find((q) => q.id === id && !!own) ?? own, focusKey = useFocusRequest(s.focusName), cal = calendarNow(), words = p?.notes ?? '', [text, setText] = useState(words), land = useLand();
  useEffect(() => setText(words), [id, words]);
  if (!p) return null;
  const events = eventsOf(p), name = periodName(p, cal), changed = land ? landChangedIn(land, events) : [], change = (how: Partial<Period>, label?: string) => { s.execute((wd) => changePeriods(wd, [id], how, label)); };
  return (
    <div className="panel" data-testid="period-panel">
      <h3 className="name-top"><ColourSquare color={p.color} onPick={(color) => change({ color })} testId="period-page-colour" /><NameInPlace value={name} focusKey={focusKey} onRename={(n) => change({ name: n === periodWhen(p, cal) ? '' : n })} testId="period-page-name" /></h3>
      <div className="page-kind"><span className="muted" data-testid="period-line">{['Period', p.name ? periodWhen(p, cal) : null, longSays(p.start, p.end, cal), `${events.length || 'no'} ${events.length === 1 ? 'event' : 'events'}`].filter(Boolean).join(' · ')}</span></div>
      <div className="chapter-go">
        <button className="small" onClick={() => zoomToPeriod(p)} title="The timeline shows its years (F)" data-testid="period-page-zoom">Zoom to it</button>
        <button className="small" onClick={() => playPeriod(p)} title="History plays from its start to its end" data-testid="period-page-play">Play it</button>
        <button className="small" onClick={() => shotOfPeriod(p)} title="A shot of the map from its start to its end" data-testid="period-page-shot">Make a shot <Icon name="open" size={12} /></button>
      </div>
      <OwnText self={id} title={name} value={text} onChange={setText} onBlur={() => { if (text.trim() !== words) change({ notes: text }, `The notes of the period “${name}”`); }} placeholder="Notes: what this time is about" testId="period-notes" />
      <PropGroup id="period:events" title={`What happens in it (${events.length})`}><EventsByChapter key={id} events={events} /></PropGroup>
      {changed.length > 0 && <PropGroup id="period:land" title="What changed hands"><LandChanged land={land!} events={events} /></PropGroup>}
      <PropGroup id="period:looks" title="Dates and looks"><PeriodFields p={p} change={(how) => change(how)} /></PropGroup>
      <NamedIn key={id} id={id} />
      <ItsDiary kind="period" id={id} />
      <button className="danger" onClick={() => deletePeriodsNow([id])} title="It only marks time: the events in it stay" data-testid="period-page-delete">Delete period</button>
    </div>
  );
}
