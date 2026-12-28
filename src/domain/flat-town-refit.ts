// The blocks beside a change by hand fitted to it (D8046): where the user drew, moved or took away a street in a built
// city, or put a park, a square or a building of their own, only the blocks beside it are built again, by the way of
// their part: plots and houses, and side streets only where a block has become too large for its way.
//
// The streets are taken as they stand on the map, by whatever version of the builder they were laid; the net they make
// gives the blocks, and each one that touches a mark (`flat-town-hand.ts`) is given to the town builder alone, with the
// roll of the quarter it is in. So a block that did not change comes out as it stood, and nothing else is looked at.
import type { World } from '../world-model/world.ts';
import { addThings, flatOf, seaNow, thingsOf, type NewThing, type Thing } from './flat.ts';
import { run, type CommandResult } from './commands.ts';
import { changePacked, chunksIn, chunkThings, isPackedId } from './flat-chunks.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import { heightsOf } from './flat-ground.ts';
import { netOf } from './flat-net.ts';
import { paintOf } from './flat-paint.ts';
import { bboxOf, buildingClass, pointInRing, ringsOverlap, riverOutline, roadClass, smoothRoad } from './flat-things.ts';
import { BESIDE, buildTown, fromMark, lineDist, type TownAsk, type TownGround, type TownLine } from './flat-town.ts';
import { REST, ringsArea, ringsBox } from './flat-town-parts.ts';
import { clearOf, endOn, lineLen, Lines, runsOf } from './flat-town-lines.ts';
import { bornInTown, keepMarks, marksOf, middleOf, placesShut, type HandMark } from './flat-town-hand.ts';
import { changeTown, hashNumber, markOf, partedOf, townById, wishNow, wishOf, type Town, type TownWish } from './flat-town-plan.ts';
import { inQuarters, windowOf, type CityFrame } from './flat-town-city.ts';
import { keptDone, quartersFitted } from './flat-town-line.ts';
import { Ground, heldGround, isKept, keptMarks, mostly } from './flat-town-keep.ts';

type Box = [number, number, number, number];
/** Things so far from a mark are looked at first, m; twice and four times as far where a block reaches farther. */
const REACH = 400, CELL = 100;
/** A block so many times the size its way likes gets side streets. */
const TOO_LARGE = 2.6;

export interface Refit {
  /** The blocks built again; what of them goes; what comes. */
  blocks: number[][]; goes: Thing[]; things: NewThing[]; streets: number; buildings: number;
  /** Side streets that gave way to a new street beside them, or ended at a park, m. */
  cutM: number; ms: number;
}
/** A line that stands, as the net sees it. */
interface Stand { geom: number[]; cls: string; width: number; barrier: boolean; /** One of the city's main roads: fronts stand back from it a little more. */ main: boolean; join?: number; bay?: [number, number]; /** A side street of the city's own: it may give way. */ own: Thing | null; q: string }

const cellOf = (x: number, y: number) => (Math.floor(x / CELL) + 32768) * 65536 + (Math.floor(y / CELL) + 32768);
const hits = (a: readonly number[], b: readonly number[], pad = 0) => a[0] <= b[2] + pad && a[2] >= b[0] - pad && a[1] <= b[3] + pad && a[3] >= b[1] - pad;
/** Places along a line, so far apart at most: the place and the way the line runs. */
function walk(g: readonly number[], step: number, fn: (x: number, y: number, ux: number, uy: number) => void): void {
  for (let i = 0; i + 3 < g.length; i += 2) { const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], L = Math.hypot(dx, dy); if (L < 1e-6) continue; const n = Math.max(1, Math.ceil(L / step)); for (let k = i ? 1 : 0; k <= n; k++) fn(g[i] + (dx * k) / n, g[i + 1] + (dy * k) / n, dx / L, dy / L); }
}
const shutRing = (g: readonly number[]) => [...g, g[0], g[1]];
/** Boxes by the squares they touch, to find what lies at a place. */
class Boxes {
  private readonly cells = new Map<number, number[]>();
  add(i: number, b: readonly number[]): void { for (let x = Math.floor(b[0] / CELL); x <= Math.floor(b[2] / CELL); x++) for (let y = Math.floor(b[1] / CELL); y <= Math.floor(b[3] / CELL); y++) { const c = (x + 32768) * 65536 + (y + 32768), l = this.cells.get(c); if (l) l.push(i); else this.cells.set(c, [i]); } }
  at(x: number, y: number): readonly number[] { return this.cells.get(cellOf(x, y)) ?? []; }
  in(b: readonly number[]): Set<number> { const out = new Set<number>(); for (let x = Math.floor(b[0] / CELL); x <= Math.floor(b[2] / CELL); x++) for (let y = Math.floor(b[1] / CELL); y <= Math.floor(b[3] / CELL); y++) for (const i of this.cells.get((x + 32768) * 65536 + (y + 32768)) ?? []) out.add(i); return out; }
}

/** What fitting the blocks to some marks comes to. Nothing on the map is changed. */
export function refitOf(world: World, spaceId: string, t: Town, marks: readonly HandMark[], o: { ok?: (t: Thing) => boolean; /** Only which blocks. */ blocks?: boolean } = {}): Refit {
  const t0 = performance.now(), out: Refit = { blocks: [], goes: [], things: [], streets: 0, buildings: 0, cutM: 0, ms: 0 };
  if (!marks.length) return out;
  for (let far = REACH, round = 0; ; far *= 2, round++) if (fit(world, spaceId, t, marks, far, round === 2, out, o)) break;
  out.ms = performance.now() - t0;
  return out;
}
function fit(world: World, spaceId: string, t: Town, marks: readonly HandMark[], far: number, last: boolean, out: Refit, o: { ok?: (t: Thing) => boolean; blocks?: boolean }): boolean {
  const f = flatOf(world.get('map_space', spaceId))!, great = inQuarters(t), parted = partedOf(t), mine = `${t.id}.`;
  // (D8048) What is kept as it is is not fitted to anything.
  const kept = keptMarks(t), heldAt = kept && new Ground(heldGround(t, () => parted)), held = (x: number, y: number) => !!heldAt && heldAt.at(x, y);
  const free = (th: Thing) => typeof th.props.fill === 'string' && th.props.fill.startsWith(mine) && th.props.locked !== true && (o.ok?.(th) ?? true) && !(kept && (isKept(kept, th.props) || held(...middleOf(th.geom))));
  const lineMarks = marks.map((m) => (m.kind === 'line' || m.kind === 'gone' ? m.geom : shutRing(m.geom)));
  // The ground near the marks, and the squares it touches.
  const zone = new Set<number>(), rows = new Map<string, FlatChunkRow>(), n = Math.ceil(far / CELL);
  let seen: [number, number] | null = null;
  for (const g of lineMarks) walk(g, CELL, (x, y) => {
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) zone.add(cellOf(x + i * CELL, y + j * CELL));
    if (seen && Math.hypot(seen[0] - x, seen[1] - y) < far * 0.6) return;
    seen = [x, y];
    for (const r of chunksIn(world, spaceId, [x - 1.7 * far, y - 1.7 * far, x + 1.7 * far, y + 1.7 * far])) rows.set(r.id, r);
  });
  const inZone = (g: readonly number[]) => { let hit = zone.has(cellOf(g[0], g[1])); if (!hit) walk(g, CELL * 0.9, (x, y) => { hit ||= zone.has(cellOf(x, y)); }); return hit; };
  // What stands there.
  const lines: Stand[] = [], houses: Thing[] = [], solids: number[][] = [...t.clear], born: number[][] = [], lakes: Array<{ ring: number[]; box: Box }> = [], rivers: Array<{ ring: number[]; box: Box }> = [];
  const take = (th: Thing) => {
    if (th.kind === 'building') { if (th.geom.length < 6 || !zone.has(cellOf(th.geom[0], th.geom[1]))) return; if (free(th)) houses.push(th); else (bornInTown(th) ? born : solids).push(th.geom); return; }
    if (th.kind === 'area') { if (th.props.room === 1 && th.geom.length >= 6) solids.push(th.geom); return; }
    if (th.kind === 'lake') { if (th.geom.length >= 6) lakes.push({ ring: th.geom, box: bboxOf(th) as Box }); return; }
    if (th.kind === 'river') { if (th.geom.length >= 4) rivers.push({ ring: riverOutline(th), box: bboxOf(th) as Box }); return; }
    if (th.kind !== 'road' || th.geom.length < 4 || !inZone(th.geom)) return;
    const k = roadClass(th.props.cls), pk = typeof th.props.pk === 'string' ? th.props.pk : '', main = pk.startsWith('m:');
    if (k.id === 'hedge' || k.id === 'trees') return;
    lines.push({ geom: smoothRoad(th), cls: k.id, width: Number(th.props.width ?? k.width), barrier: k.style !== 'road' && k.style !== 'dash', main, ...(main ? fromMark(pk) : {}), own: !main && free(th) ? th : null, q: typeof th.props.q === 'string' ? th.props.q : pk.startsWith('s:') ? pk.split(':')[1] : '' });
  };
  for (const r of rows.values()) for (const th of chunkThings(r)) take(th);
  for (const th of thingsOf(world, spaceId)) take(th);
  // The city's own side streets give way: to a new street they run beside, to ground that is the user's.
  const fresh = marks.filter((m) => m.kind === 'line'), freshAt = new Lines(fresh), widest = fresh.reduce((w, m) => Math.max(w, m.half), 0), areas = marks.filter((m) => m.kind === 'area').map((m) => ({ g: m.geom, b: ringsBox([m.geom]) }));
  const inArea = (x: number, y: number) => areas.some((a) => x >= a.b[0] && x <= a.b[2] && y >= a.b[1] && y <= a.b[3] && pointInRing(a.g, x, y));
  const cutLines: Stand[] = [], goes: Thing[] = [], comes: NewThing[] = [];
  let cutM = 0;
  const pieces = new Map<Stand, number[][]>();
  for (const l of lines) {
    if (!l.own || l.barrier) continue;
    let runs: number[][] = [l.geom];
    if (fresh.length) runs = runs.flatMap((g) => clearOf(g, freshAt, (k) => fresh[k].half + (fresh[k].water ? 0 : l.width / 2 + BESIDE), widest + l.width / 2 + BESIDE, 12));
    if (areas.length && areas.some((a) => hits(a.b, ringsBox([l.geom])))) runs = runs.flatMap((g) => { const r = runsOf(g, 3, 0, inAreaSaid); return r.some((x) => x.said) ? r.filter((x) => !x.said && lineLen(x.geom) > 8).map((x) => x.geom) : [g]; });
    if (runs.length === 1 && runs[0] === l.geom) continue;
    pieces.set(l, runs); cutLines.push(l);
    cutM += lineLen(l.geom) - runs.reduce((s, g) => s + lineLen(g), 0);
  }
  function inAreaSaid(x: number, y: number): number { return inArea(x, y) ? 1 : 0; }
  let net: Stand[] = lines.filter((l) => !l.barrier && !pieces.has(l));
  if (pieces.size) {
    // (A street that ended on one that gave way is carried on to the new street; so is what is left of that one.)
    const wasAt = new Lines(cutLines), left = [...pieces.values()].flat(), leftAt = new Lines(left.map((geom) => ({ geom }))), onto = (g: number[], ends: readonly boolean[]): number[] => {
      const h = g.slice();
      for (const end of ends) { const i = end ? h.length - 2 : 0, near = freshAt.near(h[i], h[i + 1], widest + BESIDE + 26, (k) => !fresh[k].water); if (near && near.d > 0.6) endOn(freshAt, h, end, fresh[near.line].half + BESIDE + 14, (k) => k === near.line); }
      return h;
    };
    const next: Stand[] = [];
    for (const l of net) {
      if (!l.own || !fresh.length) { next.push(l); continue; }
      const g = l.geom, e = g.length - 2, loose = [false, true].filter((end) => { const i = end ? e : 0; return !!wasAt.near(g[i], g[i + 1], 1.2) && !leftAt.near(g[i], g[i + 1], 1.2); });
      const h = loose.length ? onto(g, loose) : g;
      if (h.length === g.length && h.every((v, i) => v === g[i])) { next.push(l); continue; }
      goes.push(l.own); comes.push(again(l.own, h)); next.push({ ...l, geom: h.map(r2) });
    }
    for (const l of cutLines) {
      const g = l.geom, e = g.length - 2;
      goes.push(l.own!);
      for (const p of pieces.get(l)!) {
        const ends = [false, true].filter((end) => { const i = end ? p.length - 2 : 0; return Math.hypot(p[i] - g[end ? e : 0], p[i + 1] - g[(end ? e : 0) + 1]) > 0.05; }), h = (fresh.length ? onto(p, ends) : p).map(r2);
        if (lineLen(h) < 8) continue;
        comes.push(again(l.own!, h)); next.push({ ...l, geom: h });
      }
    }
    net = next;
  }
  // The blocks they make, and those the marks touch.
  const edge = net.length, all = netOf([...net, ...t.rings.map((g) => ({ geom: shutRing(g) }))], { reach: 0.5 }), blocks = all.blocks.filter((b) => b.area > 60), boxes = blocks.map((b) => ringsBox([b.ring])), at = new Boxes();
  boxes.forEach((b, i) => at.add(i, b));
  const blockAt = (x: number, y: number): number => { let best = -1; for (const i of at.at(x, y)) { const b = boxes[i]; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && pointInRing(blocks[i].ring, x, y) && (best < 0 || blocks[i].area < blocks[best].area)) best = i; } return best; };
  /** The blocks touched; whether something went there, so that a block may have become larger. */
  const touched = new Map<number, boolean>(), touch = (x: number, y: number, grew: boolean) => { const i = blockAt(x, y); if (i >= 0) touched.set(i, grew || touched.get(i) === true); };
  marks.forEach((m, k) => { if (m.kind === 'building') return; const off = m.half + 3; walk(lineMarks[k], 8, (x, y, ux, uy) => { touch(x - uy * off, y + ux * off, m.kind === 'gone'); touch(x + uy * off, y - ux * off, m.kind === 'gone'); }); });
  // (Of a street that gave way, only along what is gone of it.)
  if (cutLines.length) { const left = new Lines([...pieces.values()].flat().map((geom) => ({ geom }))); for (const l of cutLines) walk(l.geom, 8, (x, y, ux, uy) => { if (!inArea(x, y) && !left.near(x, y, 1)) { touch(x - uy * 2, y + ux * 2, true); touch(x + uy * 2, y - ux * 2, true); } }); }
  if (kept) for (const i of [...touched.keys()]) if (mostly(blocks[i].ring, held)) touched.delete(i);
  // (A block that runs out of the ground looked at may be cut by a street farther off: looked at again, wider.)
  if (!last && [...touched.keys()].some((i) => !blocks[i].ring.every((v, k) => k % 2 === 1 || zone.has(cellOf(v, blocks[i].ring[k + 1]))))) return false;
  if (o.blocks) { out.blocks = [...touched.keys()].map((i) => blocks[i].ring); return true; }

  // The houses, by the block they stand in; those under what is new go wherever they stand.
  const inBlock = new Map<number, Thing[]>(), gone = new Set<Thing>(), houseAt = new Boxes(), houseBox = houses.map((h) => bboxOf(h) as Box);
  houses.forEach((h, i) => { houseAt.add(i, houseBox[i]); const b = blockAt(...middleOf(h.geom)); if (b >= 0 && touched.has(b)) (inBlock.get(b) ?? inBlock.set(b, []).get(b)!).push(h); });
  for (const m of marks) {
    if (m.kind === 'gone') continue;
    if (m.kind === 'line') { const near = new Lines([m]); for (let i = 0; i + 3 < m.geom.length; i += 2) for (const k of houseAt.in([Math.min(m.geom[i], m.geom[i + 2]) - m.half, Math.min(m.geom[i + 1], m.geom[i + 3]) - m.half, Math.max(m.geom[i], m.geom[i + 2]) + m.half, Math.max(m.geom[i + 1], m.geom[i + 3]) + m.half])) if (!gone.has(houses[k])) { let hit = false; walk(shutRing(houses[k].geom), 2, (x, y) => { hit ||= !!near.near(x, y, m.half + 0.3); }); if (hit) gone.add(houses[k]); } continue; }
    const b = ringsBox([m.geom]), pad = m.kind === 'building' ? 1 : 0.3;
    for (const k of houseAt.in(b)) if (hits(houseBox[k], b, pad) && ringsOverlap(houses[k].geom, m.geom, pad)) gone.add(houses[k]);
  }

  // Each block built again by its part's way.
  const zoneBox = ringsBox(lineMarks), hand = placesShut(world, spaceId, t.id, [zoneBox[0] - 2 * far, zoneBox[1] - 2 * far, zoneBox[2] + 2 * far, zoneBox[3] + 2 * far]), paint = paintOf(world, spaceId), rolls = great ? keptDone(world, spaceId, t.id).rolls : {};
  const indexed = (l: number[][]) => { const x = new Boxes(); l.forEach((g, i) => x.add(i, ringsBox([g]))); return (b: readonly number[]) => [...x.in([b[0] - 5, b[1] - 5, b[2] + 5, b[3] + 5])].map((i) => l[i]); };
  const solidIn = indexed(solids), bornIn = indexed(born), goneIn = indexed(hand.gone), cutIn = indexed(hand.cut), barrierIn = (() => { const l = lines.filter((x) => x.barrier), near = indexed(l.map((x) => x.geom)), by = new Map(l.map((x) => [x.geom, x])); return (b: readonly number[]): TownLine[] => near(b).map((g) => { const x = by.get(g)!; return { geom: g, cls: x.cls, width: x.width, main: false, barrier: true }; }); })();
  const wishes = new Map<string, { recipe: TownAsk['recipe']; numbers: TownAsk['numbers']; seed: number }>(), widths: Record<string, number> = {}, tall = new Set<string>();
  for (const c of ['main', 'road', 'street', 'lane', 'path']) widths[c] = roadClass(c).width;
  for (const id of [REST, ...t.parts.map((p) => p.id)]) {
    const w = wishNow(world, t, id);
    wishes.set(id, { recipe: w.recipe, numbers: w.numbers, seed: wishOf(t, id).seed });
    for (const c of [w.recipe.street, w.numbers.main]) widths[c] = roadClass(c).width;
    for (const m of w.numbers.mix ?? []) { const b = buildingClass(m.kind); if (b.floors !== undefined || b.height !== undefined) tall.add(m.kind); }
  }
  // (The ground is copied once for all blocks of a square.)
  const under = { hs: f.ground ? heightsOf(world, spaceId) : null, sea: f.ground ? seaNow(f.ground) : 0, lakes, rivers }, windows = new Map<string, TownGround>();
  const groundOf = (b: Box): TownGround => {
    if (b[2] - b[0] > 600 || b[3] - b[1] > 600) return windowOf(under, b, 60);
    const i = Math.floor((b[0] + b[2]) / 2 / 1000), j = Math.floor((b[1] + b[3]) / 2 / 1000), key = `${i},${j}`;
    let w = windows.get(key);
    if (!w) windows.set(key, (w = windowOf(under, [i * 1000, j * 1000, (i + 1) * 1000, (j + 1) * 1000], 360)));
    return w;
  };
  // (Streets that end inside a block stay in it.)
  const inner = new Map<number, Set<number>>();
  for (const s of all.stretches) { if (!s.loose || s.line >= edge) continue; const m = Math.floor(s.geom.length / 4) * 2, a = s.geom.length > 4 ? [s.geom[m], s.geom[m + 1]] : [(s.geom[0] + s.geom[2]) / 2, (s.geom[1] + s.geom[3]) / 2], b = blockAt(a[0], a[1]); if (b >= 0 && touched.has(b)) (inner.get(b) ?? inner.set(b, new Set()).get(b)!).add(s.line); }
  const props = new Map<string, Map<unknown, Record<string, unknown>>>(), sort = (p: Record<string, unknown>, g: readonly number[]) => `${String(p.cls)}|${String(p.floors ?? '')}|${g.length}`;
  /** Where other streets end on a block's edge: one laid in the block goes on from them. */
  const endsAt = (ring: readonly number[], box: readonly number[], not: ReadonlySet<number>): number[] => { const out: number[] = [], closed = [...ring, ring[0], ring[1]]; net.forEach((l, i) => { if (l.main || l.barrier || not.has(i) || l.geom.length < 4) return; for (const e of [0, l.geom.length - 2]) { const x = l.geom[e], y = l.geom[e + 1]; if (x > box[0] - 1 && x < box[2] + 1 && y > box[1] - 1 && y < box[3] + 1 && lineDist(closed, x, y) < 1) out.push(x, y); } }); return out; };
  let streets = 0, buildings = 0;
  for (const [i, grew] of touched) {
    const b = blocks[i], box = boxes[i], votes = new Map<string, number>(), step = Math.max(2, Math.sqrt(b.area / 25));
    for (let x = box[0] + step / 2; x < box[2]; x += step) for (let y = box[1] + step / 2; y < box[3]; y += step) if (pointInRing(b.ring, x, y)) { const p = parted.at(x, y); if (p) votes.set(p, (votes.get(p) ?? 0) + 1); }
    const part = [...votes].sort((p, q) => q[1] - p[1])[0]?.[0], had = inBlock.get(i) ?? [];
    if (!part) continue;
    // (The quarter it is in: as its houses say, else the side streets round it.)
    const say = new Map<string, number>(), vote = (q: unknown, w: number) => { if (typeof q === 'string' && q) say.set(q, (say.get(q) ?? 0) + w); };
    for (const h of had) vote(h.props.q, 1);
    if (!say.size) for (const l of new Set(b.lines)) if (l < edge) vote(net[l].q, 1);
    const q = [...say].sort((p, r) => r[1] - p[1])[0]?.[0] ?? (great ? '' : `q${Math.round((box[0] + box[2]) / 20)}_${Math.round((box[1] + box[3]) / 20)}`), w = wishes.get(part)!, r = w.recipe;
    const bound = [...new Set(b.lines)].filter((l) => l < edge), number = new Map(bound.map((l, k) => [l, k])), near = solidIn(box);
    const room = near.reduce((s, g) => s + (blockAt(...middleOf(g)) === i ? ringsArea([g]) : 0), 0), large = grew && r.streets && b.area - room > TOO_LARGE * Math.max(20, r.long) * Math.max(20, r.short);
    const made = buildTown({
      outline: b.ring, recipe: large ? r : { ...r, streets: false }, numbers: { ...w.numbers, mainEvery: 0, centre: w.numbers.centre ?? null, ...(large && w.numbers.pattern === 'rings' ? { pattern: 'grid' as const } : {}) },
      seed: great ? hashNumber(`${t.id}|${part}|${w.seed}|${q}|${rolls[q] ?? 0}`) % 1_000_000_007 : w.seed * 7919 + Number(hashNumber(`${t.id}|${part}`)) % 100000, as: great ? `q${q}` : q,
      ground: groundOf(box as Box), sides: b.lines.map((l) => number.get(l) ?? -1), trim: 40, paint, widths, tall: [...tall], stage: 'all',
      lines: [...bound.map((l): TownLine => { const x = net[l]; return { geom: x.geom, cls: x.cls, width: x.width, main: true, ...(x.main ? {} : { side: true }), ...(x.join ? { join: x.join } : {}), ...(x.bay ? { bay: x.bay } : {}) }; }), ...[...(inner.get(i) ?? [])].filter((l) => !number.has(l)).map((l): TownLine => ({ geom: net[l].geom, cls: net[l].cls, width: net[l].width, main: false })), ...barrierIn(box)],
      solids: near, born: bornIn(box), gone: goneIn(box), cut: cutIn(box), ...(large ? { meets: endsAt(b.ring, box, new Set(bound)) } : {}),
    });
    out.blocks.push(b.ring);
    const mark = markOf(t.id, part), pk = `${mark}|${q}`, by = props.get(pk) ?? props.set(pk, new Map()).get(pk)!;
    const own = (th: NewThing): NewThing => { let p = by.get(th.props); if (!p) by.set(th.props, (p = { ...th.props, ...(th.kind === 'building' || great ? { q } : {}), fill: mark })); return { ...th, props: p }; };
    // (What comes out as it stood, to a few centimetres, is left as it is.)
    const stood = new Map<string, Thing[]>();
    for (const h of had) { const k = sort(h.props, h.geom), l = stood.get(k); if (l) l.push(h); else stood.set(k, [h]); }
    for (const s of made.streets) { comes.push(own(s)); streets++; }
    for (const h of made.buildings) {
      const l = stood.get(sort(h.props!, h.geom)), as = l ? l.findIndex((o) => o.geom.every((v, k) => Math.abs(v - h.geom[k]) < 0.035)) : -1;
      if (as >= 0) gone.delete(l!.splice(as, 1)[0]); else { comes.push(own(h)); buildings++; }
    }
    for (const l of stood.values()) for (const h of l) gone.add(h);
  }
  out.goes = [...goes, ...gone]; out.things = comes; out.streets = streets; out.buildings = buildings; out.cutM = cutM;
  return true;
}
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
const again = (t: Thing, geom: number[]): NewThing => ({ kind: t.kind, layer: t.layer, name: t.name, props: t.props, geom: geom.map(r2) });

/** The blocks that would be fitted to some marks, to show them. */
export const blocksBeside = (world: World, spaceId: string, t: Town, marks: readonly HandMark[]): number[][] => refitOf(world, spaceId, t, marks, { blocks: true }).blocks;

export interface RefitDone { blocks: number; buildings: number; went: number; streets: number; ms: number }
/**
 * Fit the blocks beside what the user changed by hand to it (one step). `frame`: a great city's main roads and
 * quarters as they are now, where one of its main roads was moved or taken away.
 */
export function refitOnMap(world: World, spaceId: string, id: string, o: { onto?: (things: NewThing[]) => NewThing[]; ok?: (t: Thing) => boolean; frame?: CityFrame | null } = {}): CommandResult<RefitDone> {
  const t = townById(world, spaceId, id), marks = marksOf(world, spaceId, id), label = 'Refit the blocks';
  if (!t) throw new Error('That city is no longer there.');
  if (!marks.length) throw new Error('The blocks fit already.');
  const r = refitOf(world, spaceId, t, marks, o), diffs: CommandResult['diffs'] = [];
  diffs.push(...run(world, label, (tx) => {
    const packed = new Map<string, null>();
    for (const g of r.goes) if (isPackedId(g.id)) packed.set(g.id, null); else tx.remove('flat_thing', g.id);
    if (packed.size) changePacked(tx, packed);
    if (o.frame) quartersFitted(tx, spaceId, id, o.frame, marks.filter((m) => m.main || m.kind === 'gone'));
    keepMarks(tx, spaceId, id, []);
  }).diffs);
  const went = r.goes.filter((g) => g.kind === 'building').length;
  if (r.things.length) diffs.push(...addThings(world, spaceId, o.onto ? o.onto(r.things) : r.things, label, { packed: true, symmetry: false }).diffs);
  // (What each part was built of is counted: a block fitted is no change by hand.)
  if (!inQuarters(t)) {
    const by = new Map<string, number>();
    for (const g of r.goes) by.set(String(g.props.fill), (by.get(String(g.props.fill)) ?? 0) - 1);
    for (const g of r.things) by.set(String(g.props!.fill), (by.get(String(g.props!.fill)) ?? 0) + 1);
    const count = <T extends TownWish>(w: T, p: string): T => { const n = by.get(markOf(id, p)); return w.built && n ? { ...w, built: { ...w.built, n: Math.max(0, w.built.n + n) } } : w; };
    if (by.size) diffs.push(...changeTown(world, spaceId, id, (x) => ({ ...x, rest: count(x.rest, REST), parts: x.parts.map((p) => count(p, p.id)) }), label).diffs);
  }
  return { label, diffs, result: { blocks: r.blocks.length, buildings: r.buildings, went, streets: r.streets, ms: r.ms } };
}
/** Leave the blocks as they are (one step): nothing is marked any more. */
export const leaveMarks = (world: World, spaceId: string, id: string): CommandResult<void> => run(world, 'Leave the blocks as they are', (tx) => keepMarks(tx, spaceId, id, []));
