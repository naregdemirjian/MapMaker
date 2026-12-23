import { useEffect, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import {
  type Instant, toApproxYear, fromApproxYear, gregorian, formatYear, floorTo, instant, add, compare, fromStore, MS_PER_DAY,
} from '../../core-time/index.ts';
import { BASE_EVENT_ID, undated } from '../../world-model/schema.ts';
import * as cmd from '../../domain/commands.ts';
import { GroupFilter, eventFilterSet } from '../components/EventGroups.tsx';
import { starMapSettings, lonLatToPlane } from '../../world-model/star-map.ts';
import { nearestStar, type Star } from '../../world-model/stars.ts';
import { shownStars } from '../../render-engine/stars.ts';
import { isPower } from '../../star-borders/settings.ts';
import { uiFont } from '../ui-font.ts';
import { Icon } from '../components/Icon.tsx';

const RULER = 26;
const LANE = 20;
/** Heights of the two strips a star map can add above the events. */
const RIBBON = 18;
const COUNT = 52;
const PLAY_RATES = [0.1, 0.5, 1, 5, 20, 100, 500];

/** The one star that is selected, if a star map with borders from stars is being worked on (for the history ribbon). */
function ribbonStar(): Star | null {
  const st = store, sel = st.selection;
  if (!st.world || !st.onStarMap || !st.layerId || !st.borderSettings.on || !sel) return null;
  if (!st.world.all('entity').some(isPower)) return null; // (starmap-69) only once the map has a power
  if (sel.kind === 'stars') return sel.ids.length === 1 ? st.scene.byId.get(sel.ids[0]) ?? null : null;
  if (sel.kind !== 'point') return null;
  const cfg = starMapSettings(st.world.get('map_space', st.spaceId));
  if (!cfg) return null;
  const [x, y] = lonLatToPlane(sel.lon, sel.lat);
  const near = nearestStar(shownStars(st.scene, cfg), x, y, Infinity);
  return near && Math.hypot(near.x - x, near.y - y) < 0.05 ? near : null;
}

type Unit = { years: number; kind: 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second' | 'ms'; step: number };

function chooseUnit(yearsPerPx: number): Unit {
  const minYears = yearsPerPx * 80;
  const yearSteps: number[] = [];
  for (let e = 12; e >= 0; e--) for (const m of [5, 2, 1]) yearSteps.push(m * 10 ** e);
  const fine: Unit[] = [
    { years: 1 / 12 * 6, kind: 'month', step: 6 }, { years: 1 / 12 * 3, kind: 'month', step: 3 }, { years: 1 / 12, kind: 'month', step: 1 },
    { years: 7 / 365.2425, kind: 'day', step: 7 }, { years: 1 / 365.2425, kind: 'day', step: 1 },
    { years: 6 / 8765.82, kind: 'hour', step: 6 }, { years: 1 / 8765.82, kind: 'hour', step: 1 },
    { years: 10 / 525949, kind: 'minute', step: 10 }, { years: 1 / 525949, kind: 'minute', step: 1 },
    { years: 10 / 31556952, kind: 'second', step: 10 }, { years: 1 / 31556952, kind: 'second', step: 1 },
    { years: 0.1 / 31556952, kind: 'ms', step: 100 }, { years: 0.01 / 31556952, kind: 'ms', step: 10 }, { years: 0.001 / 31556952, kind: 'ms', step: 1 },
  ];
  let best: Unit = { years: yearSteps[0], kind: 'year', step: yearSteps[0] };
  for (const y of yearSteps) if (y >= minYears) best = { years: y, kind: 'year', step: y };
  if (best.step === 1 && minYears < 1) for (const f of fine) if (f.years >= minYears) best = f;
  return best;
}

function ticks(start: number, end: number, u: Unit): Array<{ t: number; label: string }> {
  const out: Array<{ t: number; label: string }> = [];
  if (u.kind === 'year') {
    for (let y = Math.ceil(start / u.step) * u.step; y <= end && out.length < 400; y += u.step) {
      const yr = Math.round(y);
      out.push({ t: toApproxYear(gregorian.fromCivil({ year: yr })), label: formatYear(yr) });
    }
    return out;
  }
  let t: Instant;
  const s0 = fromApproxYear(start);
  if (u.kind === 'month') {
    const c = gregorian.toCivil(s0);
    let y = c.year, m = Math.floor((c.month - 1) / u.step) * u.step + 1;
    for (let i = 0; i < 400; i++) {
      t = gregorian.fromCivil({ year: y, month: m });
      const ty = toApproxYear(t);
      if (ty > end) break;
      if (ty >= start) out.push({ t: ty, label: m === 1 ? formatYear(y) : gregorian.format(t, 'month') });
      m += u.step;
      while (m > 12) { m -= 12; y++; }
    }
    return out;
  }
  const unitMs = u.kind === 'day' ? MS_PER_DAY : u.kind === 'hour' ? 3_600_000 : u.kind === 'minute' ? 60_000 : u.kind === 'second' ? 1000 : 1;
  const stepMs = unitMs * u.step;
  const base = floorTo(s0, u.kind === 'ms' ? 'second' : u.kind);
  for (let i = 0; i < 2000; i++) {
    t = add(base, 0, i * stepMs);
    const ty = toApproxYear(t);
    if (ty > end) break;
    if (ty < start) continue;
    const c = gregorian.toCivil(t);
    const label = u.kind === 'day' ? `${c.day} ${gregorian.format(t, 'month').split(' ')[0].slice(0, 3)}${c.day === 1 && c.month === 1 ? ' ' + formatYear(c.year) : ''}`
      : u.kind === 'ms' ? `${String(c.second).padStart(2, '0')}.${String(c.millisecond).padStart(3, '0')}`
      : `${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}${u.kind === 'second' ? ':' + String(c.second).padStart(2, '0') : ''}`;
    out.push({ t: ty, label });
    if (out.length > 300) break;
  }
  return out;
}

/** (starmap-15) The star map's timeline is a slim strip (ruler and Play) where it has little to show: in Stars and
 *  Style, and while the map has no changes; in full in Territory once changes exist, or when opened by hand. */
export function starTimelineSlim(s: typeof store): boolean {
  if (!s.onStarMap || s.mode !== 'world' || s.starTimelineOpen) return false;
  return s.starMode !== 'territory' || !(s.engine?.changeInstants().length);
}

export function Timeline() {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement | null>(null);
  const wrap = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(800);
  const [h, setH] = useState(150);
  const drag = useRef<null | { kind: 'scrub' } | { kind: 'mark' } | { kind: 'pan'; x: number; start: number; end: number }
    | { kind: 'bar'; id: string; edge: 'move' | 'end'; x: number; from: Instant; to: Instant | null; days: number; moved: boolean }>(null);
  const bars = useRef<Array<{ id: string; x0: number; x1: number; end: number | null; y: number }>>([]);
  const lanesTop = useRef(RULER);

  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => { setW(el.clientWidth); setH(el.clientHeight); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // (starmap-80) On opening a map, a play speed that plays its whole story in about ten seconds.
  useEffect(() => {
    if (!store.onStarMap || !store.engine) return;
    const times = store.engine.changeInstants();
    if (times.length < 2) return;
    const span = toApproxYear(times[times.length - 1]) - toApproxYear(times[0]);
    const want = span / 10;
    const rate = PLAY_RATES.reduce((a, b) => (Math.abs(Math.log(b / want)) < Math.abs(Math.log(a / want)) ? b : a));
    if (rate !== store.playRate) store.set({ playRate: rate });
  }, [s.spaceId]);

  // (starmap-3) The timeline keeps the story in sight by itself: when the date moves out of the part shown it slides
  // along, and a change made outside it widens it to take the change in.
  const dateYear = toApproxYear(s.time);
  useEffect(() => {
    if (!store.onStarMap || !Number.isFinite(dateYear)) return;
    const { start: a, end: b } = store.timeline;
    if (dateYear < a || dateYear > b) { const half = (b - a) / 2; store.set({ timeline: { start: dateYear - half, end: dateYear + half } }); }
  }, [dateYear]);
  const known = useRef<Set<string> | null>(null);
  const eventIds = s.world ? s.world.all('event').map((e) => e.id) : [];
  useEffect(() => {
    const w = store.world;
    if (!w) return;
    const now = new Set(eventIds);
    const before = known.current;
    known.current = now;
    if (!before || !store.onStarMap) return;
    let lo = Infinity, hi = -Infinity;
    for (const id of now) {
      if (before.has(id) || id === BASE_EVENT_ID) continue;
      const e = w.get('event', id);
      if (!e || undated(e)) continue;
      const a = toApproxYear(fromStore(e.start_day, e.start_ms)), b = e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : a;
      lo = Math.min(lo, a); hi = Math.max(hi, b);
    }
    if (!Number.isFinite(lo)) return;
    const { start: a, end: b } = store.timeline, pad = (b - a) * 0.05;
    if (lo < a + pad || hi > b - pad) store.set({ timeline: { start: Math.min(a, lo - pad * 2), end: Math.max(b, hi + pad * 2) } });
  }, [eventIds.join('|')]);

  const { start, end } = s.timeline;
  const xOf = (y: number) => ((y - start) / (end - start)) * w;
  const yearAt = (x: number) => start + (x / w) * (end - start);

  useEffect(() => {
    const c = ref.current;
    if (!c || !s.world) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = w * dpr; c.height = h * dpr;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#10161d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#18212b';
    ctx.fillRect(0, 0, w, RULER);
    const u = chooseUnit((end - start) / w);
    ctx.font = uiFont(11);
    ctx.textBaseline = 'middle';
    for (const tk of ticks(start, end, u)) {
      const x = xOf(tk.t);
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath(); ctx.moveTo(x + 0.5, RULER); ctx.lineTo(x + 0.5, h); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.moveTo(x + 0.5, RULER - 7); ctx.lineTo(x + 0.5, RULER); ctx.stroke();
      ctx.fillStyle = '#aab6c3';
      ctx.fillText(tk.label, x + 4, 11);
    }
    // change markers
    ctx.fillStyle = 'rgba(255,209,102,0.7)';
    for (const t of s.engine!.changeInstants()) {
      const x = xOf(toApproxYear(t));
      if (x >= 0 && x <= w) ctx.fillRect(x - 0.5, RULER - 4, 1.5, 4);
    }
    // A star map's own strips: who held the selected star through time, and how many stars each power holds.
    let top = RULER;
    const star = ribbonStar();
    const colorOf = (id: string | null) => (id ? s.world!.get('entity', id)?.color ?? '#888' : null);
    const clampX = (t: Instant) => { const y = toApproxYear(t); return Number.isFinite(y) ? Math.max(-2, Math.min(w + 2, xOf(y))) : y < 0 ? -2 : w + 2; };
    if (star) {
      const claims = s.engine!.claimHistory(s.layerId, star.id, 'owner');
      ctx.fillStyle = '#0c1117';
      ctx.fillRect(0, top + 3, w, RIBBON - 6);
      claims.forEach((c, i) => {
        const col = colorOf(c.value);
        if (!col) return;
        const x0 = clampX(c.t), x1 = i + 1 < claims.length ? clampX(claims[i + 1].t) : w + 2;
        if (x1 <= 0 || x0 >= w || x1 <= x0) return;
        ctx.fillStyle = col;
        ctx.fillRect(x0, top + 3, x1 - x0, RIBBON - 6);
      });
      ctx.font = uiFont(11, 600);
      const text = `Who held ${star.name}`;
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(16,22,29,0.78)';
      ctx.fillRect(0, top + 3, tw + 12, RIBBON - 6);
      ctx.fillStyle = '#dfe7ee';
      ctx.fillText(text, 6, top + RIBBON / 2);
      top += RIBBON;
    }
    if (s.starCount && s.onStarMap && s.layerId) {
      const rows = s.engine!.ownerCounts(s.layerId);
      const powers = s.world.all('entity').filter((e) => isPower(e)).sort((a, b) => a.name.localeCompare(b.name));
      let most = 1;
      for (const r of rows) { let n = 0; for (const v of r.counts.values()) n += v; most = Math.max(most, n); }
      const base = top + COUNT - 4, scale = (COUNT - 10) / most;
      ctx.fillStyle = '#0c1117';
      ctx.fillRect(0, top + 3, w, COUNT - 6);
      rows.forEach((r, i) => {
        const x0 = clampX(r.t), x1 = i + 1 < rows.length ? clampX(rows[i + 1].t) : w + 2;
        if (x1 <= 0 || x0 >= w || x1 <= x0) return;
        let y = base;
        for (const p of powers) {
          const n = r.counts.get(p.id) ?? 0;
          if (!n) continue;
          ctx.fillStyle = p.color;
          ctx.fillRect(x0, y - n * scale, x1 - x0 + 0.5, n * scale);
          y -= n * scale;
        }
      });
      // The numbers on the map's date, beside the playhead's place.
      const now = s.engine!.claimState(s.layerId, s.time).stars;
      const held = new Map<string, number>();
      for (const c of now.values()) if (c.owner) held.set(c.owner, (held.get(c.owner) ?? 0) + 1);
      ctx.font = uiFont(11);
      let lx = 6;
      const head = 'Stars held';
      ctx.fillStyle = 'rgba(16,22,29,0.78)';
      ctx.fillRect(0, top + 3, Math.min(w, 70 + powers.filter((p) => held.get(p.id)).length * 34), 15);
      ctx.fillStyle = '#aab6c3';
      ctx.fillText(head, lx, top + 11);
      lx += ctx.measureText(head).width + 8;
      for (const p of powers) {
        const n = held.get(p.id);
        if (!n || lx > w - 40) continue;
        ctx.fillStyle = p.color;
        ctx.fillRect(lx, top + 7, 8, 8);
        ctx.fillStyle = '#e8eef4';
        ctx.fillText(String(n), lx + 11, top + 11);
        lx += 17 + ctx.measureText(String(n)).width;
      }
      top += COUNT;
    }
    lanesTop.current = top;
    // event bars in lanes
    const filter = eventFilterSet();
    const events = s.world.all('event').filter((e) => e.id !== BASE_EVENT_ID && !undated(e) && cmd.eventShown(s.world!, e.id, filter)).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms);
    const groupColor = new Map(s.world.all('event_group').map((g) => [g.id, g.color]));
    const laneEnds: number[] = [];
    bars.current = [];
    for (const e of events) {
      const ys = toApproxYear(fromStore(e.start_day, e.start_ms));
      const ye = e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : ys;
      const x0 = xOf(ys), x1 = Math.max(xOf(ye), x0 + 8);
      if (x1 < -200 || x0 > w + 200) continue;
      let lane = laneEnds.findIndex((le) => le < x0 - 4);
      if (lane === -1) { lane = laneEnds.length; laneEnds.push(0); }
      ctx.font = uiFont(11);
      const label = e.variant_group && !e.variant_active ? `${e.name} (inactive variant)` : e.name;
      const tw = ctx.measureText(label).width;
      laneEnds[lane] = Math.max(x1, x0 + tw + 10);
      const y = top + 6 + lane * LANE;
      if (y + LANE > h) continue;
      const selected = s.selection?.kind === 'event' && s.selection.id === e.id;
      const recording = s.recordEventId === e.id;
      ctx.globalAlpha = e.variant_group && !e.variant_active ? 0.4 : 1;
      ctx.fillStyle = recording ? '#d1495b' : selected ? '#ffd166' : '#4f7ca8';
      ctx.beginPath(); ctx.roundRect(x0, y, x1 - x0, LANE - 6, 3); ctx.fill();
      // The colours of the event's groups, as stripes along the bar's top edge.
      const gs = cmd.groupsOfEvent(s.world, e.id);
      gs.forEach((g, i) => { ctx.fillStyle = groupColor.get(g) ?? '#888'; const gw = (x1 - x0) / gs.length; ctx.fillRect(x0 + i * gw, y, gw, 3); });
      ctx.fillStyle = '#e8eef4';
      ctx.fillText(label, Math.max(x0, 0) + (x1 - x0 > tw + 8 ? 4 : x1 - x0 + 4), y + (LANE - 6) / 2);
      ctx.globalAlpha = 1;
      bars.current.push({ id: e.id, x0, x1: Math.max(x1, x0 + tw + 8), end: e.end_day !== null ? x1 : null, y });
    }
    // The date the map is compared with (ghost, gains and losses).
    if ((s.starCompare.ghost || s.starCompare.gains) && s.starCompare.at && s.onStarMap) {
      const mx = xOf(toApproxYear(s.starCompare.at));
      ctx.strokeStyle = '#9ad1ff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, h); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#9ad1ff';
      ctx.beginPath(); ctx.moveTo(mx, 1); ctx.lineTo(mx + 9, 5); ctx.lineTo(mx, 9); ctx.fill();
      ctx.lineWidth = 1;
    }
    // playhead
    const px = xOf(toApproxYear(s.time));
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath(); ctx.moveTo(px - 6, 0); ctx.lineTo(px + 6, 0); ctx.lineTo(px, 8); ctx.fill();
  });

  function timeAtX(x: number): Instant {
    const y = yearAt(Math.max(0, Math.min(w, x)));
    const t = fromApproxYear(y);
    const msPerPx = ((end - start) / w) * 365.2425 * MS_PER_DAY;
    if (msPerPx > MS_PER_DAY) return instant(Math.round(t.day + t.ms / MS_PER_DAY));
    if (msPerPx > 60_000) return instant(t.day, Math.round(t.ms / 60_000) * 60_000);
    if (msPerPx > 1000) return instant(t.day, Math.round(t.ms / 1000) * 1000);
    return t;
  }

  const localX = (e: { clientX: number }) => e.clientX - ref.current!.getBoundingClientRect().left;
  const localY = (e: { clientY: number }) => e.clientY - ref.current!.getBoundingClientRect().top;

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const x = localX(e), y = localY(e);
    if (e.button === 1 || e.button === 2 || e.shiftKey) { drag.current = { kind: 'pan', x, start, end }; return; }
    const c = store.starCompare;
    if ((c.ghost || c.gains) && c.at && store.onStarMap && y < RULER && Math.abs(x - xOf(toApproxYear(c.at))) < 7 && Math.abs(x - xOf(toApproxYear(store.time))) > 7) { drag.current = { kind: 'mark' }; return; }
    const hit = bars.current.find((b) => x >= b.x0 && x <= b.x1 && y >= b.y && y <= b.y + LANE - 6);
    if (hit) {
      const ev = store.world!.get('event', hit.id)!;
      const from = fromStore(ev.start_day, ev.start_ms), to = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : null;
      store.set({ selection: { kind: 'event', id: hit.id }, time: from });
      // (starmap-43) Dragged, the bar moves the event's date; its end, dragged, changes how long it lasts.
      if (ev.id !== BASE_EVENT_ID && !e.altKey) drag.current = { kind: 'bar', id: hit.id, edge: hit.end !== null && Math.abs(x - hit.end) < 5 ? 'end' : 'move', x, from, to, days: 0, moved: false };
      return;
    }
    drag.current = { kind: 'scrub' };
    if (store.timePlaying) store.stopPlay();
    store.setTime(timeAtX(x));
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    // (input-17, D497) The pointer tells what a press will do: a hand over an event's bar (it is chosen), the
    // left-right arrow at the date marks that are dragged, a closed hand while the years slide, else the plain arrow.
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const mark = py < RULER && (Math.abs(px - xOf(toApproxYear(store.time))) < 7 || (!!store.starCompare.at && store.onStarMap && Math.abs(px - xOf(toApproxYear(store.starCompare.at))) < 7));
    e.currentTarget.style.cursor = d?.kind === 'pan' ? 'grabbing' : d ? 'col-resize' : mark ? 'col-resize' : bars.current.some((b) => px >= b.x0 && px <= b.x1 && py >= b.y && py <= b.y + LANE - 6) ? 'pointer' : 'default';
    if (!d) return;
    const x = localX(e);
    if (d.kind === 'bar') {
      if (!d.moved && Math.abs(x - d.x) < 4) return;
      d.moved = true;
      d.days = timeAtX(x).day - timeAtX(d.x).day;
      store.setTime(d.edge === 'end' && d.to ? add(d.to, d.days) : add(d.from, d.days));
      return;
    }
    if (d.kind === 'scrub') store.setTime(timeAtX(x));
    else if (d.kind === 'mark') store.set({ starCompare: { ...store.starCompare, at: timeAtX(x) } });
    else {
      const dy = ((x - d.x) / w) * (d.end - d.start);
      store.set({ timeline: { start: d.start - dy, end: d.end - dy } });
    }
  }

  useEffect(() => {
    const el = ref.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const x = localX(e);
      const { start: a, end: b } = store.timeline;
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const dy = ((e.deltaX || e.deltaY) / w) * (b - a);
        store.set({ timeline: { start: a + dy, end: b + dy } });
        return;
      }
      const f = Math.exp(e.deltaY / 300);
      const pivot = a + (x / w) * (b - a);
      let span = (b - a) * f;
      span = Math.max(1e-12, Math.min(5e13, span));
      const na = pivot - ((pivot - a) / (b - a)) * span;
      store.set({ timeline: { start: na, end: na + span } });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  return (
    <div className={`timeline${starTimelineSlim(s) ? ' slim' : ''}`} data-testid="star-timeline">
      {s.onStarMap && <TimeTools />}
      <div className="timeline-canvas" ref={wrap}>
        <canvas
          ref={ref}
          style={{ width: w, height: h }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={() => {
            const d = drag.current;
            drag.current = null;
            if (d?.kind !== 'bar' || !d.moved || !d.days) return;
            const ok = d.edge === 'end' && d.to
              ? store.execute((wd) => cmd.updateEvent(wd, d.id, { end: compare(add(d.to!, d.days), d.from) < 0 ? d.from : add(d.to!, d.days) }))
              : store.execute((wd) => cmd.updateEvent(wd, d.id, { start: add(d.from, d.days), ...(d.to ? { end: add(d.to, d.days) } : {}) }));
            if (ok !== undefined) store.setTime(d.edge === 'end' && d.to ? d.from : add(d.from, d.days));
          }}
          onDoubleClick={() => { store.fitTimeline(); store.notify(); }}
          onContextMenu={(e) => e.preventDefault()}
          data-testid="timeline"
        />
      </div>
      <GroupFilter />
    </div>
  );
}

/** (starmap-96) Why the Compare buttons are grey. */
const OFF = 'Borders are off: turn them on in Territory, in the Borders panel (click empty map, nothing chosen)';

/** Beside a star map's timeline: play the history, and see change while you work. */
function TimeTools() {
  const s = useStore();
  const c = s.starCompare;
  const borders = s.borderSettings.on && !!s.layerId;
  const flip = (key: 'ghost' | 'gains') => {
    const on = !c[key];
    // (starmap-41) Compared at once with the map before the last change up to the date shown (the day before it).
    let at = c.at ?? s.time;
    if (on && compare(at, s.time) >= 0) {
      const last = [...(s.engine?.changeInstants() ?? [])].reverse().find((x) => compare(x, s.time) <= 0);
      if (last) at = add(last, -1);
    }
    s.set({ starCompare: { ...c, [key]: on, at } });
    if (on && !c.ghost && !c.gains && compare(at, s.time) === 0) s.toast(`${gregorian.format(at, 'day')} is marked. Move the date to compare with it.`);
  };
  return (
    <div className="time-tools" data-testid="time-tools">
      <div className="line">
        <button className={s.timePlaying ? 'on' : ''} onClick={() => s.togglePlay()} title="Plays history forward to watch borders change; click the timeline or press Esc to stop." data-testid="time-play"><Icon name={s.timePlaying ? 'stop' : 'play'} size={12} /> {s.timePlaying ? 'Stop' : 'Play'}</button>
        <select value={s.playRate} onChange={(e) => s.set({ playRate: Number(e.target.value) })} title="How fast the date runs: years of story for each second" data-testid="time-rate">
          {PLAY_RATES.map((v) => <option key={v} value={v}>{v} {v === 1 ? 'year' : 'years'} a second</option>)}
        </select>
        {/* (starmap-55) As on the studios' timeline: every change in view. */}
        <button onClick={() => { s.fitTimeline(); s.notify(); }} title="Show every change on the timeline (a double-click on it does the same)" data-testid="time-fit">Fit</button>
        <button className="fold-tl icon-only" onClick={() => s.set({ starTimelineOpen: !s.starTimelineOpen })} title={starTimelineSlim(s) ? 'Open the timeline in full, with its events' : 'Fold the timeline to a slim strip'} data-testid="time-open"><Icon name={starTimelineSlim(s) ? 'up' : 'down'} size={12} /></button>
      </div>
      {/* (starmap-42) Plain names, under one "Compare" as on History's time bar; (starmap-15) only where borders change. */}
      {s.starMode === 'territory' && <div className="line compare">
        <span className="muted small-label">Compare</span>
        <button className={c.ghost ? 'on' : ''} disabled={!borders} onClick={() => flip('ghost')} title={borders ? "Old border: the border of the marked date, as a faint outline over today's" : OFF} data-testid="time-ghost">Old border</button>
        <button className={c.gains ? 'on' : ''} disabled={!borders} onClick={() => flip('gains')} title={borders ? 'Won and lost: space won since the marked date is tinted green, space lost red. With a power selected, only its own.' : OFF} data-testid="time-gains">Won and lost</button>
        <button className={s.starCount ? 'on' : ''} disabled={!borders} onClick={() => s.set({ starCount: !s.starCount })} title={borders ? 'Stars held: a graph of how many stars each power holds, year by year' : OFF} data-testid="time-count">Stars held</button>
      </div>}
      {(c.ghost || c.gains) && c.at && (
        <div className="marked" data-testid="time-marked">
          <span className="muted">Compared with</span> <b>{gregorian.format(c.at, 'day')}</b>
          <button className="link" disabled={compare(c.at, s.time) === 0} onClick={() => s.set({ starCompare: { ...c, at: s.time } })} title="Compare with the map's current date instead (or drag the flag on the timeline)." data-testid="time-mark">Mark the map's date instead</button>
        </div>
      )}
    </div>
  );
}

export function stepChange(dir: 1 | -1) {
  const e = store.engine;
  if (!e) return;
  const times = e.changeInstants();
  const t = store.time;
  const next = dir > 0 ? times.find((x) => compare(x, t) > 0) : [...times].reverse().find((x) => compare(x, t) < 0);
  if (next) store.setTime(next);
}
