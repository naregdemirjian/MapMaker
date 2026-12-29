// Packs, more (D646): a flat map saved as a start of the user's own, offered in the gallery beside the plain-land
// starts (D635); pictures kept in the library; and the files that pictures, own symbols and picture patterns need,
// found so that a pack carries them (pack version 2). All of it is data: nothing here is made unasked.
import { World, Tx, newId } from '../world-model/world.ts';
import { invertDiffs, type RowDiff } from '../world-model/schema.ts';
import { worldSettings, type MapLink } from '../world-model/world-settings.ts';
import { run, type CommandResult } from './commands.ts';
import { flatOf, frameOf, createFlatPlan, thingsOf, thingCount, type FlatUnit } from './flat.ts';
import { flatRadiusKm } from '../render-engine/camera.ts';
import { chunksOf, chunkId } from './flat-chunks.ts';
import { easesOf, easeSpace, tileId } from './flat-ground.ts';
import { kindsOf, packOf, KIND_BLOCKS, type Pack, type KindBlock } from './flat-kinds.ts';

// ------------------------------------------------------------------------------------------------ files

/** A project's file name (D: assets): its content's hash and its type. */
const ASSET = /\b[a-f0-9]{24}\.(?:png|jpg|webp|gif|svg|mp4|webm|mov|mp3|wav|ogg|oga|opus|m4a|aac|flac)\b/g;
/** The project files named anywhere in a text (a pack, a start): each once. */
export function assetNamesIn(text: string): string[] { return [...new Set(text.match(ASSET) ?? [])]; }
/** The files a pack's contents name (its kinds' picture patterns, its stamps' and starts' pictures, its pictures). */
export function packFileNames(pack: Pick<Pack, 'kinds' | 'saved'>): string[] { return assetNamesIn(JSON.stringify({ kinds: pack.kinds, saved: pack.saved ?? [] })); }

/**
 * The files a flat map draws: its pictures', its own symbols' (D: own picture) and the picture patterns of the kinds of
 * land (D646). Loaded before a poster or a sending is drawn. (Areas kept by the square kilometre are not read: every
 * kind of land with a picture pattern is named instead, a short list.)
 */
export function mapFiles(world: World, spaceId: string): string[] {
  const out = new Set<string>();
  for (const t of thingsOf(world, spaceId)) if ((t.kind === 'picture' || t.kind === 'symbol') && typeof t.props.file === 'string' && t.props.file) out.add(t.props.file);
  for (const k of kindsOf(world).all('area')) if (k.pattern === 'picture' && k.tile) out.add(k.tile);
  return [...out];
}

// ------------------------------------------------------------------------------------------------ pictures in the library

const PICTURE = 'picture', START = 'start';
const nextSeq = (tx: Tx) => tx.world.rows('flat_kind').reduce((m, r) => Math.max(m, r.created_seq), 0) + 1;
const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, 60);
function freeId(tx: Tx, block: string, name: string): string {
  let id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || block;
  for (let k = 2; tx.world.get('flat_kind', `${block}:${id}`); k++) id = `${id.replace(/-\d+$/, '')}-${k}`;
  return id;
}

export interface MyPicture { id: string; name: string; file: string; w: number; h: number }
/** The pictures kept in the library, in the order kept. */
export function myPictures(world: World): MyPicture[] {
  const out: MyPicture[] = [];
  for (const r of [...world.rows('flat_kind')].sort((a, b) => a.created_seq - b.created_seq)) {
    if (r.block !== PICTURE || r.gone) continue;
    try { const p = JSON.parse(r.props) as Partial<MyPicture>; if (typeof p.file === 'string' && p.file) out.push({ id: r.kind_id, name: r.name, file: p.file, w: Number(p.w) || 0, h: Number(p.h) || 0 }); } catch { /* left out */ }
  }
  return out;
}
/** Keep a picture in the library under a name (the same picture again: renamed). `w`, `h`: its size on the ground, m. */
export function savePicture(world: World, name: string, file: string, w = 0, h = 0): CommandResult<string> {
  const n = cleanName(name);
  if (!n) throw new Error('A picture needs a name.');
  if (!file) throw new Error('There is no picture to keep.');
  return run(world, `Keep the picture ${n} in the library`, (tx) => {
    const props = JSON.stringify({ file, ...(w > 0 && h > 0 ? { w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100 } : {}) });
    const was = tx.world.rows('flat_kind').find((r) => r.block === PICTURE && !r.gone && (r.name.toLowerCase() === n.toLowerCase() || r.props.includes(`"file":"${file}"`)));
    if (was) { tx.update('flat_kind', { ...was, name: n, props }); return was.kind_id; }
    const id = freeId(tx, PICTURE, n);
    tx.insert('flat_kind', { id: `${PICTURE}:${id}`, block: PICTURE, kind_id: id, name: n, props, gone: 0, into_id: '', created_seq: nextSeq(tx) });
    return id;
  });
}
export function deletePicture(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${PICTURE}:${id}`);
  if (!row) throw new Error('That picture is no longer in the library.');
  return run(world, `Take the picture ${row.name} out of the library`, (tx) => { tx.remove('flat_kind', row.id); });
}

// ------------------------------------------------------------------------------------------------ a map as a start

/**
 * A start of the user's own: a flat map as it was saved, whole (its settings, ground, things), to make new maps from.
 * The kinds of the user's own it may need go with it, so that it can be used in another project.
 */
export interface MyStart {
  /** Its size first (listing starts reads only the beginning). */
  w: number; h: number; n: number;
  /** The map's settings (map_space.settings.flat) as they were. */
  flat: Record<string, unknown>;
  /** The ground's tiles [i, j, data], and those of years (D426) [year, i, j, data]. */
  tiles: Array<[number, number, string]>; dated: Array<[number, number, number, string]>;
  /** (D8017) The finer heights where the ground was worked from near. */
  fine?: Array<[number, number, string, number?]>;
  /** Things kept singly [layer, kind, name, props, geom], and the squares of the many (D391) [i, j, head, data]. */
  things: Array<[string, string, string, string, string]>; chunks: Array<[number, number, string, string]>;
  /** (D8036) What it remembers of its fills and its towns [fill or town, id, number, data]. */
  made?: Array<[string, string, number, string]>;
  /** (D8040) The quarters of its great cities [city and which of the two rows, number, head, data]. */
  cities?: Array<[string, number, string, string]>;
  /** (D8080) What its cities add to the ground under them [city, how many times finer, i, j, data]. */
  eased?: Array<[string, number, number, number, string]>;
  /** The kinds of the user's own (and the look of the user's own) it may use, as a pack holds them. */
  kinds: Pack['kinds']; look?: { id: string; name: string; props: Record<string, unknown> };
}
const DATED = '#ground@', FINER = `${DATED}fine`, MADE = ['fill', 'town'];

/** A flat map as a start. */
export function startOf(world: World, spaceId: string): MyStart {
  const sp = world.get('map_space', spaceId), f = flatOf(sp);
  if (!sp || !f) throw new Error('Only a flat map can be saved as a start.');
  const flat: Record<string, unknown> = { ...((worldSettings(sp) as { flat?: Record<string, unknown> }).flat ?? {}), width: f.width, height: f.height, unit: f.unit };
  // (Where it was being worked on is the user's of the moment, not the start's.)
  delete flat.step;
  const tiles: MyStart['tiles'] = [], dated: MyStart['dated'] = [], fine: NonNullable<MyStart['fine']> = [], made: NonNullable<MyStart['made']> = [], eased: NonNullable<MyStart['eased']> = [];
  for (const l of easesOf(world, spaceId)) for (const key of l.tiles.keys()) { const t = world.get('flat_tile', `${easeSpace(spaceId, l.town, l.f)}:${key}`)!; eased.push([l.town, l.f, t.i, t.j, t.data]); }
  for (const t of world.rows('flat_tile')) {
    const m = MADE.find((k) => t.space_id === `${spaceId}#${k}`);
    if (t.space_id === spaceId) tiles.push([t.i, t.j, t.data]);
    else if (m) made.push([m, t.id.slice(t.id.lastIndexOf('#') + 1), t.i, t.data]);
    else if (t.space_id.startsWith(`${spaceId}${DATED}`)) { const y = Number(t.space_id.slice(spaceId.length + DATED.length)); if (Number.isFinite(y)) dated.push([y, t.i, t.j, t.data]); else { const f = /^#ground@fine(\d+)$/.exec(t.space_id.slice(spaceId.length)); if (f) fine.push(f[1] === '8' ? [t.i, t.j, t.data] : [t.i, t.j, t.data, Number(f[1])]); } }
  }
  const things: MyStart['things'] = world.rows('flat_thing').filter((t) => t.space_id === spaceId).sort((a, b) => a.created_seq - b.created_seq).map((t) => [t.layer, t.kind, t.name, t.props, t.geom]);
  const chunks: MyStart['chunks'] = chunksOf(world, spaceId).map((r) => [r.i, r.j, r.head, r.data]);
  const cities: NonNullable<MyStart['cities']> = world.rows('flat_chunk').filter((r) => r.space_id === `${spaceId}#town`).map((r) => [r.id.slice(spaceId.length + 6), r.j, r.head, r.data]);
  const own = f.own ? world.get('flat_kind', `look:${f.own}`) : undefined;
  let look: MyStart['look'];
  if (own && !own.gone) { try { look = { id: own.kind_id, name: own.name, props: JSON.parse(own.props) }; } catch { /* left out: the look it was made from shows */ } }
  return { w: f.width, h: f.height, n: thingCount(world, spaceId), flat, tiles, dated, ...(fine.length ? { fine } : {}), ...(made.length ? { made } : {}), ...(cities.length ? { cities } : {}), ...(eased.length ? { eased } : {}), things, chunks, kinds: packOf(world, 'Start').kinds, ...(look ? { look } : {}) };
}
/** A start read from what was kept (a row, a pack): only what is well formed; null: not a start. */
export function startFrom(json: unknown): MyStart | null {
  const j = json as Partial<MyStart> | null;
  if (!j || typeof j !== 'object' || !j.flat || typeof j.flat !== 'object' || !(Number(j.w) > 0) || !(Number(j.h) > 0)) return null;
  const arr = <T>(v: unknown, ok: (x: unknown) => boolean): T[] => (Array.isArray(v) ? v.filter(ok) as T[] : []);
  const isStr = (v: unknown) => typeof v === 'string', isInt = (v: unknown) => Number.isInteger(v);
  return {
    w: Number(j.w), h: Number(j.h), n: Number(j.n) || 0, flat: { ...j.flat },
    tiles: arr(j.tiles, (x) => Array.isArray(x) && isInt(x[0]) && isInt(x[1]) && isStr(x[2])),
    ...(Array.isArray(j.fine) ? { fine: arr<[number, number, string, number?]>(j.fine, (x) => Array.isArray(x) && isInt(x[0]) && isInt(x[1]) && isStr(x[2]) && (x[3] === undefined || (isInt(x[3]) && x[3] > 1))) } : {}),
    ...(Array.isArray(j.made) ? { made: arr<[string, string, number, string]>(j.made, (x) => Array.isArray(x) && MADE.includes(String(x[0])) && isStr(x[1]) && /^[\w-]{1,60}$/.test(x[1]) && isInt(x[2]) && isStr(x[3])) } : {}),
    ...(Array.isArray(j.cities) ? { cities: arr<[string, number, string, string]>(j.cities, (x) => Array.isArray(x) && isStr(x[0]) && /^[\w-]{1,60}#(frame|done|marks|gone#-?\d+_-?\d+)$/.test(x[0]) && isInt(x[1]) && isStr(x[2]) && isStr(x[3])) } : {}),
    ...(Array.isArray(j.eased) ? { eased: arr<[string, number, number, number, string]>(j.eased, (x) => Array.isArray(x) && isStr(x[0]) && /^[\w-]{1,60}$/.test(x[0]) && isInt(x[1]) && x[1] > 0 && isInt(x[2]) && isInt(x[3]) && isStr(x[4])) } : {}),
    dated: arr(j.dated, (x) => Array.isArray(x) && Number.isFinite(x[0]) && isInt(x[1]) && isInt(x[2]) && isStr(x[3])),
    things: arr(j.things, (x) => Array.isArray(x) && x.length === 5 && x.every(isStr)),
    chunks: arr(j.chunks, (x) => Array.isArray(x) && isInt(x[0]) && isInt(x[1]) && isStr(x[2]) && isStr(x[3])),
    kinds: arr(j.kinds, (x) => !!x && typeof x === 'object' && KIND_BLOCKS.some((b) => b.id === (x as { block?: string }).block) && typeof (x as { id?: unknown }).id === 'string' && typeof (x as { name?: unknown }).name === 'string' && !!(x as { settings?: unknown }).settings),
    ...(j.look && typeof j.look.id === 'string' && typeof j.look.name === 'string' && j.look.props && typeof j.look.props === 'object' ? { look: j.look } : {}),
  };
}
/** The starts kept in the library, in the order kept (read without reading their things). */
export function myStarts(world: World): Array<{ id: string; name: string; w: number; h: number; n: number }> {
  const out: Array<{ id: string; name: string; w: number; h: number; n: number }> = [];
  for (const r of [...world.rows('flat_kind')].sort((a, b) => a.created_seq - b.created_seq)) {
    if (r.block !== START || r.gone) continue;
    out.push({ id: r.kind_id, name: r.name, ...startHead(r.props) });
  }
  return out;
}
/** A start's size and count from the beginning of its text. */
export function startHead(text: string): { w: number; h: number; n: number } {
  const m = /^\{"w":([\d.e+]+),"h":([\d.e+]+),"n":(\d+),/.exec(text);
  return { w: m ? Number(m[1]) : 0, h: m ? Number(m[2]) : 0, n: m ? Number(m[3]) : 0 };
}
export function startById(world: World, id: string): MyStart | null {
  const row = world.get('flat_kind', `${START}:${id}`);
  if (!row || row.gone) return null;
  try { return startFrom(JSON.parse(row.props)); } catch { return null; }
}
/** Save a flat map as a start under a name (the same name again: written over). One step. Returns its id. */
export function saveStart(world: World, spaceId: string, name: string): CommandResult<string> {
  const n = cleanName(name);
  if (!n) throw new Error('A start needs a name.');
  const start = startOf(world, spaceId);
  return run(world, `Save the map as the start ${n}`, (tx) => {
    const props = JSON.stringify(start);
    const was = tx.world.rows('flat_kind').find((r) => r.block === START && !r.gone && r.name.toLowerCase() === n.toLowerCase());
    if (was) { tx.update('flat_kind', { ...was, props }); return was.kind_id; }
    const id = freeId(tx, START, n);
    tx.insert('flat_kind', { id: `${START}:${id}`, block: START, kind_id: id, name: n, props, gone: 0, into_id: '', created_seq: nextSeq(tx) });
    return id;
  });
}
export function deleteStart(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${START}:${id}`);
  if (!row) throw new Error('That start is no longer in the library.');
  return run(world, `Delete the start ${row.name}`, (tx) => { tx.remove('flat_kind', row.id); });
}

/**
 * A new flat map from a start of the user's own: of the start's size, with its settings, ground and things, under new
 * numbers (the two go their own ways). Kinds of the user's own it uses that this project lacks are added, and the app's
 * kinds as the start had them where this project never changed them (those the project made or changed stay as they
 * are); its own look likewise. One undo step.
 */
export function createFromStart(world: World, o: { name: string; link?: { on: string; link: MapLink }; startName?: string }, start: MyStart): CommandResult<string> {
  const unit = start.flat.unit as FlatUnit | undefined;
  const made = createFlatPlan(world, { name: o.name, width: start.w, height: start.h, unit, ground: !!start.flat.ground, link: o.link });
  const id = made.result;
  let rest: RowDiff[];
  try {
    rest = run(world, 'From the start', (tx) => {
      const sp = tx.world.get('map_space', id)!;
      const flat: Record<string, unknown> = { ...start.flat, width: start.w, height: start.h, step: 'ground' };
      // (A look of the user's own: the project's own of that id, else the start's brought in, else the look it was made from.)
      const lookId = typeof flat.own === 'string' ? flat.own : '';
      if (lookId && !tx.world.get('flat_kind', `look:${lookId}`)) {
        if (start.look && start.look.id === lookId) tx.insert('flat_kind', { id: `look:${lookId}`, block: 'look', kind_id: lookId, name: start.look.name, props: JSON.stringify(start.look.props), gone: 0, into_id: '', created_seq: nextSeq(tx) });
        else flat.own = '';
      }
      // (D8065) A map whose size was changed may lie to one side of where it began: its hidden globe reaches as far.
      const reach = Math.max(...frameOf(flatOf({ ...sp, settings: JSON.stringify({ flat }) })!).map(Math.abs)), R = sp.radius_m ?? 0;
      tx.update('map_space', { ...sp, ...(reach > R * Math.tan(5 * Math.PI / 180) * 1.0001 ? { radius_m: flatRadiusKm((2 * reach) / 1000) * 1000 } : {}), settings: JSON.stringify({ ...worldSettings(sp), flat }) });
      const kinds = kindsOf(tx.world);
      for (const k of start.kinds) {
        // (One the project has made or changed stays the project's; an app's kind it never changed takes the start's.)
        const e = kinds.by[k.block as KindBlock].get(k.id);
        if (e && !(e.starter && !e.changed)) continue;
        tx.insert('flat_kind', { id: `${k.block}:${k.id}`, block: k.block, kind_id: k.id, name: k.name, props: JSON.stringify(k.settings), gone: 0, into_id: '', created_seq: nextSeq(tx) });
      }
      for (const [i, j, data] of start.tiles) tx.insert('flat_tile', { id: tileId(id, i, j), space_id: id, i, j, data });
      for (const [i, j, data, f] of start.fine ?? []) { const sid = `${id}${FINER}${f ?? 8}`; tx.insert('flat_tile', { id: tileId(sid, i, j), space_id: sid, i, j, data }); }
      for (const [y, i, j, data] of start.dated) { const sid = `${id}${DATED}${y}`; tx.insert('flat_tile', { id: tileId(sid, i, j), space_id: sid, i, j, data }); }
      for (const [town, f, i, j, data] of start.eased ?? []) { const sid = easeSpace(id, town, f); tx.insert('flat_tile', { id: tileId(sid, i, j), space_id: sid, i, j, data }); }
      for (const [kind, mid, n, data] of start.made ?? []) tx.insert('flat_tile', { id: `${id}#${kind}#${mid}`, space_id: `${id}#${kind}`, i: n, j: 0, data });
      for (const [which, n, head, data] of start.cities ?? []) tx.insert('flat_chunk', { id: `${id}#town#${which}`, space_id: `${id}#town`, i: 0, j: n, head, data });
      let seq = tx.world.nextSeq('flat_thing');
      for (const [layer, kind, name, props, geom] of start.things) tx.insert('flat_thing', { id: newId('ft'), space_id: id, layer, kind, name, props, geom, created_seq: seq++ });
      for (const [i, j, head, data] of start.chunks) tx.insert('flat_chunk', { id: chunkId(id, i, j), space_id: id, i, j, head, data });
      return id;
    }).diffs;
  } catch (e) { world.applyDiffs(invertDiffs(made.diffs)); throw e; }
  return { label: `Create flat map "${o.name}"${o.startName ? `: ${o.startName}` : ''}`, diffs: [...made.diffs, ...rest], result: id };
}
