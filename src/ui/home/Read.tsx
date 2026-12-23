// The story so far, to read (D656, D683): the chapters with their words and their events, as text, with a small map beside what
// changed one; to have a part in mind again before working on it. At the left the contents: the whole story, or one chapter
// with those inside it. An event's name goes to it on the map. Written out of the project as it is; nothing here is edited.
import { useRef } from 'react';
import { store, useStore } from '../store.ts';
import { chapterFacts, chapterNode, chapterSettings, chapterTree, homeChapter, inChapter, UNSORTED, type ChapterNode } from '../../domain/chapters.ts';
import type { LandLedger } from '../../domain/land-ledger.ts';
import { sayWhen, sayYears } from '../../domain/plan-time.ts';
import { eventDates, landOfEvent } from '../../domain/thing-history.ts';
import type { EventRow } from '../../world-model/schema.ts';
import { calendarNow } from '../calendar-now.ts';
import { Icon } from '../components/Icon.tsx';
import { eventsHere } from '../events-here.ts';
import { goThere } from '../find/find.ts';
import { useKeptScroll } from '../kept-scroll.ts';
import { useLand } from '../land.ts';
import { MapPicture } from '../map-pictures.tsx';
import { cameraFor, coverOf, eventsFrame, roundEvent } from '../page-facts.ts';
import { asRow } from '../rows.ts';
import { openThing } from '../things.ts';

const PIC = { w: 224, h: 126 };

export function Read() {
  const s = useStore(), w = s.world!, land = useLand(), events = eventsHere(), tree = chapterTree(w), facts = chapterFacts(w, events), box = useRef<HTMLDivElement>(null);
  const at = s.reading === UNSORTED ? UNSORTED : chapterNode(w, s.reading)?.id ?? '', node = chapterNode(w, at), loose = facts.get(UNSORTED)?.count ?? 0;
  useKeptScroll(`read:${s.projectId}:${at}`, box);
  const years = (id: string) => { const f = facts.get(id); return f?.from && f.to ? sayYears(f.from, f.to, calendarNow()) : ''; };
  const contents = [{ id: '', name: 'Whole story', depth: 0, colour: '' }, ...tree.map((n) => ({ id: n.id, name: n.row.name, depth: n.depth, colour: n.row.color })), ...(loose && tree.length ? [{ id: UNSORTED, name: 'In no chapter', depth: 0, colour: '' }] : [])];
  // (In order of the story: the theme's events stand in their own chapters already.)
  const story = tree.filter((n) => !n.theme && !n.parent), i = contents.findIndex((c) => c.id === at), next = at && at !== UNSORTED ? contents[i + 1 + (node ? within(node) : 0)] : undefined;
  return (
    <div className="story-read">
      <nav className="story-contents" aria-label="The chapters">
        <button className="link" onClick={() => s.leaveReading()} data-testid="read-back"><Icon name="left" size={12} />Back</button>
        {contents.map((c) => <div {...asRow} key={c.id} className={`row one-line${c.id === at ? ' sel' : ''}`} style={{ paddingLeft: 8 + 12 * c.depth }} onClick={() => s.openHome(c.id)} data-testid={`read-${c.name}`}>
          {c.colour && <span className="swatch round" style={{ background: c.colour }} />}<span className="cut">{c.name}</span><span className="row-end">{c.id ? years(c.id) : ''}</span></div>)}
      </nav>
      <div className="story-page" key={at} ref={box} data-testid="read-page">
        {!at && <h2>{s.projects.find((p) => p.id === s.projectId)?.name ?? s.projectId}</h2>}
        {node ? <Chapter n={node} land={land} events={events} top /> : at === UNSORTED ? <Events list={events.filter((e) => !homeChapter(w, e.id))} land={land} />
          : <>{story.map((n) => <Chapter key={n.id} n={n} land={land} events={events} />)}
            {loose > 0 && <>{story.length > 0 && <h3>In no chapter</h3>}<Events list={events.filter((e) => !homeChapter(w, e.id))} land={land} /></>}</>}
        {next && <div className="told"><span /><button className="story-next" onClick={() => s.openHome(next.id)} data-testid="read-next">Next: {next.name}<Icon name="right" size={12} /></button></div>}
      </div>
    </div>
  );
}
/** How many chapters are inside one, at any depth. */
const within = (n: ChapterNode): number => n.inside.reduce((all, id) => all + 1 + within(chapterNode(store.world!, id)!), 0);

/** A chapter: its name and years, its words, its own events, then those inside it. (A theme: all its events.) */
function Chapter({ n, land, events, top = false }: { n: ChapterNode; land: LandLedger | null; events: readonly EventRow[]; top?: boolean }) {
  const w = store.world!, f = chapterFacts(w, events).get(n.id), words = chapterSettings(n.row).summary?.trim(), all = events.filter((e) => inChapter(w, e.id, n.id)), own = n.theme ? all : all.filter((e) => homeChapter(w, e.id) === n.id), cover = all.length ? coverOf(n.id, all, PIC.w, PIC.h) : null;
  const Name = top ? 'h2' : 'h3';
  return (
    <section className="story-chapter" data-testid={`read-chapter-${n.row.name}`}>
      <div className="told">
        <span className="told-when" />
        <div className="told-words">
          <Name><span className="swatch round" style={{ background: n.row.color }} />{n.row.name}</Name>
          <p className="muted">{[f?.from && f.to && sayYears(f.from, f.to, calendarNow()), `${all.length} ${all.length === 1 ? 'event' : 'events'}`].filter(Boolean).join(' · ')}</p>
          {words && <Paragraphs text={words} />}
        </div>
        {cover && <MapPicture id={`card:${n.id}`} of={cover.pic} {...PIC} className="told-map" />}
      </div>
      <Events list={own} land={land} />
      {n.inside.map((id) => { const m = chapterNode(w, id); return m && <Chapter key={id} n={m} land={land} events={events} />; })}
    </section>
  );
}
const Paragraphs = ({ text }: { text: string }) => <>{text.split(/\n+/).filter((x) => x.trim()).map((x, i) => <p key={i}>{x}</p>)}</>;

function Events({ list, land }: { list: readonly EventRow[]; land: LandLedger | null }) {
  return <>{list.map((e) => <Told key={e.id} e={e} changed={landOfEvent(land, e.id).length > 0} />)}</>;
}
/** An event: when, its name, its words; and the land it changed. */
function Told({ e, changed }: { e: EventRow; changed: boolean }) {
  const { start, end } = eventDates(e), round = changed ? roundEvent(e.id) : null, frame = round && eventsFrame(`event:${e.id}`, [e.id]);
  const go = () => { if (store.onStarMap) openThing({ kind: 'event', id: e.id }, start); else goThere({ kind: 'event', id: e.id }); };
  return (
    <article className="told" data-testid={`read-event-${e.name}`}>
      <span className="told-when muted">{sayWhen(start, end, calendarNow(), true)}</span>
      <div className="told-words"><button className="link" onClick={go} title="Go to it on the map">{e.name}</button><Paragraphs text={e.description ?? ''} /></div>
      {round && frame && store.world!.get('map_space', frame.space) && <MapPicture id={`event:${e.id}:after`} of={{ space: frame.space, t: round.after, branch: store.branch, plain: { changed: e.id }, ...cameraFor(frame.space, frame.box, PIC.w, PIC.h) }} {...PIC} className="told-map" />}
    </article>
  );
}
