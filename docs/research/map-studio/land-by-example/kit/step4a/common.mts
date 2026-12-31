// Step 4A's tools (D4045 on): what the scripts here share. A kept planet's plate history read outside the app, its
// lines, and pictures with lines drawn over them.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { decodeFoundation, type Foundation } from '../../../../../../src/planet/foundation.ts';
import { featuresOf, LINE, POINT, type FeatureHistory, type Features } from '../../../../../../src/planet/tectonics/features.ts';
import { meshAt, type Mesh } from '../../../../../../src/planet/mesh/icosphere.ts';
import { picture, png } from '../step1/view.mts';

export { LINE, POINT };
/** A kept project's planet: its foundation (the newest in the project's folder), its mesh and its lines and points. */
export async function planetOf(keep: string): Promise<{ foundation: Foundation; mesh: Mesh; features: Features; history: FeatureHistory & Record<string, any> }> {
  const dirs = readdirSync(keep).filter((f) => f.endsWith('.mapmaker')).map((f) => join(keep, f, 'foundations'));
  const files = dirs.flatMap((d) => { try { return readdirSync(d).filter((f) => f.endsWith('.mmf')).map((f) => join(d, f)); } catch { return []; } }).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (!files.length) throw new Error(`No planet's foundation in ${keep}`);
  const foundation = await decodeFoundation(new Uint8Array(readFileSync(files[0])), (b) => new Uint8Array(inflateSync(b)));
  const mesh = meshAt(foundation.level), history = foundation.products.tectonics as unknown as FeatureHistory & Record<string, any>;
  return { foundation, mesh, features: featuresOf(history, mesh), history };
}

export const lonLat = (x: number, y: number, z: number): [number, number] => [(Math.atan2(y, x) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI];
export const unit = (lon: number, lat: number): [number, number, number] => { const lo = (lon * Math.PI) / 180, la = (lat * Math.PI) / 180; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };

/** Lines as lists of unit vectors, each with its kind (LINE), rate (mm a year) and, for a trench, the side its upper plate is on (1 left, −1 right). */
export interface Line { kind: number; rate: number; side: number; slabAge: number; pts: Array<[number, number, number]> }
export function linesOf(f: Features): Line[] {
  const out: Line[] = [];
  for (let i = 0; i + 1 < f.lineStart.length; i++) {
    const pts: Array<[number, number, number]> = [];
    for (let k = f.lineStart[i]; k < f.lineStart[i + 1]; k++) pts.push([f.lineXyz[3 * k], f.lineXyz[3 * k + 1], f.lineXyz[3 * k + 2]]);
    out.push({ kind: f.lineKind[i], rate: f.lineRate[i], side: f.lineSide[i], slabAge: f.lineSlabAge[i], pts });
  }
  return out;
}

/** A whole ball's heights (longitude and latitude, `W` × `H`, metres) as a picture by the app's own colours and light, `w` wide. */
export function worldPicture(h: ArrayLike<number>, W: number, H: number, w = 2048): { px: Uint8Array; w: number; h: number } {
  const hh = w / 2, z = new Float32Array(w * hh), k = W / w;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) { let s = 0; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) s += h[(j * k + b) * W + i * k + a]; z[j * w + i] = s / (k * k); }
  const m = (Math.PI * 6371000) / hh;
  return { px: picture(z, w, hh, (j) => m * Math.max(0.05, Math.cos(((90 - ((j + 0.5) * 180) / hh) * Math.PI) / 180)), m, 0), w, h: hh };
}
export const COLOUR: Record<number, [number, number, number]> = { [LINE.ridge]: [235, 235, 235], [LINE.rift]: [255, 214, 64], [LINE.trench]: [255, 60, 220], [LINE.collision]: [255, 40, 40], [LINE.transform]: [150, 150, 150] };
/** A dot of a colour on a longitude and latitude picture. */
export function dot(px: Uint8Array, w: number, h: number, lon: number, lat: number, c: readonly number[], r = 1): void {
  const x = Math.round(((lon + 180) / 360) * w - 0.5), y = Math.round(((90 - lat) / 180) * h - 0.5);
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (a * a + b * b > r * r + 1) continue; const i = (((x + a) % w) + w) % w, j = y + b; if (j < 0 || j >= h) continue; px[3 * (j * w + i)] = c[0]; px[3 * (j * w + i) + 1] = c[1]; px[3 * (j * w + i) + 2] = c[2]; }
}
/** A line through unit vectors drawn on a longitude and latitude picture, a dot every few kilometres; `tick`: small marks to that side (1 left, −1 right). */
export function drawLine(px: Uint8Array, w: number, h: number, pts: ArrayLike<ArrayLike<number>>, c: readonly number[], r = 1, tick = 0): void {
  let along = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], d = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), n = Math.max(1, Math.ceil((d * 6371) / 8));
    for (let q = 0; q < n; q++) {
      const t = q / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], l = Math.hypot(p[0], p[1], p[2]);
      dot(px, w, h, ...lonLat(p[0] / l, p[1] / l, p[2] / l), c, r);
      along += (d * 6371) / n;
      if (tick && along > 150) {
        along = 0;
        const left = [p[1] * (b[2] - a[2]) - p[2] * (b[1] - a[1]), p[2] * (b[0] - a[0]) - p[0] * (b[2] - a[2]), p[0] * (b[1] - a[1]) - p[1] * (b[0] - a[0])], ll = Math.hypot(left[0], left[1], left[2]) || 1;
        for (let s = 1; s <= 6; s++) { const e = (tick * s * 15) / 6371, v = [p[0] / l + (left[0] / ll) * e, p[1] / l + (left[1] / ll) * e, p[2] / l + (left[2] / ll) * e], vl = Math.hypot(v[0], v[1], v[2]); dot(px, w, h, ...lonLat(v[0] / vl, v[1] / vl, v[2] / vl), c, r); }
      }
    }
  }
}
export { png };
