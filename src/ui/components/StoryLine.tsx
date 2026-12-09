import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLive, store } from '../store.ts';
import { toApproxYear, fromApproxYear, fromStore, instant, MS_PER_DAY, type Instant } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { listedHere } from '../events-here.ts';
import * as cmd from '../../domain/commands.ts';
import { eventFilterSet, sortedGroups } from './EventGroups.tsx';
import { layoutStoryline, SL, type SLEvent, type SLStop } from '../storyline-layout.ts';
import { openMenu, eventMenu } from './ContextMenu.tsx';
import type { MenuItem } from '../store.ts';
import { nameMatches } from '../name-match.ts';
import { typeColor } from '../../domain/event-types.ts';

const ONE = '__story';
const NAME_FONT = '600 13px "Segoe UI", Inter, Arial, sans-serif';
let measurer: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();
function widthOf(text: string): number {
  let w = widths.get(text);
  if (w === undefined) {
    if (!measurer) { measurer = new OffscreenCanvas(1, 1).getContext('2d') as unknown as CanvasRenderingContext2D; measurer.font = NAME_FONT; }
    if (widths.size > 20000) widths.clear();
    widths.set(text, (w = measurer.measureText(text).width));
  }
  return w;
}
const short = (name: string, most = 30) => (name.length > most ? `${name.slice(0, most - 1)}…` : name);
/** A date as short as it can be said: its year alone on the first day of a year. */
function dateText(t: Instant): string {
  const cal = calendarNow(), c = cal.toCivil(t);
  return cal.format(t, c.month === 1 && c.day === 1 && t.ms === 0 ? 'year' : 'day');
}
const dayOf = (y: number): Instant => { const t = fromApproxYear(y); return instant(Math.round(t.day + t.ms / MS_PER_DAY)); };

/** The room between two moments made larger or smaller (the story line's zoom). */
export function storyZoom(f: number): void {
  store.set({ story: { ...store.story, step: Math.max(50, Math.min(420, store.story.step * f)) } });
}
/** Every longer event with events in it folded, or all opened. */
export function storyFoldAll(fold: boolean): void {
  if (!fold) { store.set({ story: { ...store.story, folded: [] } }); return; }
  const laid = store.storyLaid;
  const ids = new Set(store.story.folded);
  for (const g of laid?.grounds ?? []) ids.add(g.id);
  store.set({ story: { ...store.story, folded: [...ids] } });
}

/**
 * The story line (D366): the events as stops on a line that splits where things happen at once. Chosen, found,
 * filtered and dated as on the tracks; nothing is placed by hand.
 */
export function StoryLine() {
  const s = useLive();
  const wrap = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 800, h: 300 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [box, setBox] = useState<null | { x0: number; y0: number; x1: number; y1: number }>(null);
  type Drag = { kind: 'pan'; x: number; y: number; px: number; py: number } | { kind: 'box'; x0: number; y0: number; base: string[] };
  const drag = useRef<Drag | null>(null);
  /** A date held under the pointer while the room between moments changes. */
  const hold = useRef<null | { t: number; sx: number }>(null);
  const world = s.world!;
  const o = s.story;

  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => { if (el.clientWidth) setSize({ w: el.clientWidth, h: el.clientHeight }); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const key = [world.serial, world.tableRevision('event'), world.tableRevision('event_group'), world.tableRevision('event_group_member'), world.tableRevision('event_type'), s.branch, (s.eventFilter ?? ['*']).join(','),
    o.lines, o.ruler, o.step, o.folded.join(','), s.engine?.revision ?? 0, calendarNow().id ?? ''].join('|');
  const built = useMemo(() => {
    const filter = eventFilterSet();
    const groups = sortedGroups(world), known = new Set(groups.map((g) => g.id));
    const evs: SLEvent[] = [], text = new Map<string, { name: string; date: string }>();
    let first = Infinity, last = -Infinity;
    for (const e of world.all('event')) {
      if (!listedHere(e) || !cmd.eventShown(world, e.id, filter)) continue;
      const start = fromStore(e.start_day, e.start_ms), end = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null;
      const t0 = toApproxYear(start), t1 = end ? toApproxYear(end) : null;
      const name = short(e.name), date = end && t1! > t0 ? `${dateText(start)} – ${dateText(end)}` : dateText(start);
      text.set(e.id, { name, date });
      const gs = cmd.groupsOfEvent(world, e.id).filter((g) => known.has(g));
      const lines = o.lines === 'groups' ? (gs.length ? gs : [cmd.UNGROUPED]) : [ONE];
      evs.push({ id: e.id, t0, t1: t1 !== null && t1 > t0 ? t1 : null, lines, kin: gs, labelW: Math.max(widthOf(name), widthOf(date) * 0.85) });
      first = Math.min(first, t0); last = Math.max(last, t1 ?? t0);
    }
    const lines = o.lines === 'groups' ? [...groups.map((g) => g.id), cmd.UNGROUPED] : [ONE];
    const pxPerYear = last > first ? (Math.max(4, evs.length) * o.step * 1.5) / (last - first) : 1;
    const laid = layoutStoryline(evs, { ruler: o.ruler, step: o.step, pxPerYear, lines, folded: new Set(o.folded) });
    const info = new Map<string, { name: string; color: string }>([[ONE, { name: '', color: '#6b9bd1' }], [cmd.UNGROUPED, { name: 'Other events', color: '#6b9bd1' }]]);
    for (const g of groups) info.set(g.id, { name: g.name, color: g.color });
    return { laid, text, info };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const { laid, text, info } = built;

  // Kept in view: sideways within the line's length, up and down in the middle when it all fits.
  // (With a line for each group: room at the left for their names.)
  const lead = o.lines === 'groups' ? 130 : 0;
  const maxX = Math.max(0, laid.width + lead - size.w), ox = Math.max(0, Math.min(maxX, pan.x)) - lead;
  const oy = laid.height <= size.h ? -(size.h - laid.height) / 2 : Math.max(0, Math.min(laid.height - size.h, pan.y));
  useLayoutEffect(() => {
    // (After a zoom: the date that was under the pointer is under it still.)
    const h = hold.current;
    if (h) { hold.current = null; setPan((p) => ({ ...p, x: laid.xOf(h.t) - h.sx + lead })); }
  }, [laid]);
  store.storyLaid = { stops: laid.stops, grounds: laid.grounds, lines: laid.lines, paths: laid.paths.length, strands: laid.paths.filter((p) => p.strand).length, gaps: laid.gaps.length, bridges: laid.bridges.length, ox, oy };

  useEffect(() => {
    const el = wrap.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.altKey) { setPan((p) => ({ ...p, y: p.y + e.deltaY })); return; }
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { setPan((p) => ({ x: Math.max(0, Math.min(maxX, p.x)) + (e.deltaX || e.deltaY), y: p.y })); return; }
      const sx = e.clientX - el.getBoundingClientRect().left;
      hold.current = { t: laid.tOf(sx + ox), sx };
      storyZoom(Math.exp(-e.deltaY / 400));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  const chosen = new Set(s.chosen('event'));
  const find = s.timelineFind.trim();
  const local = (e: { clientX: number; clientY: number }) => { const r = wrap.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const toggleFold = (id: string) => store.set({ story: { ...o, folded: o.folded.includes(id) ? o.folded.filter((x) => x !== id) : [...o.folded, id] } });
  /** An event clicked: chosen, at its start (Ctrl: added to those chosen, or taken out). */
  function pick(e: React.MouseEvent | React.PointerEvent, id: string) {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (e.ctrlKey || e.metaKey) { store.pick('event', id, { ctrlKey: true }, []); return; }
    const ev = world.get('event', id);
    if (ev) store.set({ selection: { kind: 'event', id }, multi: null, time: fromStore(ev.start_day, ev.start_ms) });
  }
  function menu(e: React.MouseEvent, id: string) {
    e.preventDefault(); e.stopPropagation();
    const ids = chosen.has(id) && chosen.size > 1 ? [...chosen] : [id];
    const fold: MenuItem[] = laid.grounds.some((g) => g.id === id) || laid.stops.some((st) => st.id === id && st.within) ? [{ label: o.folded.includes(id) ? 'Open it on the line' : 'Fold to one stop', run: () => toggleFold(id) }, 'divider'] : [];
    openMenu(e, [...fold, ...eventMenu(world, ids)], ids.length > 1 ? `${ids.length} events` : world.get('event', id)?.name);
  }

  function onDown(e: React.PointerEvent<HTMLDivElement>) {
    const p = local(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (e.button === 1 || e.button === 2 || e.shiftKey) { drag.current = { kind: 'pan', x: p.x, y: p.y, px: ox, py: oy }; return; }
    if (e.button !== 0) return;
    drag.current = { kind: 'box', x0: p.x, y0: p.y, base: e.ctrlKey || e.metaKey ? [...chosen] : [] };
    setBox({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  }
  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const p = local(e);
    if (d.kind === 'pan') setPan({ x: d.px + lead - (p.x - d.x), y: d.py - (p.y - d.y) });
    else setBox({ x0: d.x0, y0: d.y0, x1: p.x, y1: p.y });
  }
  function onUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    if (d?.kind !== 'box') return;
    setBox(null);
    const p = local(e);
    if (Math.abs(p.x - d.x0) < 3 && Math.abs(p.y - d.y0) < 3) { store.setTime(dayOf(laid.tOf(p.x + ox))); return; }
    const xa = Math.min(d.x0, p.x) + ox, xb = Math.max(d.x0, p.x) + ox, ya = Math.min(d.y0, p.y) + oy, yb = Math.max(d.y0, p.y) + oy;
    const ids = new Set(d.base);
    for (const st of laid.stops) if (st.x1 + 8 >= xa && st.x0 - 8 <= xb && st.y + 10 >= ya && st.y - 10 <= yb) ids.add(st.id);
    const list = [...ids];
    if (list.length) store.set({ multi: { kind: 'event', ids: list }, selection: { kind: 'event', id: list[list.length - 1] } });
  }

  // (An event on several lines: named once, on the highest.)
  const named = new Map<string, number>();
  for (const st of laid.stops) if (!named.has(st.id) || st.y < named.get(st.id)!) named.set(st.id, st.y);
  const px = laid.xOf(toApproxYear(s.time));
  const dim = (id: string) => (find && !nameMatches(world.get('event', id)?.name ?? '', find) ? 0.25 : 1);
  const visible = (x0: number, x1: number) => x1 >= ox - 300 && x0 <= ox + size.w + 300;
  const stopLook = (st: SLStop) => {
    const ev = world.get('event', st.id);
    const sel = chosen.has(st.id), rec = s.recordEventId === st.id;
    const colour = rec ? '#d1495b' : sel ? '#ffd166' : (ev && typeColor(world, ev.type_id)) ?? info.get(st.line)?.color ?? '#6b9bd1';
    return { sel, colour, inactive: !!ev?.variant_group && !ev.variant_active };
  };

  return (
    <div className="tl-body story-line" ref={wrap} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current = null; setBox(null); }}
      onDoubleClick={(e) => { const p = local(e); store.setTime(dayOf(laid.tOf(p.x + ox))); store.set({ dialog: 'new-event' }); }}
      onContextMenu={(e) => { e.preventDefault(); const t = dayOf(laid.tOf(local(e).x + ox)); openMenu(e, [{ label: `New event on ${calendarNow().format(t, 'day')}…`, run: () => { store.setTime(t); store.set({ dialog: 'new-event' }); } }, { label: 'Go to this date', run: () => store.setTime(t) }]); }}
      data-testid="story-line">
      <svg width={size.w} height={size.h} style={{ display: 'block' }}>
        <g transform={`translate(${-ox},${-oy})`}>
          {laid.gaps.filter((g) => visible(g.x, g.x)).map((g) => (
            <g key={`gap${g.x}`} className="sl-gap">
              <line x1={g.x} y1={0} x2={g.x} y2={Math.max(laid.height, size.h + oy)} />
              <text x={g.x} y={Math.max(14, oy + 14)} textAnchor="middle">{`${Math.round(g.years).toLocaleString('en')} quiet years`}</text>
            </g>
          ))}
          {laid.grounds.filter((g) => visible(g.x0, g.x1)).map((g) => {
            const t = text.get(g.id)!, sel = chosen.has(g.id);
            return (
              <g key={`g${g.id}${g.y0}`} opacity={dim(g.id)} data-testid={`sl-ground-${world.get('event', g.id)?.name}`}>
                <rect className={`sl-ground ${sel ? 'sel' : ''}`} x={g.x0} y={g.y0} width={g.x1 - g.x0} height={g.y1 - g.y0} rx={14} />
                <text className="sl-twisty" x={g.x0 + 10} y={g.y0 + 17} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); toggleFold(g.id); }}><title>Fold to one stop</title>▾</text>
                <text className={`sl-title ${sel ? 'sel' : ''}`} x={g.x0 + 26} y={g.y0 + 17} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => pick(e, g.id)} onDoubleClick={(e) => { e.stopPropagation(); toggleFold(g.id); }} onContextMenu={(e) => menu(e, g.id)}>
                  {t.name}<tspan className="sl-date" dx={10}>{t.date}</tspan>
                </text>
              </g>
            );
          })}
          {laid.paths.map((p, i) => <path key={i} className={p.strand ? 'sl-path strand' : 'sl-path'} d={p.d} stroke={info.get(p.line)?.color ?? '#6b9bd1'} />)}
          {laid.lines.map((l) => (info.get(l.id)?.name ? <text key={`n${l.id}`} className="sl-line-name" x={Math.max(l.x0 - 8, ox + 122)} y={l.y + 4} textAnchor="end" fill={info.get(l.id)!.color}>{info.get(l.id)!.name}</text> : null))}
          {laid.bridges.filter((b) => visible(b.x, b.x)).map((b) => <rect key={`b${b.id}`} className="sl-bridge" x={b.x - 9} y={b.y0 - 9} width={18} height={b.y1 - b.y0 + 18} rx={9} />)}
          {laid.stops.filter((st) => visible(st.x0 - 150, st.x1 + 150)).map((st) => {
            const t = text.get(st.id)!, { sel, colour, inactive } = stopLook(st);
            const common = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onClick: (e: React.MouseEvent) => pick(e, st.id), onContextMenu: (e: React.MouseEvent) => menu(e, st.id), onDoubleClick: (e: React.MouseEvent) => { e.stopPropagation(); if (st.within) toggleFold(st.id); } };
            const name = world.get('event', st.id)?.name;
            if (st.within) {
              return (
                <g key={`s${st.id}${st.line}`} className="sl-stop" opacity={dim(st.id) * (inactive ? 0.45 : 1)} {...common} data-testid={`sl-stop-${name}`}>
                  <rect className="sl-pill" x={st.x0} y={st.y - SL.pill / 2} width={st.x1 - st.x0} height={SL.pill} rx={SL.pill / 2} stroke={colour} />
                  <text className="sl-twisty" x={st.x0 + 10} y={st.y + 4.5} onClick={(e) => { e.stopPropagation(); toggleFold(st.id); }}><title>Open it on the line</title>▸</text>
                  <text className={`sl-name ${sel ? 'sel' : ''}`} x={st.x0 + 24} y={st.y + 4.5}>{t.name}</text>
                  <text className="sl-date" x={(st.x0 + st.x1) / 2} y={st.y + SL.pill / 2 + 15} textAnchor="middle">{`${t.date} · ${st.within} ${st.within === 1 ? 'event' : 'events'}`}</text>
                </g>
              );
            }
            const ty = st.y + st.side * (SL.stem + st.level * SL.label);
            return (
              <g key={`s${st.id}${st.line}`} className="sl-stop" opacity={dim(st.id) * (inactive ? 0.45 : 1)} {...common} data-testid={`sl-stop-${name}`}>
                {named.get(st.id) === st.y && <line className="sl-stem" x1={st.labelX} y1={st.y} x2={st.labelX} y2={ty} />}
                {st.lasting ? <rect className="sl-bar" x={st.x0} y={st.y - 7} width={st.x1 - st.x0} height={14} rx={7} stroke={colour} /> : <circle className="sl-dot" cx={st.x0} cy={st.y} r={6.5} stroke={colour} />}
                {named.get(st.id) === st.y && <>
                  <text className={`sl-name ${sel ? 'sel' : ''}`} x={st.labelX} y={st.side < 0 ? ty - 17 : ty + 14} textAnchor="middle">{t.name}</text>
                  <text className="sl-date" x={st.labelX} y={st.side < 0 ? ty - 4 : ty + 27} textAnchor="middle">{t.date}</text>
                </>}
              </g>
            );
          })}
          <line className="sl-playhead" x1={px} y1={oy} x2={px} y2={oy + size.h} />
          <path className="sl-playhead-top" d={`M${px - 6},${oy} L${px + 6},${oy} L${px},${oy + 8} Z`} />
        </g>
        {box && <rect className="sl-box" x={Math.min(box.x0, box.x1)} y={Math.min(box.y0, box.y1)} width={Math.abs(box.x1 - box.x0)} height={Math.abs(box.y1 - box.y0)} />}
      </svg>
      {!laid.stops.length && !laid.grounds.length && <div className="sl-empty">No events yet. Double-click to make the first.</div>}
    </div>
  );
}
