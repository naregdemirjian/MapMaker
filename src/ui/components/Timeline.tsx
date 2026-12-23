// The Timeline's two forms (D607, D685): the events, chapter by chapter (`timeline/StoryTime.tsx`), and the story line,
// a chart of the same events as stops on a line; and what others take from here: playing through history, the step to
// the next change, and naming a new event where it was asked for.
import { countryChangeTimes, chosenCountry } from '../country-changes.ts';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore, useLive, store, type MenuItem } from '../store.ts';
import { type Instant, instant, compare, fromApproxYear, fromStore, MS_PER_DAY, toApproxYear } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { defaultEnd } from '../../domain/event-types.ts';
import { storiesOf, withDirection, withWrap } from '../../domain/story.ts';
import { isGeologicalMap } from '../../world-model/world-settings.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { eventFilterSet, newEventChapters } from '../chapter.ts';
import { listedHere } from '../events-here.ts';
import { activate, holderOf } from '../shell/dock.ts';
import { storyNow, storyIdOf, changeStory, styleOf, withForm } from '../story-state.ts';
import { RULER } from '../time/axis.ts';
import { Chips, FindEvent, FilterThere, useFound } from '../timeline/Head.tsx';
import { StoryTime } from '../timeline/StoryTime.tsx';
import { openMenu } from './ContextMenu.tsx';
import { Icon } from './Icon.tsx';
import { playWayItems } from './BorderMovesGroup.tsx';
import { StoryLine, storyZoom, storyFoldAll, storyFit } from './StoryLine.tsx';

/**
 * (D607, timeline-136) The events or the story line made the one in use (its tab brought forward): on the Timeline page
 * the design panel beside follows, as the switch inside the Timeline tab did (D519).
 */
function chooseView(v: 'tracks' | 'story'): void {
  store.set({ timelineView: v });
  if (store.pageNow() !== 'timeline') return;
  if (v === 'story') store.openPanel('story-design');
  else { const g = holderOf(store.dockNow(), 'story-design'); if (g && g.active === 'story-design' && 'kind' in g && g.panels.includes('properties')) store.setDock(activate(store.dockNow(), g.id, 'properties')); }
}

/**
 * `view`: (D607, timeline-136) the Timeline tab's events, or the Story line tab's line; unset (the star map's bar): as
 * the store says.
 */
export function Timeline({ head, view }: { head?: ReactNode; view?: 'tracks' | 'story' }) {
  const s = useStore(), story = (view ?? s.timelineView) === 'story';
  // ((D607) Two tabs now: the one shown last, or clicked in, is the one the keys and the hints follow.)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (view && store.timelineView !== view) chooseView(view); }, []);
  const views = view ? null : <span className="tl-views seg" role="group" aria-label="How the timeline is shown">
    <button className={`small ${story ? '' : 'on'}`} onClick={() => chooseView('tracks')} aria-pressed={!story} title="Events chapter by chapter, true to time" data-testid="timeline-view-tracks">Chapters</button>
    <button className={`small ${story ? 'on' : ''}`} onClick={() => chooseView('story')} aria-pressed={story} title="Events as stops on a line that splits where things happen at once" data-testid="timeline-view-story">Story line</button>
  </span>;
  return (
    <div className="timeline" onPointerDownCapture={() => { if (view && store.timelineView !== view) store.set({ timelineView: view }); }}>
      {story ? <><StoryHead head={head} views={views} /><StoryLine /></> : <StoryTime head={head} views={views} />}
    </div>
  );
}

/** The toolbar over the story line. */
function StoryHead({ head, views }: { head?: ReactNode; views: ReactNode }) {
  const s = useLive(), studio = s.pageNow() === 'timeline', all = storiesOf(s.world!), found = useFound(), design = holderOf(s.dockNow(), 'story-design');
  return (
    <div className="tl-head" data-testid="timeline-head" data-looks="">
      <HistoryPlayControls folded={studio} />
      {head}
      {s.pageNow() !== 'history' && <button className="small plan-hide" onClick={() => store.set({ dialog: 'new-event' })} title="A new event at the date viewed (Ctrl+E); or double-click an empty place" data-testid="timeline-new">+ Event</button>}
      <FindEvent found={found} />
      <span className="seg">
        <button className="small icon-only" onClick={() => storyZoom(1 / 1.3)} title="Further out" aria-label="Zoom the timeline out" data-testid="timeline-zoom-out"><Icon name="minus" /></button>
        <button className="small icon-only" onClick={() => storyZoom(1.3)} title="Closer in" aria-label="Zoom the timeline in" data-testid="timeline-zoom-in"><Icon name="plus" /></button>
      </span>
      <button className="small" onClick={() => storyFit()} title="All of the story line in view (crowded events gathered)" data-testid="timeline-fit">Fit</button>
      <FilterThere />
      <Chips />
      <div className="spacer" />
      {views}
      {all.length > 1 && <select value={storyIdOf(s.world!) ?? ''} onChange={(e) => store.set({ storyId: e.target.value, storyDraft: null, storyItem: null })} title="Which story line to show" aria-label="Story line" data-testid="story-which">
        {all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>}
      {/* (D577) Not while the design panel is already in front beside it (the bar stays on one row). */}
      {!(studio && design?.active === 'story-design') && <button className="small plan-hide" onClick={() => store.openPanel('story-design')} title="Design the story line" data-testid="story-design-open">Story design…</button>}
      <button className="icon-only small plan-hide tl-more" onClick={(e) => openMenu(e, storyMenu(), 'The story line')} aria-haspopup="menu" title="How the story line is laid out: its lines, its spacing, its shape" data-testid="timeline-more"><Icon name="menu" /></button>
    </div>
  );
}

/** The story line's ☰: how it is laid out. */
function storyMenu(): MenuItem[] {
  const st = storyNow(store.world!);
  return [
    { heading: 'A line for' },
    { label: 'The whole story', checked: st.lines === 'one', testId: 'story-lines-one', run: () => changeStory((x) => ({ ...x, lines: 'one' }), 'One line for the whole story') },
    { label: 'Each chapter', checked: st.lines === 'groups', testId: 'story-lines-groups', run: () => changeStory((x) => ({ ...x, lines: 'groups' }), 'A line per chapter') },
    // (D628) A line for each country, character or name ticked as taking part in events (their Properties).
    { label: 'Each who takes part', checked: st.lines === 'takesPart', testId: 'story-lines-parts', note: 'as ticked in each event\'s Properties', run: () => changeStory((x) => ({ ...x, lines: 'takesPart', meet: x.meet ?? true }), 'A line for each who takes part') },
    // (D648) A line for each country from the map's history: from its first land to its last, off the one it broke away from.
    { label: 'Each country', checked: st.lines === 'countries', testId: 'story-lines-countries', note: 'from the map: its first land to its last', run: () => changeStory((x) => ({ ...x, lines: 'countries', meet: false }), 'A line for each country') },
    // (D649) A line for each character, from where it is placed on the maps: lines meet where they are at one place.
    { label: 'Each person', checked: st.lines === 'characters', testId: 'story-lines-characters', note: 'from the map: meeting where they are at one place', run: () => changeStory((x) => ({ ...x, lines: 'characters', meet: x.meet ?? true }), 'A line for each character') },
    // (D650) The main timeline and each branch (what-if), a branch forking off dashed at its date.
    { label: 'Each branch (what-ifs)', checked: st.lines === 'branches', testId: 'story-lines-branches', note: 'forks off dashed at its date', run: () => changeStory((x) => ({ ...x, lines: 'branches', meet: false }), 'A line for each branch') },
    ...(st.lines === 'countries' ? [{ label: 'Also countries without events', checked: st.allCountries === true, testId: 'story-countries-all', note: 'every country of the time shown', run: () => changeStory((x) => { const { allCountries: _a, ...rest } = x; return x.allCountries ? rest : { ...rest, allCountries: true }; }, st.allCountries ? 'Only countries with events' : 'Every country on the story line') }] : []),
    // (D629) Where lines share a stop: they meet in one stop, or stay apart, bridged.
    { heading: 'Where lines share a stop' },
    { label: 'They meet', checked: st.meet === true, disabled: st.lines === 'one', testId: 'story-meet', run: () => changeStory((x) => ({ ...x, meet: true }), 'Story line: lines meet') },
    { label: 'They stay apart, bridged', checked: st.meet !== true, disabled: st.lines === 'one', testId: 'story-bridged', run: () => changeStory((x) => ({ ...x, meet: false }), 'Story line: lines bridged') },
    { heading: 'Spacing' },
    { label: 'Even, in order', checked: st.ruler === 'even', testId: 'story-ruler-even', run: () => changeStory((x) => ({ ...x, ruler: 'even' }), 'Spacing by time') },
    { label: 'True to time', checked: st.ruler === 'time', testId: 'story-ruler-time', run: () => changeStory((x) => ({ ...x, ruler: 'time' }), 'Spacing by time') },
    // (D623) The third spacing: true distances, long quiet gaps given little room (the "Ages" chart).
    { label: 'True to time, long gaps squeezed', checked: st.ruler === 'squeezed', testId: 'story-ruler-squeezed', run: () => changeStory((x) => ({ ...x, ruler: 'squeezed' }), 'Spacing by time, gaps squeezed') },
    // (D636) Time across or down the page; a long line wrapped onto rows (down: columns), like text.
    { heading: 'Time runs' },
    { label: 'Across', checked: st.direction !== 'down', testId: 'story-across', run: () => changeStory((x) => withDirection(x, false), 'Story line across') },
    { label: 'Downwards', checked: st.direction === 'down', testId: 'story-down', note: 'names left and right', run: () => changeStory((x) => withDirection(x, true), 'Story line downwards') },
    { label: st.direction === 'down' ? 'Wrapped onto columns' : 'Wrapped onto rows', checked: st.wrap === true, testId: 'story-wrap', note: 'a long line goes on in the next, like text', run: () => changeStory((x) => withWrap(x, x.wrap !== true), st.wrap ? 'Story line in one long line' : 'Story line wrapped') },
    // (D642) The shape of the look: names above and below; text beside each line; lasting events as bars.
    { heading: 'Shape' },
    ...([['lines', 'Lines', 'names above and below'], ['columns', 'Columns', 'text beside each line'], ['bars', 'Bars', 'lasting events as bars, names inside']] as const).map(([form, label, note]) => (
      { label, note, checked: styleOf(st).layout.form === form, testId: `story-form-${form}`, run: () => changeStory((x) => withForm(x, form), `Story line shape: ${label.toLowerCase()}`) })),
    'divider',
    // (D649) Fit fits the lines too only while names stay readable; this, however small: every line in view.
    { label: 'Fit all, smaller', testId: 'story-fit-all', note: 'every line in view; zoom in to read', run: () => storyFit(true) },
    { label: 'Fold long events', testId: 'story-fold', run: () => storyFoldAll(true) },
    { label: 'Open all', disabled: !st.folded.length, testId: 'story-open', run: () => storyFoldAll(false) },
  ];
}

/** Speeds history can be played at, in years a second, with how they are written. */
export const HISTORY_SPEEDS: Array<{ yps: number; label: string }> = [
  // (Down to real time: a second of history a second.)
  { yps: 1 / 31556952, label: 'Real time' }, { yps: 60 / 31556952, label: '1 minute a second' }, { yps: 3600 / 31556952, label: '1 hour a second' },
  { yps: 6 * 3600 / 31556952, label: '6 hours a second' }, { yps: 1 / 365.2425, label: '1 day a second' }, { yps: 7 / 365.2425, label: '1 week a second' },
  { yps: 1 / 12, label: '1 month a second' }, { yps: 0.25, label: '3 months a second' }, { yps: 1, label: '1 year a second' },
  { yps: 2, label: '2 years a second' }, { yps: 5, label: '5 years a second' }, { yps: 10, label: '10 years a second' },
  { yps: 25, label: '25 years a second' }, { yps: 50, label: '50 years a second' }, { yps: 100, label: '100 years a second' },
  { yps: 250, label: '250 years a second' }, { yps: 1000, label: '1,000 years a second' },
  // (Deep time, D134.)
  { yps: 10_000, label: '10,000 years a second' }, { yps: 100_000, label: '100,000 years a second' }, { yps: 1e6, label: '1 million years a second' }, { yps: 5e6, label: '5 million years a second' }, { yps: 2e7, label: '20 million years a second' },
];

/**
 * Plays history in the world-building view while it is on (improvement A, D119): the date viewed moves on at the speed
 * chosen, frame by frame, as fast as the map draws; dragging the playhead meanwhile carries on from there. At the end
 * of the timeline it stops (or, going round, starts again from its beginning). Whole days only, unless played
 * slower than a month a second.
 */
export function useHistoryPlayer(): void {
  const s = useLive();
  useEffect(() => {
    if (!s.historyPlay.on) return;
    // (Leaving world-building stops it: the Presentation button turns it off; this is for any other way.)
    if (s.mode !== 'world') { store.set({ historyPlay: { ...store.historyPlay, on: false } }); return; }
    let y = toApproxYear(store.time), prev = performance.now(), mine: Instant | null = null, raf = 0;
    // (D521, timeline-46) Played to the end of the history (its last event or change), not to the edge of the view;
    // the years slide along to keep the playhead in sight.
    const hist = store.historyYears() ?? { start: store.timeline.start, end: store.timeline.end };
    const last = Math.max(hist.end, store.timeline.start);
    // (From the beginning when playing at the end.)
    if (y >= last - 1e-9) y = Math.min(hist.start, store.timeline.start);
    const tick = () => {
      const p = store.historyPlay;
      if (!p.on || store.mode !== 'world') return;
      const now = performance.now(), dt = Math.min(0.25, (now - prev) / 1000);
      prev = now;
      // The playhead moved by hand: carried on from there.
      if (mine && compare(store.time, mine) !== 0) y = toApproxYear(store.time);
      y += dt * p.yearsPerSecond;
      const { start, end } = store.timeline;
      if (y >= last) {
        if (!p.loop) { store.set({ historyPlay: { ...p, on: false } }); store.setTime(dayOf(fromApproxYear(last))); return; }
        y = Math.min(hist.start, start);
      }
      if (y > end || y < start) { const len = end - start; store.set({ timeline: { start: y - len * 0.1, end: y + len * 0.9 } }); }
      const t = fromApproxYear(y);
      mine = p.yearsPerSecond >= 1 / 12 ? dayOf(t) : t;
      store.setTime(mine, true);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); };
  }, [s.historyPlay.on, s.mode]);
}

/** Plays history wherever it is played from (D244: the timeline, History's time bar or Space), mounted once by the app. */
export function HistoryPlayer(): null {
  useHistoryPlayer();
  return null;
}

/** An instant at the nearest midnight. */
const dayOf = (t: Instant): Instant => instant(Math.round(t.day + t.ms / MS_PER_DAY));

/** Playing history: on and off (Space), and how fast. */
/**
 * (D518, timeline-21) The speed that plays the whole story in about half a minute: its events' span (a map through
 * deep time: a million years a second), as the nearest speed of the list.
 */
export function storySpeed(): number | null {
  const w = store.world;
  if (!w) return null;
  const here = w.get('map_space', store.spaceId);
  if (here && isGeologicalMap(here)) return 1e6;
  let lo = Infinity, hi = -Infinity;
  for (const e of w.all('event')) {
    if (isBaseEvent(e.id) || !listedHere(e)) continue;
    const a = toApproxYear(fromStore(e.start_day, e.start_ms)), b = e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : a;
    lo = Math.min(lo, a); hi = Math.max(hi, b);
  }
  if (!(hi > lo)) return null;
  const want = (hi - lo) / 30;
  let best = HISTORY_SPEEDS[0].yps;
  for (const x of HISTORY_SPEEDS) if (Math.abs(Math.log(x.yps / want)) < Math.abs(Math.log(best / want))) best = x.yps;
  return best;
}

export function HistoryPlayControls({ folded }: { folded?: boolean } = {}) {
  const s = useStore();
  const p = s.historyPlay;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fitSpeed = useMemo(() => storySpeed(), [s.world?.serial, s.world?.tableRevision('event'), s.spaceId]);
  const toggle = () => {
    // (Not chosen by hand in this project: the speed that fits the story.)
    const fit = !p.on && !s.speedChosen ? storySpeed() : null;
    s.set({ historyPlay: { ...p, on: !p.on, ...(fit ? { yearsPerSecond: fit } : {}) } });
    if (p.on) s.setTime(s.time);
  };
  const play = <button className={p.on ? 'on small' : 'small'} onClick={toggle} title={p.on ? 'Pause (Space)' : 'Play history from the date viewed (Space)'} data-testid="history-play">{/* (D551, views-30) Under the globe's own clock, said apart. */}<Icon name={p.on ? 'pause' : 'play'} size={12} /> {p.on ? 'Pause' : s.globeShown() ? 'Play history' : 'Play'}</button>;
  // (D537, history-27) In History's Time bar the speed and the loop wait in a small ▾ beside Play.
  if (folded) {
    const fit = fitSpeed, i = fit ? HISTORY_SPEEDS.findIndex((x) => x.yps === fit) : -1;
    const near = i < 0 ? HISTORY_SPEEDS : HISTORY_SPEEDS.slice(Math.max(0, i - 3), i + 4);
    const speed = HISTORY_SPEEDS.find((x) => x.yps === p.yearsPerSecond);
    const open = (e: React.MouseEvent) => openMenu(e, [
      { heading: i < 0 ? 'Speed' : 'Speed (for this story)' },
      ...near.map((x) => ({ label: x.label, checked: x.yps === p.yearsPerSecond, testId: `history-speed-${x.yps}`, run: () => s.set({ historyPlay: { ...store.historyPlay, yearsPerSecond: x.yps }, speedChosen: true }) })),
      ...(i < 0 ? [] : [{ label: 'Other speeds…', testId: 'history-speed-more', run: () => { const r = (ev: MouseEvent) => openMenu(ev, HISTORY_SPEEDS.map((x) => ({ label: x.label, checked: x.yps === store.historyPlay.yearsPerSecond, testId: `history-speed-${x.yps}`, run: () => store.set({ historyPlay: { ...store.historyPlay, yearsPerSecond: x.yps }, speedChosen: true }) })), 'Speed'); r(e.nativeEvent); } }]),
      'divider',
      { label: 'Play in a loop', checked: p.loop, testId: 'history-loop', run: () => s.set({ historyPlay: { ...store.historyPlay, loop: !store.historyPlay.loop } }) },
      ...playWayItems(), // (D9008, border moves)
    ]);
    return <>{play}<button className="small tb-play-more" onClick={open} aria-haspopup="menu" title={`Speed: ${speed?.label ?? `${p.yearsPerSecond} years a second`}${p.loop ? ' · in a loop' : ''}`} data-testid="history-play-more">{p.loop && <Icon name="again" size={12} />}<Icon name="down" size={12} /></button></>;
  }
  return (
    <>
      {play}
      <select value={p.yearsPerSecond} onChange={(e) => s.set({ historyPlay: { ...p, yearsPerSecond: Number(e.target.value) }, speedChosen: true })} title="How fast history plays" data-testid="history-speed">
        {(() => {
          // (D524, history-65) The speeds that suit this story first (three either side of the fitting one); the rest below.
          const fit = fitSpeed, i = fit ? HISTORY_SPEEDS.findIndex((x) => x.yps === fit) : -1;
          const opt = (x: (typeof HISTORY_SPEEDS)[number]) => <option key={x.yps} value={x.yps}>{x.label}</option>;
          if (i < 0) return HISTORY_SPEEDS.map(opt);
          const near = HISTORY_SPEEDS.slice(Math.max(0, i - 3), i + 4), rest = HISTORY_SPEEDS.filter((x) => !near.includes(x));
          return <><optgroup label="For this story">{near.map(opt)}</optgroup><optgroup label="Others">{rest.map(opt)}</optgroup></>;
        })()}
      </select>
      {/* (D539, history-118) Its word on it: a bare ⟳ read as 'reload'. */}
      <button className={p.loop ? 'on small' : 'small'} onClick={() => s.set({ historyPlay: { ...p, loop: !p.loop } })} title="Play in a loop: at the end of the timeline, start again from its beginning" aria-pressed={p.loop} data-testid="history-loop"><Icon name="again" size={12} /> Loop</button>
    </>
  );
}

export function stepChange(dir: 1 | -1) {
  const e = store.engine, w = store.world;
  if (!e || !w) return;
  // (D521, timeline-44) On the Timeline page: from event to event (their starts), not through every change.
  const times = store.pageNow() === 'timeline'
    ? [...new Set(w.all('event').filter((x) => !isBaseEvent(x.id) && listedHere(x) && cmd.eventShown(w, x.id, eventFilterSet())).map((x) => `${x.start_day}:${x.start_ms}`))].map((k) => { const [d, m] = k.split(':').map(Number); return fromStore(d, m); }).sort(compare)
    // (D539, history-92) With one country chosen in History: its own changes.
    : (() => { const c = store.pageNow() === 'history' ? chosenCountry() : null, own = c ? countryChangeTimes(w, c) : []; return own.length ? own : store.changeTimes(); })();
  const t = store.time;
  const next = dir > 0 ? times.find((x) => compare(x, t) > 0) : [...times].reverse().find((x) => compare(x, t) < 0);
  if (next) store.setTime(next);
}

/**
 * (D518, timeline-19) A new event named where empty time was double-clicked: a bar with its name box open, Enter (or
 * a click away with a name typed) makes it there, in the track's group, of the type used last; Escape drops it.
 */
export function NewEventHere({ at, onDone }: { at: { x: number; y: number; t: Instant; end?: Instant; group: string | null; /** No higher than here (a ruler is over it). */ top?: number }; onDone: () => void }) {
  const [name, setName] = useState('');
  const done = useRef(false);
  const make = () => {
    if (done.current) return;
    done.current = true;
    const w = store.world, n = name.trim();
    if (w && n) {
      const type = w.get('event_type', store.lastEventType) ? store.lastEventType : 'general';
      const groups = at.group ? [at.group] : newEventChapters();
      const id = store.execute((wd) => cmd.createEvent(wd, { name: n, type_id: type, start: at.t, end: at.end ?? defaultEnd(w, type, at.t), description: '', groups }));
      if (id) store.set({ selection: { kind: 'event', id }, multi: null });
    }
    onDone();
  };
  return (
    <div className="tl-new-here" style={{ left: Math.max(0, at.x - 4), top: Math.max(at.top ?? RULER, at.y - 10) }}>
      <input autoFocus value={name} placeholder="Name of the new event" onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') make(); else if (e.key === 'Escape') { done.current = true; onDone(); } }}
        onBlur={make} aria-label="Name of the new event" data-testid="timeline-new-name" />
    </div>
  );
}
