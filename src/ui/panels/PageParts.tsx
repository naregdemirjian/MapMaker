// The parts a thing's page in Properties is made of (D656, D678): a country's land over time, the few moments that tell it,
// where its land came from and went; events by chapter; who is in them; who has held a place; an event's before and after; a
// chapter's cover. They tell the project as it is and go where they are clicked; they change nothing, so they work in Plan too.
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { useLive, useStore, store, type MenuItem } from '../store.ts';
import { compare, instant, type Instant } from '../../core-time/index.ts';
import { sayShort, sayWhen, sayYears } from '../../domain/plan-time.ts';
import { hasLand, landAt, type LandLedger, type LandLine } from '../../domain/land-ledger.ts';
import { byChapter, eventDates, flowsOf, holdersAt, keyMoments, landChangedIn, landOfEvent, type Holding, type LandFlow } from '../../domain/thing-history.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterSettings, type ChapterSettings } from '../../domain/chapters.ts';
import { cameraAt, dateAt, timeAt, type ShotSettings } from '../../presentation/sequence.ts';
import { calendarOfSpace } from '../../world-model/world-settings.ts';
import type { Camera } from '../../render-engine/camera.ts';
import { openShot, settingsOf, shotMenu, shotsInOrder } from '../shot-actions.ts';
import type { EventRow } from '../../world-model/schema.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterMenu } from '../chapter-acts.ts';
import { chapterNow } from '../chapter.ts';
import { entityMenu, eventMenu, openMenu } from '../components/ContextMenu.tsx';
import { FillSwatch } from '../components/CountryFill.tsx';
import { Fold, Icon } from '../components/Icon.tsx';
import { fmt } from '../inputs.tsx';
import { landPath, landShort, landUnit, landWords, useLand } from '../land.ts';
import { lightChange, movesOf, nameOf, type LitChange } from '../lit-change.ts';
import { carryThing } from '../list-drag.ts';
import { MapPicture, type Plain } from '../map-pictures.tsx';
import { lookedEntity } from '../../domain/group-looks.ts';
import { citiesNear, cameraFor, eventsFrame, eventsNearHere, facesSeen, firstMoment, goToMoment, landFrame, roundEvent } from '../page-facts.ts';
import { asRow } from '../rows.ts';
import { PropGroup } from '../shell/Group.tsx';
import { landSpan, type LandSpan } from './CastRows.tsx';

const dayOf = (t: Instant) => t.day + t.ms / 864e5;
/** A stretch of time in few words, open at either end ("until 1240", "1240–1260", "from 1260", "always"). */
const stretch = (from: Instant | null, to: Instant | null): string => (from && to ? sayYears(from, to, calendarNow()) : from ? `from ${fmt(from, 'year')}` : to ? `until ${fmt(to, 'year')}` : 'always');

// ---- a line

/** What a gain and a loss are in full, for the pointer. */
const inFull = (gained: number, lost: number): string => [gained > 0 ? `gained ${landWords(gained)}` : '', lost > 0 ? `lost ${landWords(lost)}` : ''].filter(Boolean).join(', ');
interface LineSays { swatch?: ReactNode; name: string; words?: string; end?: string; title?: string; go?: () => void; lit?: () => LitChange | null; menu?: () => MenuItem[]; carry?: string; now?: boolean; inside?: boolean; testId?: string }
/** One line of a page: a colour, a name, a few words, an amount at its end. A click goes there; pointed at, the land it tells of is lit on the map. */
export function Line({ swatch, name, words, end, title, go, lit, menu, carry, now, inside, testId }: LineSays) {
  useEffect(() => () => lightChange(null), []);
  return (
    <div {...asRow} data-looks="" className={`row one-line page-line${now ? ' sel' : ''}${inside ? ' inside' : ''}`} title={title} draggable={!!carry} onDragStart={carry ? (e) => carryThing(e, carry) : undefined}
      onClick={() => { lightChange(null); go?.(); }} onPointerEnter={lit ? () => lightChange(lit()) : undefined} onPointerLeave={lit ? () => lightChange(null) : undefined}
      onContextMenu={menu ? (e) => { const items = menu(); if (items.length) openMenu(e, items, name); } : undefined} data-testid={testId}>
      {swatch}<span className="cut">{name}</span>{words && <span className="muted page-words">{words}</span>}{end && <span className="row-end">{end}</span>}
    </div>
  );
}
/** The first few lines, and the rest one click away. */
function Some<T>({ list, most, line, more = 'more', testId }: { list: readonly T[]; most: number; line: (x: T, i: number) => ReactNode; more?: string; testId?: string }) {
  const [all, setAll] = useState(false), cut = !all && list.length > most + 1;
  return <>{(cut ? list.slice(0, most) : list).map(line)}{(cut || (all && list.length > most + 1)) && <button className="small page-more" data-looks="" onClick={() => setAll(!all)} data-testid={testId}>{cut ? `${list.length - most} ${more}` : 'Fewer'}</button>}</>;
}
/** Another thing of the project, in a line: who, and how much. */
function Who({ id, words, end, title, lit, testId }: { id: string; words?: string; end?: string; title?: string; lit?: () => LitChange | null; testId?: string }) {
  const w = store.world!, e = w.get('entity', id);
  if (!e) return <Line name="One deleted since" words={words} end={end} title={title} />;
  return <Line swatch={<FillSwatch entity={lookedEntity(w, e)} />} name={e.name} words={words} end={end} title={title ?? e.name} lit={lit} go={() => store.follow({ kind: 'entity', id })} menu={() => entityMenu(w, [id])} carry={id} testId={testId ?? `page-who-${e.name}`} />;
}

// ---- time, on a graph or a ribbon

/** What is pointed at of a stretch of time drawn across the page: the moment there; pressed or dragged, the date goes to it. */
function useDateOn(span: LandSpan | null) {
  const box = useRef<HTMLDivElement>(null), held = useRef(false), [at, setAt] = useState<Instant | null>(null);
  const moment = (e: RPointerEvent): Instant | null => {
    const r = box.current?.getBoundingClientRect();
    return r && span ? instant(Math.floor(span.from + Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))) * (span.to - span.from)), 0) : null;
  };
  const hand = {
    onPointerDown: (e: RPointerEvent) => { const t = e.button === 0 ? moment(e) : null; if (!t) return; held.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); store.setTime(t, true); },
    onPointerMove: (e: RPointerEvent) => { const t = moment(e); setAt(t); if (held.current && t) store.setTime(t, true); },
    onPointerUp: (e: RPointerEvent) => { if (!held.current) return; held.current = false; const t = moment(e); if (t) store.setTime(t); },
    onPointerCancel: () => { held.current = false; },
    onPointerLeave: () => { if (!held.current) setAt(null); },
  };
  return { box, at, hand };
}
const place = (span: LandSpan, t: Instant): string => `${(((dayOf(t) - span.from) / (span.to - span.from)) * 100).toFixed(2)}%`;
const within = (span: LandSpan, t: Instant): boolean => dayOf(t) >= span.from && dayOf(t) <= span.to;
/** The years a drawing of time runs from and to, with a few words between them. */
const Ends = ({ span, children }: { span: LandSpan; children?: ReactNode }) => <div className="graph-ends"><span>{fmt(instant(Math.floor(span.from), 0), 'year')}</span><span className="graph-says">{children}</span><span>{fmt(instant(Math.floor(span.to), 0), 'year')}</span></div>;

const GRAPH = { w: 278, h: 48 };
/** A country's land over the story, or the chapter gone into, with the date viewed on it. */
export function LandGraph({ land, line, color }: { land: LandLedger; line: LandLine; color: string }) {
  const s = useLive(), span = landSpan(land), { box, at, hand } = useDateOn(span), d = span ? landPath(line, span.from, span.to, GRAPH.w, GRAPH.h) : '';
  if (!span || !d) return null;
  return (
    <div className="page-graph" data-looks="" data-testid="land-graph">
      <div className="land-graph" ref={box} {...hand} style={{ color }} title="Its land over time. Click or drag: the date goes there">
        <svg viewBox={`0 0 ${GRAPH.w} ${GRAPH.h}`} preserveAspectRatio="none" aria-hidden="true"><path className="held" d={`${d}V${GRAPH.h}H0Z`} /><path d={d} /></svg>
        {at && <i className="graph-at" style={{ left: place(span, at) }} />}
        {within(span, s.time) && <i className="graph-now" style={{ left: place(span, s.time) }} />}
      </div>
      <Ends span={span}>{at ? `${hasLand(line, at) ? landWords(landAt(line, at)) : 'no land'} · ${fmt(at)}` : `at most ${landWords(line.most)}`}</Ends>
    </div>
  );
}

// ---- small maps

export const PIC = { w: 135, h: 76 };
function SmallMap({ id, space, t, camera, fit, plain, on, name, words, title, go, testId }: { id: string; space: string; t: Instant; camera: ReturnType<typeof cameraFor>['camera']; fit?: boolean; plain: Plain; on?: boolean; name: string; words?: string; title: string; go: () => void; testId: string }) {
  return (
    <button className={`small-map${on ? ' on' : ''}`} data-looks="" title={title} onClick={go} data-testid={testId}>
      <MapPicture id={id} of={{ space, t, branch: store.branch, camera, fit, plain }} w={PIC.w} h={PIC.h} />
      <span className="small-map-says"><span>{name}</span>{words && <span className="muted">{words}</span>}</span>
    </button>
  );
}
/** The few moments that tell how a country's land went, each a small map of the same part of the world. */
export function KeyMaps({ land, line }: { land: LandLedger; line: LandLine }) {
  const s = useStore(), list = keyMoments(line);
  if (list.length < 2) return null;
  const box = landFrame(line), cam = cameraFor(s.spaceId, box, PIC.w, PIC.h), unit = landUnit(land), first = (t: Instant) => t.day === -Infinity;
  const years = list.map((m) => (first(m.t) ? 'At first' : fmt(m.t, 'year'))), same = new Set(years).size < years.length;
  let on = -1;
  if (hasLand(line, s.time)) list.forEach((m, i) => { if (compare(m.t, s.time) <= 0) on = i; });
  return (
    <div className="small-maps" data-testid="key-maps">
      {list.map((m, i) => { const t = first(m.t) ? firstMoment() : m.t; return (
        <SmallMap key={i} id={`land:${line.id}:${i}/${list.length}`} space={s.spaceId} t={t} {...cam} plain={{ who: line.id }} on={i === on} name={same && !first(m.t) ? sayShort(m.t, calendarNow()) : years[i]} words={`${landShort(m.area, unit)} ${unit.name}`}
          title={`${landWords(m.area)}${first(m.t) ? ' at first' : ` on ${fmt(m.t)}`}. Click: the map goes there`} go={() => goToMoment(t, box)} testId="key-map" />); })}
    </div>
  );
}
/** The map before an event and after it, where it changes it. */
export function BeforeAfter({ id }: { id: string }) {
  const s = useStore(), round = roundEvent(id), { space, box } = eventsFrame(`event:${id}`, [id]);
  if (!round || !s.world!.get('map_space', space)) return null;
  const cam = cameraFor(space, box, PIC.w, PIC.h), here = (t: Instant) => space === s.spaceId && compare(s.time, t) === 0;
  return (
    <div className="small-maps" data-testid="event-before-after">
      <SmallMap id={`event:${id}:before`} space={space} t={round.before} {...cam} plain={{ changed: id }} on={here(round.before)} name="Before" title={`The map just before it, ${fmt(round.before)}. Click: go there`} go={() => goToMoment(round.before, box, space)} testId="event-before" />
      <SmallMap id={`event:${id}:after`} space={space} t={round.after} {...cam} plain={{ changed: id }} on={here(round.after)} name="After" title={`The map once it is over, ${fmt(round.after)}. Click: go there`} go={() => goToMoment(round.after, box, space)} testId="event-after" />
    </div>
  );
}

// ---- land from one to another

/** Land that changed hands, to be lit on the map. */
export const lightOf = (moves: ReturnType<typeof movesOf>, when: string): LitChange | null => { const m = moves[0]; return m ? { faces: moves.flatMap((x) => x.faces), says: `${landWords(moves.length > 1 ? moves.reduce((n, x) => n + x.area, 0) : m.area)}${moves.length > 1 ? '' : ` · ${m.from ? nameOf(m.from) : 'nobody’s'} → ${nameOf(m.to)}`} · ${when}` } : null; };
/** A gain and a loss, short: "+720k", "−12k", "+720k −12k". */
export function plusMinus(gained: number, lost: number, unit: { m2: number }): string {
  // (What only went round on the way, within an event, is neither.)
  const say = (m2: number, sign: string) => (m2 / unit.m2 >= 0.05 ? `${sign}${landShort(m2, unit)}` : '');
  return [say(gained, '+'), say(lost, '−')].filter(Boolean).join(' ');
}
/** Where a country's land came from, or where it went: from or to whom, when, how much. */
export function Flows({ land, line, which }: { land: LandLedger; line: LandLine; which: 'came' | 'went' }) {
  const unit = landUnit(land), id = line.id, list = flowsOf(line)[which];
  const lit = (f: LandFlow) => () => lightOf(movesOf(line.marks.map((m) => ({ ...m.change, moves: m.change.moves.filter((x) => (which === 'came' ? x.to === id && x.from === f.id : x.from === id && x.to === f.id)) }))), sayYears(f.from, f.to, calendarNow()));
  return <Some list={list} most={5} testId={`flows-${which}-more`} line={(f) => {
    const words = sayYears(f.from, f.to, calendarNow()), end = landShort(f.area, unit), title = `${landWords(f.area)} ${which === 'came' ? `from ${f.id ? nameOf(f.id) : 'nobody'}` : `to ${f.id ? nameOf(f.id) : 'nobody'}`}, ${words}`;
    return f.id ? <Who key={f.id} id={f.id} words={words} end={end} title={title} lit={lit(f)} testId={`flow-${which}`} /> : <Line key="none" swatch={<span className="swatch empty" />} name={which === 'came' ? 'Nobody’s before' : 'Left to nobody'} words={words} end={end} title={title} lit={lit(f)} testId={`flow-${which}`} />;
  }} />;
}
/** What some events did to the land: each country's gain and loss in them. */
export function LandChanged({ land, events, testId = 'land-changed' }: { land: LandLedger; events: readonly EventRow[]; testId?: string }) {
  const unit = landUnit(land), list = landChangedIn(land, events), changes = events.flatMap((e) => landOfEvent(land, e.id));
  if (!list.length) return null;
  return (
    <div className="page-list" data-testid={testId}>
      <h4>Land gained and lost, in {unit.name}</h4>
      <Some list={list} most={5} line={(x) => <Who key={x.id} id={x.id} end={plusMinus(x.gained, x.lost, unit)} title={`${nameOf(x.id)} ${inFull(x.gained, x.lost)}`} testId="land-changed-who"
        lit={() => lightOf(movesOf(changes).filter((m) => m.to === x.id || m.from === x.id), events.length === 1 ? sayWhen(eventDates(events[0]).start, eventDates(events[0]).end, calendarNow()) : `${events.length} events`)} />} />
    </div>
  );
}

// ---- events and people

/** One event: when, its name; a click opens its page and brings the date to it. */
export function EventLine({ e, inside, end }: { e: EventRow; inside?: boolean; end?: string }) {
  const { start } = eventDates(e);
  const land = useLand(false);
  return <Line swatch={<span className="date">{sayShort(start, calendarNow())}</span>} name={e.name} end={end} inside={inside} title={`${fmt(start)}: ${e.name}`} go={() => store.follow({ kind: 'event', id: e.id }, start)} menu={() => eventMenu(store.world!, [e.id])}
    lit={() => lightOf(movesOf(landOfEvent(land ?? null, e.id)), fmt(start))} testId={`entity-event-${e.name}`} />;
}
/** Events under the chapters they belong to, each chapter with how many: open where there are few, and the chapter gone into. */
export function EventsByChapter({ events, id }: { events: readonly EventRow[]; /** Whose page it is: what it gained and lost is said. */ id?: string }) {
  const w = store.world!, groups = byChapter(w, events), land = useLand(), unit = land && landUnit(land), here = chapterNow(), few = events.length <= 6 || groups.length === 1;
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
  if (!events.length) return <div className="muted">None yet.</div>;
  const amount = (e: EventRow) => { if (!id || !land || !unit) return ''; const x = landChangedIn(land, [e]).find((y) => y.id === id); return x ? plusMinus(x.gained, x.lost, unit) : ''; };
  if (groups.length === 1 && !groups[0].chapter) return <Some list={events} most={12} line={(e) => <EventLine key={e.id} e={e} end={amount(e)} />} />;
  return (
    <div className="page-list" data-testid="events-by-chapter">
      {groups.map((g) => {
        const key = g.chapter ?? '', row = g.chapter ? w.get('event_group', g.chapter) : null, open = (few || g.chapter === here) !== turned.has(key), span = [eventDates(g.events[0]).start, eventDates(g.events[g.events.length - 1]).start] as const;
        return (
          <div key={key}>
            <div {...asRow} data-looks="" className="row one-line page-line page-chapter" aria-expanded={open} onClick={() => { const n = new Set(turned); if (!n.delete(key)) n.add(key); setTurned(n); }} onContextMenu={(e) => { if (row) openMenu(e, chapterMenu(row.id), row.name); }}
              title={row ? `${g.events.length} ${g.events.length === 1 ? 'event' : 'events'} in “${row.name}”` : 'In no chapter'} data-testid={`page-chapter-${row?.name ?? 'Unsorted'}`}>
              <span className="twisty" aria-hidden="true"><Fold open={open} /></span><span className="swatch round" style={{ background: row?.color ?? 'transparent' }} /><span className="cut">{row?.name ?? 'Unsorted'}</span>
              <span className="muted page-words">{sayYears(span[0], span[1], calendarNow())}</span><span className="row-end">{g.events.length}</span>
            </div>
            {open && g.events.map((e) => <EventLine key={e.id} e={e} inside end={amount(e)} />)}
          </div>
        );
      })}
    </div>
  );
}
/** Who is in some events, and in how many of them. */
export const WhoIsIn = ({ list }: { list: ReadonlyArray<{ id: string; n: number }> }) => <div className="page-list" data-testid="who-is-in"><Some list={list} most={6} line={(x) => <Who key={x.id} id={x.id} end={x.n > 1 ? `${x.n} events` : ''} />} /></div>;

// ---- shots

/** Shots, each a line that opens it in Presentation. */
export function ShotLines({ list }: { list: ReadonlyArray<{ id: string; name: string; st: ShotSettings | null }> }) {
  const s = useStore();
  if (!list.length) return <div className="muted">None yet.</div>;
  return <div className="page-list" data-testid="page-shots"><Some list={list} most={5} line={(x) => (
    <Line key={x.id} swatch={<Icon name="picture" size={12} className="muted" />} name={x.name} words={x.st ? sayYears(dateAt(x.st, 0), dateAt(x.st, x.st.frames - 1), calendarOfSpace(s.world!.get('map_space', x.st.spaceId))) : ''} title={`${x.name}. Click: opens it in Presentation`} go={() => openShot(x.id)} menu={() => shotMenu(x.id)} testId="page-shot" />
  )} /></div>;
}
const inView = new Map<string, boolean>();
/** The shots a country's land is seen in: half way through each, by its camera and its date. */
export function shotsSeeing(id: string): Array<{ id: string; name: string; st: ShotSettings | null }> {
  const w = store.world!, layer = store.layerId ?? '';
  return shotsInOrder(w).map((x) => ({ id: x.id, name: x.name, st: settingsOf(x) })).filter(({ id: shot, st }) => {
    if (!st || st.spaceId !== store.spaceId) return false;
    const key = `${w.serial}|${w.revision}|${layer}|${id}|${shot}`;
    let sees = inView.get(key);
    if (sees === undefined) {
      const mid = Math.floor(st.frames / 2), arr = w.arrangement(st.spaceId), faces: number[] = [];
      for (const [f, v] of store.engineFor(st.branch).partitionState(st.spaceId, layer, timeAt(st, mid))) if (v.value === id) faces.push(f);
      sees = facesSeen(cameraAt(st, mid), faces.flatMap((f) => arr.faceRingsLonLat(f).map((r) => r[0])), st.width, st.height);
      if (inView.size > 4000) inView.clear();
      inView.set(key, sees);
    }
    return sees;
  });
}

// ---- a chapter

const COVER = { w: 278, h: 156 };
/** A chapter's cover: the map as it stands at its end, where its events are, or as the user saw it. */
export function ChapterCover({ id, events }: { id: string; events: readonly EventRow[] }) {
  const s = useStore(), w = s.world!, row = w.get('event_group', id), own = row ? chapterSettings(row).cover : undefined, { space, box } = eventsFrame(`chapter:${id}`, events.map((e) => e.id));
  const at = own && w.get('map_space', own.space) ? { space: own.space, t: instant(own.day, own.ms), camera: own.camera as unknown as Camera } : null;
  const last = events.length ? roundEvent(events.reduce((a, b) => (compare(eventDates(b).end ?? eventDates(b).start, eventDates(a).end ?? eventDates(a).start) > 0 ? b : a)).id) : null;
  if (!at && (!last || !w.get('map_space', space))) return null;
  const pic = at ?? { space, t: last!.after, ...cameraFor(space, box, COVER.w, COVER.h) };
  const put = (cover: ChapterSettings['cover'] | null) => s.execute((wd) => cmd.updateEventGroup(wd, id, { cover }));
  const items = (): MenuItem[] => [
    { label: 'The map as it is now', testId: 'cover-now', run: () => put({ space: s.spaceId, day: s.time.day, ms: s.time.ms, camera: { ...s.camera } as unknown as Record<string, unknown> }) },
    { label: 'The map at its end', testId: 'cover-end', checked: !own, run: () => put(null) },
  ];
  return (
    <div className="chapter-cover">
      <button className="small-map" data-looks="" title="Click: the map goes there" onClick={() => { goToMoment(pic.t, at ? null : box, pic.space); if (at) store.setCamera(at.camera); }} onContextMenu={(e) => openMenu(e, items(), 'Cover')} data-testid="chapter-cover">
        <MapPicture id={`chapter:${id}`} of={{ ...pic, branch: s.branch }} w={COVER.w} h={COVER.h} />
      </button>
      <div className="graph-ends"><span>{fmt(pic.t)}</span><span /><button className="link" onClick={(e) => openMenu(e, items(), 'Cover')} title="What its picture shows" data-testid="chapter-cover-change">Change…</button></div>
    </div>
  );
}

// ---- a place

/** Who has held a place: a ribbon of the story with each holder's colour, then each of them, since when and by what. */
export function HeldBy({ lon, lat }: { lon: number; lat: number }) {
  const s = useLive(), w = s.world!, land = useLand(), span = landSpan(land), { box, at, hand } = useDateOn(span);
  if (!land || !w.arrangements.has(s.spaceId)) return null;
  const list = holdersAt(land, w.arrangement(s.spaceId).locate(lonLatToVec(lon, lat)));
  if (!list.length) return <div className="muted" data-testid="held-by-none">Nobody has ever held this place.</div>;
  const isAt = (h: Holding, t: Instant) => (!h.from || compare(h.from, t) <= 0) && (!h.to || compare(h.to, t) > 0), who = (h: Holding) => (h.id ? w.get('entity', h.id) : undefined), called = (h: Holding) => (h.id ? who(h)?.name ?? 'One deleted since' : 'Nobody');
  const x = (d: number) => (span ? Math.max(0, Math.min(100, ((d - span.from) / (span.to - span.from)) * 100)) : 0), under = at && list.find((h) => isAt(h, at));
  return (
    <div data-testid="held-by">
      {span && list.length > 1 && <div className="page-graph" data-looks="">
        <div className="held-ribbon" ref={box} {...hand} title="Who held it. Click or drag: the date goes there" data-testid="held-ribbon">
          {list.map((h, i) => { const a = x(h.from ? dayOf(h.from) : -Infinity), b = x(h.to ? dayOf(h.to) : Infinity); return b > a && <span key={i} className={h.id ? '' : 'nobody'} style={{ left: `${a}%`, width: `${b - a}%`, background: who(h)?.color }} />; })}
          {within(span, s.time) && <i className="graph-now" style={{ left: place(span, s.time) }} />}
        </div>
        <Ends span={span}>{under && at ? `${called(under)} · ${fmt(at)}` : ''}</Ends>
      </div>}
      {list.map((h, i) => {
        const e = who(h), ev = h.eventId ? w.get('event', h.eventId) : undefined;
        return (
          <div {...asRow} key={i} data-looks="" className={`row holding${isAt(h, s.time) ? ' sel' : ''}`} title={`${called(h)}${h.from ? `, from ${fmt(h.from)}` : ''}${h.to ? `, until ${fmt(h.to)}` : ''}. Click: the date goes there`} onClick={() => s.setTime(h.from ?? firstMoment())} onContextMenu={(ev2) => { if (e) openMenu(ev2, entityMenu(w, [e.id]), e.name); }} data-testid="held-row">
            {e ? <FillSwatch entity={lookedEntity(w, e)} /> : <span className="swatch empty" />}<span className="cut">{called(h)}</span><span className="muted page-words">{stretch(h.from, h.to)}</span>
            {ev && <button className="link holding-with" data-looks="" onClick={(c) => { c.stopPropagation(); s.follow({ kind: 'event', id: ev.id }, h.from); }} data-testid="held-row-event">{ev.name}</button>}
          </div>
        );
      })}
    </div>
  );
}
/** What is near a place: its cities, with how far, and the events that put something there (`self`: the city whose page it is). */
export function NearHere({ lon, lat, self }: { lon: number; lat: number; self?: string }) {
  const s = useStore(), w = s.world!, p = lonLatToVec(lon, lat), cities = citiesNear(p).filter((c) => c.id !== self).slice(0, 4);
  const events = eventsNearHere(p).map((id) => w.get('event', id)).filter((e): e is EventRow => !!e && s.engine!.lists(e)).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms);
  const far = (m: number) => (m >= 9500 ? `${Math.round(m / 1000).toLocaleString('en')} km` : m >= 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`), here = self ? 'near it' : 'near here';
  return <>
    {events.length > 0 && <PropGroup id="near:events" title={`Events ${here} (${events.length})`}><div className="page-list" data-testid="events-near"><Some list={events} most={6} line={(e) => <EventLine key={e.id} e={e} />} /></div></PropGroup>}
    {cities.length > 0 && <PropGroup id="near:cities" title={`Cities ${here}`}><div className="page-list" data-testid="cities-near">{cities.map((c) => <Who key={c.id} id={c.id} end={far(c.far)} />)}</div></PropGroup>}
  </>;
}
