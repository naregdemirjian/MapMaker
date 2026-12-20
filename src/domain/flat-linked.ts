// (D640, the flat maps' later step 5) The round trip's rules, apart from the screen so that they can be tested: how a
// linked file stands (as Map Maker wrote it, saved in another program since, gone), a map's signature (to know when a
// file kept in sync must be sent again), and what of a file brought back before is left out the next time (shapes
// already brought), or put in place of what it made (a picture layer painted further).
import type { World } from '../world-model/world.ts';
import type { Brought, BroughtShape, Placement } from './flat-bring.ts';

export interface LinkStat { mtimeMs: number; size: number }
export const sameStat = (a: LinkStat | null | undefined, b: LinkStat | null | undefined): boolean => !!a && !!b && a.mtimeMs === b.mtimeMs && a.size === b.size;

/** How a linked file stands: as Map Maker last wrote it, saved since in another program, or no longer there. */
export type LinkState = 'ours' | 'saved' | 'gone';
export function linkState(l: { wrote: LinkStat | null; now: LinkStat | null }): LinkState {
  if (!l.now) return 'gone';
  return sameStat(l.now, l.wrote) ? 'ours' : 'saved';
}
/** Changed on the disk since the page last noticed it (and not by Map Maker's own writing). */
export const isFresh = (l: { seen: LinkStat | null; now: LinkStat | null }): boolean => !!l.now && !sameStat(l.now, l.seen);

/** FNV-1a, 32 bits, as eight hex digits: of a text or of bytes. */
export function fnv(x: string | Uint8Array | Uint8ClampedArray, h = 0x811c9dc5): string {
  if (typeof x === 'string') for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  else for (let i = 0; i < x.length; i++) { h ^= x[i]; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * A flat map's signature: it changes with anything that changes what is sent (the map's settings, its things kept
 * singly or by the square kilometre, its ground, the kinds) and with nothing else (another map, the view, the date).
 */
export function mapSig(world: World, spaceId: string): string {
  const sp = world.get('map_space', spaceId);
  if (!sp) return '';
  const parts: string[] = [JSON.stringify(sp)];
  const of = <T extends { id: string; space_id: string }>(rows: readonly T[]) => rows.filter((r) => r.space_id === spaceId).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map((r) => JSON.stringify(r));
  parts.push(...of(world.rows('flat_thing')), ...of(world.rows('flat_tile') as unknown as Array<{ id: string; space_id: string }>), ...of(world.rows('flat_chunk')));
  parts.push(...world.rows('flat_kind').map((r) => JSON.stringify(r)));
  // (Two hashes of different seeds: one 32-bit hash alone would now and then call two maps the same.)
  const all = parts.join('\n');
  return fnv(all) + fnv(all, 0x01000193);
}

/** A shape's signature (its kind, name and points to the centimetre; a picture's pixels and box). */
export function shapeSig(s: BroughtShape): string {
  const pts = s.pts.map((v) => Math.round(v * 100)).join(',');
  if (s.type === 'picture' && s.pic) return fnv(s.pic.data ?? s.pic.href ?? '', Number.parseInt(fnv(`${pts}|${s.pic.w}|${s.pic.h}`), 16));
  return fnv(`${s.type}|${s.name ?? ''}|${pts}`);
}

export interface Brought0 { shapes: string[]; pics: Record<string, { hash: string; thing?: string }> }
/** A picture layer of a file brought back before, painted further since: the picture it made is changed to show it. */
export interface Repaint { layer: string; thing: string; shape: BroughtShape; hash: string }

/**
 * A file linked and brought back before, read again: what is left of it to offer (shapes not brought before), and
 * the picture layers that made a picture still on the map and are painted otherwise now (`repaint`).
 */
export function sinceBrought(b: Brought, before: Brought0 | undefined, onMap: (thing: string) => boolean): { b: Brought; repaint: Repaint[]; left: number } {
  if (!before) return { b, repaint: [], left: 0 };
  const had = new Set(before.shapes);
  const repaint: Repaint[] = [];
  let left = 0;
  const layers = b.layers.map((l) => {
    const shapes = l.shapes.filter((s) => {
      const sig = shapeSig(s);
      if (had.has(sig)) { left++; return false; }
      const pic = s.type === 'picture' && l.shapes.length === 1 ? before.pics[l.name] : undefined;
      if (pic?.thing && onMap(pic.thing)) { repaint.push({ layer: l.name, thing: pic.thing, shape: s, hash: sig }); return false; }
      return true;
    });
    return { ...l, shapes };
  }).filter((l) => l.shapes.length);
  const notes = left ? [...b.notes, `${left} shape${left === 1 ? '' : 's'} brought in before left out`] : b.notes;
  return { b: { ...b, layers, notes }, repaint, left };
}

/** Where a picture layer painted further now lies, and its size, on the map (as Bring in places a picture). */
export function repaintPlace(s: BroughtShape, p: Placement): { geom: [number, number]; w: number; h: number } {
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return { geom: [r2(p.ox + p.k * s.pts[0]), r2(p.oy + p.k * s.pts[1])], w: r2((s.pic?.w ?? 0) * p.k), h: r2((s.pic?.h ?? 0) * p.k) };
}

/** What a sent file is named in its link: the files of a sending named after the map now, named as the link's were. */
export function renameSent<T extends { name: string }>(files: T[], nowStem: string, linkStem: string): T[] {
  if (nowStem === linkStem) return files;
  return files.map((f) => (f.name.startsWith(`${nowStem}.`) ? { ...f, name: `${linkStem}${f.name.slice(nowStem.length)}` } : f));
}

/** The file of a sending that is watched when it is kept linked: the one a person opens, or the where-file. */
export function mainFile(to: string, stem: string): string {
  return to === 'photoshop' ? `${stem}.psd` : to === 'drawing' ? `${stem}.svg` : to === 'web' ? `${stem}.html` : to === 'game' ? `${stem}.tmx` : `${stem}.where.json`;
}

/** A picture's height when its file is edited to other proportions: its width kept. */
export function heightFor(w: number, h: number, pw: number, ph: number): number {
  if (!(pw > 0 && ph > 0)) return h;
  const nh = Math.round(((w * ph) / pw) * 100) / 100;
  return Math.abs(nh - h) <= Math.max(0.01, h * 0.002) ? h : nh;
}
