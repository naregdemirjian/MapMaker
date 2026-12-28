// A flat map as a 3D file (D425): glTF 2.0, one text file with its numbers inside. Buildings raised to their
// heights from the ground and their levels, lines as ribbons of their width (walls and other lines with a height
// stand up), areas and water as flat sheets, the ground from its heights, the sea. Every kind is a mesh of its own
// under the kind's name, in the kind's colour, so that Blender, Houdini, Unreal and Unity show the user's own
// kinds. Metres; y is up, x east, north is -z (glTF's way). Only what stands in the year asked and is shown.
import type { World } from '../world-model/world.ts';
import { flatOf, frameOf, flatIn, eachThingIn, shownThing, standsIn, type Thing } from './flat.ts';
import { heightsOf, heightAt, planX, planY, type Heights } from './flat-ground.ts';
import { fineWindow } from './flat-grown.ts';
import { useKinds, roadClass, coverOf, buildingClass, heightOf, levelOf } from './flat-kinds.ts';
import { riverOutline, densify } from './flat-things.ts';

/** A building whose height is not known stands this high in the file, metres (as in the side view). */
export const UNKNOWN_HEIGHT = 4;
/** More buildings than this are not written in one file. */
export const GLTF_MOST = 250_000;
/** The ground is written with at most this many heights along its longer side. */
const GROUND_MOST = 400;

class Mesh {
  pos: number[] = []; nor: number[] = []; idx: number[] = [];
  name: string; colour: string; twoSided: boolean;
  constructor(name: string, colour: string, twoSided: boolean) { this.name = name; this.colour = colour; this.twoSided = twoSided; }
  /** A corner: where (plan x, height, plan y) and which way its face looks (plan x, up, plan y). */
  v(x: number, h: number, y: number, nx: number, nh: number, ny: number): number { this.pos.push(x, h, -y); this.nor.push(nx, nh, -ny); return this.pos.length / 3 - 1; }
  tri(a: number, b: number, c: number): void { this.idx.push(a, b, c); }
}

const signedArea = (g: number[]) => { let a = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) a += g[j] * g[i + 1] - g[i] * g[j + 1]; return a / 2; };
/** A ring's corners counter-clockwise, without a closing repeat or doubled corners. */
function ringOf(g: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < g.length; i += 2) { const n = out.length; if (n && Math.abs(out[n - 2] - g[i]) < 1e-6 && Math.abs(out[n - 1] - g[i + 1]) < 1e-6) continue; out.push(g[i], g[i + 1]); }
  if (out.length >= 4 && Math.abs(out[0] - out[out.length - 2]) < 1e-6 && Math.abs(out[1] - out[out.length - 1]) < 1e-6) out.length -= 2;
  if (signedArea(out) < 0) { const r: number[] = []; for (let i = out.length - 2; i >= 0; i -= 2) r.push(out[i], out[i + 1]); return r; }
  return out;
}
/** A counter-clockwise ring cut into triangles (ears cut off one by one): the corners' numbers, three by three. */
export function earClip(g: number[]): number[] {
  const n = g.length / 2, out: number[] = [];
  if (n < 3) return out;
  const left = Array.from({ length: n }, (_, i) => i);
  const cross = (a: number, b: number, c: number) => (g[b * 2] - g[a * 2]) * (g[c * 2 + 1] - g[a * 2 + 1]) - (g[b * 2 + 1] - g[a * 2 + 1]) * (g[c * 2] - g[a * 2]);
  const inside = (p: number, a: number, b: number, c: number) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = n * n + 8;
  while (left.length > 3 && guard-- > 0) {
    let cut = false;
    for (let k = 0; k < left.length; k++) {
      const a = left[(k + left.length - 1) % left.length], b = left[k], c = left[(k + 1) % left.length];
      if (cross(a, b, c) <= 1e-9) continue;
      let ear = true;
      for (const p of left) { if (p !== a && p !== b && p !== c && inside(p, a, b, c)) { ear = false; break; } }
      if (!ear) continue;
      out.push(a, b, c); left.splice(k, 1); cut = true; break;
    }
    // (A ring that crosses itself or lies in a line: the rest as a fan, so that nothing is left out.)
    if (!cut) break;
  }
  for (let k = 1; k + 1 < left.length; k++) out.push(left[0], left[k], left[k + 1]);
  return out;
}

const hex = (c: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim()) ?? /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c.trim());
  if (!m) return [0.7, 0.7, 0.7];
  const s = m.length === 2 ? m[1] : m[1] + m[1] + m[2] + m[2] + m[3] + m[3];
  // (glTF's colours are linear light.)
  return [0, 2, 4].map((i) => Math.pow(parseInt(s.slice(i, i + 2), 16) / 255, 2.2)) as [number, number, number];
};
function base64(bytes: Uint8Array): string {
  const B = (globalThis as { Buffer?: { from(b: Uint8Array): { toString(e: string): string } } }).Buffer;
  if (B) return B.from(bytes).toString('base64');
  let s = '';
  // (Three bytes are four letters: pieces of a length that three divides join without padding between them.)
  for (let i = 0; i < bytes.length; i += 0x8001 * 3) s += btoa(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8001 * 3) as unknown as number[]));
  return s;
}

export interface Flat3D {
  /** The .gltf file's text. */
  text: string;
  buildings: number; lines: number; areas: number; waters: number;
  /** Of the buildings: how many have no height of their own or their kind's (written `UNKNOWN_HEIGHT` high). */
  unknown: number;
  triangles: number;
  /** The meshes' names, as the 3D tools list them. */
  names: string[];
}

/**
 * The flat map as it stands in a year (null: every year's things), as a glTF file's text; with `box` (plan metres)
 * only the things that meet it, on that part of the ground.
 */
export function flatGltf(world: World, spaceId: string, year: number | null, box: readonly [number, number, number, number] | null = null): Flat3D {
  useKinds(world);
  const sp = world.get('map_space', spaceId), f = flatIn(flatOf(sp), year);
  if (!sp || !f) throw new Error('That is not a flat map.');
  const hs: Heights | null = f.ground ? heightsOf(world, spaceId, year) : null;
  const ground = (x: number, y: number) => (hs ? heightAt(hs, x, y) : 0);
  const zOf = new Map(f.levels.map((l) => [l.id, l.z]));
  const meshes = new Map<string, Mesh>();
  const mesh = (name: string, colour: string, twoSided = false) => { let m = meshes.get(name); if (!m) meshes.set(name, (m = new Mesh(name, colour, twoSided))); return m; };
  const out: Flat3D = { text: '', buildings: 0, lines: 0, areas: 0, waters: 0, unknown: 0, triangles: 0, names: [] };
  // A ring standing from `foot` to `top`: its walls looking outwards, its roof looking up.
  const prism = (m: Mesh, ring: number[], foot: number, top: number) => {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = ring[i * 2], ay = ring[i * 2 + 1], bx = ring[j * 2], by = ring[j * 2 + 1], L = Math.hypot(bx - ax, by - ay);
      if (L < 1e-6) continue;
      const nx = (by - ay) / L, ny = -(bx - ax) / L;
      const a0 = m.v(ax, foot, ay, nx, 0, ny), b0 = m.v(bx, foot, by, nx, 0, ny), b1 = m.v(bx, top, by, nx, 0, ny), a1 = m.v(ax, top, ay, nx, 0, ny);
      m.tri(a0, b0, b1); m.tri(a0, b1, a1);
    }
    const at = m.pos.length / 3;
    for (let i = 0; i < n; i++) m.v(ring[i * 2], top, ring[i * 2 + 1], 0, 1, 0);
    const t = earClip(ring);
    for (let i = 0; i < t.length; i += 3) m.tri(at + t[i], at + t[i + 1], at + t[i + 2]);
  };
  // A ring lying on the ground (each corner at the ground's height there, lifted a little), looking up.
  const sheet = (m: Mesh, ring: number[], lift: number, level?: number) => {
    const at = m.pos.length / 3;
    for (let i = 0; i < ring.length; i += 2) m.v(ring[i], (level ?? ground(ring[i], ring[i + 1])) + lift, ring[i + 1], 0, 1, 0);
    const t = earClip(ring);
    for (let i = 0; i < t.length; i += 3) m.tri(at + t[i], at + t[i + 1], at + t[i + 2]);
  };
  eachThingIn(world, spaceId, box, (t: Thing) => {
    if (!shownThing(f, t) || !standsIn(t, year)) return;
    const z = zOf.get(levelOf(f, t)) ?? 0;
    if (t.kind === 'building' && t.geom.length >= 6) {
      const ring = ringOf(t.geom);
      if (ring.length < 6) return;
      if (++out.buildings > GLTF_MOST) throw new Error(`More than ${GLTF_MOST.toLocaleString('en')} buildings: too many for one 3D file. Tick “Only the part of the map in view” (zoom in to the part first), or hide layers you do not need, and export again.`);
      const k = buildingClass(t.props.cls), h = heightOf(t);
      if (h === null) out.unknown++;
      let foot = Infinity, cx = 0, cy = 0;
      for (let i = 0; i < ring.length; i += 2) { foot = Math.min(foot, ground(ring[i], ring[i + 1])); cx += ring[i]; cy += ring[i + 1]; }
      const top = ground(cx / (ring.length / 2), cy / (ring.length / 2)) + z + Math.max(0.5, h ?? UNKNOWN_HEIGHT);
      prism(mesh(`Buildings: ${k.name}`, k.colour ?? '#c9b79c'), ring, foot + z, top);
    } else if (t.kind === 'road' && t.geom.length >= 4) {
      const k = roadClass(t.props.cls), half = Math.max(0.1, Number(t.props.width ?? k.width) / 2), h = heightOf(t);
      const g = hs ? densify(t.geom, Math.max(hs.cell * 2, 8)) : t.geom, n = g.length / 2;
      if (n < 2) return;
      out.lines++;
      const m = mesh(`Lines: ${k.name}`, k.fill, h === null);
      // (Its two edges, each corner pushed sideways from the line by half its width.)
      const left: number[] = [], right: number[] = [], hi: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = g[b * 2] - g[a * 2], dy = g[b * 2 + 1] - g[a * 2 + 1], L = Math.hypot(dx, dy) || 1;
        const px = -dy / L, py = dx / L, x = g[i * 2], y = g[i * 2 + 1];
        left.push(x + px * half, y + py * half); right.push(x - px * half, y - py * half); hi.push(ground(x, y) + z);
      }
      if (h === null) {
        const at = m.pos.length / 3;
        for (let i = 0; i < n; i++) { m.v(left[i * 2], hi[i] + 0.15, left[i * 2 + 1], 0, 1, 0); m.v(right[i * 2], hi[i] + 0.15, right[i * 2 + 1], 0, 1, 0); }
        for (let i = 0; i + 1 < n; i++) { const p = at + i * 2; m.tri(p + 1, p + 3, p + 2); m.tri(p + 1, p + 2, p); }
      } else {
        // (A wall, an aqueduct, a line with a height: a box along each stretch, from the ground to its top.)
        for (let i = 0; i + 1 < n; i++) {
          const ring = ringOf([right[i * 2], right[i * 2 + 1], right[i * 2 + 2], right[i * 2 + 3], left[i * 2 + 2], left[i * 2 + 3], left[i * 2], left[i * 2 + 1]]);
          if (ring.length >= 6) prism(m, ring, Math.min(hi[i], hi[i + 1]), Math.max(hi[i], hi[i + 1]) + Math.max(0.2, h));
        }
      }
    } else if (t.kind === 'area' && t.geom.length >= 6) {
      const k = coverOf(t.props.cover), ring = ringOf(t.geom);
      if (ring.length < 6) return;
      out.areas++;
      sheet(mesh(`Areas: ${k.name}`, k.fill, true), ring, 0.05 + z);
    } else if (t.kind === 'lake' && t.geom.length >= 6) {
      const ring = ringOf(t.geom);
      if (ring.length < 6) return;
      out.waters++;
      let low = Infinity;
      for (let i = 0; i < ring.length; i += 2) low = Math.min(low, ground(ring[i], ring[i + 1]));
      sheet(mesh('Water: Lakes', '#8fbfe6', true), ring, 0.1, typeof t.props.level === 'number' ? t.props.level : low);
    } else if (t.kind === 'river' && t.geom.length >= 4) {
      const ring = ringOf(riverOutline(t));
      if (ring.length < 6) return;
      out.waters++;
      sheet(mesh('Water: Rivers', '#8fbfe6', true), ring, 0.1);
    }
  });
  // The ground, from its heights (thinned to at most GROUND_MOST along the longer side), and the sea over it.
  if (hs && f.ground) {
    // (D8066) A part: at the finest cells its ground is kept at. A map whose size was changed: the ground in its frame.
    const part = box ?? (f.ground.origin ? frameOf(f) : null), hg = part ? fineWindow(hs, part) : hs;
    // (Of a part of the map: the ground under it, a cell more each way.)
    let c0 = 0, c1 = hg.cols - 1, r0 = 0, r1 = hg.rows - 1;
    if (part) {
      const xs: number[] = [], ys: number[] = [];
      for (let c = 0; c < hg.cols; c++) { const x = planX(hg, c); if (x >= part[0] - hg.cell && x <= part[2] + hg.cell) xs.push(c); }
      for (let r = 0; r < hg.rows; r++) { const y = planY(hg, r); if (y >= part[1] - hg.cell && y <= part[3] + hg.cell) ys.push(r); }
      if (xs.length >= 2 && ys.length >= 2) { c0 = xs[0]; c1 = xs[xs.length - 1]; r0 = ys[0]; r1 = ys[ys.length - 1]; }
    }
    const step = Math.max(1, Math.ceil(Math.max(c1 - c0 + 1, r1 - r0 + 1) / GROUND_MOST));
    const cs: number[] = [], rs: number[] = [];
    for (let c = c0; c <= c1; c += step) cs.push(c);
    if (cs[cs.length - 1] !== c1) cs.push(c1);
    for (let r = r0; r <= r1; r += step) rs.push(r);
    if (rs[rs.length - 1] !== r1) rs.push(r1);
    const m = mesh('Ground', '#d8d2b6'), at = m.pos.length / 3, W = cs.length, d = hg.cell * step;
    for (const r of rs) for (const c of cs) {
      const x = planX(hg, c), y = planY(hg, r);
      const gx = (heightAt(hg, x + d, y) - heightAt(hg, x - d, y)) / (2 * d), gy = (heightAt(hg, x, y + d) - heightAt(hg, x, y - d)) / (2 * d), L = Math.hypot(gx, gy, 1);
      m.v(x, heightAt(hg, x, y), y, -gx / L, 1 / L, -gy / L);
    }
    // (Rows run from north to south, columns from west to east.)
    for (let j = 0; j + 1 < rs.length; j++) for (let i = 0; i + 1 < W; i++) { const p = at + j * W + i; m.tri(p, p + W, p + W + 1); m.tri(p, p + W + 1, p + 1); }
    if (hs.min < f.ground.sea) {
      const s = mesh('Sea', '#7fb2de', true), fr = frameOf(f), lv = f.ground.sea;
      const x0 = box ? Math.max(fr[0], box[0]) : fr[0], x1 = box ? Math.min(fr[2], box[2]) : fr[2], y0 = box ? Math.max(fr[1], box[1]) : fr[1], y1 = box ? Math.min(fr[3], box[3]) : fr[3];
      const a = s.v(x0, lv, y0, 0, 1, 0), b = s.v(x1, lv, y0, 0, 1, 0), c = s.v(x1, lv, y1, 0, 1, 0), e = s.v(x0, lv, y1, 0, 1, 0);
      s.tri(a, b, c); s.tri(a, c, e);
    }
  }
  // The file: one buffer; for each mesh its corners, the way their faces look, and its triangles.
  const list = [...meshes.values()].filter((m) => m.idx.length);
  let size = 0;
  for (const m of list) size += m.pos.length * 4 + m.nor.length * 4 + m.idx.length * 4;
  const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
  const bufferViews: unknown[] = [], accessors: unknown[] = [], gmeshes: unknown[] = [], materials: unknown[] = [], nodes: unknown[] = [];
  let off = 0;
  for (const m of list) {
    const count = m.pos.length / 3, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    const p0 = off;
    for (let i = 0; i < m.pos.length; i++) { const v = Math.fround(m.pos[i]); view.setFloat32(off, v, true); off += 4; if (v < min[i % 3]) min[i % 3] = v; if (v > max[i % 3]) max[i % 3] = v; }
    const n0 = off;
    for (let i = 0; i < m.nor.length; i++) { view.setFloat32(off, m.nor[i], true); off += 4; }
    const i0 = off;
    for (let i = 0; i < m.idx.length; i++) { view.setUint32(off, m.idx[i], true); off += 4; }
    const bv = bufferViews.length, ac = accessors.length, k = gmeshes.length;
    bufferViews.push({ buffer: 0, byteOffset: p0, byteLength: n0 - p0, target: 34962 }, { buffer: 0, byteOffset: n0, byteLength: i0 - n0, target: 34962 }, { buffer: 0, byteOffset: i0, byteLength: off - i0, target: 34963 });
    accessors.push({ bufferView: bv, componentType: 5126, count, type: 'VEC3', min, max }, { bufferView: bv + 1, componentType: 5126, count, type: 'VEC3' }, { bufferView: bv + 2, componentType: 5125, count: m.idx.length, type: 'SCALAR' });
    materials.push({ name: m.name, pbrMetallicRoughness: { baseColorFactor: [...hex(m.colour), 1], metallicFactor: 0, roughnessFactor: 0.9 }, ...(m.twoSided ? { doubleSided: true } : {}) });
    gmeshes.push({ name: m.name, primitives: [{ attributes: { POSITION: ac, NORMAL: ac + 1 }, indices: ac + 2, material: k, mode: 4 }] });
    nodes.push({ name: m.name, mesh: k });
    out.triangles += m.idx.length / 3;
    out.names.push(m.name);
  }
  if (!list.length) throw new Error('Nothing on this map to write as 3D: no ground, and no building, line, area or water that is shown.');
  out.text = JSON.stringify({
    asset: { version: '2.0', generator: 'Map Maker' },
    extras: { map: sp.name, year, units: 'metres; y up, x east, north is -z', made_by: 'Map Maker' },
    scene: 0, scenes: [{ name: sp.name, nodes: nodes.map((_, i) => i) }], nodes, meshes: gmeshes, materials, accessors, bufferViews,
    buffers: [{ byteLength: size, uri: `data:application/octet-stream;base64,${base64(bytes)}` }],
  });
  return out;
}
