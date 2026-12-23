// A chapter's page in Properties (D674): its name and colour, how much is in it, a few words of what happens in it, what
// it is inside, its years, deleting. (D678) With its cover, who is in it, what it did to the land, and its shots. (The events
// in it are in the Story list, where it was chosen.)
import { useEffect, useState } from 'react';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterFacts, chapterNode, chapterSettings, chapterTree, chapterWithin, inChapter } from '../../domain/chapters.ts';
import { chapterProgress, progressParts } from '../../domain/status.ts';
import { StatusButton } from '../status.tsx';
import { sayWhen } from '../../domain/plan-time.ts';
import { chapterNow, enterChapter, fitChapter } from '../chapter.ts';
import { deleteChapterNow } from '../chapter-acts.ts';
import { calendarNow } from '../calendar-now.ts';
import { allHere } from '../events-here.ts';
import { openFind } from '../find/find.ts';
import { DateField } from '../inputs.tsx';
import { useFocusRequest } from '../keys.ts';
import { PropGroup } from '../shell/Group.tsx';
import { landChangedIn, whoIsIn } from '../../domain/thing-history.ts';
import { useLand } from '../land.ts';
import { settingsOf, shotIn, shotsInOrder } from '../shot-actions.ts';
import { ChapterCover, LandChanged, ShotLines, WhoIsIn } from './PageParts.tsx';
import { ColourSquare, NameInPlace } from './PropParts.tsx';
import { NamedIn, OwnText } from './NamedParts.tsx';
import { ItsDiary } from './Diary.tsx';
import { compare, instant } from '../../core-time/index.ts';

export function ChapterPage({ id }: { id: string }) {
  const s = useStore(), w = s.world!, n = chapterNode(w, id), focusKey = useFocusRequest(s.focusName);
  const words = n ? chapterSettings(n.row).summary ?? '' : '', [text, setText] = useState(words), land = useLand();
  useEffect(() => setText(words), [id, words]);
  if (!n) return null;
  const g = n.row, set = chapterSettings(g), what = n.theme ? 'theme' : 'chapter', here = chapterNow() === id;
  const events = allHere(), facts = chapterFacts(w, events).get(id), mine = events.filter((e) => inChapter(w, e.id, id)), far = progressParts(chapterProgress(w, events, s.branch).get(id));
  const who = whoIsIn(w, land, mine), changed = land ? landChangedIn(land, mine) : [], shots = shotsInOrder(w).map((x) => ({ id: x.id, name: x.name, st: settingsOf(x) })).filter((x) => shotIn(w, x.st, id));
  const change = (p: cmd.ChapterPatch) => s.execute((wd) => cmd.updateEventGroup(wd, id, p));
  const within = chapterWithin(w, id), others = chapterTree(w).filter((x) => !x.theme && !within.has(x.id)), from = set.from && instant(...set.from), to = set.to && instant(...set.to), own = !!from && !!to;
  return (
    <div className="panel" data-testid="chapter-panel">
      <h3 className="name-top"><ColourSquare color={g.color} onPick={(color) => change({ color })} testId="chapter-colour" /><NameInPlace value={g.name} focusKey={focusKey} onRename={(name) => change({ name })} testId="chapter-name" /></h3>
      <div className="page-kind"><span className="muted" data-testid="chapter-line">{[n.theme ? 'Theme' : 'Chapter', facts?.from && facts.to ? sayWhen(facts.from, facts.to, calendarNow(), true) : null, `${facts?.count ?? 0} ${facts?.count === 1 ? 'event' : 'events'}`].filter(Boolean).join(' · ')}{!!facts?.waits && <span>{'\u00a0· '}<button className="link" data-looks="" onClick={() => openFind({ chapter: id, kind: 'event', loose: 'nodate' })} title="Which they are" data-testid="chapter-no-date">{`${facts.waits} with no date yet`}</button></span>}{far.map((x) => <span key={x.status}>{'\u00a0· '}<button className="link" data-looks="" onClick={() => openFind({ chapter: id, kind: 'event', status: x.status })} title="Which they are" data-testid={`chapter-far-${x.status}`}>{x.says}</button></span>)}</span><StatusButton kind="chapter" id={id} /></div>
      <div className="chapter-go">
        <button className="small" onClick={() => enterChapter(here ? null : id)} title={here ? 'Every event again, the date and the map as they are' : `The timeline and the lists show only this ${what}; the date goes into it`} data-testid="chapter-page-enter">{here ? 'Back to the whole story' : 'Go into it'}</button>
        <button className="small" onClick={() => fitChapter(id)} disabled={!facts?.from} title="The timeline shows its years" data-testid="chapter-page-years">Its years on the timeline</button>
      </div>
      <ChapterCover id={id} events={mine} />
      <OwnText self={id} title={g.name} value={text} onChange={setText} onBlur={() => { if (text.trim() !== words) change({ summary: text.trim() || null }); }} placeholder={`What happens in this ${what}, in a few words`} testId="chapter-summary" />
      {who.length > 0 && <PropGroup id="chapter:who" title={`Who is in it (${who.length})`}><WhoIsIn list={who} /></PropGroup>}
      {changed.length > 0 && <PropGroup id="chapter:land" title="What it changed"><LandChanged land={land!} events={mine} /></PropGroup>}
      {shots.length > 0 && <PropGroup id="chapter:shots" title={`Its shots (${shots.length})`} folded><ShotLines list={shots} /></PropGroup>}
      <NamedIn key={id} id={id} />
      <PropGroup id="chapter:place" title={n.theme ? 'Theme' : 'Chapter'}>
        {!n.theme && <label>Inside<select value={n.parent ?? ''} onChange={(e) => s.execute((wd) => cmd.moveChapter(wd, id, e.target.value))} data-testid="chapter-parent">
          <option value="">Nothing: a chapter of the story</option>
          {others.map((x) => <option key={x.id} value={x.id}>{`${'\u00a0\u00a0'.repeat(x.depth)}${x.row.name}`}</option>)}
        </select></label>}
        <label>Years<select value={own ? 'own' : 'events'} onChange={(e) => { if (e.target.value === 'own') { if (facts?.from && facts.to) change({ from: facts.from, to: facts.to }); else change({ from: s.time, to: s.time }); } else change({ from: null, to: null }); }} data-testid="chapter-years">
          <option value="events">As its events have them</option>
          <option value="own">Set here</option>
        </select></label>
        {own && <div className="chapter-years-own">
          <label>From<DateField value={from!} onChange={(t) => { if (t) change(compare(t, to!) > 0 ? { from: t, to: t } : { from: t }); }} testId="chapter-from" /></label>
          <label>To<DateField value={to!} onChange={(t) => { if (t) change(compare(t, from!) < 0 ? { from: t, to: t } : { to: t }); }} testId="chapter-to" /></label>
        </div>}
        <label className="check" title="On the timeline a short event stands inside the longer one that holds it (off: each in a row of its own)"><input type="checkbox" checked={!cmd.groupsApart(w).has(id)} onChange={(e) => { const apart = !e.target.checked; store.execute((wd) => cmd.setGroupApart(wd, id, apart)); }} data-testid="chapter-nesting" /> Events inside longer ones</label>
        <label className="check" title="A theme runs through the chapters: an event can be under it and stay in its own chapter"><input type="checkbox" checked={n.theme} onChange={(e) => change({ theme: e.target.checked })} data-testid="chapter-is-theme" /> A theme, through every chapter</label>
      </PropGroup>
      <ItsDiary kind="chapter" id={id} />
      {/* (D547, properties-49) Deleting looks the same everywhere: a red button at the foot. */}
      <button className="danger" onClick={() => deleteChapterNow(id)} title={n.parent && !n.theme ? `Its events go into “${w.get('event_group', n.parent)?.name}”` : 'Its events stay, unsorted'} data-testid="chapter-delete">Delete {what} only</button>
    </div>
  );
}
