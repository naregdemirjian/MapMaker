// Years spread between outlines (D423): the user draws where the town's edge lay at dates of their own (1700,
// 1800, 1900); everything inside gets the year it was built from them. Inside the earliest outline that holds a
// place, it is built between the date before and that outline's date, by how far it lies from the one edge towards
// the other; inside the very first, by that outline's date. One outline alone is "a number": everything inside it
// gets that year. Nothing is made or moved; a year typed by hand, or given by working in a year, is kept if asked.
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { thingsIn, type Thing } from './flat.ts';
import { pointInRing } from './flat-things.ts';
import { changePacked, isPackedId } from './flat-chunks.ts';

export interface YearOutline { year: number; ring: number[] }
/** Which things get years, and whether years already there by hand stay. */
export interface SpreadAsk { buildings: boolean; lines: boolean; areas: boolean; keepHand: boolean }
export const SPREAD_ASK: SpreadAsk = { buildings: true, lines: true, areas: true, keepHand: true };
/** More things than this inside the outlines are not given years in one go. */
export const SPREAD_MOST = 600_000;

function edgeDist(g: number[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) {
    const ax = g[j], ay = g[j + 1], dx = g[i] - ax, dy = g[i + 1] - ay, l2 = dx * dx + dy * dy;
    const u = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    const d = Math.hypot(x - ax - u * dx, y - ay - u * dy);
    if (d < best) best = d;
  }
  return best;
}

interface Ready { year: number; ring: number[]; box: [number, number, number, number] }
function ready(outlines: readonly YearOutline[]): Ready[] {
  return outlines.filter((o) => o.ring.length >= 6 && Number.isFinite(o.year)).map((o) => {
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < o.ring.length; i += 2) { box[0] = Math.min(box[0], o.ring[i]); box[1] = Math.min(box[1], o.ring[i + 1]); box[2] = Math.max(box[2], o.ring[i]); box[3] = Math.max(box[3], o.ring[i + 1]); }
    return { year: Math.round(o.year), ring: o.ring, box };
  }).sort((a, b) => a.year - b.year);
}
function yearOf(rs: Ready[], x: number, y: number): number | null {
  // (The earliest date whose outline holds the place; `rs` is sorted by year.)
  let b: number | null = null, far = 0;
  for (const r of rs) {
    if (b !== null && r.year > b) break;
    if (x >= r.box[0] && x <= r.box[2] && y >= r.box[1] && y <= r.box[3] && pointInRing(r.ring, x, y)) { b = r.year; far = Math.max(far, edgeDist(r.ring, x, y)); }
  }
  if (b === null) return null;
  // (The date before, and how far its nearest edge lies: no outline of an earlier date holds the place.)
  let a: number | null = null, d = Infinity;
  for (const r of rs) { if (r.year >= b) break; a = r.year; d = Math.min(d, edgeDist(r.ring, x, y)); }
  if (a === null) return b;
  const u = d + far > 0 ? d / (d + far) : 1;
  return Math.max(a + 1, Math.min(b, Math.round(a + u * (b - a))));
}
/** The year a place was built by the outlines: null outside them all. */
export function yearAt(outlines: readonly YearOutline[], x: number, y: number): number | null { return yearOf(ready(outlines), x, y); }

export interface SpreadMade {
  /** Things of the kinds asked that lie inside the outlines. */
  inside: number;
  /** Of them: with a year by hand, kept; locked. */
  kept: number; locked: number;
  /** Those that get a year (those that have it already are not listed). */
  gives: Array<{ t: Thing; year: number }>;
  /** The earliest and latest year among those given. */
  from: number; to: number;
  /** How many of them stand by each outline's date. */
  by: Array<{ year: number; n: number }>;
}

/** What the outlines would give the things of a map: nothing is changed. */
export function spreadOf(world: World, spaceId: string, outlines: readonly YearOutline[], ask: SpreadAsk = SPREAD_ASK): SpreadMade {
  const rs = ready(outlines);
  const made: SpreadMade = { inside: 0, kept: 0, locked: 0, gives: [], from: Infinity, to: -Infinity, by: [] };
  if (!rs.length) return made;
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of rs) { box[0] = Math.min(box[0], r.box[0]); box[1] = Math.min(box[1], r.box[1]); box[2] = Math.max(box[2], r.box[2]); box[3] = Math.max(box[3], r.box[3]); }
  const years: number[] = [];
  for (const t of thingsIn(world, spaceId, box)) {
    const g = t.geom;
    let year: number | null = null;
    if (t.kind === 'building' && ask.buildings && g.length >= 6) {
      let x = 0, y = 0;
      for (let i = 0; i < g.length; i += 2) { x += g[i]; y += g[i + 1]; }
      year = yearOf(rs, x / (g.length / 2), y / (g.length / 2));
    } else if (t.kind === 'road' && ask.lines && g.length >= 4) {
      // (A line is one thing: it is there from the date its first part is; the parts outside the outlines say nothing.)
      for (let i = 0; i < g.length; i += 2) {
        const a = yearOf(rs, g[i], g[i + 1]);
        if (a !== null && (year === null || a < year)) year = a;
        if (i + 3 < g.length) { const m = yearOf(rs, (g[i] + g[i + 2]) / 2, (g[i + 1] + g[i + 3]) / 2); if (m !== null && (year === null || m < year)) year = m; }
      }
    } else if (t.kind === 'area' && ask.areas && g.length >= 6) {
      // (An area wholly inside is there from the date its last corner is; one that reaches outside is left alone.)
      for (let i = 0; i < g.length; i += 2) {
        const a = yearOf(rs, g[i], g[i + 1]);
        if (a === null) { year = null; break; }
        if (year === null || a > year) year = a;
      }
    }
    if (year === null) continue;
    if (++made.inside > SPREAD_MOST) throw new Error(`More than ${SPREAD_MOST.toLocaleString('en')} things lie inside the outlines: draw them round a part of the city at a time.`);
    const has = typeof t.props.built === 'number' ? t.props.built : null;
    let stays = false;
    if (t.props.locked === true) { made.locked++; stays = true; }
    else if (ask.keepHand && has !== null && t.props.spr !== 1) { made.kept++; stays = true; }
    else if (typeof t.props.gone === 'number' && t.props.gone <= year) { made.kept++; stays = true; }
    if (stays) { if (has !== null) years.push(has); continue; }
    years.push(year);
    if (has !== year || t.props.spr !== 1) made.gives.push({ t, year });
  }
  for (const g of made.gives) { if (g.year < made.from) made.from = g.year; if (g.year > made.to) made.to = g.year; }
  const dates = [...new Set(rs.map((r) => r.year))];
  made.by = dates.map((year) => ({ year, n: years.reduce((n, y) => n + (y <= year ? 1 : 0), 0) }));
  return made;
}

/** The years put on the map's things, in one step. */
export function spreadOnMap(world: World, made: SpreadMade, label?: string): CommandResult<number> {
  const n = made.gives.length;
  if (!n) throw new Error('Nothing inside the outlines would change.');
  const span = made.from === made.to ? `${made.from}` : `${made.from} to ${made.to}`;
  return run(world, label ?? `Years: ${n.toLocaleString('en')} thing${n === 1 ? '' : 's'} given a year (${span})`, (tx) => {
    const packed = new Map<string, Partial<Pick<Thing, 'props'>>>();
    for (const { t, year } of made.gives) {
      const props = { ...t.props, built: year, spr: 1 };
      if (isPackedId(t.id)) packed.set(t.id, { props });
      else { const row = tx.world.get('flat_thing', t.id); if (row) tx.update('flat_thing', { ...row, props: JSON.stringify(props) }); }
    }
    if (packed.size) changePacked(tx, packed);
    return n;
  });
}
