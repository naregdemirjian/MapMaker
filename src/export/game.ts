// Files for game engines (D638): grey PNGs of 8 or 16 bits a pixel (a height picture, masks), raw 16-bit heights, and
// a Tiled map (TMX and its JSON twin) of an image layer and object layers. No library: the PNG's deflate is the
// browser's own (CompressionStream, also in Node), so the same code runs in the app and in the tests.

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(b: Uint8Array, from: number, to: number): number {
  let c = 0xffffffff;
  for (let i = from; i < to; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}
async function deflate(raw: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([raw as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * A greyscale PNG: `values` row by row from the top, 8 bits (0 to 255) or 16 bits (0 to 65,535) a pixel, each row
 * filtered by its left neighbour ("Sub").
 */
export async function greyPng(width: number, height: number, values: Uint8Array | Uint16Array, bits: 8 | 16): Promise<Uint8Array> {
  if (values.length !== width * height) throw new Error(`Expected ${width * height} values, got ${values.length}`);
  const bpp = bits / 8, stride = width * bpp, raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const o = y * (stride + 1);
    raw[o] = 1;
    if (bits === 8) for (let x = 0; x < width; x++) raw[o + 1 + x] = (values[y * width + x] - (x ? values[y * width + x - 1] : 0)) & 0xff;
    else for (let x = 0; x < width; x++) {
      const v = values[y * width + x], p = x ? values[y * width + x - 1] : 0;
      raw[o + 1 + 2 * x] = ((v >> 8) - (p >> 8)) & 0xff;
      raw[o + 2 + 2 * x] = ((v & 0xff) - (p & 0xff)) & 0xff;
    }
  }
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width); dv.setUint32(4, height);
  ihdr[8] = bits; ihdr[9] = 0; // greyscale
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', await deflate(raw)), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** The same 16-bit values as a raw file, little-endian, no header (Unity's "Import Raw…", byte order Windows). */
export function raw16(values: Uint16Array): Uint8Array {
  const out = new Uint8Array(values.length * 2);
  for (let i = 0; i < values.length; i++) { out[2 * i] = values[i] & 0xff; out[2 * i + 1] = values[i] >> 8; }
  return out;
}

// ------------------------------------------------------------------------------------------------ Tiled

export type TiledValue = string | number | boolean;
export interface TiledProperty { name: string; type: 'string' | 'int' | 'float' | 'bool'; value: TiledValue }
/** An object: its pixel place; a polygon or a line by its points (pixels, from the map's top left), or a point. */
export interface TiledObject { name: string; type: string; shape: 'polygon' | 'polyline' | 'point'; points: number[]; properties: TiledProperty[] }
export type TiledLayer =
  | { kind: 'image'; name: string; image: string; width: number; height: number; visible: boolean }
  | { kind: 'objects'; name: string; objects: TiledObject[]; visible: boolean }
  | { kind: 'group'; name: string; layers: TiledLayer[]; visible: boolean };
export interface TiledMap { width: number; height: number; tile: number; properties: TiledProperty[]; layers: TiledLayer[] }

/** Tiled's file version written (1.10: objects' classes as "type", read by Tiled 1.0 on and by the engines' importers). */
export const TILED_VERSION = '1.10';
const r2 = (v: number) => Math.round(v * 100) / 100;
const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

/** Ids as Tiled gives them: layers and objects each counted from 1, in the order written. */
function numbered(m: TiledMap): { layer: Map<TiledLayer, number>; object: Map<TiledObject, number>; nextLayer: number; nextObject: number } {
  const layer = new Map<TiledLayer, number>(), object = new Map<TiledObject, number>();
  let l = 0, o = 0;
  const walk = (ls: TiledLayer[]) => { for (const x of ls) { layer.set(x, ++l); if (x.kind === 'group') walk(x.layers); else if (x.kind === 'objects') for (const ob of x.objects) object.set(ob, ++o); } };
  walk(m.layers);
  return { layer, object, nextLayer: l + 1, nextObject: o + 1 };
}
const mapSize = (m: TiledMap) => [Math.max(1, Math.ceil(m.width / m.tile)), Math.max(1, Math.ceil(m.height / m.tile))];

/** The map as Tiled's XML (TMX). */
export function tmxOf(m: TiledMap): string {
  const ids = numbered(m), [cols, rows] = mapSize(m), out: string[] = [];
  const props = (ps: TiledProperty[], pad: string) => {
    if (!ps.length) return;
    out.push(`${pad}<properties>`);
    for (const p of ps) out.push(`${pad} <property name="${xml(p.name)}"${p.type === 'string' ? '' : ` type="${p.type}"`} value="${xml(String(p.value))}"/>`);
    out.push(`${pad}</properties>`);
  };
  const layer = (l: TiledLayer, pad: string) => {
    const vis = l.visible ? '' : ' visible="0"', id = ids.layer.get(l)!;
    if (l.kind === 'image') { out.push(`${pad}<imagelayer id="${id}" name="${xml(l.name)}"${vis}>`, `${pad} <image source="${xml(l.image)}" width="${l.width}" height="${l.height}"/>`, `${pad}</imagelayer>`); return; }
    if (l.kind === 'group') { out.push(`${pad}<group id="${id}" name="${xml(l.name)}"${vis}>`); for (const c of l.layers) layer(c, pad + ' '); out.push(`${pad}</group>`); return; }
    out.push(`${pad}<objectgroup id="${id}" name="${xml(l.name)}"${vis}>`);
    for (const o of l.objects) {
      const x0 = o.points[0], y0 = o.points[1];
      out.push(`${pad} <object id="${ids.object.get(o)}"${o.name ? ` name="${xml(o.name)}"` : ''}${o.type ? ` type="${xml(o.type)}"` : ''} x="${r2(x0)}" y="${r2(y0)}">`);
      props(o.properties, pad + '  ');
      if (o.shape === 'point') out.push(`${pad}  <point/>`);
      else { const pts: string[] = []; for (let i = 0; i + 1 < o.points.length; i += 2) pts.push(`${r2(o.points[i] - x0)},${r2(o.points[i + 1] - y0)}`); out.push(`${pad}  <${o.shape} points="${pts.join(' ')}"/>`); }
      out.push(`${pad} </object>`);
    }
    out.push(`${pad}</objectgroup>`);
  };
  out.push('<?xml version="1.0" encoding="UTF-8"?>');
  out.push(`<map version="${TILED_VERSION}" orientation="orthogonal" renderorder="right-down" width="${cols}" height="${rows}" tilewidth="${m.tile}" tileheight="${m.tile}" infinite="0" nextlayerid="${ids.nextLayer}" nextobjectid="${ids.nextObject}">`);
  props(m.properties, ' ');
  for (const l of m.layers) layer(l, ' ');
  out.push('</map>');
  return out.join('\n') + '\n';
}

/** The same map as Tiled's JSON (TMJ). */
export function tmjOf(m: TiledMap): string {
  const ids = numbered(m), [cols, rows] = mapSize(m);
  const props = (ps: TiledProperty[]) => (ps.length ? { properties: ps.map((p) => ({ name: p.name, type: p.type, value: p.value })) } : {});
  const layer = (l: TiledLayer): Record<string, unknown> => {
    const base = { id: ids.layer.get(l)!, name: l.name, visible: l.visible, opacity: 1, x: 0, y: 0 };
    if (l.kind === 'image') return { ...base, type: 'imagelayer', image: l.image, imagewidth: l.width, imageheight: l.height, offsetx: 0, offsety: 0, repeatx: false, repeaty: false };
    if (l.kind === 'group') return { ...base, type: 'group', layers: l.layers.map(layer) };
    return {
      ...base, type: 'objectgroup', draworder: 'topdown',
      objects: l.objects.map((o) => {
        const x0 = o.points[0], y0 = o.points[1], rel: Array<{ x: number; y: number }> = [];
        if (o.shape !== 'point') for (let i = 0; i + 1 < o.points.length; i += 2) rel.push({ x: r2(o.points[i] - x0), y: r2(o.points[i + 1] - y0) });
        return { id: ids.object.get(o)!, name: o.name, type: o.type, x: r2(x0), y: r2(y0), width: 0, height: 0, rotation: 0, visible: true, ...(o.shape === 'point' ? { point: true } : { [o.shape]: rel }), ...props(o.properties) };
      }),
    };
  };
  return JSON.stringify({
    type: 'map', version: TILED_VERSION, orientation: 'orthogonal', renderorder: 'right-down', infinite: false, compressionlevel: -1,
    width: cols, height: rows, tilewidth: m.tile, tileheight: m.tile, nextlayerid: ids.nextLayer, nextobjectid: ids.nextObject,
    ...props(m.properties), tilesets: [], layers: m.layers.map(layer),
  }, null, 1) + '\n';
}
