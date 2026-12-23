// The strip at the foot of a timeline (D376, D685): every change of the timeline viewed as a tick at its date, those of its
// events and those made without one, and where other timelines split off. A border shift's steps stand for their change.
import { compare, toApproxYear, type Instant } from '../../core-time/index.ts';
import { branchLine, branchStart } from '../../temporal-engine/branches.ts';
import { baseEventOf, isBaseEvent, MAIN_BRANCH } from '../../world-model/schema.ts';
import { changesAt, changeShown, changeTime, describeEffect } from '../components/ChangePanel.tsx';
import { listedHere } from '../events-here.ts';
import { nameWidth } from '../label-width.ts';
import { store } from '../store.ts';
import { uiFont } from '../ui-font.ts';

export interface Change { id: string; y: number; /** Of no event. */ loose: boolean }
export interface Split { y: number; name: string; colour: string }

/** Every change that has a date, in order of time. */
export function changesNow(): Change[] {
  const w = store.world!, bases = new Set([MAIN_BRANCH, ...branchLine(w, store.branch)].map(baseEventOf)), seen = new Set<string>(), all: Change[] = [];
  for (const f0 of w.rows('effect')) {
    const f = changeShown(w, f0), loose = isBaseEvent(f.event_id);
    if (seen.has(f.id)) continue;
    seen.add(f.id);
    if (loose) { if (!bases.has(f.event_id)) continue; } else { const e = w.get('event', f.event_id); if (!e || !listedHere(e)) continue; }
    const t = changeTime(w, f);
    if (t) all.push({ id: f.id, y: toApproxYear(t), loose });
  }
  return all.sort((a, b) => a.y - b.y);
}
/** Where the timeline viewed split off, and those it comes from (D150). */
export const splitsNow = (): Split[] => { const w = store.world!; return branchLine(w, store.branch).flatMap((id) => { const b = w.get('branch', id); return b ? [{ y: toApproxYear(branchStart(b)), name: b.name, colour: b.color ?? '#9fd3ff' }] : []; }); };

/** What a change is, shortly (D376): its event's name (or "Without an event"), then what it does. */
export function changeSays(id: string): string {
  const w = store.world!, row = w.get('effect', id);
  if (!row) return '';
  const ev = w.get('event', row.event_id), owner = !ev ? 'Without an event' : isBaseEvent(row.event_id) ? (row.at_day === null ? 'The starting map' : 'Without an event') : ev.name;
  let what = '';
  try { what = describeEffect(store, row); } catch { what = row.kind; }
  // (A shape: the name of what takes it, without its event's name again.)
  if (row.kind === 'shape') {
    const i = (() => { try { return JSON.parse(row.intent) as { feature?: string; off?: boolean }; } catch { return {}; } })(), ft = i.feature ? w.get('feature', i.feature) : undefined;
    if (ft) { const stem = owner.replace(/ \(.*\)$/, ''); what = `${ft.name.startsWith(`${stem}: `) ? ft.name.slice(stem.length + 2) : ft.name}${i.off ? ' ends' : ''}`; }
  }
  // (D524, timeline-107) Places not as coordinates ("is at 45.44°N, 12.32°E": "moves").
  what = what.replace(/ is at -?[\d.]+°[NS],? -?[\d.]+°[EW]$/, ' moves').replace(/ at -?[\d.]+°[NS],? -?[\d.]+°[EW]/, '');
  const says = owner === 'Without an event' ? what || row.kind : `${owner} · ${what || row.kind}`;
  return says.length > 70 ? `${says.slice(0, 68)}…` : says;
}

/** (Pixels.) Its height folded to a line, and open: its ticks, and under them the names of where timelines split off. */
export const STRIP = { shut: 24, ticks: 44, names: 18 } as const;

export function paintChanges(ctx: CanvasRenderingContext2D, v: { w: number; h: number; start: number; end: number; open: boolean; names: boolean; list: readonly Change[]; chosen: ReadonlySet<string>; splits: readonly Split[] }): void {
  const { w, h, start, end, open } = v, k = w / (end - start), x = (y: number) => (y - start) * k, foot = open ? (v.names ? h - STRIP.names : h) : h;
  ctx.fillStyle = '#252525'; ctx.fillRect(0, 0, w, h);
  let last = -9;
  for (const c of v.list) {
    const cx = x(c.y);
    if (cx < -2 || cx > w + 2) continue;
    // (Many at one place: one tick.)
    const at = Math.round(cx);
    if (at === last && !v.chosen.size) continue;
    last = at;
    ctx.fillStyle = open ? (c.loose ? '#c7a0e8' : '#8fb8de') : '#c9a653'; ctx.globalAlpha = open ? 0.75 : 0.8;
    ctx.fillRect(at, open ? 5 : 7, 1.5, (open ? foot - 9 : h - 14));
  }
  ctx.globalAlpha = 1;
  if (v.chosen.size) for (const c of v.list) if (v.chosen.has(c.id)) { const cx = x(c.y); if (cx > -3 && cx < w + 3) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(cx) - 1, open ? 3 : 4, 3, (open ? foot - 5 : h - 8)); } }
  ctx.font = uiFont(); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  for (const s of v.splits) {
    const sx = Math.round(x(s.y));
    if (sx < -300 || sx > w + 2) continue;
    const says = `⑂ ${s.name}`, wide = nameWidth(says), y = open && v.names ? h - STRIP.names / 2 : h / 2;
    ctx.save(); ctx.strokeStyle = s.colour; ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(sx + 0.5, 0); ctx.lineTo(sx + 0.5, h); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#252525'; ctx.fillRect(sx + 2, y - 8, wide + 6, 16);
    ctx.fillStyle = s.colour; ctx.fillText(says, sx + 5, y + 0.5);
  }
}

/** The change nearest a year, no further than `reach` years; pressed again there, the next one at that date. */
export function changeNear(list: readonly Change[], y: number, reach: number, now: string | null): Change | null {
  let best: Change | null = null;
  for (const c of list) if (Math.abs(c.y - y) <= reach && (!best || Math.abs(c.y - y) < Math.abs(best.y - y))) best = c;
  if (!best) return null;
  const same = list.filter((c) => c.y === best!.y), i = same.findIndex((c) => c.id === now);
  return i >= 0 ? same[(i + 1) % same.length] : best;
}
/** How many changes there are at the date of one. */
export const changesWith = (list: readonly Change[], c: Change): number => list.reduce((n, q) => n + (q.y === c.y ? 1 : 0), 0);

/** A change chosen, the date at it (`add`: with those chosen, or taken out of them). */
export function chooseChange(id: string, add = false): void {
  if (add) { store.pick('change', id, { ctrlKey: true }, []); return; }
  const f = store.world!.get('effect', id), t = f ? changeTime(store.world!, f) : null;
  store.set({ selection: { kind: 'change', id }, multi: null });
  if (t) store.setTime(t);
}
/** The date of a change near a place, and one of its changes chosen: those of the event chosen first (D210). */
export function goToChange(c: Change): void {
  const w = store.world!, f = w.get('effect', c.id), t: Instant | null = f ? changeTime(w, f) : null, sel = store.selection;
  if (!t) return;
  const prefer = sel?.kind === 'event' ? sel.id : sel?.kind === 'change' ? w.get('effect', sel.id)?.event_id ?? null : null, here = changesAt(w, t, prefer);
  if (compare(store.time, t) !== 0) store.setTime(t);
  if (here.length) store.set({ selection: { kind: 'change', id: here[0].id }, multi: null });
}
