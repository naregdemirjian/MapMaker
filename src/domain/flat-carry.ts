// "Carry it on" (step L3, D8075): a river or a lake that an edge of the map cut off, once the map has grown past it.
// A river that ends on the land finds its way on from there (`flat-river.ts`) to the sea, a lake, another river or the
// edge: one line, its old part as wide as it was, and wider on the way by the same rule. A lake whose shore runs dead
// straight where the edge was gets an end in the land beyond, by a stroke of the Lake brush along that line
// (`flat-lake.ts`): it stays that lake, and its water stands as high as it did.
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { flatIn, flatOf, frameOf, thingsOf, yearShown, type Thing } from './flat.ts';
import { beginStroke, carveAlong, finestCell, heightAt, heightsOf, lakeLevel, riverBed, shoreCuts, strokeTo, writeTiles } from './flat-ground.ts';
import { keepLake, type LakeKeep } from './flat-lake.ts';
import { inRing, nearest, riverGround, riverWay } from './flat-river.ts';
import { chaikin } from './flat-things.ts';

type Cut = [number, number, number, number];
const round2 = (v: number) => Math.round(v * 100) / 100;
const length = (g: readonly number[]): number => { let s = 0; for (let i = 2; i < g.length; i += 2) s += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); return s; };

/** What of a thing can be carried on: 'river' (its mouth lies on the land), a lake's cuts (straight stretches of its shore that are no edge of the map now), or null. */
export function openEnd(world: World, spaceId: string, t: Thing): 'river' | Cut[] | null {
  if ((t.kind !== 'river' && t.kind !== 'lake') || t.geom.length < 4) return null;
  const f0 = flatOf(world.get('map_space', spaceId)), f = f0 && flatIn(f0, yearShown()), hs = heightsOf(world, spaceId);
  if (!f?.ground || !hs) return null;
  const [w, s, e, n] = frameOf(f), g = t.geom, near = 1.5 * hs.cell, inside = (x: number, y: number) => Math.min(x - w, e - x, y - s, n - y) > near;
  if (t.kind === 'lake') {
    const cuts = shoreCuts(g, finestCell(hs)).filter((c) => (Math.abs(c[0] - c[2]) < Math.abs(c[1] - c[3]) ? Math.min(Math.abs(c[0] - w), Math.abs(c[0] - e)) : Math.min(Math.abs(c[1] - s), Math.abs(c[1] - n))) > near && inside((c[0] + c[2]) / 2, (c[1] + c[3]) / 2));
    return cuts.length ? cuts : null;
  }
  const x = g[g.length - 2], y = g[g.length - 1];
  if (!inside(x, y) || heightAt(hs, x, y) < f.ground.sea) return null;
  for (const o of thingsOf(world, spaceId)) {
    if (o.id === t.id) continue;
    if (o.kind === 'lake' && o.geom.length >= 6 && (inRing(o.geom, x, y) || nearest(o.geom, x, y, true).d < near)) return null;
    if (o.kind === 'river' && o.geom.length >= 4 && nearest(chaikin(o.geom, 2), x, y).d < near) return null;
  }
  return 'river';
}

/** A river or a lake carried on, one step of Undo. Gives what it was; null: it has no open end, or the land beyond lets it go nowhere. `from`: the year the ground is worked in. */
export function carryOn(world: World, spaceId: string, id: string, k: LakeKeep, from: number | null = null): CommandResult<'river' | 'lake' | null> {
  const t = thingsOf(world, spaceId).find((x) => x.id === id), open = t ? openEnd(world, spaceId, t) : null, none = { label: 'Carry it on', diffs: [], result: null };
  if (!t || !open || t.props.locked === true) return none;
  const hs = heightsOf(world, spaceId)!, g = t.geom;
  if (open === 'river') {
    // (It may not run back over its own course, nor into a river that runs into it or the lake such a one comes from: the
    // ground along them is barred, the wider the farther from its mouth.)
    const r = riverGround(world, spaceId)!, x = g[g.length - 2], y = g[g.length - 1], a = Number(t.props.source ?? 2), b = Number(t.props.mouth ?? 12), up = new Set([id]), bar: number[] = [];
    for (let more = true; more;) {
      more = false;
      for (const o of r.rivers) if (!up.has(o.id) && r.rivers.some((p) => up.has(p.id) && nearest(p.geom, o.geom[o.geom.length - 2], o.geom[o.geom.length - 1]).d < 1.5 * hs.cell)) { up.add(o.id); more = true; }
    }
    const springs = r.lakes.filter((l) => r.rivers.some((o) => up.has(o.id) && nearest(l.geom, o.geom[0], o.geom[1], true).d < 1.5 * hs.cell));
    for (const [l, most] of [...r.rivers.filter((o) => up.has(o.id)).map((o) => [chaikin(o.geom, 2), 20] as const), ...springs.map((o) => [[...o.geom, o.geom[0], o.geom[1]], 2] as const)]) {
      for (let i = 0; i + 3 < l.length; i += 2) { const L = Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]), st = Math.max(1, Math.ceil(L / (2 * hs.cell))); for (let q = 0; q < st; q++) { const px = l[i] + ((l[i + 2] - l[i]) * q) / st, py = l[i + 1] + ((l[i + 3] - l[i + 1]) * q) / st, d = Math.hypot(px - x, py - y); if (d > 2 * hs.cell) bar.push(px, py, Math.min(most * hs.cell, 0.5 * d)); } }
    }
    const way = riverWay({ ...r, rivers: r.rivers.filter((o) => !up.has(o.id)), lakes: r.lakes.filter((l) => !springs.includes(l)), bar }, x, y, [b, b]);
    if (!way) return none;
    const was = Math.max(length(g), hs.cell), mouth = round2(Math.max(b, Math.min(5 * b, a + (b - a) * Math.sqrt((was + length(way.line)) / was)))), carve = Number(t.props.carve ?? 0);
    return run(world, 'Carry the river on', (tx) => {
      const valley = carve > 0 ? carveAlong(tx.world, spaceId, way.line, carve, Math.max(mouth * 4, 40)) : null, bed = riverBed(tx.world, spaceId, { id: '', kind: 'river', geom: way.line, props: { source: b, mouth } }, valley);
      tx.patch('flat_thing', id, { geom: JSON.stringify([...g, ...way.line.slice(2).map(round2)]), props: JSON.stringify({ ...t.props, mouth }) });
      if (bed) writeTiles(tx, spaceId, bed.hs, bed.h, bed.box, from);
      return 'river' as const;
    });
  }
  // A stroke along each cut, a little beyond it, as wide as it needs to give the lake an end about half as long as the cut.
  const long = Math.max(...open.map(length)), fine = finestCell(hs), R = Math.max(0.42 * long, 2.5 * fine), level = lakeLevel(hs, g);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, low = level;
  for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); y0 = Math.min(y0, g[i + 1]); y1 = Math.max(y1, g[i + 1]); }
  for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) { const x = x0 + ((i + 0.5) / 40) * (x1 - x0), y = y0 + ((j + 0.5) / 40) * (y1 - y0); if (inRing(g, x, y)) low = Math.min(low, heightAt(hs, x, y)); }
  const lakes = k.waters.filter((o) => o.kind === 'lake' && o.geom.length >= 6 && o.props.locked !== true).map((o) => ({ id: o.id, geom: o.geom, props: o.props }));
  let seed = 7;
  for (const c of id) seed = (seed * 31 + c.charCodeAt(0)) % 100003;
  const box = open.reduce((v, c) => [Math.min(v[0], c[0], c[2]), Math.min(v[1], c[1], c[3]), Math.max(v[2], c[0], c[2]), Math.max(v[3], c[1], c[3])], [Infinity, Infinity, -Infinity, -Infinity]) as Cut;
  const st = beginStroke(world, spaceId, { brush: 'lake', radius: R, strength: Math.max(0.5, level - low), rough: 0.5, seed, lakes, hold: true, from }, { box, mpp: hs.cell / 8 });
  if (!st) return none;
  for (const c of open) {
    const L = length(c), dx = (c[2] - c[0]) / L, dy = (c[3] - c[1]) / L, mx = (c[0] + c[2]) / 2, my = (c[1] + c[3]) / 2, side = inRing(g, mx - dy * fine, my + dx * fine) ? -1 : 1, off = 0.3 * R * side;
    for (let q = 0; q <= 8; q++) { const u = 0.28 + (0.44 * q) / 8; strokeTo(st, [c[0] + (c[2] - c[0]) * u - dy * off, c[1] + (c[3] - c[1]) * u + dx * off]); }
  }
  const kept = keepLake(world, spaceId, st, k);
  return { ...kept, label: 'Carry the lake on', result: kept.result ? 'lake' : null };
}
