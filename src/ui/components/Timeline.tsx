// The Timeline: the events, chapter by chapter (`timeline/StoryTime.tsx`; the story line, a chart of them, is in `charts/`
// since D691); and what others take from here: playing through history and the step to the next change.
import { countryChangeTimes, chosenCountry } from '../country-changes.ts';
import { useEffect, useMemo, type ReactNode } from 'react';
import { useStore, useLive, store } from '../store.ts';
import { type Instant, instant, compare, fromApproxYear, fromStore, MS_PER_DAY, toApproxYear } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { isGeologicalMap } from '../../world-model/world-settings.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { eventFilterSet } from '../chapter.ts';
import { listedHere } from '../events-here.ts';
import { StoryTime } from '../timeline/StoryTime.tsx';
import { openMenu } from './ContextMenu.tsx';
import { Icon } from './Icon.tsx';
import { playWayItems } from './BorderMovesGroup.tsx';
import { playBegins, playGoes, playAtEnd, arrivesAfter } from '../border-play.ts';
import { bordersOver } from '../../presentation/film-moves.ts';

export const Timeline = ({ head }: { head?: ReactNode }) => <div className="timeline"><StoryTime head={head} /></div>;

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
    // (D687) Or over a stretch of it alone, a period.
    const over = store.historyPlay.over, hist = over ?? store.historyYears() ?? { start: store.timeline.start, end: store.timeline.end };
    let last = over ? over.end : Math.max(hist.end, store.timeline.start);
    const first = () => (over ? over.start : Math.min(hist.start, store.timeline.start));
    // (From the beginning when playing at the end.)
    const again = y >= last - 1e-9, from = again ? fromApproxYear((y = first())) : store.time;
    if (playBegins(from) && again) store.setTime(from, true); // (D9014, border moves)
    const tick = () => {
      const p = store.historyPlay;
      if (!p.on || store.mode !== 'world') return;
      const now = performance.now(), dt = Math.min(0.25, (now - prev) / 1000);
      prev = now;
      // The playhead moved by hand: carried on from there.
      if (mine && compare(store.time, mine) !== 0) { y = toApproxYear(store.time); playBegins(store.time); }
      y += dt * p.yearsPerSecond;
      const { start, end } = store.timeline;
      // (D9014, border moves) A border that waits behind a longer one arrives after its own date: history is not over before.
      if (y >= last && !over) last = arrivesAfter(last) ?? last;
      if (y >= last) {
        const at = dayOf(fromApproxYear(last)), waits = playAtEnd(at, p.loop);
        // (A loop turns when the last borders have arrived; D9030: and events with a time of their own on the screen have it before Play is over.)
        if (waits) { y = last; mine = at; store.setTime(at, true); raf = requestAnimationFrame(tick); return; }
        if (!p.loop) { store.set({ historyPlay: { ...p, on: false } }); store.setTime(at); return; }
        playBegins(fromApproxYear((y = first())));
      }
      if (y > end || y < start) { const len = end - start; store.set({ timeline: { start: y - len * 0.1, end: y + len * 0.9 } }); }
      const t = fromApproxYear(y);
      mine = p.yearsPerSecond >= 1 / 12 ? dayOf(t) : t;
      playGoes(mine); // (D9019, border moves)
      store.setTime(mine, true);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // (Stopped, it is all of history that is played on.)
    return () => { cancelAnimationFrame(raf); if (over) { const { over: _, ...play } = store.historyPlay; store.historyPlay = play; } };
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
  // (D9014) Until its last border has arrived.
  const arrived = lo < Infinity && bordersOver(w, store.engine, store.spaceId);
  if (arrived) hi = Math.max(hi, toApproxYear(arrived));
  return hi > lo ? speedFor(hi - lo) : null;
}
/** The speed of the list that plays so many years in about half a minute. */
export function speedFor(years: number): number {
  const want = years / 30;
  let best = HISTORY_SPEEDS[0].yps;
  for (const x of HISTORY_SPEEDS) if (Math.abs(Math.log(x.yps / want)) < Math.abs(Math.log(best / want))) best = x.yps;
  return best;
}

export function HistoryPlayControls({ folded }: { folded?: boolean } = {}) {
  const s = useStore();
  const p = s.historyPlay;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fitSpeed = useMemo(() => storySpeed(), [s.world?.serial, s.world?.tableRevision('event'), s.world?.tableRevision('effect'), s.spaceId]);
  const toggle = () => {
    // (Not chosen by hand in this project: the speed that fits the story.)
    const fit = !p.on && !s.speedChosen ? storySpeed() : null;
    s.set({ historyPlay: { ...p, on: !p.on, ...(fit ? { yearsPerSecond: fit } : {}) } });
    if (p.on) s.setTime(s.time);
  };
  const play = <button className={p.on ? 'on small' : 'small'} onClick={toggle} title={p.on ? 'Pause (Space)' : 'Play history from the date viewed (Space)'} data-testid="history-play">{/* (D551, views-30) Under the globe's own clock, said apart. */}<Icon name={p.on ? 'pause' : 'play'} size={12} /><span className="play-word"> {p.on ? 'Pause' : s.globeShown() ? 'Play history' : 'Play'}</span></button>;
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
  // (D521, timeline-44) On the Timeline page and beside a chart: from event to event (their starts), not through every change.
  const times = store.atEvents()
    ? [...new Set(w.all('event').filter((x) => !isBaseEvent(x.id) && listedHere(x) && cmd.eventShown(w, x.id, eventFilterSet())).map((x) => `${x.start_day}:${x.start_ms}`))].map((k) => { const [d, m] = k.split(':').map(Number); return fromStore(d, m); }).sort(compare)
    // (D539, history-92) With one country chosen in History: its own changes.
    : (() => { const c = store.pageNow() === 'history' ? chosenCountry() : null, own = c ? countryChangeTimes(w, c) : []; return own.length ? own : store.changeTimes(); })();
  const t = store.time;
  const next = dir > 0 ? times.find((x) => compare(x, t) > 0) : [...times].reverse().find((x) => compare(x, t) < 0);
  if (next) store.setTime(next);
}
