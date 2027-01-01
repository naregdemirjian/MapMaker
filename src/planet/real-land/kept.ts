// Land from the real Earth (Map Studio, D4040): a planet's pieces as they are kept with its relief (relief-map.ts, the
// last part of its file): enough to lay the same land again at any fineness, on any computer.
//
// Before it is deflated: a uint32 length and that many bytes of JSON ({ version, radiusKm, sizes, pieces: one list of
// numbers each }), then every piece's `own` (a byte a cell), then every piece's two factors as ten thousandths, each
// told by its difference from the one before it (low bytes, then high bytes: they pack well so).
import { FACTOR_N, OWN_N, type Piece } from './pieces.ts';
import type { Recipe } from './lay.ts';

const VERSION = 1, OWN = OWN_N * OWN_N, FACTOR = FACTOR_N * FACTOR_N, PARTS = 1e4;

export function packRecipe(r: Recipe): Uint8Array {
  const n = r.pieces.length, meta = new TextEncoder().encode(JSON.stringify({ version: VERSION, radiusKm: r.radiusKm, own: OWN_N, factor: FACTOR_N, pieces: r.pieces.map((p) => [...p.at, ...p.from, p.turn, p.mirror ? 1 : 0, ...(p.sunk ? [1] : [])]) }));
  const out = new Uint8Array(4 + meta.length + n * OWN + 4 * n * FACTOR), low = 4 + meta.length + n * OWN, high = low + 2 * n * FACTOR;
  new DataView(out.buffer).setUint32(0, meta.length, true);
  out.set(meta, 4);
  let k = 0;
  r.pieces.forEach((p, i) => {
    out.set(p.own, 4 + meta.length + i * OWN);
    for (const f of [p.land, p.sea]) for (let q = 0, was = 0; q < FACTOR; q++, k++) { const v = Math.round(f[q] * PARTS), d = (v - was) & 0xffff; was = v; out[low + k] = d & 255; out[high + k] = d >> 8; }
  });
  return out;
}

export function unpackRecipe(bytes: Uint8Array): Recipe {
  const len = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true), at0 = 4 + len;
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(4, at0))) as { version: number; radiusKm: number; own: number; factor: number; pieces: number[][] };
  const n = meta.pieces.length, low = at0 + n * OWN, high = low + 2 * n * FACTOR;
  if (meta.version !== VERSION || meta.own !== OWN_N || meta.factor !== FACTOR_N || bytes.length !== high + 2 * n * FACTOR) throw new Error('A planet\'s pieces of real land kept in another layout');
  let k = 0;
  const factor = (): Float32Array => { const f = new Float32Array(FACTOR); for (let q = 0, v = 0; q < FACTOR; q++, k++) { v = (v + (bytes[low + k] | (bytes[high + k] << 8))) & 0xffff; f[q] = v / PARTS; } return f; };
  return { radiusKm: meta.radiusKm, pieces: meta.pieces.map(([a, b, c, d, turn, mirror, sunk], i): Piece => ({ at: [a, b], from: [c, d], turn, mirror: mirror === 1, ...(sunk === 1 ? { sunk: true } : {}), own: bytes.slice(at0 + i * OWN, at0 + (i + 1) * OWN), land: factor(), sea: factor() })) };
}
