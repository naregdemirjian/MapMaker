// Send to… a game engine (D638, flat maps' later step 7b): a Tiled map (the map's picture as an image layer, the
// things on it as objects by kind with their names, heights and years), a 16-bit height picture of the ground (and
// the same as raw numbers), and a mask for each kind of land. Godot and Unity read Tiled maps through their
// importers; Unreal and Unity make terrains of the heights. Everything here is plain data (drawn by `flat-send.ts`).
import type { World } from '../world-model/world.ts';
import { flatOf, flatIn, frameOf, seaIn, eachThing, shownThing, standsIn, unitOf, type FlatSettings, type Thing } from '../domain/flat.ts';
import { useKinds, coverOf, roadClass } from '../domain/flat-kinds.ts';
import { heightsOf, heightAt, type Heights } from '../domain/flat-ground.ts';
import { riverOutline } from '../domain/flat-things.ts';
import { flatLayers, type GpkgLayer } from '../domain/flat-gpkg.ts';
import type { TiledLayer, TiledMap, TiledObject, TiledProperty } from '../export/game.ts';

/** The height picture's sizes offered: the ground's own cells, or a square of the sizes Unreal and Unity like best. */
export const GAME_HEIGHTS: Array<{ id: number; name: string }> = [
  { id: 0, name: 'As the ground is kept' },
  { id: 1009, name: '1,009 square (Unreal)' }, { id: 2017, name: '2,017 square (Unreal)' }, { id: 4033, name: '4,033 square (Unreal)' },
  { id: 1025, name: '1,025 square (Unity)' }, { id: 2049, name: '2,049 square (Unity)' }, { id: 4097, name: '4,097 square (Unity)' },
];

/** A flat map as a game sees it: the map alone, without the sheet round it (no frame, title or margin). */
export const gameFlat = <T extends Pick<FlatSettings, 'sheet'>>(f: T): T => ({ ...f, sheet: { ...f.sheet, on: false } });

/** The ground's heights for a game: 16-bit values from the lowest (0) to the highest (65,535), and how to read them. */
export interface GameHeights {
  width: number; height: number; values: Uint16Array;
  /** The heights black and white stand for, metres. */
  min: number; max: number;
  /** Metres from one pixel's middle to the next, east and south. */
  spacing: [number, number];
}

/**
 * The heights as a picture: `size` 0 gives the ground's own cells, one pixel each (exact); a size N gives N × N
 * pixels whose corners lie on the map's corners (as a terrain's vertices), read from the ground between its cells.
 */
export function gameHeights(hs: Heights, f: Pick<FlatSettings, 'width' | 'height' | 'at'>, size: number): GameHeights {
  let w: number, h: number, at: (c: number, r: number) => number, spacing: [number, number];
  if (!size) {
    // (D8064: where the map's size was changed its ground is read a little beyond the frame: here the frame's own cells.)
    const [fw, , , fn] = frameOf(f), own = hs.c0 !== undefined, c0 = own ? Math.max(0, Math.round((fw - hs.x0) / hs.cell)) : 0, r0 = own ? Math.max(0, Math.round((hs.y0 - fn) / hs.cell)) : 0;
    w = own ? Math.min(hs.cols - c0, Math.ceil(f.width / hs.cell - 1e-6)) : hs.cols; h = own ? Math.min(hs.rows - r0, Math.ceil(f.height / hs.cell - 1e-6)) : hs.rows;
    at = (c, r) => hs.h[(r + r0) * hs.cols + c + c0]; spacing = [hs.cell, hs.cell];
  }
  else {
    w = h = size;
    const sx = f.width / (size - 1), sy = f.height / (size - 1), [w0, , , n0] = frameOf(f);
    at = (c, r) => heightAt(hs, w0 + c * sx, n0 - r * sy);
    spacing = [sx, sy];
  }
  const m = new Float32Array(w * h);
  let lo = Infinity, hi = -Infinity;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const v = at(c, r); m[r * w + c] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
  const span = hi - lo, values = new Uint16Array(w * h);
  if (span > 1e-6) for (let i = 0; i < m.length; i++) values[i] = Math.round(((m[i] - lo) / span) * 65535);
  return { width: w, height: h, values, min: lo, max: span > 1e-6 ? hi : lo, spacing };
}

/** Unreal's numbers for a landscape made of these heights: scale X, Y, Z and the landscape's height, centimetres. */
export function unrealScale(g: GameHeights): { x: number; y: number; z: number; locationZ: number } {
  // (Unreal reads a value v as (v − 32,768) / 128 × the Z scale, centimetres above the landscape's place.)
  const span = g.max - g.min;
  return { x: g.spacing[0] * 100, y: g.spacing[1] * 100, z: span > 0 ? (span * 100 * 128) / 65535 : 100, locationZ: (g.min + (span * 32768) / 65535) * 100 };
}

// ------------------------------------------------------------------------------------------------ masks

/** A mask: a kind of land and the shapes where it lies (plan metres); `sea` also marks the ground below the sea. */
export interface GameMask { name: string; rings: number[][]; lines: Array<{ geom: number[]; width: number }>; sea?: number }

/**
 * A mask for each kind of land on the map (what stands in `year` and is shown): each land cover by its name, the
 * water (lakes, rivers between their banks and the sea), and the roads and paths (not walls or hedges).
 */
export function gameMasks(world: World, spaceId: string, year: number | null): GameMask[] {
  useKinds(world);
  const f = flatIn(flatOf(world.get('map_space', spaceId)), year);
  if (!f) return [];
  const by = new Map<string, GameMask>();
  const mask = (name: string) => { let m = by.get(name); if (!m) by.set(name, (m = { name, rings: [], lines: [] })); return m; };
  const water = 'Water', roads = 'Roads and paths';
  eachThing(world, spaceId, (t: Thing) => {
    if (!shownThing(f, t) || !standsIn(t, year)) return;
    if (t.kind === 'area' && t.geom.length >= 6) mask(coverOf(t.props.cover).name).rings.push(t.geom);
    else if (t.kind === 'lake' && t.geom.length >= 6) mask(water).rings.push(t.geom);
    else if (t.kind === 'river' && t.geom.length >= 4) mask(water).rings.push(riverOutline(t));
    else if (t.kind === 'road' && t.geom.length >= 4) {
      const k = roadClass(t.props.cls);
      if (k.style !== 'wall' && k.style !== 'hedge') mask(roads).lines.push({ geom: t.geom, width: Number(t.props.width ?? k.width) || k.width });
    }
  });
  const hs = f.ground ? heightsOf(world, spaceId, year) : null;
  if (f.ground && hs) { const sea = seaIn(f.ground, year); if (hs.min < sea) mask(water).sea = sea; }
  const order = (m: GameMask) => (m.name === water ? 1 : m.name === roads ? 2 : 0);
  return [...by.values()].sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

// ------------------------------------------------------------------------------------------------ the Tiled map

/** A name fit for a file: letters, digits, spaces and dashes. */
export const gameFile = (s: string) => s.replace(/[^\w\- ]+/g, ' ').replace(/\s+/g, ' ').trim() || 'map';

/** The things on the map as Tiled object layers, a layer for each kind (as the GeoPackage has them), in pixels of a picture `w` wide. */
export function gameObjects(world: World, spaceId: string, year: number | null, w: number): { layers: Array<TiledLayer & { kind: 'objects' }>; things: number } {
  const f = flatOf(world.get('map_space', spaceId))!, k = w / f.width, [fw, , , fn] = frameOf(f);
  let gl: GpkgLayer[] = [];
  try { gl = flatLayers(world, spaceId, year).layers; }
  catch (e) { if (/too many|more than/i.test((e as Error).message)) throw new Error('This map has too many things for one game map. Hide the layers a game does not need and send again.'); }
  const hs = f.ground ? heightsOf(world, spaceId, year) : null;
  let things = 0;
  const layers = gl.filter((l) => !l.name.startsWith('Ground:')).map((l) => {
    const kindAt = l.columns.findIndex((c) => c.name === 'kind'), nameAt = l.columns.findIndex((c) => c.name === 'name');
    const typeOf = l.name.includes(': ') ? l.name.slice(l.name.indexOf(': ') + 2).replace(/s$/, '') : l.name.replace(/s$/, '');
    const objects: TiledObject[] = l.rows.map((r) => {
      const pts: number[] = [];
      for (let i = 0; i + 1 < r.geom.length; i += 2) pts.push((r.geom[i] - fw) * k, (fn - r.geom[i + 1]) * k);
      const props: TiledProperty[] = [];
      l.columns.forEach((c, i) => {
        const v = r.values[i];
        if (i === nameAt || i === kindAt || v === null || v === undefined || v === '') return;
        props.push(c.type === 'TEXT' ? { name: c.name, type: 'string', value: String(v) } : { name: c.name, type: c.type === 'INTEGER' ? 'int' : 'float', value: c.type === 'INTEGER' ? Math.round(Number(v)) : Number(v) });
      });
      if (hs) {
        // (The ground's height under it, at the middle of its corners: where a game sets it down.)
        let sx = 0, sy = 0, n = 0;
        for (let i = 0; i + 1 < r.geom.length; i += 2) { sx += r.geom[i]; sy += r.geom[i + 1]; n++; }
        props.push({ name: 'ground_m', type: 'float', value: Math.round(heightAt(hs, sx / n, sy / n) * 100) / 100 });
      }
      things++;
      const name = nameAt >= 0 && r.values[nameAt] !== null ? String(r.values[nameAt]) : '';
      const type = kindAt >= 0 && r.values[kindAt] !== null ? String(r.values[kindAt]) : typeOf;
      return { name, type, shape: l.shape === 'POLYGON' ? 'polygon' : l.shape === 'LINESTRING' ? 'polyline' : 'point', points: pts, properties: props };
    });
    return { kind: 'objects' as const, name: l.name, objects, visible: true };
  });
  return { layers, things };
}

/** The whole Tiled map: the picture, the objects, the masks (hidden) and what the map's numbers are. */
export function gameMap(o: { world: World; spaceId: string; year: number | null; width: number; height: number; picture: string; masks: Array<{ name: string; file: string }>; heights: GameHeights | null; objects: Array<TiledLayer & { kind: 'objects' }> }): TiledMap {
  const sp = o.world.get('map_space', o.spaceId)!, f = flatOf(sp)!, u = unitOf(f);
  const props: TiledProperty[] = [
    { name: 'made_with', type: 'string', value: 'Map Maker' },
    { name: 'map_width_m', type: 'float', value: f.width }, { name: 'map_height_m', type: 'float', value: f.height },
    { name: 'metres_per_pixel', type: 'float', value: f.width / o.width },
    { name: 'unit', type: 'string', value: u.name },
  ];
  if (o.year !== null) props.push({ name: 'year', type: 'int', value: o.year });
  if (f.ground) props.push({ name: 'sea_level_m', type: 'float', value: seaIn(f.ground, o.year) });
  if (o.heights) props.push({ name: 'heights_file', type: 'string', value: 'heights.png' }, { name: 'heights_min_m', type: 'float', value: round3(o.heights.min) }, { name: 'heights_max_m', type: 'float', value: round3(o.heights.max) });
  const layers: TiledLayer[] = [{ kind: 'image', name: 'Map', image: o.picture, width: o.width, height: o.height, visible: true }, ...o.objects];
  if (o.masks.length) layers.push({ kind: 'group', name: 'Masks', visible: false, layers: o.masks.map((m) => ({ kind: 'image' as const, name: m.name, image: m.file, width: o.width, height: o.height, visible: false })) });
  // (Tiles that fit the picture exactly, so the map is the picture's size in Tiled and the engines.)
  const tile = [32, 30, 25, 24, 20, 16, 15, 12, 10, 8, 6, 5, 4, 3, 2, 1].find((t) => o.width % t === 0 && o.height % t === 0)!;
  return { width: o.width, height: o.height, tile, properties: props, layers };
}
const round3 = (v: number) => Math.round(v * 1000) / 1000;
const n = (v: number, d = 2) => v.toLocaleString('en', { maximumFractionDigits: d });

/** The note that goes beside: what each file is and how each engine takes it, in plain words. */
export function gameNotes(o: { title: string; name: string; width: number; height: number; mpp: number; heights: GameHeights | null; masks: Array<{ name: string; file: string }>; things: number; made?: Date }): string {
  const g = o.heights, L: string[] = [];
  L.push(`"${o.title}" for game engines, made with Map Maker${o.made ? ` on ${o.made.toISOString().slice(0, 10)}` : ''}.`, '');
  L.push('WHAT IS HERE');
  L.push(`- ${o.name}.tmx and ${o.name}.tmj: a Tiled map (the same map in Tiled's two forms). The map's picture is its first layer;`);
  L.push(`  then ${n(o.things, 0)} things as objects, a layer for each kind, with their names, heights and years; the masks as hidden layers.`);
  L.push(`- ${o.name}.png: the map's picture, ${n(o.width, 0)} x ${n(o.height, 0)} pixels, ${n(o.mpp)} m a pixel.`);
  if (g) {
    L.push(`- heights.png: the ground's heights, a 16-bit grey picture, ${n(g.width, 0)} x ${n(g.height, 0)} pixels, ${n(g.spacing[0])} x ${n(g.spacing[1])} m apart.`);
    L.push(`  Black is ${n(g.min)} m, white ${n(g.max)} m: height = ${n(g.min)} + value / 65535 x ${n(g.max - g.min)} m.`);
    L.push('- heights.raw: the same numbers as raw 16-bit (byte order Windows / little-endian), for Unity.');
  } else L.push('- No heights: this map has no ground of its own.');
  if (o.masks.length) L.push(`- masks/: a picture for each kind of land, white where it lies, the map's picture's size: ${o.masks.map((m) => m.name).join(', ')}.`);
  L.push(`- ${o.name}.where.json: which metres each pixel shows (for bringing changes back into Map Maker).`, '');
  L.push('GODOT');
  L.push(`- Add a Tiled importer from the Asset Library (YATI, or Tiled Map Importer), then put this folder in the project and open ${o.name}.tmx.`);
  if (g) L.push(`- Ground in 3D: with the Terrain3D add-on, import heights.png with its height from ${n(g.min)} to ${n(g.max)} m.`);
  L.push('', 'UNITY');
  L.push(`- SuperTiled2Unity imports ${o.name}.tmx: put this folder under Assets.`);
  if (g) {
    L.push(`- Ground: make a Terrain, then Terrain Settings > Import Raw... > heights.raw: Depth 16 bit, Width ${g.width}, Height ${g.height}, Byte Order Windows,`);
    L.push(`  Terrain Size ${n(g.spacing[0] * (g.width - 1))} x ${n(g.max - g.min)} x ${n(g.spacing[1] * (g.height - 1))} m; set the Terrain's Y to ${n(g.min)}.${g.width === g.height && [513, 1025, 2049, 4097].includes(g.width) ? '' : ' (Unity wants 513, 1,025, 2,049 or 4,097 square: send again with one of the Unity sizes.)'}`);
    const u = unrealScale(g);
    L.push('', 'UNREAL');
    L.push('- Landscape mode > Manage > New > Import from File > heights.png.');
    L.push(`- Scale X ${n(u.x, 3)}, Y ${n(u.y, 3)}, Z ${n(u.z, 3)}; the Landscape's Location Z ${n(u.locationZ, 1)} (centimetres), so the heights come out true.`);
    L.push(`- Lay ${o.name}.png over it as a texture, the masks as layer weights (Import from File on each layer).${[1009, 2017, 4033, 8129].includes(g.width) && g.width === g.height ? '' : ' (Unreal likes 1,009, 2,017 or 4,033 square best: send again with one of the Unreal sizes.)'}`);
  }
  return L.join('\n') + '\n';
}
