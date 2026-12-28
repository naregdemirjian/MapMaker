// Many things at once, and stamps (D396): the things in a box; many moved, turned, scaled, copied, locked in one
// step; a selection kept as a stamp in the project (the library) and placed again, anywhere, turned and at a size.
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { flatOf, thingsIn, thingById, addThings, layerFor, partsOfThings, ownProps, PACKED_KINDS, type NewThing, type Thing, type FlatKind } from './flat.ts';
import { symmetryOf, expandSymmetry, followed } from './flat-guides.ts';
import { addPacked, changePacked, isPackedId, chunkThings } from './flat-chunks.ts';
import { bboxOf, smoothRoad, riverOutline, pointInRing, snapToRoad, type BBox } from './flat-things.ts';
import { roadClass } from './flat-kinds.ts';
import { markHand, noteGone } from './flat-town-hand.ts';

type Pt = [number, number];

/** Whether a segment touches a box. */
function segInBox(ax: number, ay: number, bx: number, by: number, b: BBox): boolean {
  if (Math.max(ax, bx) < b[0] || Math.min(ax, bx) > b[2] || Math.max(ay, by) < b[1] || Math.min(ay, by) > b[3]) return false;
  if ((ax >= b[0] && ax <= b[2] && ay >= b[1] && ay <= b[3]) || (bx >= b[0] && bx <= b[2] && by >= b[1] && by <= b[3])) return true;
  // (Both ends outside: it touches if the box's corners lie on both sides of it.)
  const side = (x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const s = [side(b[0], b[1]), side(b[2], b[1]), side(b[2], b[3]), side(b[0], b[3])];
  return !(s.every((v) => v > 0) || s.every((v) => v < 0));
}
/** Whether a thing touches a box: its line or its outline crosses it, or it holds the box, or its place lies in it. */
export function touchesBox(t: Thing, box: BBox): boolean {
  const b = bboxOf(t);
  if (b[2] < box[0] || b[0] > box[2] || b[3] < box[1] || b[1] > box[3]) return false;
  if (t.kind === 'symbol' || t.kind === 'name' || t.kind === 'picture') return t.geom[0] >= box[0] && t.geom[0] <= box[2] && t.geom[1] >= box[1] && t.geom[1] <= box[3];
  const g = t.kind === 'road' ? smoothRoad(t) : t.kind === 'river' ? riverOutline(t) : t.geom, ring = t.kind !== 'road';
  for (let i = 0; i + 2 < g.length; i += 2) if (segInBox(g[i], g[i + 1], g[i + 2], g[i + 3], box)) return true;
  if (ring && g.length >= 6) { if (segInBox(g[g.length - 2], g[g.length - 1], g[0], g[1], box)) return true; return pointInRing(g, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2); }
  return false;
}
/** The things of a flat map that touch a box, of those `ok` lets through (shown, not on a locked layer…). */
export function thingsInBox(world: World, spaceId: string, box: BBox, ok: (t: Thing) => boolean = () => true): string[] {
  const out: string[] = [];
  for (const t of thingsIn(world, spaceId, box)) if (ok(t) && touchesBox(t, box)) out.push(t.id);
  return out;
}
/** Things by their ids, in the order given (one that is gone: undefined). Fast for a great many kept in squares. */
export function thingsByIds(world: World, ids: readonly string[]): Array<Thing | undefined> {
  const squares = new Map<string, Map<string, Thing> | null>();
  return ids.map((id) => {
    if (!isPackedId(id)) return thingById(world, id);
    const key = id.slice(0, id.lastIndexOf('#'));
    let m = squares.get(key);
    if (m === undefined) { const row = world.get('flat_chunk', key); m = row ? new Map(chunkThings(row).map((t) => [t.id, t])) : null; squares.set(key, m); }
    return m?.get(id);
  });
}
/** The box round things (by their own boxes); null: none of them is there. */
export function boxOfThings(world: World, ids: readonly string[]): BBox | null {
  const b: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of thingsByIds(world, ids)) { if (!t || (t.kind === 'picture' && t.props.on === 'screen')) continue; const q = bboxOf(t); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); }
  return b[0] <= b[2] ? b : null;
}

/** A move, a turn (degrees clockwise, as the map shows it) and a scale about a place. */
export interface Xf { dx?: number; dy?: number; turn?: number; scale?: number; about?: Pt }
const r2 = (v: number) => Math.round(v * 100) / 100;
/** A thing's points and settings after a move, a turn and a scale (a picture on the screen stays). */
export function transformed(t: { kind: FlatKind; props: Record<string, unknown>; geom: number[] }, xf: Xf): { props: Record<string, unknown>; geom: number[] } {
  if (t.kind === 'picture' && t.props.on === 'screen') return { props: t.props, geom: t.geom };
  const turn = xf.turn ?? 0, k = xf.scale ?? 1, a = (-turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), [ox, oy] = xf.about ?? [0, 0], dx = xf.dx ?? 0, dy = xf.dy ?? 0;
  const geom = t.geom.slice();
  for (let i = 0; i + 1 < geom.length; i += 2) { const x = (geom[i] - ox) * k, y = (geom[i + 1] - oy) * k; geom[i] = r2(ox + x * c - y * s + dx); geom[i + 1] = r2(oy + x * s + y * c + dy); }
  // (Moved or copied by hand, a thing is no longer what a fill made, D407.)
  const props = { ...t.props };
  delete props.fill;
  const num = (key: string, d?: number) => (typeof props[key] === 'number' ? (props[key] as number) : d);
  // (A picture on the ground turns with the rest, and a symbol that was itself turned: a boat, an arrow. A name and
  // an upright symbol stay upright, to be read.)
  if (turn && (t.kind === 'picture' || (t.kind === 'symbol' && !!num('rot', 0)))) props.rot = r2(((num('rot', 0)! + turn + 540) % 360) - 180);
  if (k !== 1) {
    // (A size in metres grows with the thing: a symbol, letters, a picture, a river; a line's own width, or its kind's.)
    for (const key of t.kind === 'symbol' || t.kind === 'name' ? ['size'] : t.kind === 'picture' ? ['w', 'h'] : t.kind === 'river' ? ['source', 'mouth'] : []) { const v = num(key); if (v !== undefined) props[key] = r2(v * k); }
    if (t.kind === 'road') props.width = r2(num('width', roadClass(props.cls).width)! * k);
  }
  return { props, geom };
}

/**
 * Move, turn and scale many things in one step. What is locked stays. Things kept by the square kilometre go to
 * the squares they now lie in, so their ids change: the ids after are returned, in the order given (a locked
 * thing's or a missing one's as it was).
 */
export function transformThings(world: World, spaceId: string, ids: readonly string[], xf: Xf, label?: string): CommandResult<string[]> {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  const things = thingsByIds(world, ids);
  const free = things.filter((t): t is Thing => !!t && t.props.locked !== true);
  if (ids.length && !free.length) throw new Error(ids.length === 1 ? 'It is locked: unlock it in its settings to move it.' : 'They are locked: unlock them to move them.');
  return run(world, label ?? (free.length === 1 ? `Move ${free[0].name || `the ${free[0].kind}`}` : `Move ${free.length.toLocaleString('en')} things`), (tx) => {
    const out = [...ids], gone = new Map<string, null>(), again: Array<{ at: number; t: Thing; props: Record<string, unknown>; geom: number[] }> = [];
    // (With symmetry on, D399, the other parts of what is moved follow; parts moved together are left as moved.)
    const sym = f.symmetry ? symmetryOf(f) : null, parts = sym ? partsOfThings(world, spaceId, free) : [];
    const after = new Map<string, { props: Record<string, unknown>; geom: number[] }>();
    noteGone(tx, spaceId, free, true);
    things.forEach((t, at) => {
      if (!t || t.props.locked === true) return;
      const n = transformed(t, xf);
      after.set(t.id, n);
      if (isPackedId(t.id)) { gone.set(t.id, null); again.push({ at, t, ...n }); return; }
      const row = tx.world.get('flat_thing', t.id);
      if (row) tx.update('flat_thing', { ...row, props: JSON.stringify(n.props), geom: JSON.stringify(n.geom) });
    });
    for (const sib of parts) {
      const a = after.get(sib.of.id);
      if (!sym || !a || sib.thing.props.locked === true) continue;
      const n = followed(sym, sib, { name: sib.of.name, layer: sib.of.layer, ...a });
      if (isPackedId(sib.thing.id)) { gone.set(sib.thing.id, null); again.push({ at: -1, t: sib.thing, props: n.props, geom: n.geom }); continue; }
      const row = tx.world.get('flat_thing', sib.thing.id);
      if (row) tx.update('flat_thing', { ...row, props: JSON.stringify(n.props), geom: JSON.stringify(n.geom) });
    }
    markHand(tx, spaceId, free, free.map((t) => ({ kind: t.kind, ...after.get(t.id)! })));
    if (gone.size) {
      changePacked(tx, gone);
      const made = addPacked(tx, spaceId, again.map((a) => ({ kind: a.t.kind, layer: a.t.layer, name: a.t.name, props: a.props, geom: a.geom })));
      again.forEach((a, k) => { if (a.at >= 0) out[a.at] = made[k]; });
    }
    return out;
  });
}

/**
 * Change a setting of many things in one step (D411): `patch` holds the settings to give them; a value of null takes
 * the setting away. What is locked stays. A thing changed so is changed by hand: a fill no longer counts it its own.
 */
export function changeThings(world: World, ids: readonly string[], patch: Record<string, unknown>, label?: string): CommandResult<number> {
  const things = thingsByIds(world, ids).filter((t): t is Thing => !!t && t.props.locked !== true);
  if (ids.length && !things.length) throw new Error(ids.length === 1 ? 'It is locked: unlock it to change it.' : 'They are locked: unlock them to change them.');
  return run(world, label ?? `Change ${things.length === 1 ? things[0].name || `the ${things[0].kind}` : `${things.length.toLocaleString('en')} things`}`, (tx) => {
    const packed = new Map<string, Partial<Pick<Thing, 'props'>>>();
    for (const t of things) {
      const props: Record<string, unknown> = { ...ownProps(t.props) };
      for (const [k, v] of Object.entries(patch)) { if (v === null || v === undefined) delete props[k]; else props[k] = v; }
      if (isPackedId(t.id)) packed.set(t.id, { props });
      else { const row = tx.world.get('flat_thing', t.id); if (row) tx.update('flat_thing', { ...row, props: JSON.stringify(props) }); }
    }
    if (packed.size) changePacked(tx, packed);
    return things.length;
  });
}

/** Lock or unlock many things in one step. */
export function lockThings(world: World, ids: readonly string[], locked: boolean): CommandResult<number> {
  const things = thingsByIds(world, ids).filter((t): t is Thing => !!t && (t.props.locked === true) !== locked);
  return run(world, `${locked ? 'Lock' : 'Unlock'} ${things.length === 1 ? things[0].name || `the ${things[0].kind}` : `${things.length.toLocaleString('en')} things`}`, (tx) => {
    const packed = new Map<string, Partial<Pick<Thing, 'props'>>>();
    for (const t of things) {
      const { locked: _l, ...rest } = t.props;
      void _l;
      const props = locked ? { ...rest, locked: true } : rest;
      if (isPackedId(t.id)) packed.set(t.id, { props });
      else { const row = tx.world.get('flat_thing', t.id); if (row) tx.update('flat_thing', { ...row, props: JSON.stringify(props) }); }
    }
    if (packed.size) changePacked(tx, packed);
    return things.length;
  });
}

/** Copies of things, moved by (dx, dy): new things (unlocked), many of them kept by the square kilometre. */
export function copyThings(world: World, spaceId: string, ids: readonly string[], dx: number, dy: number): CommandResult<string[]> {
  const src = thingsByIds(world, ids).filter((t): t is Thing => !!t);
  if (!src.length) throw new Error('Nothing is chosen to copy.');
  const made: NewThing[] = src.map((t) => { const n = transformed(t, { dx, dy }); const { locked: _l, ...props } = n.props; void _l; return { kind: t.kind, layer: t.layer, name: t.name, props, geom: n.geom }; });
  return addMany(world, spaceId, made, src.length === 1 ? `Copy ${src[0].name || `the ${src[0].kind}`}` : `Copy ${src.length.toLocaleString('en')} things`);
}
/** Add things; a great many (of the kinds that can be) go into the squares, the rest singly: one step. */
export function addMany(world: World, spaceId: string, things: NewThing[], label: string): CommandResult<string[]> {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  // (With symmetry on, D399, each thing is put in every part: counted here, so that a great many still go into squares.)
  const asked = things.length;
  if (f.symmetry) things = expandSymmetry(symmetryOf(f), things);
  if (things.length <= 4000) { const r = addThings(world, spaceId, things, label, { symmetry: false }); return { ...r, result: r.result.slice(0, asked) }; }
  const single = things.filter((t) => !PACKED_KINDS.includes(t.kind)), packed = things.filter((t) => PACKED_KINDS.includes(t.kind));
  const a = single.length ? addThings(world, spaceId, single, label, { symmetry: false }) : null;
  const b = run(world, label, (tx) => addPacked(tx, spaceId, packed.map((t) => ({ kind: t.kind, layer: layerFor(f, t.kind, t.layer), name: (t.name ?? '').slice(0, 200), props: t.props ?? {}, geom: t.geom }))));
  return { label, diffs: [...(a?.diffs ?? []), ...b.diffs], result: [...(a?.result ?? []), ...b.result] };
}

// ------------------------------------------------------------------------------------------------ stamps

/** A stamp: things as they lay together, about the middle of their box; `w` × `h` metres. */
export interface Stamp { things: Array<{ kind: FlatKind; name?: string; props: Record<string, unknown>; geom: number[] }>; w: number; h: number }
/** The chosen things as a stamp (their level and their lock are the map's, not the stamp's). */
export function stampOf(world: World, ids: readonly string[]): Stamp {
  const box = boxOfThings(world, ids);
  if (!box) throw new Error('Nothing is chosen to keep as a stamp.');
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, things: Stamp['things'] = [];
  for (const t of thingsByIds(world, ids)) {
    if (!t || (t.kind === 'picture' && t.props.on === 'screen')) continue;
    const { lvl: _a, locked: _b, fill: _c, ...props } = t.props;
    void _a; void _b; void _c;
    things.push({ kind: t.kind, ...(t.name ? { name: t.name } : {}), props, geom: t.geom.map((v, i) => r2(v - (i % 2 ? cy : cx))) });
  }
  return { things, w: r2(box[2] - box[0]), h: r2(box[3] - box[1]) };
}
/** A stamp's things placed with its middle at a place, turned (degrees clockwise) and at a size (1: as it was). */
export function stampThings(stamp: Stamp, x: number, y: number, turn = 0, scale = 1): NewThing[] {
  return stamp.things.map((t) => { const n = transformed(t, { dx: x, dy: y, turn, scale }); return { kind: t.kind, ...(t.name ? { name: t.name } : {}), props: n.props, geom: n.geom }; });
}
/**
 * Place a stamp on the map: one step. `join`: an end of one of its lines that stops close to a line already
 * there lands on it.
 */
export function placeStamp(world: World, spaceId: string, stamp: Stamp, at: Pt, o: { turn?: number; scale?: number; join?: boolean; onto?: (things: NewThing[]) => NewThing[]; name?: string } = {}): CommandResult<string[]> {
  let things = stampThings(stamp, at[0], at[1], o.turn ?? 0, o.scale ?? 1);
  if (o.join) {
    const reach = Math.max(4, Math.min(40, Math.max(stamp.w, stamp.h) * (o.scale ?? 1) * 0.06));
    for (const t of things) { if (t.kind !== 'road') continue; const g = t.geom, n = g.length; for (const e of [0, n - 2]) { const p = snapToRoad(world, spaceId, g[e], g[e + 1], reach); if (p) { g[e] = p[0]; g[e + 1] = p[1]; } } }
  }
  if (o.onto) things = o.onto(things);
  return addMany(world, spaceId, things, `Place ${o.name ? `the stamp ${o.name}` : 'a stamp'}`);
}

const STAMP_BLOCK = 'stamp';
const KINDS: FlatKind[] = ['river', 'lake', 'area', 'road', 'building', 'symbol', 'name', 'picture'];
/** A stamp read from what was kept (a file, a row): only what is well formed. */
export function stampFrom(json: unknown): Stamp | null {
  const j = json as Partial<Stamp> | null;
  if (!j || typeof j !== 'object' || !Array.isArray(j.things)) return null;
  const things = j.things.filter((t) => t && KINDS.includes(t.kind) && Array.isArray(t.geom) && t.geom.length >= 2 && t.geom.length % 2 === 0 && t.geom.every((v) => typeof v === 'number' && Number.isFinite(v)) && t.props && typeof t.props === 'object')
    .map((t) => ({ kind: t.kind, ...(typeof t.name === 'string' && t.name ? { name: t.name.slice(0, 200) } : {}), props: { ...t.props }, geom: [...t.geom] }));
  return things.length ? { things, w: Number(j.w) || 0, h: Number(j.h) || 0 } : null;
}
/** The stamps of the project, in the order they were saved. */
export function myStamps(world: World): Array<{ id: string; name: string; count: number; w: number; h: number }> {
  const out: Array<{ id: string; name: string; count: number; w: number; h: number }> = [];
  for (const r of [...world.rows('flat_kind')].sort((a, b) => a.created_seq - b.created_seq)) {
    if (r.block !== STAMP_BLOCK || r.gone) continue;
    // (Its size and count are kept in front of its things, so that listing stamps does not read a whole quarter.)
    const m = /^\{"n":(\d+),"w":([\d.]+),"h":([\d.]+),/.exec(r.props);
    out.push({ id: r.kind_id, name: r.name, count: m ? Number(m[1]) : 0, w: m ? Number(m[2]) : 0, h: m ? Number(m[3]) : 0 });
  }
  return out;
}
const stampCache = new WeakMap<object, Stamp | null>();
export function stampById(world: World, id: string): Stamp | null {
  const row = world.get('flat_kind', `${STAMP_BLOCK}:${id}`);
  if (!row || row.gone) return null;
  let s = stampCache.get(row);
  if (s === undefined) { try { s = stampFrom(JSON.parse(row.props)); } catch { s = null; } stampCache.set(row, s); }
  return s;
}
/** Keep a stamp under a name (the same name again: written over). Returns its id. */
export function saveStamp(world: World, name: string, stamp: Stamp): CommandResult<string> {
  const n = name.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!n) throw new Error('A stamp needs a name.');
  if (!stamp.things.length) throw new Error('Nothing is chosen to keep as a stamp.');
  return run(world, `Save the stamp ${n}`, (tx) => {
    const was = tx.world.rows('flat_kind').find((r) => r.block === STAMP_BLOCK && !r.gone && r.name.toLowerCase() === n.toLowerCase());
    const props = JSON.stringify({ n: stamp.things.length, w: stamp.w, h: stamp.h, things: stamp.things });
    if (was) { tx.update('flat_kind', { ...was, props }); return was.kind_id; }
    let id = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'stamp';
    for (let k = 2; tx.world.get('flat_kind', `${STAMP_BLOCK}:${id}`); k++) id = `${id.replace(/-\d+$/, '')}-${k}`;
    tx.insert('flat_kind', { id: `${STAMP_BLOCK}:${id}`, block: STAMP_BLOCK, kind_id: id, name: n, props, gone: 0, into_id: '', created_seq: tx.world.rows('flat_kind').reduce((m, r) => Math.max(m, r.created_seq), 0) + 1 });
    return id;
  });
}
export function deleteStamp(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${STAMP_BLOCK}:${id}`);
  if (!row) throw new Error('That stamp is no longer there.');
  return run(world, `Delete the stamp ${row.name}`, (tx) => { tx.remove('flat_kind', row.id); });
}
