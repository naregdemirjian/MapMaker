// What a change on the Looks page goes to, marked on the map (D7010), where that is more than one thing: all that are
// chosen, all in a group that is open, all that wear a look whose page is open; as a chosen thing is marked everywhere.
// Only while they are being chosen: with the pointer in the Looks panel, and from the first change of their looks on,
// the map is seen as it is, until others are chosen.
import { store, type AppStore } from './store.ts';
import type { World } from '../world-model/world.ts';
import { heldWithin } from '../domain/groups.ts';
import { lookNamed } from '../domain/looks-store.ts';
import { chosenThings } from './choose-things.ts';
import { lookInHand, lookOpen, wearerIds } from './look-hand.ts';
import { lonLatToScreen, type View } from '../render-engine/camera.ts';
import { strikeOf } from '../domain/strike-look-commands.ts';
import { setMark } from './disaster-looks-ui.ts';
import { compare } from '../core-time/index.ts';

/** `on`: whether they are marked now. */
export interface Marks { ids: ReadonlySet<string>; strikes: string[]; on: boolean }
interface Meant { of: string; tables: string; /** Told from others by this. */ key: string; ids: Set<string>; strikes: string[]; /** Their looks, to see a change of them. */ looks: string }
let meant: Meant | null = null, first: { key: string; looks: string } | null = null;

const looksIn = (w: World, ids: Iterable<string>): string => { const out: string[] = []; for (const id of ids) { const e = w.get('entity', id); out.push(e ? `${e.color}${e.style}` : w.get('feature', id)?.style ?? ''); } return out.join('|'); };

/** The things meant (null: one alone, or none). */
export function chosenMarks(s: AppStore = store): Marks | null {
  const w = s.world, l = w && lookOpen(s), g = w && s.pageNow() === 'looks' && s.selection?.kind === 'group' ? w.get('entity_group', s.selection.id) : undefined;
  const many = w && !l && !g && s.pageNow() === 'looks' ? chosenThings(s).map((t) => t.id) : [], of = l ? `look:${l.id}` : g ? `group:${g.id}` : many.length > 1 ? many.join() : '';
  if (!w || !of) { meant = first = null; return null; }
  const tables = `${w.serial}|${['entity', 'feature', 'entity_group', 'meta'].map((t) => w.tableRevision(t as 'entity')).join('|')}`;
  if (meant?.of !== of || meant.tables !== tables) {
    const h = g ? heldWithin(w, g.id) : null, ids = l ? wearerIds(w, l.id) : new Set(h ? [...h.entities, ...h.features] : many), strikes = h?.strikes ?? [];
    meant = { of, tables, key: `${l ? l.id : g ? g.id : ''}:${[...ids, ...strikes].sort().join()}`, ids, strikes, looks: l ? JSON.stringify(lookNamed(w, l.id)?.value) : `${g ? `${g.color}${g.style}` : ''}|${looksIn(w, ids)}` };
  }
  if (first?.key !== meant.key) first = { key: meant.key, looks: meant.looks };
  return { ids: meant.ids, strikes: meant.strikes, on: !s.stageAlone && !s.fxPreview && s.marksOff !== meant.key && first.looks === meant.looks && !lookInHand(s) };
}
/** A ring round each of the strikes meant that has fallen on the map viewed. */
export function markStrikesMeant(ctx: CanvasRenderingContext2D, view: View, ids: string[]): void {
  const s = store, to = (lon: number, lat: number) => lonLatToScreen(view, lon, lat) as [number, number] | null;
  for (const id of ids) {
    const th = strikeOf(s.world!, id);
    if (!th?.t || th.spaceId !== s.spaceId || compare(th.t, s.time) > 0) continue;
    if (th.set) { setMark(ctx, th, s.time, to, view.width, view.height); continue; }
    const q = to(th.at[0], th.at[1]);
    if (q) { ctx.save(); for (const [color, width] of [['rgba(0, 0, 0, 0.6)', 4], ['#ffd166', 2]] as const) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(q[0], q[1], 13, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); }
  }
}
/** The pointer in the Looks panel (or a press there, others having been chosen since): the marks away; out of it: back. */
export function marksAway(away: boolean): void {
  const key = away && chosenMarks() ? meant!.key : null;
  if (store.marksOff !== key) store.set({ marksOff: key });
}
