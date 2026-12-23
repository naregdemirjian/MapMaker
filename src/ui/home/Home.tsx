// The project's home (D656, D683): what a project opens on, over the room it was left in, which waits under it as it was. Where
// one left off, with its picture; the chapters as cards; the diary; and beside them what looks left over, the saved views, what
// was opened last and the maps. All of it is read out of the project: there is nothing to fill in or keep up. A click on
// anything goes there, into the room (store.set puts the home away); the page itself changes nothing unasked.
// (In Plan it is out of sight: Plan is of the map under it.)
import { useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { store, useStore, type MenuItem, type Selection } from '../store.ts';
import { compare } from '../../core-time/index.ts';
import { chapterFacts, chapterPath, chapterTree, inChapter, UNSORTED, type ChapterNode } from '../../domain/chapters.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTimes, clock, sayAgo, WORK_NAMES, type Work } from '../../domain/diary.ts';
import { LOOSE_WORDS } from '../../domain/find.ts';
import { linkOf, LINK_KIND_NAMES, mapTree } from '../../domain/links.ts';
import { LOOSE_KINDS } from '../../domain/loose.ts';
import { period } from '../../domain/periods.ts';
import { sayYears } from '../../domain/plan-time.ts';
import { chapterProgress, statusOf } from '../../domain/status.ts';
import { typeColor } from '../../domain/event-types.ts';
import { eventDates } from '../../domain/thing-history.ts';
import { savedViews } from '../../domain/views.ts';
import { lookedEntity } from '../../domain/group-looks.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { isStarMap } from '../../world-model/star-map.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterName, chapterNow, enterChapter } from '../chapter.ts';
import { chapterMenu, newChapterAsked } from '../chapter-acts.ts';
import { command, runCommand } from '../commands.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { FillSwatch } from '../components/CountryFill.tsx';
import { Icon } from '../components/Icon.tsx';
import { workLog } from '../diary.ts';
import { allHere, eventsHere } from '../events-here.ts';
import { looseOpen, openFind } from '../find/find.ts';
import { fmt } from '../inputs.tsx';
import { useKeptScroll } from '../kept-scroll.ts';
import { useLand } from '../land.ts';
import { mapMenuItems } from '../link-actions.ts';
import { MapAsSeen, MapPicture } from '../map-pictures.tsx';
import { coverOf } from '../page-facts.ts';
import { DiaryDays } from '../panels/Diary.tsx';
import { kindWord } from '../panels/NamedParts.tsx';
import { asRow } from '../rows.ts';
import { viewDate, openView, pictureOfView, saveViewAsked, viewItems, viewNow, viewSays } from '../saved-views.ts';
import { PAGES, STUDIOS, studioOf, type Page } from '../shell/studios.ts';
import { StatusMark } from '../status.tsx';
import { nameOfThing } from '../things.ts';
import { goOn, recordingNow } from './left.ts';
import { Read } from './Read.tsx';

/** The pictures' sizes: where one was left, the cards. */
const LEFT = { w: 400, h: 225 }, CARD = { w: 224, h: 126 };
/** How many of a kind stand there before "Show all". */
const CARDS = 12, VIEWS = 4, OPENED = 8, MAPS = 6;

export function Home() {
  const s = useStore();
  if (!s.world) return null;
  return <div className="home plan-hide" data-testid={s.home === 'read' ? 'story-read' : 'project-home'}>{s.home === 'read' ? <Read /> : <Front />}</div>;
}

function Front() {
  const s = useStore(), box = useRef<HTMLDivElement>(null);
  useLand();
  useKeptScroll(`home:${s.projectId}`, box);
  return (
    <div className="home-page" ref={box}>
      <Head />
      <div className="home-columns">
        <div className="home-column"><Left /><Chapters /><Days /></div>
        <div className="home-column"><Loose /><Views /><Opened /><Maps /></div>
      </div>
    </div>
  );
}

/** A part of the page: its name, what adds to it, and its things. */
function Part({ title, count, action, children, testId }: { title: string; count?: number; action?: ReactNode; children: ReactNode; testId: string }) {
  return <section className="home-part" data-testid={testId}><div className="home-head"><h3>{title}{count !== undefined && <span className="muted home-count">{count}</span>}</h3>{action}</div>{children}</section>;
}
const many = (n: number, one: string, more = `${one}s`): string => `${n.toLocaleString('en')} ${n === 1 ? one : more}`;
const projectName = (): string => store.projects.find((p) => p.id === store.projectId)?.name ?? store.projectId ?? '';

// ---- the head: what the project is, and how much of it there is

function Head() {
  const s = useStore(), w = s.world!, events = allHere(), tree = chapterTree(w), facts = useMemo(() => chapterFacts(w, events), [w, w.revision, events]);
  const all = [...facts.values()], from = all.flatMap((f) => f.from ?? []).sort(compare)[0], to = all.flatMap((f) => f.to ?? []).sort(compare).at(-1);
  const n = (...types: string[]) => w.rows('entity').filter((e) => types.includes(e.type_id)).length, stars = w.rows('map_space').every((m) => isStarMap(m) || m.kind === 'space');
  const chapters = tree.filter((x) => !x.theme).length, themes = tree.length - chapters, inThem = chapters || themes ? ` in ${[chapters && many(chapters, 'chapter'), themes && many(themes, 'theme')].filter(Boolean).join(' and ')}` : '';
  const said = [from && to && sayYears(from, to, calendarNow()), events.length > 0 && `${many(events.length, 'event')}${inThem}`,
    n('polity', 'faction') > 0 && many(n('polity', 'faction'), stars ? 'power' : 'country', stars ? 'powers' : 'countries'), n('settlement') > 0 && many(n('settlement'), 'city', 'cities'), n('character') > 0 && many(n('character'), 'person', 'people'), many(w.rows('map_space').length, 'map')];
  const line = (id: string, label: string, run?: () => void): MenuItem => ({ label, testId: `home-${id}`, run: run ?? (() => runCommand(command(id))) });
  const settings = (): MenuItem[] => [
    line('rename', 'Rename the project…', () => void s.askText('Rename the project', 'Its name', projectName(), 'Rename').then((name) => { if (name?.trim()) void s.renameOpenProject(name); })),
    'divider',
    line('event-types', 'Event types…'), line('branches', 'Branches (alternative timelines)…'), ...(command('calendar').enabled?.(s) ? [line('calendar', 'Calendar…')] : []),
    'divider',
    line('versions', 'Versions and backups…'), line('data-export', 'Export data for other programs…'), line('show-exports', 'Show the exports folder'),
  ];
  return (
    <header className="home-title">
      <div className="home-words"><h2 data-testid="home-name">{projectName()}</h2><p className="muted" data-testid="home-says">{said.filter(Boolean).join(' · ')}</p></div>
      {events.some((e) => !isBaseEvent(e.id)) && <button onClick={() => s.openHome('')} title="The chapters and their events as text, with small maps" data-testid="home-read">Read the story so far</button>}
      <button aria-haspopup="menu" onClick={(e) => openMenu(e, settings(), 'Project')} title="Its name, calendar, event types, versions, exports" data-testid="home-settings">Project settings<Icon name="down" size={12} /></button>
    </header>
  );
}

// ---- where one left off

/** "today 14:20", "yesterday 21:40", "5 days ago". */
const whenLeft = (at: number): string => { const now = Date.now(), ago = sayAgo(at, now); return ago === 'yesterday' ? `yesterday ${clock(at)}` : ago; };
function Left() {
  const s = useStore(), w = s.world!, now = viewNow();
  if (!now) return null;
  const into = recordingNow(), first = s.leftOff?.at === 0, chosen = s.selection && s.selection.kind !== 'change' ? nameOfThing(s.selection as Selection) : '', shot = now.shot ? w.get('sequence', now.shot)?.name : '';
  const room = s.onStarMap && s.mode === 'world' ? { stars: 'Stars', territory: 'Territory', style: 'Looks' }[s.starMode] : now.page === 'charts' || now.page === 'export' ? PAGES.find((p) => p.id === now.page)!.name : STUDIOS.find((x) => x.id === studioOf(now.page as Page))!.name, chapter = chapterNow();
  return (
    <section className="home-left" data-testid="home-left">
      <button className="small-map home-left-map" onClick={goOn} title="Back to work there" aria-label="Continue where you left off">
        <MapPicture id="home:left" of={now.shot ? { shot: now.shot } : pictureOfView({ ...now, id: '', name: '', made: 0 })} {...LEFT} />
      </button>
      <div className="home-left-words">
        {!first && <span className="muted">{`Where you left off${s.leftOff?.at ? ` · ${whenLeft(s.leftOff.at)}` : ''}`}</span>}
        <h3 data-testid="home-left-room">{[room, chapter && chapterName(chapter)].filter(Boolean).join(' · ')}</h3>
        <span>{[viewDate(now), w.rows('map_space').length > 1 && w.get('map_space', now.space)?.name].filter(Boolean).join(' · ')}</span>
        {(shot || chosen) && <span className="cut">{shot ? `The shot “${shot}”` : chosen[0].toUpperCase() + chosen.slice(1)}</span>}
        {into && <span className="home-recording" data-testid="home-recording"><Icon name="record" size={12} />Recording into “{w.get('event', into)!.name}”</span>}
        <button className="primary" onClick={goOn} data-testid="home-continue">{first ? 'Open the map' : 'Continue'}</button>
      </div>
    </section>
  );
}

// ---- the chapters

function Chapters() {
  const s = useStore(), w = s.world!, tree = chapterTree(w), [all, setAll] = useState(false), [drag, setDrag] = useState<{ id: string; before: string | null; over: string } | null>(null);
  const top = tree.filter((n) => !n.theme && !n.parent), list = [...top, ...tree.filter((n) => n.theme)], now = chapterNow();
  const mineAt = now ? list.findIndex((n) => n.id === chapterPath(w, now)[0]?.id) : -1, most = all ? list.length : Math.max(CARDS, Math.ceil((mineAt + 1) / 6) * 6);
  const events = allHere(), facts = chapterFacts(w, events), far = chapterProgress(w, events, s.branch), times = chapterTimes(w, workLog()), loose = facts.get(UNSORTED)?.count ?? 0;
  const add = <button className="small" onClick={() => void newChapterAsked('')} title="A new chapter of the story" data-testid="home-new-chapter"><Icon name="plus" size={12} />Chapter</button>;
  const drop = () => {
    const d = drag;
    setDrag(null);
    if (d && d.before !== d.id) s.execute((wd) => cmd.moveChapter(wd, d.id, '', d.before));
  };
  /** Where the card carried would stand: before the one pointed at, or after it. */
  const over = (e: DragEvent, n: ChapterNode) => {
    const from = drag && list.find((x) => x.id === drag.id);
    if (!from || from.theme !== n.theme) return;
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect(), beside = list.filter((x) => x.theme === n.theme), i = beside.indexOf(n), before = e.clientX < r.left + r.width / 2 ? n.id : beside[i + 1]?.id ?? null;
    if (drag!.before !== before || drag!.over !== n.id) setDrag({ ...drag!, before, over: n.id });
  };
  return (
    <Part title="Chapters" action={add} testId="home-chapters">
      {!list.length && <p className="muted">No chapters yet. A chapter gathers the events of one part of the story.</p>}
      {list.length > 0 && <div className="home-cards">
        {list.slice(0, most).map((n) => {
          const f = facts.get(n.id), p = far.get(n.id), t = times.get(n.id), inside = tree.filter((x) => x.parent === n.id).length, drawn = p ? p.events - p.toDraw : 0;
          const side = drag?.over === n.id && drag.id !== n.id ? (drag.before === n.id ? ' drop-before' : ' drop-after') : '';
          return (
            <div {...asRow} key={n.id} className={`home-card${now && chapterPath(w, now)[0]?.id === n.id ? ' on' : ''}${side}`} title={`${n.row.name}\nClick: go into it; drag: put it in order; right-click for more`} data-testid={`home-chapter-${n.row.name}`}
              onClick={() => { enterChapter(n.id); intoRoom(); }} onContextMenu={(e) => openMenu(e, chapterMenu(n.id), n.row.name)}
              draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', n.row.name); setDrag({ id: n.id, before: n.id, over: n.id }); }} onDragOver={(e) => over(e, n)} onDrop={(e) => { e.preventDefault(); drop(); }} onDragEnd={() => setDrag(null)}>
              <Cover n={n} />
              <span className="home-card-colour" style={{ background: n.row.color }} />
              <span className="home-card-words">
                <span className="home-card-name"><b className="cut">{n.row.name}</b><StatusMark at={statusOf(w, 'chapter', n.id)} /></span>
                <span className="muted cut">{[n.theme && 'Theme', f?.from && f.to && sayYears(f.from, f.to, calendarNow()), inside > 0 ? many(inside, 'chapter') : many(f?.count ?? 0, 'event')].filter(Boolean).join(' · ')}</span>
                {p && p.events > 0 && <span className="home-far" title={p.toDraw ? `${p.toDraw} with nothing drawn yet` : 'Something is drawn in each'}><span className="home-bar"><span style={{ width: `${(100 * drawn) / p.events}%` }} /></span><span className="muted figures">{drawn} of {p.events} drawn</span></span>}
                {/* (Its line is there while the diary is still being read, so that nothing moves.) */}
                {(t || !workLog().complete) && <span className="muted cut">{t ? `changed ${sayAgo(t.changed.at, Date.now())}` : '\u00a0'}</span>}
              </span>
              <button className="row-more icon-only" onClick={(e) => { e.stopPropagation(); openMenu(e, chapterMenu(n.id), n.row.name); }} title="This chapter's menu" aria-label={`Menu of ${n.row.name}`} data-testid={`home-chapter-more-${n.row.name}`}><Icon name="more" /></button>
            </div>
          );
        })}
      </div>}
      {list.length > most && <button className="small page-more" onClick={() => setAll(true)} data-testid="home-chapters-all">Show all {list.length}</button>}
      {list.length > 0 && loose > 0 && <p className="muted"><button className="link" onClick={() => { enterChapter(UNSORTED); intoRoom(); }} data-testid="home-unsorted">{many(loose, 'event')}</button> in no chapter</p>}
    </Part>
  );
}
/** From a card into the room where its events are: History, or the Timeline where one was there. */
function intoRoom(): void {
  const s = store, page = s.pageNow();
  if (s.onStarMap) { if (s.mode === 'present' || s.starMode !== 'territory') { s.set({ mode: 'world', presentCamera: null, playing: false }); s.setStarMode('territory'); } } else if (page !== 'history' && page !== 'timeline') s.setPage('history');
  s.set({ home: null });
}
/** Its map; where nothing of it is on a map, its name's room is kept empty. */
function Cover({ n }: { n: ChapterNode }) {
  const w = store.world!, events = eventsHere(), key = `${w.serial}|${w.revision}|${store.branch}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shown = useMemo(() => { const facts = chapterFacts(w, events).get(n.id); return facts?.count || facts?.own ? coverOf(n.id, events.filter((e) => inChapter(w, e.id, n.id)), CARD.w, CARD.h) : null; }, [key, n.id]);
  return <span className={`home-cover${shown ? '' : ' none'}`}>{shown && <MapPicture id={`card:${n.id}`} of={shown.pic} {...CARD} />}</span>;
}


// ---- the diary

function Days() {
  const log = workLog(), [work, setWork] = useState<Work | ''>('');
  const has = useMemo(() => (Object.keys(WORK_NAMES) as Work[]).filter((k) => log.steps.some((x) => !x.undone && x.works.includes(k))), [log, log.version]);
  return (
    <Part title="Diary" testId="home-diary" action={has.length > 1 && <div className="seg diary-kinds" role="group" aria-label="What to show">
      {(['', ...has] as Array<Work | ''>).map((k) => <button key={k} className={`small ${work === k ? 'on' : ''}`} aria-pressed={work === k} onClick={() => setWork(k)} data-testid={`home-diary-${k || 'all'}`}>{k ? WORK_NAMES[k] : 'All'}</button>)}
    </div>}>
      <DiaryDays work={work} first={12} />
    </Part>
  );
}

// ---- beside them

/** What looks left over, by kind: a click shows them. (Nothing where there is nothing.) */
function Loose() {
  const s = useStore();
  if (s.onStarMap) return null;
  const kinds = LOOSE_KINDS.map((k) => ({ k, n: new Set(looseOpen(k).map((l) => l.key)).size })).filter((x) => x.n > 0);
  if (!kinds.length) return null;
  return (
    <Part title="Loose ends" testId="home-loose">
      {kinds.map(({ k, n }) => <div {...asRow} key={k} className="row one-line" title={`${LOOSE_WORDS[k].says}\nClick: see them`} onClick={() => openFind({ loose: k })} data-testid={`home-loose-${k}`}><span className="cut">{LOOSE_WORDS[k].name}</span><span className="row-end">{n}</span></div>)}
    </Part>
  );
}

function Views() {
  const s = useStore(), list = savedViews(s.world!), [all, setAll] = useState(false);
  if (!list.length) return null;
  return (
    <Part title="Saved views" count={list.length} testId="home-views" action={<button className="small" onClick={() => void saveViewAsked()} title="Keep where you left off under a name" data-testid="home-save-view"><Icon name="plus" size={12} />View</button>}>
      <div className="home-cards views">
        {(all ? list : list.slice(0, VIEWS)).map((v) => (
          <div {...asRow} key={v.id} className="home-card" title={`${v.name}\n${viewSays(v)}\nClick: go there; right-click for more`} onClick={() => openView(v.id)} onContextMenu={(e) => openMenu(e, viewItems(v.id), v.name)} data-testid={`home-view-${v.name}`}>
            <span className="home-cover"><MapPicture id={`viewcard:${v.id}`} of={pictureOfView(v)} {...CARD} /></span>
            <span className="home-card-words"><b className="cut">{v.name}</b><span className="muted cut">{viewSays(v)}</span></span>
            <button className="row-more icon-only" onClick={(e) => { e.stopPropagation(); openMenu(e, viewItems(v.id), v.name); }} title="This view's menu" aria-label={`Menu of ${v.name}`}><Icon name="more" /></button>
          </div>
        ))}
      </div>
      {!all && list.length > VIEWS && <button className="small page-more" onClick={() => setAll(true)} data-testid="home-views-all">Show all {list.length}</button>}
    </Part>
  );
}

/** What was opened last, each as it was left: its page, its map and its date. */
function Opened() {
  const s = useStore(), w = s.world!, list = s.trail.recent().filter((x) => x.selection && 'id' in x.selection && (['event', 'entity', 'chapter', 'period', 'feature'] as const).some((k) => k === x.selection!.kind) && s.canRevisit(x)).slice(0, OPENED);
  if (!list.length) return null;
  const facts = chapterFacts(w, eventsHere());
  return (
    <Part title="Recently opened" testId="home-opened">
      {list.map((x) => {
        const sel = x.selection as { kind: 'event' | 'entity' | 'chapter' | 'period' | 'feature'; id: string }, pd = sel.kind === 'period' ? period(w, sel.id) : null, name = nameOfThing(sel), e = sel.kind === 'entity' ? w.get('entity', sel.id) : undefined, ev = sel.kind === 'event' ? w.get('event', sel.id) : undefined, type = ev && typeColor(w, ev.type_id), f = sel.kind === 'chapter' ? facts.get(sel.id) : undefined;
        const when = ev ? fmt(eventDates(ev).start, 'year') : f?.from && f.to ? sayYears(f.from, f.to, calendarNow()) : pd ? sayYears(pd.start, pd.end, calendarNow()) : '';
        return (
          <div {...asRow} key={`${sel.kind}:${sel.id}`} className="row one-line" onClick={() => s.revisit(x)} title={`${name}\nClick: open it as it was left, ${fmt(x.time)}`} data-testid={`home-opened-${name}`}>
            {e && (e.type_id === 'polity' || e.type_id === 'faction') ? <FillSwatch entity={lookedEntity(w, e)} /> : sel.kind === 'chapter' ? <span className="swatch round" style={{ background: w.get('event_group', sel.id)?.color }} /> : pd ? <span className="swatch period-mark" style={{ background: pd.color }} /> : <span className="swatch event-mark" style={type ? { color: type } : undefined} />}
            <span className="cut">{name}</span><span className="muted page-words">{kindWord(sel)}</span><span className="row-end">{when}</span>
          </div>
        );
      })}
    </Part>
  );
}

function Maps() {
  const s = useStore(), w = s.world!, rows = mapTree(w), [all, setAll] = useState(false);
  const open = (id: string) => { if (id !== s.spaceId) s.openMap(id); s.showMap(); s.set({ home: null }); };
  return (
    <Part title="Maps" count={rows.length} testId="home-maps" action={<button className="small" onClick={() => runCommand(command('new-map'))} title="Another map for this project" data-testid="home-new-map"><Icon name="plus" size={12} />Map</button>}>
      {(all ? rows : rows.slice(0, MAPS)).map(({ space: sp, depth }) => {
        const l = linkOf(w, sp);
        return (
          <div {...asRow} key={sp.id} className="row map-row" style={depth ? { paddingLeft: 8 + 12 * depth } : undefined} onClick={() => open(sp.id)} onContextMenu={(e) => openMenu(e, mapMenuItems(sp.id), sp.name)} title={`${sp.name}\nClick: open it; right-click for more`} data-testid={`home-map-${sp.name}`}>
            <MapAsSeen id={sp.id} className="row-pic" />
            <span className="row-words"><span className="row-title">{sp.name} <StatusMark at={statusOf(w, 'map', sp.id)} /></span>{(l || sp.id === s.spaceId) && <span className="muted row-more-of"><span className="cut">{[l && LINK_KIND_NAMES[l.link.kind], sp.id === s.spaceId && 'the one you were on'].filter(Boolean).join(' · ')}</span></span>}</span>
            <button className="row-more icon-only" onClick={(e) => { e.stopPropagation(); openMenu(e, mapMenuItems(sp.id), sp.name); }} title="This map's menu" aria-label={`Menu of ${sp.name}`}><Icon name="more" /></button>
          </div>
        );
      })}
      {!all && rows.length > MAPS && <button className="small page-more" onClick={() => setAll(true)} data-testid="home-maps-all">Show all {rows.length}</button>}
    </Part>
  );
}
