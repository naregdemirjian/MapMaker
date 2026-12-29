// History's time bar (S6, D244; D677): high, it is History's timeline (HistoryTime.tsx); folded, and in Map Studio, one
// line of time under the map. Its row: the event what is drawn goes into (chosen here, or none), a new event, the date viewed with the steps
// to the changes before and after it and comparing two dates, playing history and its speed, and "Open Timeline".
// Under it a strip: the changes near the date (ticks), the event recorded into (else the one chosen) as a bar with its
// name, the date as a line. A click or a drag along it moves the date (drawn to the changes and the event's ends
// nearby, as on the timeline; Alt goes without), the date under the pointer is shown while it hovers, the wheel zooms
// about the pointer (Shift moves along), a double-click shows the whole history. Organising events is the Timeline
// studio's work; this bar is for drawing at the right moment.
import { chapterNow, fitChapter, fitWords, fitYears } from '../chapter.ts';
import { newChapterAsked } from '../chapter-acts.ts';
import { HistoryTime } from './HistoryTime.tsx';
import { TIME_TALL } from '../shell/studios.ts';
import { visiblePanels } from '../shell/dock.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTree, homeChapter } from '../../domain/chapters.ts';
import { WorkYear } from './FlatBuild.tsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore, useLive, store } from '../store.ts';
import { DateBar } from '../shell/Bars.tsx';
import { HistoryPlayControls } from './Timeline.tsx';
import { eventsHere } from '../events-here.ts';
import { calendarNow } from '../calendar-now.ts';
import { snap } from '../timeline-layout.ts';
import { inkOn } from '../ink.ts';
import { openMenu } from './ContextMenu.tsx';
import { planning, useSides } from '../plan/turn.ts';
import { wheelOf, wheelPixels, zoomFactor } from '../gestures.ts';
import { typeColor } from '../../domain/event-types.ts';
import { drawnTest } from '../../domain/status.ts';
import { toApproxYear, fromApproxYear, instant, fromStore, MS_PER_DAY, type Instant } from '../../core-time/index.ts';
import { effectTime } from '../../temporal-engine/engine.ts';
import { changeOwners, describeEffect } from './ChangePanel.tsx';
import { countryChangeTimes, chosenCountry } from '../country-changes.ts';
import { findByAnyWord } from '../name-match.ts';
import { RecordLengthControls } from './RecordLength.tsx';
import { FoldOut } from './FoldOut.tsx';
import { keyWords } from '../keys.ts';
import type { World } from '../../world-model/world.ts';
import { uiFont } from '../ui-font.ts';
import { Icon } from './Icon.tsx';

/**
 * Which event what is drawn goes into: none, or one of the timeline viewed. (D537, history-28) The events around the
 * date viewed first, and typing finds any word of a name. (D539, history-91, -120, -126) While nothing is recorded a
 * short "● Record into… ▾" of one fixed width; while recording, "● Recording into" in red, as at the top of other
 * pages, with the change length in a ▾ and Stop (history-44: said once, here, in History).
 */
function RecordChooser() {
  const s = useStore();
  const rec = s.recordEventId ? s.world?.get('event', s.recordEventId) : null;
  const cal = calendarNow();
  const all = eventsHere();
  const near = all.length > 12 ? all.map((x) => ({ x, d: Math.abs(x.start_day - s.time.day) })).sort((a, b) => a.d - b.d).slice(0, 8).map((o) => o.x).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms) : [];
  const opt = (e: (typeof all)[number]) => <option key={e.id} value={e.id}>{e.name} · {cal.format(fromStore(e.start_day, e.start_ms), 'year')}</option>;
  return (
    <span className={`tb-record plan-hide ${rec ? 'on' : ''}`} title={rec ? `What you draw goes into "${rec.name}", without asking` : 'Choose an event: what you draw goes into it (type any word of its name)'}>
      <span className="tb-rec-dot" aria-hidden="true"><Icon name="record" size={12} /></span>
      {rec && <span className="tb-rec-label">Recording into</span>}
      <select value={rec?.id ?? ''} onChange={(e) => s.recordInto(e.target.value || null)} onKeyDown={(e) => findByAnyWord(e, (v) => s.recordInto(v || null))} aria-label="The event what you draw goes into" data-testid="timebar-record">
        <option value="">{rec ? 'Stop recording' : 'Record into…'}</option>
        {near.length ? <><optgroup label="Around the date viewed">{near.map(opt)}</optgroup><optgroup label="All, in order">{all.map(opt)}</optgroup></> : all.map(opt)}
      </select>
      {rec && <RecordChapter event={rec.id} />}
      {rec && <FoldOut label="" up title="How long each change you record takes" testId="timebar-record-length"><RecordLengthControls /></FoldOut>}
      {rec && <button className="small tb-rec-stop" onClick={() => s.set({ recordEventId: null })} title={keyWords('Stop recording into this event (Ctrl+Shift+E)')} data-testid="record-stop">Stop</button>}
    </span>
  );
}

/** (D677) The chapter the event recorded into is in, and another chosen: where the project has chapters. */
function RecordChapter({ event }: { event: string }) {
  const w = useStore().world!, tree = chapterTree(w).filter((n) => !n.theme), home = homeChapter(w, event);
  if (!tree.length) return null;
  const choose = async (v: string) => {
    const id = v === '+new' ? await newChapterAsked('') : v || null;
    if (v !== '+new' || id) store.execute((wd) => cmd.moveToChapter(wd, [event], id));
  };
  return <>
    <span className="tb-rec-label">in</span>
    <span className="tb-rec-chapter"><i style={{ background: home ? w.get('event_group', home)?.color ?? 'var(--muted)' : 'var(--muted)' }} />
      <select value={home ?? ''} onChange={(e) => void choose(e.target.value)} onKeyDown={(e) => findByAnyWord(e, (v) => void choose(v))} aria-label="The chapter of the event recorded into" title="The chapter this event is in" data-testid="timebar-record-chapter">
        <option value="">Unsorted</option>
        {tree.map((n) => <option key={n.id} value={n.id}>{'\u00a0\u00a0'.repeat(n.depth)}{n.row.name}</option>)}
        <option disabled>──────────</option>
        <option value="+new">New chapter…</option>
      </select></span>
  </>;
}

/** (D537, history-24) What changes at each date of the strip, in a few words, worked out once per state of the history. */
let tickMemo: { key: string; map: Map<string, string[]> } | null = null;
function changesAt(s: ReturnType<typeof useLive>, w: World): Map<string, string[]> {
  const key = `${w.serial}|${w.tableRevision('effect')}|${w.tableRevision('event')}|${w.tableRevision('entity')}|${s.branch}`;
  if (tickMemo?.key === key) return tickMemo.map;
  const map = new Map<string, string[]>();
  const byEvent = new Map<string, { name: string; t: Instant; what: string[] }>();
  for (const f of w.all('effect')) {
    const ev = w.get('event', f.event_id);
    if (!ev || !s.engine?.lists(ev)) continue;
    const t = effectTime(f, ev);
    if (!Number.isFinite(t.day)) continue;
    const k = `${t.day}:${t.ms}`, bk = `${k}|${ev.id}`;
    let what = '';
    if (f.kind === 'assign') {
      const owners = changeOwners(s as never, f, false);
      what = owners.length === 1 ? (owners[0].id ? `${owners[0].name} gains land` : 'land left to nobody') : owners.length > 1 ? `${owners.length} countries gain land` : '';
    } else if (f.kind === 'annex' || f.kind === 'rename' || f.kind === 'place' || f.kind === 'shape' || f.kind === 'relate' || f.kind === 'ground') what = describeEffect(s as never, f).replace(/ \(at .*\)$/, '');
    const b = byEvent.get(bk) ?? { name: ev.name, t, what: [] };
    if (what && !b.what.includes(what)) b.what.push(what);
    byEvent.set(bk, b);
  }
  for (const [bk, b] of byEvent) {
    const k = bk.slice(0, bk.indexOf('|'));
    const line = `${b.name}${b.what.length ? ` · ${b.what.slice(0, 2).join('; ')}${b.what.length > 2 ? '…' : ''}` : ''}`;
    const l = map.get(k) ?? [];
    l.push(line);
    map.set(k, l);
  }
  tickMemo = { key, map };
  return map;
}

/** (D537, history-2) A round step of years for labels about `px` pixels apart. */
function yearStep(span: number, n: number): number {
  const raw = span / Math.max(1, n), p = 10 ** Math.floor(Math.log10(Math.max(1e-9, raw)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}

// (D503, comfort-3) 11.5 pixels (was 10.5).
const FONT = uiFont(12, 600);
const SMALL = uiFont(11);
// (D537, history-2) The marks, with a line of faint years under them. (D665) As high as the room under the bar's row, the years clear of its foot.
const LEAST = 36;

/** The strip: the changes near the date, the event recorded into (or chosen), the date. */
function TimeStrip() {
  const s = useLive(), plan = useSides().on;
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [w, setW] = useState(600);
  const [H, setH] = useState(LEAST);
  /** Where the pointer hovers (pixels from the left), for the date under it. */
  const [hover, setHover] = useState<number | null>(null);
  const drag = useRef(false);
  const drawn = useRef('');
  const { start, end } = s.timeline;
  const world = s.world!;
  const id = s.recordEventId ?? (s.selection?.kind === 'event' ? s.selection.id : null);
  const ev = id ? world.get('event', id) : null;
  const ys = ev ? toApproxYear(fromStore(ev.start_day, ev.start_ms)) : 0;
  const ye = ev && ev.end_day !== null ? toApproxYear(fromStore(ev.end_day, ev.end_ms ?? 0)) : ys;
  const xOf = (y: number) => ((y - start) / Math.max(1e-12, end - start)) * w;
  const cal = calendarNow();
  const own = s.pageNow() === 'history' ? chosenCountry() : null;
  const ownColour = own ? world.get('entity', own)?.color ?? '#9fd3ff' : '';
  /** The change nearest a place on the strip, if one is within a few pixels. */
  const tickNear = (x: number): Instant | null => {
    let best: Instant | null = null, bd = 5;
    for (const t of s.changeTimes()) { const d = Math.abs(xOf(toApproxYear(t)) - x); if (d < bd) { bd = d; best = t; } }
    return best;
  };

  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => { setW(el.clientWidth); setH(Math.max(LEAST, el.clientHeight)); });
    ro.observe(el);
    // (The wheel zooms here rather than scrolling what holds the bar.)
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
      const { start: a, end: b } = store.timeline;
      const [dx, dy] = wheelPixels(e), way = wheelOf(e);
      // (D504, input-7) Shift, or a swipe (with a touchpad, or sideways): along the years.
      if (way === 'shift' || way === 'move') {
        const d = ((way === 'move' ? (Math.abs(dx) >= Math.abs(dy) ? dx : dy) : dx || dy) / Math.max(1, r.width)) * (b - a);
        store.set({ timeline: { start: a + d, end: b + d } });
        return;
      }
      // (D504, input-5) Zoomed by how far the wheel or the fingers moved (a mouse's notch about a quarter), not a
      // quarter for every event whatever its size.
      const k = way === 'pinch' ? zoomFactor(dy, 100) : zoomFactor(dy);
      const span = Math.max(1e-12, Math.min(5e13, (b - a) * k)), mid = a + f * (b - a);
      store.set({ timeline: { start: mid - f * span, end: mid + (1 - f) * span } });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel); };
  }, []);

  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    // (Drawn again only when something it shows changes: not as the map is moved.)
    const key = [w, H, start, end, s.time.day, s.time.ms, hover, ev?.id, ev?.name, ys, ye, ev?.type_id, s.recordEventId, world.serial, world.tableRevision('event_type'), world.tableRevision('effect'), s.engine?.revision ?? 0, own, ownColour, cal.name, plan].join('|');
    if (drawn.current === key) return;
    drawn.current = key;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(H * dpr); }
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#191919';
    ctx.fillRect(0, 0, w, H);
    ctx.font = FONT;
    ctx.textBaseline = 'middle';
    // (D537, history-2) Faint years along the foot, the first and the last at the ends.
    ctx.font = SMALL;
    ctx.fillStyle = '#7d7d7d';
    const fine = (end - start) < 3, unit = (end - start) * 365.2425 / Math.max(1, w) < 1 ? 'day' : fine ? 'month' : 'year';
    const first = cal.format(timeAt(0), unit), last = cal.format(timeAt(w), unit);
    const fw = ctx.measureText(first).width, lw = ctx.measureText(last).width;
    const foot = H - 10, mid = Math.round((H - 14) / 2);
    ctx.fillText(first, 8, foot);
    // (The last before the "whole history" button at the right end.)
    const lastX = w - lw - 96;
    if (lastX > fw + 16) ctx.fillText(last, lastX, foot);
    if (!fine) {
      const step = Math.max(1, yearStep(end - start, Math.floor(w / 110)));
      let right = fw + 8 + 14, said = first;
      for (let y = Math.ceil(start / step) * step; y < end; y += step) {
        const x = xOf(y), text = cal.format(fromApproxYear(y + 0.01), 'year'), tw = ctx.measureText(text).width;
        if (text === said || x - tw / 2 < right || x + tw / 2 > lastX - 14) continue;
        ctx.fillRect(Math.round(x), foot - 11, 1, 3);
        ctx.fillText(text, x - tw / 2, foot);
        right = x + tw / 2 + 14; said = text;
      }
    }
    ctx.font = FONT;
    // The changes near the date. (D539, history-125) Softer than the date's mark. (history-92) With a country chosen,
    // its own changes taller, in its colour.
    const times = s.changeTimes();
    ctx.fillStyle = own ? 'rgba(255,209,102,0.3)' : 'rgba(255,209,102,0.6)';
    for (const t of times) {
      const x = xOf(toApproxYear(t));
      if (x >= -2 && x <= w + 2) ctx.fillRect(Math.round(x), mid - 7, 2, 14);
    }
    if (own) {
      ctx.fillStyle = ownColour;
      for (const t of countryChangeTimes(world, own)) {
        const x = xOf(toApproxYear(t));
        if (x >= -2 && x <= w + 2) ctx.fillRect(Math.round(x) - 1, mid - 10, 3, 20);
      }
    }
    // (D539, history-124) A new project's strip says what it is for.
    if (!times.length && !ev && !plan) {
      ctx.fillStyle = '#6a6a6a';
      const t = 'Changes you draw show here', tw = ctx.measureText(t).width;
      ctx.fillText(t, (w - tw) / 2, mid);
    }
    // The event recorded into (red, as on the timeline), else the one chosen in its type's colour; dashed while
    // nothing is drawn into it yet (planned, D243). Its name on it where it fits.
    if (ev) {
      const a = xOf(ys), b = Math.max(xOf(ye), a + 6);
      if (b > -4 && a < w + 4) {
        const colour = s.recordEventId === ev.id ? '#d1495b' : typeColor(world, ev.type_id) ?? '#4f9bd9';
        const planned = !drawnTest(world)(ev.id);
        ctx.beginPath(); ctx.roundRect(a, mid - 9, b - a, 18, 3);
        if (planned) {
          ctx.fillStyle = 'rgba(14,14,14,0.75)'; ctx.fill();
          ctx.setLineDash([4, 3]); ctx.strokeStyle = colour; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
        } else { ctx.fillStyle = colour; ctx.fill(); }
        const x0 = Math.max(a, 0) + 6, room = Math.min(b, w) - x0 - 4;
        if (room > 24) {
          ctx.save();
          ctx.beginPath(); ctx.rect(x0, mid - 9, room, 18); ctx.clip();
          // (D503, comfort-4, comfort-11) Letters dark or light by the bar's brightness; a ● before the event recorded into.
          ctx.fillStyle = planned ? '#e6e6e6' : inkOn(colour);
          ctx.fillText(`${s.recordEventId === ev.id ? '● ' : ''}${ev.name}`, x0, mid + 0.5);
          ctx.restore();
        }
      }
    }
    // The date viewed. (D539, history-125) A wider mark. (D537, history-23) Outside the strip: a small arrow at that end
    // (a click there brings the date into view). (D692) White, as on the timeline unfolded.
    const now = xOf(toApproxYear(s.time));
    ctx.fillStyle = '#ffffff';
    if (now < 0 || now > w) {
      const e0 = now < 0 ? 1 : w - 1, d = now < 0 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(e0, mid); ctx.lineTo(e0 + d * 9, mid - 7); ctx.lineTo(e0 + d * 9, mid + 7); ctx.closePath(); ctx.fill();
    } else ctx.fillRect(Math.round(now) - 1, 0, 3, foot - 8);
    // The date under the pointer.
    if (hover !== null && !drag.current) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(Math.round(hover), 0, 1, H);
      // (D537, history-24) Over a change: what changes there, after its date.
      const tick = tickNear(hover);
      const what = tick ? changesAt(s, world).get(`${tick.day}:${tick.ms}`) ?? [] : [];
      let label = calendarNow().format(tick ?? timeAt(hover), tick || unitOf() === 'day' ? 'day' : 'year');
      if (what.length) label += ` · ${what[0]}${what.length > 1 ? ` (+${what.length - 1} more)` : ''}`;
      let tw = ctx.measureText(label).width + 10;
      while (tw > w - 8 && label.length > 12) { label = `${label.slice(0, -2)}…`; tw = ctx.measureText(label).width + 10; }
      const lx = hover + 6 + tw > w ? Math.max(0, hover - 6 - tw) : hover + 6;
      ctx.fillStyle = 'rgba(28,28,28,0.94)';
      ctx.beginPath(); ctx.roundRect(lx, mid - 9, tw, 18, 3); ctx.fill();
      ctx.fillStyle = '#e0e0e0';
      ctx.fillText(label, lx + 5, mid + 0.5);
    }
  });

  /** How fine a date a pixel holds here: days when zoomed in, else years. */
  function unitOf(): 'day' | 'year' { return ((end - start) / Math.max(1, w)) * 365.2425 < 30 ? 'day' : 'year'; }
  /** The date at a place along the strip: whole days unless a pixel holds less than a day. */
  function timeAt(x: number, e?: { altKey: boolean }): Instant {
    let y = start + (Math.max(0, Math.min(w, x)) / Math.max(1, w)) * (end - start);
    if (e && store.timelineSnap && !e.altKey) {
      const snaps = [...(store.changeTimes()).map(toApproxYear), ...(ev ? [ys, ye] : [])].sort((p, q) => p - q);
      y = snap(y, snaps, (7 / Math.max(1, w)) * (end - start));
    }
    const t = fromApproxYear(y);
    return ((end - start) / Math.max(1, w)) * 365.2425 > 1 ? instant(Math.round(t.day + t.ms / MS_PER_DAY)) : t;
  }
  const local = (e: { clientX: number }) => e.clientX - ref.current!.getBoundingClientRect().left;
  const slide = useRef<{ x: number; a: number; b: number } | null>(null);
  // (D499, session-4) The date before the first click of a double-click: the double-click shows the whole history
  // and keeps that date, not the one the first click moved to.
  const before = useRef<{ at: number; time: Instant } | null>(null);

  return (
    <canvas ref={ref} className="tb-strip" data-testid="timebar-strip" data-event={ev?.id ?? ''}
      title="The changes near the date (point at one to see what changes): click or drag to move the date there; the wheel zooms, double-click for the whole history"
      // (input-24, D497) Right- and middle-drag slide the strip along the years, as they do on the Timeline.
      // (D504, input-15) A right-click that did not move: a menu of that date (a right-drag opens none, gestures.ts).
      onContextMenu={(e) => {
        e.preventDefault();
        const t = timeAt(local(e)), day = calendarNow().format(t, 'day');
        openMenu(e, [
          { label: `Go to ${day}`, testId: 'strip-go-here', run: () => store.setTime(t) },
          ...(planning() ? [] : [{ label: `New event on ${day}…`, run: () => { store.setTime(t); store.set({ dialog: 'new-event' }); } }]),
          'divider',
          { label: 'Show the whole history', run: () => { store.fitTimeline(); store.notify(); } },
          ...(chapterNow() ? [{ label: 'Show the chapter’s years', run: () => fitChapter(chapterNow()!) }] : []),
        ]);
      }}
      onPointerDown={(e) => {
        // (D537, history-23) The arrow at an end, for a date outside the strip: the strip moves to show it.
        const x = local(e), now = xOf(toApproxYear(store.time));
        if (e.button === 0 && ((now < 0 && x < 14) || (now > w && x > w - 14))) { const span = end - start, y = toApproxYear(store.time); store.set({ timeline: { start: y - span / 2, end: y + span / 2 } }); return; }
        if (e.button === 1 || e.button === 2) { e.preventDefault(); slide.current = { x: local(e), a: store.timeline.start, b: store.timeline.end }; e.currentTarget.setPointerCapture(e.pointerId); return; } if (e.button !== 0) return; if (!before.current || performance.now() - before.current.at > 500) before.current = { at: performance.now(), time: store.time }; drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); if (store.historyPlay.on) store.set({ historyPlay: { ...store.historyPlay, on: false } }); store.setTime(timeAt(local(e), e), true);
      }}
      onPointerMove={(e) => {
        const sl = slide.current;
        if (sl) { const d = ((local(e) - sl.x) / Math.max(1, w)) * (sl.b - sl.a); store.set({ timeline: { start: sl.a - d, end: sl.b - d } }); return; }
        if (drag.current) store.setTime(timeAt(local(e), e), true); else setHover(local(e));
      }}
      onPointerUp={() => { drag.current = false; slide.current = null; }}
      onPointerCancel={() => { drag.current = false; slide.current = null; }}
      onPointerLeave={() => setHover(null)}
      onDoubleClick={() => { const b = before.current; before.current = null; if (b) store.setTime(b.time, true); fitYears(); }} />
  );
}

/** (D677) How much room its row has (while recording it holds more), as a class of its own: `mid` and `slim` leave words out, `tiny` what has another way too (styles.css). */
const roomOf = (w: number, recording: boolean): string => { const i = (recording ? [890, 1235, 1375] : [775, 900, 1040]).filter((least) => w >= least).length; return `${recording ? 'rec ' : ''}${['slim tiny', 'slim', 'mid', 'wide'][i]}`; };

export function TimeBar() {
  const s = useStore(), box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(1600), [high, setHigh] = useState(false);
  // (D677) As high as a timeline it is one, lower a line of time.
  useLayoutEffect(() => {
    const el = box.current!, look = () => { setHigh(el.clientHeight >= TIME_TALL - 2); setWide(Math.floor(el.clientWidth / 20) * 20); }, ro = new ResizeObserver(look);
    look(); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // (D518, journeys-16) With the full Timeline open above it, the bar keeps only its recording list and + Event: the
  // date, Play, speed and Compare are the Timeline's (it comes back whole when that panel is closed).
  const history = s.pageNow() === 'history', full = history && visiblePanels(s.dockNow()).includes('timeline'), tall = history && high && !full;
  // (D530, mapstudio-1) On Map Studio the date only: no recording into events (they are History's), and a small ▴ that
  // unfolds the full Timeline over the line.
  const studio = s.pageNow() === 'map';
  const nearer = (f: number) => { const { start, end } = store.timeline, now = toApproxYear(store.time), at = now >= start && now <= end ? now : (start + end) / 2, a = at - (at - start) * f, b = at + (end - at) * f; if (b - a >= 1e-12 && b - a <= 5e13) store.set({ timeline: { start: a, end: b } }); };
  // (D539, history-121) Play first, then the date, as in the Timeline panel; (D537, history-27) the speed and the loop
  // in a ▾ beside Play; (history-122) the Timeline page reached without '↗' (it is a page, not a new window).
  return (
    <div className={`timebar ${roomOf(wide, history && !!s.recordEventId)}`} ref={box} data-testid="timebar">
      <div className="tb-row">
        {!studio && <>
          <RecordChooser />
          <button className="small plan-hide" onClick={() => s.set({ dialog: 'new-event' })} title="New event at this date, recording what you draw" data-testid="timebar-new-event">+ Event</button>
        </>}
        {!full && <>
        {!studio && <span className="vsep" />}
        <HistoryPlayControls folded />
        <DateBar />
        {studio && <WorkYear />}
        <span className="spacer" />
        {studio && !s.panelOpen('timeline') && <button className="small" onClick={() => s.openPanel('timeline')} title="Unfold the full Timeline here, over this line (a row for each chapter)" data-testid="unfold-timeline"><Icon name="up" size={12} /> Timeline</button>}
        {tall && <span className="tb-zoom">
          <button className="small icon-only" onClick={() => nearer(1.4)} title="More years (the wheel over the timeline too)" aria-label="More years" data-testid="ht-out"><Icon name="minus" /></button>
          <button className="small icon-only" onClick={() => nearer(1 / 1.4)} title="Fewer years, closer in" aria-label="Closer in" data-testid="ht-in"><Icon name="plus" /></button>
        </span>}
        <button className="small tb-go" onClick={() => s.jumpTo('timeline')} title="Go to Timeline: the events in order, their chapters and types" data-testid="open-timeline"><span>Go to Timeline</span> <Icon name="open" size={12} /></button>
        {history && <button className="small icon-only" onClick={() => s.foldTime(tall)} title={tall ? 'Fold the timeline to one line' : 'Open the timeline: the chapters, the events and the countries’ land'} aria-label={tall ? 'Fold the timeline' : 'Open the timeline'} aria-expanded={tall} data-testid="ht-fold"><Icon name={tall ? 'down' : 'up'} /></button>}
        </>}
      </div>
      {tall && <HistoryTime />}
      {!full && !tall && <div className="tb-strip-box">
        <TimeStrip />
        {/* (D539, history-64) The whole history, said on the strip itself (a double-click does the same). */}
        <button className="tb-whole" onClick={fitYears} title={`${fitWords()} (or double-click the strip)`} data-testid="timebar-whole">{chapterNow() ? 'whole chapter' : 'whole history'}</button>
      </div>}
    </div>
  );
}
