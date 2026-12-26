// Look 6 of the galaxies in the app (D3030): a finished galaxy taken apart for this computer's store (galaxy6-shelf.ts), a
// few rows of a picture at a time, and laid on the card again as it was, to the last bit: what the card holds are halves
// (numbers of 16 bits), and they lie there as they are.
import type { Card6, MakeJob, Pic } from './galaxy6-card.ts';
import { listPics } from './galaxy6-make.ts';
import { type Made6, Staged6 } from './galaxy6-making.ts';
import type { Wide6 } from './galaxy6-near.ts';
import { type Cells, type Entry6, type LaidPic, MADE, partsOf, type Shelf6 } from './galaxy6-shelf.ts';
import type { Meter6 } from './galaxy6-view-eye.ts';
import { askFetch, askLay, type Kept6 } from './galaxy6-view-work.ts';

/** All a finished galaxy is: what the making gave (its clusters' pictures are made of its births again), its foundation, the pieces of whole views, and how bright it was found from every height. */
export interface Whole6 { made: Omit<Made6, 'list'>; ground: Kept6; wide: Wide6 | null; meter: Meter6 }

const PIC = '#pic', LIST = '#list';
/** A thing taken apart: its plain numbers, with a number in the place of each picture and each long list; those go to `pics` and `lists`, each once. */
export function takenApart(v: unknown, pics: Pic[], lists: Cells[]): unknown {
  const at = <T>(l: T[], x: T): number => { const i = l.indexOf(x); return i < 0 ? l.push(x) - 1 : i; };
  if (!v || typeof v !== 'object') return v;
  if (ArrayBuffer.isView(v)) return { [LIST]: at(lists, v as Cells) };
  if ('tex' in v) return { [PIC]: at(pics, v as Pic) };
  if (Array.isArray(v)) return v.map((x) => takenApart(x, pics, lists));
  return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, takenApart(x, pics, lists)]));
}
/** The same thing together again. */
export function together(v: unknown, pics: readonly Pic[], lists: readonly Cells[]): unknown {
  if (!v || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map((x) => together(x, pics, lists));
  const o = v as Record<string, unknown>; if (PIC in o) return pics[o[PIC] as number]; if (LIST in o) return lists[o[LIST] as number];
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, together(x, pics, lists)]));
}

/** Cells to a part of a picture (4 MB at the most): laying one takes the page a few ms. How much of a galaxy a worker is asked for at once (bytes), and how many such lots are on their way or wait to be laid. */
const PART = 2 ** 19, LOT = 12e6, LOTS = 5;
/** The parts a picture lies there in: of which layer, from which row on, how many rows. */
export const stripsOf = (p: Pick<LaidPic, 'h' | 'deep' | 'rows'>): Array<{ layer: number; from: number; rows: number }> =>
  Array.from({ length: Math.max(p.deep, 1) }, (_, layer) => Array.from({ length: Math.ceil(p.h / p.rows) }, (_, i) => ({ layer, from: i * p.rows, rows: Math.min(p.rows, p.h - i * p.rows) }))).flat();
const listName = (i: number): string => `l${i}`, partName = (i: number, s: { layer: number; from: number }): string => `p${i}.${s.layer}.${s.from}`;

/** Whether this computer lends the browser room for so much more (bytes), and some to spare. */
async function roomFor(bytes: number): Promise<boolean> {
  try { const { quota = Infinity, usage = 0 } = await navigator.storage.estimate(); return usage + 2 * bytes < quota; } catch { return true; }
}

/**
 * Lays a finished galaxy away. `turn`: waits until the card and the page have time for the next part (false: the galaxy is
 * gone, or another by now); `after`: what is to be put back in order after the card was used. Whether it is kept now.
 */
export async function layAway(card: Card6, shelf: Shelf6, name: string, what: Whole6, turn: () => Promise<boolean>, after: () => void): Promise<boolean> {
  const pics: Pic[] = [], lists: Cells[] = [], { list: _, ...made } = what.made as Made6, how = takenApart({ ...what, made }, pics, lists), at = partsOf(name);
  const laid = pics.map((p): LaidPic => ({ w: p.w, h: p.h, deep: p.deep, apart: !!p.apart, format: p.format, smooth: p.smooth, few: card.few(p), rows: Math.max(Math.floor(PART / p.w), 1) }));
  // (every picture of a finished galaxy is one of halves)
  if (laid.some((p) => !p.few) || !(await roomFor(lists.reduce((a, l) => a + l.byteLength, 0) + pics.reduce((a, p) => a + p.bytes, 0)))) return false;
  let bytes = 0, bad: unknown = null; const flying = new Set<Promise<void>>(), gone = new Error('It is another by now');
  const lay = async (part: string, cells: Cells, few = 0): Promise<void> => {
    const one: Promise<void> = askLay({ name: at + part, cells, few }).then((n) => { bytes += n; }, (e: unknown) => { bad ??= e ?? gone; }).finally(() => flying.delete(one)); flying.add(one);
    while (flying.size > 2 && !bad) await Promise.race(flying); if (bad) throw bad;
  };
  try {
    for (const [i, l] of lists.entries()) { if (!(await turn())) throw gone; await lay(listName(i), l); }
    for (const [i, p] of pics.entries()) for (const s of stripsOf(laid[i])) {
      if (!(await turn())) throw gone;
      let got: Float32Array | null = null; const [ask, take] = card.back(p, (a) => { got = a; }, s.from, s.rows, s.layer);
      ask.draw(0, 1); after(); while (!take.ready!()) if (!(await turn())) throw gone;
      take.draw(0, 1); after(); await lay(partName(i, s), got!, laid[i].few);
    }
    await Promise.all(flying); if (bad) throw bad;
    await shelf.note(name, { made: MADE, seen: Date.now(), bytes, how, pics: laid, lists: lists.length }); return true;
  } catch (e) {
    await Promise.allSettled(flying); await shelf.drop(name).catch(() => {}); if (e !== gone) console.warn('A finished galaxy is not kept on this computer:', e); return false;
  }
}

/** A galaxy that was kept, laid on the card again: in the place of its making. */
export class Shelved6 extends Staged6 {
  ground: Kept6 | null = null; wide: Wide6 | null = null; meter: Meter6 | null = null;
  /** It is not whole, or not to be had: the galaxy is to be made. */
  lost = false;
  constructor(card: Card6, shelf: Shelf6, name: string, e: Entry6) {
    super(card);
    const lists: Cells[] = [], pics: Pic[] = [], at = partsOf(name), here = new Map<string, Cells>();
    const parts: Array<{ part: string; bytes: number; lay: (c: Cells) => void }> = [
      ...Array.from({ length: e.lists }, (_, i) => ({ part: listName(i), bytes: 4e6, lay: (c: Cells) => { lists[i] = c; } })),
      ...e.pics.flatMap((p, i) => stripsOf(p).map((s) => ({ part: partName(i, s), bytes: 2 * p.w * s.rows * p.few, lay: (c: Cells) => {
        if (!(c instanceof Uint16Array) || c.length !== p.w * s.rows * p.few) throw new Error('A part of another size');
        pics[i] ??= this.keep(card.pic(p.w, p.h, p.format, p.smooth, null, p.deep, p.apart)); card.rows(pics[i], c, s.from, s.layer);
      } }))),
    ];
    const lots: string[][] = []; let much = LOT; for (const p of parts) { if (much >= LOT) { lots.push([]); much = 0; } lots[lots.length - 1].push(p.part); much += p.bytes; }
    const ends = new Set(lots.map((l) => l[l.length - 1])), ask = (): void => {
      const names = lots.shift(); if (!names || this.lost) return;
      askFetch({ names: names.map((n) => at + n) }).then((v) => { names.forEach((n, i) => { const c = v[i]; if (c) here.set(n, c); else this.lost = true; }); }, () => { this.lost = true; });
    };
    for (let i = 0; i < LOTS; i++) ask();
    this.stages = [['kept', 1, () => [
      // (the page's own time, not the card's: some 2 ms for 4 MB)
      ...parts.map((p): MakeJob => ({ kind: 'births', units: p.bytes, step: p.bytes, weight: 0.006, ready: () => this.lost || here.has(p.part), draw: () => { const c = here.get(p.part); here.delete(p.part); if (this.lost || !c) return; if (ends.has(p.part)) ask(); try { p.lay(c); } catch (bad) { this.lost = true; console.warn('A galaxy kept on this computer is made anew:', bad); } } })),
      card.once(() => {
        if (this.lost) return; const w = together(e.how, pics, lists) as Whole6, l = listPics(card, w.made.births); this.keep(l.list); this.keep(l.keys);
        this.ground = w.ground; this.wide = w.wide; this.meter = w.meter; this.made = { ...w.made, list: l }; shelf.took(name);
      }),
    ]]];
  }
}
